/* Lunar — proxy bootstrap: Scramjet v2 + transport selection + service-worker registration.
 * (Ultraviolet was removed in Dec 2026; Scramjet is the only engine.)
 * Exposes window.LunarProxy for the UI layer (app.js). */
(function () {
  "use strict";
  // The site's name in visible text (brand-config.js; src/brand.mjs).
  var brandText = self.lunarBrandText || function (s) { return s; };

  var SJ_PREFIX = "/scramjet/";
  // Retry / hysteresis / start-diagnosis rules (proxy-recovery.js, loaded first).
  var R = window.LunarProxyRecovery || null;
  // 4 CPU cores or fewer: most school Chromebooks (the reports' "-slow" devices).
  var SLOW_DEVICE = (navigator.hardwareConcurrency || 8) <= 4;

  // Public Wisp relays (free, run by others): the list lives in
  // /assets/js/relays-config.js (window.LUNAR_RELAYS). Settings → Relay:
  //   auto      probe them all at once and use the fastest (ties are spread at
  //             random so visitors don't all pile onto one); remembered for the
  //             tab; Lunar's own relay if none answers
  //   lunar     Lunar's own relay only
  //   custom    the visitor's own wss:// relay (settings.customRelay), then Lunar
  // Visitors only ever see "Public relay", "Lunar" or "Custom relay".
  //
  // Lunar's own relay servers are in the same list with own: true
  // (docs/relay-node.md). Auto and "Lunar only" try them first; visitors see
  // them as "Lunar". They only let a WebSocket through with the relay pass,
  // which is added to their URL (?lunar_pass=) when connecting.
  var PUBLIC_RELAYS = {}, NODE_RELAYS = {};
  (window.LUNAR_RELAYS || []).forEach(function (r) {
    if (!r || !/^[a-z0-9-]{1,32}$/.test(r.id)) return;
    // wss:// only (ws:// just on this machine, for tests and development).
    var local = /^ws:\/\/(127\.0\.0\.1|localhost)(:\d+)?\//.test(r.url);
    if (!/^wss:\/\//.test(r.url) && !(local && r.own === true)) return;
    if (r.own === true) NODE_RELAYS[r.id] = { url: r.url };
    else PUBLIC_RELAYS[r.id] = { url: r.url };
  });
  function nodeUrlList() { return Object.keys(NODE_RELAYS).map(function (k) { return NODE_RELAYS[k].url; }); }
  function isNode(url) { return nodeUrlList().indexOf(url) >= 0; }
  // The URL to actually open: a node's with the pass attached.
  function connectUrl(url) {
    if (!isNode(url)) return url;
    var token = window.LunarPass && window.LunarPass.token;
    if (!token) return url;
    try { var u = new URL(url); u.searchParams.set("lunar_pass", token); return u.href; } catch (e) { return url; }
  }
  async function nodePassReady() {
    if (!nodeUrlList().length || !window.LunarPass) return;
    if (!window.LunarPass.token) await window.LunarPass.ready(5000);
  }
  var CUSTOM_MAX = 300;
  var PROBE_MS = 2500;       // a public relay must answer within this
  var NEAR_TIE_MS = 200;     // relays answering this close to the fastest count as tied
  var PICK_KEY = "lunar:relay-pick"; // localStorage: the auto choice, for 6 hours (readPick)
  var BAD_KEY = "lunar:relay-bad";   // sessionStorage: public relays that just broke a page, skipped for a while
  var BAD_MS = 30 * 60 * 1000;
  function ownRelay(path) {
    return (window.LunarBackend && window.LunarBackend.ws)
      ? window.LunarBackend.ws(path)
      : (location.protocol === "https:" ? "wss://" : "ws://") + location.host + path;
  }
  var OWN_WISP = ownRelay("/wisp/");
  // Lunar's Tor relay (scripts/setup-tor-relay.sh): finalwisp sending every
  // connection through Tor. Used only when Settings → Route through Tor is on.
  var TOR_WISP = ownRelay("/wisp-tor/");
  var wispUrl = OWN_WISP; // whichever relay chooseWisp() picked

  // Settings → Route through Tor: false (off), "onion" (only .onion sites) or
  // true (everything). "onion" keeps normal sites on the fast relay and sends
  // each request for a .onion address through the Tor relay instead.
  function torMode() { return readSettings().tor === true; }
  function onionMode() { return readSettings().tor === "onion"; }
  function isOnionUrl(u) {
    try { return /\.onion\.?$/i.test((u instanceof URL ? u : new URL(String(u))).hostname); } catch (e) { return false; }
  }
  var bareUrl = (window.LunarBackend && window.LunarBackend.http && window.LunarBackend.crossOrigin)
    ? window.LunarBackend.http("/bare/")
    : location.origin + "/bare/";
  var readyPromise = null;
  var activeTransport = "none";
  var activeEngine = "scramjet";
  var scramController = null;
  var defaultScramFrame = null;
  var scramLoadPromise = null;
  var scramKeepalive = null;
  var scramFrames = typeof WeakMap === "function" ? new WeakMap() : null;

  function readSettings() {
    try { return JSON.parse(localStorage.getItem("lunar:settings") || "{}"); }
    catch (e) { return {}; }
  }

  // Older settings may name a specific public relay; those are "auto" now.
  function relayPref() {
    var pref = readSettings().relay || "auto";
    if (pref === "custom") return customRelay() ? "custom" : "auto";
    return pref === "lunar" ? "lunar" : "auto";
  }
  /* A visitor's own relay: wss:// only, no username/password, sane length.
   * Returns the normalised URL, or "" if it isn't acceptable. */
  function validCustomRelay(raw) {
    var s = String(raw || "").trim();
    if (!s || s.length > CUSTOM_MAX) return "";
    try {
      var u = new URL(s);
      if (u.protocol !== "wss:" || u.username || u.password || !u.hostname || u.hash) return "";
      return u.href;
    } catch (e) { return ""; }
  }
  function customRelay() { return validCustomRelay(readSettings().customRelay); }
  function allPublicUrls() {
    return Object.keys(PUBLIC_RELAYS).map(function (k) { return PUBLIC_RELAYS[k].url; });
  }
  // A relay can accept the WebSocket and still fail every page (it drops the
  // TLS handshake, closes streams…). Those are remembered for 30 minutes in
  // this tab and skipped by Auto. See failover().
  function badRelays() {
    try {
      var all = JSON.parse(sessionStorage.getItem(BAD_KEY) || "{}"), now = Date.now(), out = {};
      for (var u in all) if (all[u] > now) out[u] = all[u];
      return out;
    } catch (e) { return {}; }
  }
  function markBad(url, until) {
    try { var b = badRelays(); b[url] = until || Date.now() + BAD_MS; sessionStorage.setItem(BAD_KEY, JSON.stringify(b)); } catch (e) {}
  }
  /* Per-tab relay record (proxy-recovery.js): recent failures, how often each
   * relay was left and when it may be used again. Sticks for the tab's session. */
  var SCORE_KEY = "lunar:relay-score";
  function readScore() {
    try { var s = JSON.parse(sessionStorage.getItem(SCORE_KEY) || "null"); if (s && s.r) return s; } catch (e) {}
    return { r: {}, sw: 0 };
  }
  function saveScore(s) { try { sessionStorage.setItem(SCORE_KEY, JSON.stringify(s)); } catch (e) {} }
  var lastOkNote = 0;
  var relayServed = false; // has the relay in use answered any request since it was picked?
  function noteRelayOk() {
    var now = Date.now();
    if (!R || now - lastOkNote < 30000) return;
    lastOkNote = now;
    saveScore(R.noteOk(readScore(), wispUrl, now));
  }
  /* Relay health from the server's background checks (GET /api/relays/health,
   * src/relay-health.mjs, every 3 minutes): relays it saw down are skipped,
   * unless that would leave none. Asked once per tab (kept 60 s in
   * sessionStorage); if it doesn't answer quickly, every relay counts as up. */
  var HEALTH_KEY = "lunar:relay-health", HEALTH_TTL = 60 * 1000;
  var relayHealth = null; // { id: { up, ms } }
  function fetchRelayHealth() {
    try {
      var c = JSON.parse(sessionStorage.getItem(HEALTH_KEY) || "null");
      if (c && Date.now() - c.t < HEALTH_TTL) return Promise.resolve(c.h);
    } catch (e) {}
    var path = "/api/relays/health";
    var url = window.LunarBackend && window.LunarBackend.http ? window.LunarBackend.http(path) : path;
    return fetch(url, { credentials: "omit", cache: "default" }).then(function (r) { return r.ok ? r.json() : null; }).then(function (d) {
      var h = d && !d.stale && d.relays && typeof d.relays === "object" ? d.relays : null;
      try { sessionStorage.setItem(HEALTH_KEY, JSON.stringify({ t: Date.now(), h: h })); } catch (e) {}
      return h;
    }).catch(function () { return null; });
  }
  var healthLoad = null;
  function healthReady(ms) {
    if (!healthLoad) healthLoad = fetchRelayHealth().then(function (h) { relayHealth = h; return h; });
    return Promise.race([healthLoad, wait(ms || 1500)]);
  }
  function relayIdOf(url) {
    if (url === OWN_WISP) return "lunar";
    for (var n in NODE_RELAYS) if (NODE_RELAYS[n].url === url) return n;
    for (var k in PUBLIC_RELAYS) if (PUBLIC_RELAYS[k].url === url) return k;
    return "";
  }
  function healthOf(url) { var id = relayIdOf(url); return (relayHealth && id && relayHealth[id]) || null; }
  function healthDown(url) { var h = healthOf(url); return !!(h && h.up === false); }
  function skipDown(list) {
    var up = list.filter(function (u) { return !healthDown(u); });
    return up.length ? up : list;
  }
  function publicUrls() {
    var bad = badRelays();
    return skipDown(allPublicUrls().filter(function (u) { return !bad[u]; }));
  }
  function nodeUrls() {
    var bad = badRelays();
    return skipDown(nodeUrlList().filter(function (u) { return !bad[u]; }));
  }

  /* Automatic fallback (Settings → "Auto-switch relay if one fails", on by
   * default). When the relay in use can't connect, its first answer takes
   * longer than FIRST_ANSWER_MS, or it breaks a page, the same site is retried
   * on the next relay in this order: Lunar's own relays (nodes, then the main
   * one), then the public ones the health check saw up, fastest first.
   * "Lunar only" stays on Lunar's own relays. Never Tor, never more than
   * MAX_SWITCHES per start, and a small toast says what happened. */
  var MAX_SWITCHES = 2;
  // Slow Chromebooks get longer: their first TLS handshake alone can take seconds. (Tests set a shorter one.)
  var FIRST_ANSWER_MS = Number(window.LUNAR_FIRST_ANSWER_MS) || (SLOW_DEVICE ? 16000 : 10000);
  var startSwitches = { key: "", at: 0, n: 0 };
  function autoSwitch() { return readSettings().relayAutoSwitch !== false; }
  /* app.js calls this on every launch. A retry of the same site within a
   * minute (after a switch) is the same start, so it can't loop. */
  function beginStart(url) {
    var key = siteDomain(url) || String(url || "");
    if (key !== startSwitches.key || Date.now() - startSwitches.at > 60 * 1000) startSwitches = { key: key, at: Date.now(), n: 0 };
  }
  function byHealthSpeed(list) {
    return list.slice().sort(function (a, b) {
      var x = healthOf(a), y = healthOf(b);
      return ((x && x.ms) || 9e9) - ((y && y.ms) || 9e9);
    });
  }
  function fallbackCandidates(failed) {
    var other = function (u) { return u !== failed; };
    var own = skipDown(nodeUrls().filter(other).concat(failed !== OWN_WISP ? [OWN_WISP] : []));
    var pub = relayPref() === "lunar" ? [] : byHealthSpeed(publicUrls().filter(other));
    // Relays this tab left recently go last (soonest back first): no flipping back.
    return R ? R.order(readScore(), own, pub, Date.now()) : own.concat(pub);
  }
  // The first relay on the fallback list that answers, or null.
  async function pickFallback(failed) {
    await healthReady(1000);
    await nodePassReady();
    var list = fallbackCandidates(failed), now = Date.now(), score = readScore();
    var cold = R ? list.filter(function (u) { return R.cooling(score, u, now); }) : [];
    var warm = list.filter(function (u) { return cold.indexOf(u) < 0; });
    var pub = warm.filter(function (u) { return allPublicUrls().indexOf(u) >= 0; });
    var own = warm.filter(function (u) { return pub.indexOf(u) < 0; });
    for (var i = 0; i < own.length; i++) if (await wispReachable(own[i], 4500)) return own[i];
    var fastest = pub.length ? await pickFastest(pub, PROBE_MS) : null;
    if (fastest) return fastest;
    for (var j = 0; j < cold.length; j++) if (await wispReachable(cold[j], 3000)) return cold[j];
    return null;
  }
  // Names visitors see for a relay kind (never a relay's own name or URL).
  function visibleName(kind) {
    return kind === "tor" ? "Tor" : (kind === "lunar" || NODE_RELAYS[kind]) ? brandText("Lunar") : kind === "custom" ? "Custom relay" : "Public relay";
  }
  var pendingSwitch = null;
  function switchToast(from, to) {
    var a = visibleName(to), b = visibleName(from);
    var msg = a === b ? "Switched to another " + (a === "Public relay" ? "public relay" : a + " relay") + " (the last one was down)"
      : "Switched to " + a + " (" + b + " was down)";
    try { if (window.LunarToast) window.LunarToast(msg, 3500); } catch (e) {}
  }
  function stat(type, id, extra) {
    try { if (window.LunarStats) window.LunarStats.event(type, id, extra); } catch (e) {}
  }
  /* A switch is reported once: worked (the next answer or page came through)
   * or failed (that relay failed too, or no relay was left). */
  function settleSwitch(ok) {
    if (!pendingSwitch) return;
    var p = pendingSwitch;
    pendingSwitch = null;
    stat("relay_switch", null, { relay: p.from, to: p.to, ok: ok });
  }
  /* Move to the next relay on the list. Returns true if it moved (wispUrl is
   * then the new relay; the caller rebuilds the transport). */
  async function moveToNextRelay(cat, opts) {
    opts = opts || {};
    if (torMode() || (!opts.manual && !autoSwitch())) return false;
    // A relay dying long after the start (5 minutes on) gets a fresh allowance.
    if (Date.now() - startSwitches.at > 5 * 60 * 1000) startSwitches = { key: startSwitches.key, at: Date.now(), n: 0 };
    if (!opts.manual && startSwitches.n >= MAX_SWITCHES) return false;
    var failed = wispUrl, from = relayKind();
    /* Hysteresis (proxy-recovery.js decide): one dead socket on a relay that
     * still answers → reconnect to it; one broken page → stay (the page offers
     * "Try again"); a second problem within minutes, or a relay that's gone →
     * switch. Right after a switch, stay put for a minute. A relay that hasn't
     * served a single answer since it was picked is simply broken: no waiting. */
    if (R && !opts.manual && !opts.unproven) {
      var now = Date.now(), score = R.noteFail(readScore(), failed, now);
      saveScore(score);
      var reachable = cat === "ws_closed" ? await wispReachable(failed, 2500) : undefined;
      if (R.decide(score, { url: failed, cat: cat || "failed pages", reachable: reachable, now: Date.now() }) !== "switch") return false;
    }
    settleSwitch(false); // the previous switch's relay failed as well
    var next = await pickFallback(failed);
    if (!next || next === failed || next === TOR_WISP) return false;
    startSwitches.n++;
    var own = failed === OWN_WISP || isNode(failed);
    var left = R ? R.noteLeft(readScore(), failed, own, Date.now()) : null;
    if (left) saveScore(left);
    // A public relay is skipped until its cool-down ends (doubling each time this tab leaves it).
    if (!own && failed !== customRelay()) markBad(failed, left && left.r[failed] ? left.r[failed].cool : 0);
    clearPick();
    wispUrl = next;
    if (next !== OWN_WISP) savePick(next);
    var to = relayKind();
    pendingSwitch = { from: from, to: to, at: Date.now() };
    reportError("transport", "relay " + (cat || "failed") + ", switching " + from + " → " + to);
    reportRelay();
    switchToast(from, to);
    return true;
  }
  // Fixed-order candidates (Tor, "Lunar only", or one chosen public relay).
  function relayCandidates() {
    if (torMode()) return [TOR_WISP]; // fail closed: never fall back to a non-Tor relay
    var pref = relayPref();
    if (pref === "lunar") return [OWN_WISP];
    if (pref === "custom") return autoSwitch() ? [customRelay(), OWN_WISP] : [customRelay()];
    return publicUrls().concat(OWN_WISP);
  }

  /* The auto relay choice is remembered across visits (localStorage, 6 hours;
   * docs/proxy-architecture.md, Phase 1). A remembered relay is used at once,
   * without waiting for a probe; it's re-checked in the background, and
   * forgotten if it doesn't answer (failover covers this visit). */
  var PICK_TTL_MS = 6 * 60 * 60 * 1000;
  function readPick() {
    try {
      var p = JSON.parse(localStorage.getItem(PICK_KEY) || "null");
      if (!p || Date.now() - (p.at || 0) > PICK_TTL_MS) return null;
      return nodeUrls().concat(publicUrls()).indexOf(p.url) >= 0 ? p.url : null;
    } catch (e) { return null; }
  }
  function savePick(url) { try { localStorage.setItem(PICK_KEY, JSON.stringify({ url: url, at: Date.now() })); } catch (e) {} }
  function clearPick() { try { localStorage.removeItem(PICK_KEY); sessionStorage.removeItem(PICK_KEY); } catch (e) {} }
  function recheckPick(url) {
    wispReachable(url, PROBE_MS).then(function (ok) { if (!ok && readPick() === url) clearPick(); }, function () {});
  }

  // Probe every URL at once. The first to answer opens a short window; any
  // that answer within it are tied and one is picked at random (spreads load).
  // Resolves null if none answers within `ms`.
  function pickFastest(urls, ms) {
    return new Promise(function (resolve) {
      var got = [], left = urls.length, done = false, tie = null;
      function finish() {
        if (done) return;
        done = true;
        clearTimeout(tie);
        resolve(got.length ? got[Math.floor(Math.random() * got.length)] : null);
      }
      if (!left) return finish();
      urls.forEach(function (u) {
        wispReachable(u, ms).then(function (ok) {
          if (ok && !done) {
            got.push(u);
            if (got.length === 1) tie = setTimeout(finish, NEAR_TIE_MS);
          }
          if (--left === 0) finish();
        });
      });
    });
  }

  // Pick the relay to use; true if one answered. opts.avoid: a relay that just
  // failed (skipped this time).
  async function chooseWisp(opts) {
    var ok = await chooseWispInner(opts);
    if (ok) reportRelay(); // only a relay that actually answered
    // The visitor's own relay didn't answer: say we're on Lunar's own (once per tab).
    if (ok && !torMode() && relayPref() === "custom" && wispUrl === OWN_WISP && !customToastShown) {
      customToastShown = true;
      switchToast("custom", "lunar");
    }
    return ok;
  }

  // Which KIND of relay this tab uses (a relay id from relays-config.js,
  // "custom", "lunar" or "tor") — never the custom URL. Sent to Lunar's own
  // stats once per tab per day per kind, for the owner's relay health view.
  // Proxy problems go to the owner's error report (src/reports.mjs) — never the site address.
  function errText(e) { return (e && (e.message || String(e))) || "unknown error"; }
  function reportError(where, msg) {
    try { if (window.LunarStats && window.LunarStats.report) window.LunarStats.report("error", { where: where, msg: msg }); } catch (e) {}
  }

  function relayKind() {
    if (wispUrl === TOR_WISP) return "tor";
    if (wispUrl === OWN_WISP) return "lunar";
    if (relayPref() === "custom" && wispUrl === customRelay()) return "custom";
    for (var n in NODE_RELAYS) if (NODE_RELAYS[n].url === wispUrl) return n;
    for (var k in PUBLIC_RELAYS) if (PUBLIC_RELAYS[k].url === wispUrl) return k;
    return "custom";
  }

  /* Called when a page failed because of the relay (app.js). On Auto with a
   * public relay: skip that relay while it cools down (10 minutes, doubling
   * each time this tab leaves it), pick the next fastest (or Lunar's own) and
   * switch the running transport. Resolves true if it switched — the caller
   * then reloads the page. Never leaves Tor. A single failure doesn't switch
   * (moveToNextRelay: hysteresis); the second within 5 minutes does. */
  /* opts.soft: the relay couldn't connect to the site ("Hyper client …
   * Connect", including "tls handshake eof"). That is often the SITE (down, or
   * blocking relays), not the relay — the stats showed every relay, Lunar's
   * own included, "failing" about equally. Only give up on the relay when a
   * second, different site also fails on it within 10 minutes. */
  var STRIKE_KEY = "lunar:relay-strikes", STRIKE_MS = 10 * 60 * 1000;
  function softStrike(relay, host) {
    var all = {};
    try { all = JSON.parse(sessionStorage.getItem(STRIKE_KEY) || "{}"); } catch (e) {}
    var now = Date.now();
    var list = (all[relay] || []).filter(function (s) { return now - s.t < STRIKE_MS; });
    var other = list.some(function (s) { return s.host !== host; });
    if (!list.some(function (s) { return s.host === host; })) list.push({ host: host, t: now });
    all[relay] = list;
    try { sessionStorage.setItem(STRIKE_KEY, JSON.stringify(all)); } catch (e) {}
    return other; // true: a second site failed on this relay too
  }
  /* opts.manual: the visitor pressed "Try another relay" (works even with
   * auto-switch off, and isn't counted against the per-start limit). */
  async function failover(opts) {
    opts = opts || {};
    var failed = wispUrl, from = relayKind();
    if (torMode() || !onWisp()) return false;
    // Nothing has come through this relay yet (it drops every stream, like the
    // old q13x relays did): it is the relay, not the site. Switch now.
    opts.unproven = !relayServed;
    if (opts.soft && !opts.unproven && !softStrike(failed, String(opts.host || ""))) {
      if (R) saveScore(R.noteFail(readScore(), failed, Date.now()));
      reportError("transport", "site unreachable on relay, not switching yet (" + from + ")");
      return false;
    }
    if (!(await moveToNextRelay(opts.cat || "failed pages", opts))) { settleSwitch(false); return false; }
    pinnedWisp = wispUrl;
    await pickAndSetTransport();
    return wispUrl !== failed;
  }
  /* After a switch: did the page load on the new relay? (Reported once.) */
  function switchWorked() {
    if (pendingSwitch && Date.now() - pendingSwitch.at < 2 * 60 * 1000) settleSwitch(true);
  }
  function reportRelay() {
    try {
      var kind = relayKind();
      var key = "lunar:relay-reported:" + new Date().toISOString().slice(0, 10) + ":" + kind;
      if (sessionStorage.getItem(key)) return;
      sessionStorage.setItem(key, "1");
      if (window.LunarStats) window.LunarStats.event("relay", kind);
    } catch (e) {}
  }

  var customToastShown = false;
  var pinnedWisp = null; // set by a fallback: the next transport uses exactly this relay
  async function chooseWispInner(opts) {
    if (pinnedWisp) { wispUrl = pinnedWisp; pinnedWisp = null; return true; }
    if (!torMode()) await healthReady(1500);
    var avoid = opts && opts.avoid;
    var notAvoided = function (u) { return u !== avoid; };
    // Auto and "Lunar only": Lunar's own relay nodes first, the fastest of them.
    if (!torMode() && (relayPref() === "auto" || relayPref() === "lunar") && nodeUrls().filter(notAvoided).length) {
      await nodePassReady();
      var cachedNode = readPick();
      if (cachedNode && isNode(cachedNode) && cachedNode !== avoid) {
        wispUrl = cachedNode;
        recheckPick(cachedNode);
        return true;
      }
      var bestNode = await pickFastest(nodeUrls().filter(notAvoided), PROBE_MS);
      if (bestNode) {
        wispUrl = bestNode;
        savePick(bestNode);
        return true;
      }
    }
    if (!torMode() && relayPref() === "auto") {
      // Two public relays already failed in this tab: stay on Lunar's own.
      if (R && R.preferOwn(readScore(), allPublicUrls(), Date.now()) && OWN_WISP !== avoid && await wispReachable(OWN_WISP, 4500)) {
        wispUrl = OWN_WISP;
        return true;
      }
      var cached = readPick();
      if (cached && !isNode(cached) && cached !== avoid) {
        wispUrl = cached;
        recheckPick(cached);
        return true;
      }
      var best = await pickFastest(publicUrls().filter(notAvoided), PROBE_MS);
      if (best) {
        wispUrl = best;
        savePick(best);
        return true;
      }
      clearPick(); // next time, try the public relays again
      wispUrl = OWN_WISP;
      return wispReachable(OWN_WISP, 4500);
    }
    var list = relayCandidates().filter(function (u, i, all) { return u !== avoid || i === all.length - 1; });
    for (var i = 0; i < list.length; i++) {
      // Don't let a slow outside relay hold up the page for long.
      var isOwn = list[i] === OWN_WISP || list[i] === TOR_WISP;
      if (await wispReachable(list[i], isOwn ? 4500 : PROBE_MS)) {
        wispUrl = list[i];
        return true;
      }
    }
    wispUrl = OWN_WISP;
    return false;
  }

  // What visitors see: never a relay's own name or URL.
  function relayName() {
    var kind = relayKind();
    var name = kind === "tor" ? "Tor" : (kind === "lunar" || NODE_RELAYS[kind]) ? brandText("Lunar") : kind === "custom" ? "Custom relay" : "Public relay";
    return onionMode() && kind !== "tor" ? name + " + Tor for .onion" : name;
  }
  function torUnavailable() {
    var e = new Error("Tor relay is unavailable — set \"Route through Tor\" to Off in Settings or try again later.");
    e.tor = true;
    return e;
  }

  // Probe a Wisp WebSocket endpoint with a short timeout.
  function wispReachable(url, timeoutMs) {
    return new Promise(function (resolve) {
      var done = false, ws;
      function finish(v) {
        if (done) return;
        done = true;
        try { ws.close(); } catch (e) {}
        resolve(v);
      }
      try { ws = new WebSocket(connectUrl(url)); } catch (e) { return resolve(false); }
      var t = setTimeout(function () { finish(false); }, timeoutMs || 4500);
      ws.onopen = function () { clearTimeout(t); finish(true); };
      ws.onerror = function () { clearTimeout(t); finish(false); };
      ws.onclose = function () { clearTimeout(t); finish(false); };
    });
  }

  // "Only .onion sites": wrap the normal transport so each request picks its
  // relay by address. The Tor transport is made on first .onion use.
  function withOnionRouting(base) {
    var torT = null, torInit = null;
    function tor() {
      if (!torInit) {
        torInit = (async function () {
          if (!(await wispReachable(TOR_WISP, 6000))) throw torUnavailable();
          var mod = await importRetry(eng("/scram-epoxy/index.mjs"));
          var t = new mod.default({ wisp: TOR_WISP });
          if (typeof t.init === "function") await t.init();
          torT = t;
          return t;
        })().catch(function (e) { torInit = null; throw e; });
      }
      return torInit;
    }
    return {
      get ready() { return !!base.ready; },
      init: async function () {
        if (typeof base.init === "function") await base.init();
      },
      meta: function () { return typeof base.meta === "function" ? base.meta() : {}; },
      request: async function (remote) {
        var args = arguments;
        if (isOnionUrl(remote)) { var t = await tor(); return t.request.apply(t, args); }
        return base.request.apply(base, args);
      },
      connect: function (url, protocols, headers, onopen, onmessage, onclose, onerror) {
        if (!isOnionUrl(url)) return base.connect.apply(base, arguments);
        if (torT) return torT.connect.apply(torT, arguments);
        // Tor not up yet: open the socket once it is ([send, close] wait for it).
        var pending = tor().then(function (t) { return t.connect(url, protocols, headers, onopen, onmessage, onclose, onerror); });
        pending.catch(function (e) { if (onerror) onerror(String((e && e.message) || e)); });
        return [
          async function (data) { return (await pending)[0](data); },
          async function (code, reason) { return (await pending)[1](code, reason); },
        ];
      },
    };
  }

  async function createScramTransport() {
    var t = await createScramBaseTransport();
    socketsVia = "";
    if (activeTransport === "epoxy" && splitMode()) { t = withLibcurlSockets(t); socketsVia = "libcurl"; }
    return onionMode() ? withOnionRouting(t) : t;
  }

  /* "Split" (docs/libcurl-transport.md): pages, scripts and files load over
   * Epoxy, and the page's WebSockets go over libcurl.js. Stock Epoxy holds a
   * site's outgoing WebSocket messages until something else uses the relay
   * link (docs/game-load-speed.md "Pressing Play"), which is why Shell Shockers
   * never got into a match. libcurl's Wisp code sends each message to the relay
   * at once. libcurl is loaded the first time a page opens a socket; if it
   * can't load or start, sockets go over Epoxy as before. */
  var socketsVia = ""; // "libcurl" while split is on
  function splitMode() {
    if (window.LUNAR_LIBCURL === false || libcurlFailed) return false;
    var pref = readSettings().transport || "auto";
    return pref === "split" || (pref === "auto" && autoTransportPref() === "split");
  }
  async function importLibcurl() {
    var m = await importRetry(eng("/scram-libcurl/index.mjs"));
    return libcurlClass(m.default || m.LibcurlClient);
  }
  function withLibcurlSockets(base) {
    var lc = null, lcUrl = "", lcInit = null;
    function sockets() {
      if (lc && lcUrl === wispUrl) return Promise.resolve(lc);
      if (!lcInit || lcUrl !== wispUrl) {
        lcUrl = wispUrl;
        lcInit = (async function () {
          var C = await importLibcurl();
          var t = new C({ wisp: connectUrl(lcUrl) });
          await t.init();
          lc = t;
          return t;
        })().catch(function (e) {
          lcInit = null; lc = null;
          if (!libcurlFailed) reportError("transport", "libcurl sockets unavailable: " + errText(e));
          libcurlFailed = true;
          socketsVia = "";
          throw e;
        });
      }
      return lcInit;
    }
    return {
      get ready() { return !!base.ready; },
      init: async function () { if (typeof base.init === "function") await base.init(); },
      meta: function () { return typeof base.meta === "function" ? base.meta() : {}; },
      request: function () { return base.request.apply(base, arguments); },
      connect: function (url, protocols, headers, onopen, onmessage, onclose, onerror) {
        if (libcurlFailed) return base.connect.apply(base, arguments);
        var args = Array.prototype.slice.call(arguments);
        if (window.LunarSafeHeaders) args[2] = window.LunarSafeHeaders.cleanPairs(args[2]);
        if (lc && lcUrl === wispUrl) {
          try { return lc.connect.apply(lc, args); } catch (e) { return base.connect.apply(base, arguments); }
        }
        // libcurl still starting: open the socket once it's up ([send, close]
        // wait for it, in order); over Epoxy if it can't start.
        var orig = arguments;
        var pending = sockets().then(function (t) { return t.connect.apply(t, args); }, function () { return base.connect.apply(base, orig); });
        pending.catch(function (e) { if (onerror) onerror(String((e && e.message) || e)); });
        return [
          async function (data) { return (await pending)[0](data); },
          async function (code, reason) { return (await pending)[1](code, reason); },
        ];
      },
    };
  }

  /* Which Epoxy build: the server says (brand-config.js LUNAR_EPOXY,
   * EPOXY_BUILD; docs/epoxy-patched.md). "patched" is STomp's patch set built
   * from public source; if it can't load or start, the stock one is used for
   * the rest of the page ("failed"), and the error is reported. */
  var epoxyBuild = "stock";
  async function loadEpoxyClass() {
    if (window.LUNAR_EPOXY === "patched" && epoxyBuild !== "failed") {
      try {
        var p = await importRetry(eng("/scram-epoxy-patched/index.mjs"));
        epoxyBuild = "patched";
        return p.default;
      } catch (e) {
        epoxyBuild = "failed";
        reportError("transport", "patched epoxy unavailable: " + errText(e));
      }
    }
    return (await importRetry(eng("/scram-epoxy/index.mjs"))).default;
  }

  /* The two Wisp transports (docs/libcurl-transport.md): Epoxy and libcurl.js.
   * Both carry the same traffic over the same relay; they differ in their TLS
   * and HTTP code. "auto" is the server's choice (AUTO_TRANSPORT, brand-config.js
   * LUNAR_AUTO_TRANSPORT). If libcurl can't load or start, Epoxy is used for the
   * rest of the page, and the error is reported. */
  var libcurlFailed = false;
  var LIBCURL_START_MS = 15000;
  // The server's choice for "Auto"; split where it doesn't say (static mirrors).
  function autoTransportPref() { return window.LUNAR_AUTO_TRANSPORT || "epoxy"; }
  function wispKindFor(pref) {
    var libcurlOk = window.LUNAR_LIBCURL !== false && !libcurlFailed;
    if (pref === "libcurl") return libcurlOk ? "libcurl" : "epoxy";
    if (pref === "epoxy" || pref === "split") return "epoxy"; // split: Epoxy, plus libcurl for sockets
    return autoTransportPref() === "libcurl" && libcurlOk ? "libcurl" : "epoxy";
  }
  // libcurl.js insists that the relay address ends in "/". A relay node's
  // address carries its pass in the query, so a harmless "_=/" goes last.
  function libcurlRelayUrl(url) {
    url = String(url);
    if (/\/$/.test(url)) return url;
    return url.indexOf("?") < 0 ? url + "/" : url + "&_=/";
  }
  /* libcurl.js is one shared module per page: its init() replaces a single
   * "loaded" callback, so two transports starting at once would leave the
   * first waiting for ever. Start them one at a time, with a time limit. */
  var libcurlStarting = Promise.resolve();
  function libcurlClass(Client) {
    function LibcurlTransport(opts) {
      this.inner = new Client({ wisp: libcurlRelayUrl(opts.wisp) });
      this.ready = false;
    }
    LibcurlTransport.prototype.init = function () {
      var self = this;
      var run = libcurlStarting.catch(function () {}).then(function () {
        return Promise.race([
          self.inner.init(),
          wait(LIBCURL_START_MS).then(function () { throw new Error("libcurl did not start within " + LIBCURL_START_MS / 1000 + " s"); })
        ]);
      });
      libcurlStarting = run;
      return run.then(function () { self.ready = true; });
    };
    LibcurlTransport.prototype.meta = function () { return {}; };
    /* Two libcurl.js gaps (test/libcurl-transport.mjs): a streamed request
     * body arrives empty, so bodies are read whole first; and HEAD fails, so
     * it's sent as GET and the answer's body is dropped. */
    LibcurlTransport.prototype.request = async function (remote, method, body, headers, signal) {
      if (body && typeof body === "object" && !(body instanceof ArrayBuffer) && !ArrayBuffer.isView(body) && typeof body !== "string") {
        try { body = new Uint8Array(await new Response(body).arrayBuffer()); } catch (e) {}
      }
      var head = String(method).toUpperCase() === "HEAD";
      var res = await this.inner.request(remote, head ? "GET" : method, head ? null : body, headers, signal);
      if (head && res && res.body) {
        try { if (typeof res.body.cancel === "function") res.body.cancel().catch(function () {}); } catch (e) {}
        res.body = null;
      }
      return res;
    };
    LibcurlTransport.prototype.connect = function () {
      return this.inner.connect.apply(this.inner, arguments);
    };
    return LibcurlTransport;
  }
  var wispKind = "epoxy"; // the Wisp transport in use (or last used)
  async function loadWispClass(kind) {
    if (kind === "libcurl") {
      try {
        var C = await importLibcurl();
        wispKind = "libcurl";
        return C;
      } catch (e) {
        libcurlFailed = true;
        reportError("transport", "libcurl unavailable: " + errText(e));
      }
    }
    wispKind = "epoxy";
    return loadEpoxyClass();
  }
  function onWisp() { return activeTransport === "epoxy" || activeTransport === "libcurl"; } // (split runs on "epoxy")

  async function createScramBaseTransport() {
    var pref = readSettings().transport || "auto";
    // Tor mode: only the Tor relay, only over Wisp. HTTP "bare" would connect
    // directly from the server, so it is never used as a fallback here.
    if (torMode()) {
      if (!(await chooseWisp())) throw torUnavailable();
      pref = "epoxy";
    }
    var relayUp = pref === "bare" ? false : (torMode() ? true : await chooseWisp());
    var wantWisp = pref === "epoxy" || pref === "libcurl" || pref === "split" || (pref === "auto" && relayUp);
    if (wantWisp) {
      try {
        var EpoxyTransport = await loadWispClass(wispKindFor(pref));
        var inner = new EpoxyTransport({ wisp: connectUrl(wispUrl) });
        activeTransport = wispKind;
        var recovering = null;
        var recoverCat = "ws_closed";
        var answered = false; // has the current relay answered anything yet?
        relayServed = false;

        async function recoverTransport() {
          if (recovering) return recovering;
          recovering = (async function () {
            try {
              // The relay may be what died (e.g. the public one went down): the
              // next one on the fallback list. Tor, auto-switch off or the
              // per-start limit reached: reconnect to the same relay.
              if (torMode()) { if (!(await wispReachable(TOR_WISP, 6000))) throw torUnavailable(); }
              else if (!(await moveToNextRelay(recoverCat))) settleSwitch(false);
              answered = false;
              relayServed = false;
              var fresh = new EpoxyTransport({ wisp: connectUrl(wispUrl) });
              if (typeof fresh.init === "function") await fresh.init();
              inner = fresh;
              activeTransport = wispKind;
              return inner;
            } catch (e) {
              if (torMode()) throw torUnavailable(); // never drop out of Tor
              console.warn("[lunar] " + wispKind + " reconnect failed, falling back to HTTP bare:", e);
              reportError("transport", wispKind + " reconnect failed: " + errText(e));
              var bareMod = await importRetry(eng("/scram-bare/index.mjs"));
              var BareClient = bareMod.default || bareMod.BareClient;
              var bareT = new BareClient(new URL(bareUrl));
              if (typeof bareT.init === "function") await bareT.init();
              inner = bareT;
              activeTransport = "bare";
              return inner;
            }
          })().finally(function () { recovering = null; });
          return recovering;
        }

        function isDeadWispError(err) {
          var msg = String((err && (err.message || err)) || "");
          return /MuxTaskEnded|Wisp|websocket|closed|ECONN|reset|broken/i.test(msg);
        }

        // One start at a time: the proxy starts the transport early
        // (startTransportEarly) while the first request may start it too, and
        // two fallbacks at once would report and replace it twice.
        var starting = null, startingFor = null;
        async function startInner() {
          if (typeof inner.init !== "function") return;
          try {
            await inner.init();
          } catch (e) {
            if (wispKind === "libcurl") {
              // libcurl failed to start: Epoxy, for the rest of this page.
              libcurlFailed = true;
              reportError("transport", "libcurl failed to start: " + errText(e));
            } else {
              // The patched Epoxy failed to start: the stock one, once.
              if (epoxyBuild !== "patched") throw e;
              epoxyBuild = "failed";
              reportError("transport", "patched epoxy failed to start: " + errText(e));
            }
            EpoxyTransport = await loadWispClass("epoxy");
            inner = new EpoxyTransport({ wisp: connectUrl(wispUrl) });
            activeTransport = wispKind;
            await inner.init();
          }
        }

        return {
          get ready() { return !!(inner && inner.ready); },
          init: function () {
            if (starting && startingFor === inner) return starting;
            startingFor = inner;
            starting = startInner().catch(function (e) { starting = null; throw e; });
            return starting;
          },
          meta: function () {
            return typeof inner.meta === "function" ? inner.meta() : {};
          },
          request: async function () {
            var args = Array.prototype.slice.call(arguments);
            // (remote, method, body, headers, signal): no control characters in headers.
            if (window.LunarSafeHeaders) args[3] = window.LunarSafeHeaders.cleanPairs(args[3]);
            try {
              var res;
              if (!answered && !torMode() && autoSwitch() && startSwitches.n < MAX_SWITCHES) {
                // A relay that hasn't answered anything within FIRST_ANSWER_MS
                // is treated as down: move on and ask the next one.
                var first = inner.request.apply(inner, args);
                var slow = await Promise.race([first.then(function () { return false; }, function () { return false; }), wait(FIRST_ANSWER_MS).then(function () { return true; })]);
                if (slow && !answered) {
                  first.catch(function () {});
                  recoverCat = "timeout";
                  var before = wispUrl;
                  await recoverTransport();
                  recoverCat = "ws_closed";
                  res = wispUrl !== before ? await inner.request.apply(inner, args) : await first;
                } else res = await first;
              } else res = await inner.request.apply(inner, args);
              answered = true;
              relayServed = true;
              noteRelayOk();
              if (pendingSwitch) settleSwitch(true);
              return res;
            } catch (err) {
              if (isDeadWispError(err)) {
                console.warn("[lunar] Wisp mux ended — reconnecting transport automatically");
                await recoverTransport();
                return await inner.request.apply(inner, args);
              }
              /* "tls handshake eof" and friends: the connection to the site
               * failed before the request was sent. It happens on every relay
               * alike (about 1 page in 10 on slow Chromebooks), so the fix is
               * sending it once more, not another relay. (proxy-recovery.js) */
              var again, tries = 0;
              for (;;) {
                if (!R || !R.shouldRetryRequest(err, args[1], args[2], tries, args[4])) throw err;
                await wait(R.retryDelay(SLOW_DEVICE, undefined, tries));
                tries++;
                try { again = await inner.request.apply(inner, args); break; } catch (e2) { err = e2; }
              }
              answered = true;
              relayServed = true;
              noteRelayOk();
              return again;
            }
          },
          connect: function () {
            var args = Array.prototype.slice.call(arguments);
            // (url, protocols, headers, …)
            if (window.LunarSafeHeaders) args[2] = window.LunarSafeHeaders.cleanPairs(args[2]);
            if (typeof inner.connect === "function") {
              try {
                return inner.connect.apply(inner, args);
              } catch (err) {
                if (!isDeadWispError(err)) throw err;
                recoverTransport();
                throw err;
              }
            }
            return undefined;
          }
        };
      } catch (e) {
        if (torMode()) throw torUnavailable();
        console.warn("[lunar] scramjet " + wispKind + " unavailable, falling back to HTTP bare:", e);
        reportError("transport", wispKind + " unavailable: " + errText(e));
      }
    }
    if (torMode()) throw torUnavailable();
    var bareMod = await importRetry(eng("/scram-bare/index.mjs"));
    var BareClient = bareMod.default || bareMod.BareClient;
    activeTransport = "bare";
    return new BareClient(new URL(bareUrl));
  }

  async function pickAndSetTransport() {
    if (!scramController) return;
    var t = await createScramTransport();
    scramController.setTransport(t);
    startTransportEarly(t);
  }

  /* Scramjet starts a transport on its first request: for Epoxy that is
   * downloading and compiling its ~2 MB wasm, after the click. Start it as
   * soon as it exists instead, alongside the controller's handshake (or long
   * before the click, on a warm start). No relay connection is made: Epoxy
   * connects on its first request. A failure here is quiet; the first
   * request starts it again and reports. */
  function startTransportEarly(t) {
    try {
      if (t && !t.ready && typeof t.init === "function") {
        var p = t.init();
        if (p && typeof p.catch === "function") p.catch(function () {});
      }
    } catch (e) {}
  }

  function waitForActive(reg) {
    return new Promise(function (resolve, reject) {
      if (reg.active) return resolve(reg);
      var sw = reg.installing || reg.waiting;
      if (!sw) return reject(new Error("No service worker instance found."));
      var to = setTimeout(function () {
        reject(new Error("Service worker took too long to activate."));
      }, SLOW_DEVICE ? 40000 : 20000); // slow Chromebooks on a busy school network need longer
      sw.addEventListener("statechange", function () {
        if (sw.state === "activated") { clearTimeout(to); resolve(reg); }
        if (sw.state === "redundant") { clearTimeout(to); reject(new Error("Service worker failed to install.")); }
      });
    });
  }

  // Where this page runs, for error reports: some launchers load Lunar into an
  // about:blank page or a frame, where browsers refuse service workers.
  function pageContext() {
    var c = [];
    try { if (window.top !== window) c.push("in a frame"); } catch (e) { c.push("in a cross-site frame"); }
    if (location.protocol !== "https:" && location.protocol !== "http:") c.push(location.protocol + " page");
    if (window.isSecureContext === false) c.push("not a secure page");
    if (/Firefox\//.test(navigator.userAgent)) c.push("Firefox");
    try { if (window.opener && window.top === window && window.origin === "null") c.push("sandboxed"); } catch (e) {}
    return c.length ? " [" + c.join(", ") + "]" : "";
  }

  function blockedContext() {
    var c = {};
    try { c.frame = window.top !== window; } catch (e) { c.frame = true; }
    if (!/^https?:$/.test(location.protocol)) c.frame = true; // about:blank / data: launchers
    c.insecure = window.isSecureContext === false;
    c.ios = /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
    c.firefox = /Firefox\//.test(navigator.userAgent);
    return c;
  }

  async function registerSW(url, scope) {
    if (!("serviceWorker" in navigator)) {
      // Can't be fixed from here: say why, and the best way round it. In a
      // frame or an about:blank launcher a normal tab works (openTab: app.js
      // opens one); otherwise the advice names the setting or another browser.
      var ctx = blockedContext();
      var none = new Error(brandText(R ? R.blockedAdvice(ctx) : "This browser/context blocks service workers. Open Lunar in a new tab."));
      none.swBlocked = true;
      none.openTab = !!ctx.frame;
      none.explain = !ctx.frame;
      // Where it happened goes into the report, so the stats show which launcher/cloak/policy it is.
      none.reportMsg = brandText("This browser/context blocks service workers" + pageContext() + ".");
      throw none;
    }
    var reg;
    try {
      reg = await navigator.serviceWorker.register(url, { scope: scope });
    } catch (e) {
      // "The document is in an invalid state": the page was being replaced, or
      // it runs somewhere service workers can't (about:blank launchers, some
      // embeds). Try once more, then tell the visitor to open a normal tab.
      if (!e || e.name !== "InvalidStateError") throw e;
      await new Promise(function (r) { setTimeout(r, 400); });
      try {
        reg = await navigator.serviceWorker.register(url, { scope: scope });
      } catch (e2) {
        reportError("start", "service worker refused: " + (e2.name || "") + ": " + errText(e2) + pageContext());
        var err = new Error(brandText("Your browser won't run the proxy in this window. Open Lunar in a normal tab."));
        err.openTab = true;
        throw err;
      }
    }
    await waitForActive(reg);
    return reg;
  }

  /* Engine files can fail to download for a moment (the server restarting
   * during a rolling update, a flaky school network, a laptop waking up).
   * Retry a couple of times before giving up; a failed module import is
   * cached by the browser, so retries use a fresh URL. */
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  // Versioned engine URLs (/engine/<version>/scram/…), kept by the browser for
  // a year; the server gives the version in brand-config.js. Mirrors without
  // it use the plain URLs.
  function eng(p) {
    var v = window.LUNAR_ENGINE;
    return typeof v === "string" && /^[0-9a-f]{12}$/.test(v) ? "/engine/" + v + p : p;
  }

  async function importRetry(url) {
    var lastErr;
    for (var i = 0; i < 3; i++) {
      try { return await import(i ? url + (url.indexOf("?") < 0 ? "?" : "&") + "retry=" + i : url); }
      catch (e) { lastErr = e; await wait(700 * (i + 1)); }
    }
    throw lastErr;
  }
  var scriptLoads = Object.create(null);
  function loadScriptOnce(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src;
      s.onload = resolve;
      s.onerror = function () { s.remove(); reject(new Error("Could not load " + src)); };
      document.head.appendChild(s);
    });
  }
  function loadScript(src) {
    if (!scriptLoads[src]) {
      scriptLoads[src] = (async function () {
        var lastErr;
        for (var i = 0; i < 3; i++) {
          try { return await loadScriptOnce(i ? src + (src.indexOf("?") < 0 ? "?" : "&") + "retry=" + i : src); }
          catch (e) { lastErr = e; await wait(700 * (i + 1)); }
        }
        throw lastErr;
      })().catch(function (e) { delete scriptLoads[src]; throw e; });
    }
    return scriptLoads[src];
  }

  /* Video sites (YouTube) through the proxy: the player is told it can't play
   * above a modest size, so it picks a stream Lunar's thread can decrypt
   * without freezing (page-safety.js, section 3). Runs as each proxied page
   * starts, before its own scripts. */
  var videoCapPlugin = null;
  function makeVideoCapPlugin() {
    var api = window.$scramjetController;
    var PSx = window.SelenePageSafety;
    if (!api || typeof api.ManagedPlugin !== "function" || !PSx) return null;
    var cap = PSx.videoCap(navigator.hardwareConcurrency);
    function capWindow(w) {
      try {
        if (!w || w.__seleneVideoCap) return;
        w.__seleneVideoCap = true;
        ["MediaSource", "ManagedMediaSource", "WebKitMediaSource"].forEach(function (name) {
          var MS = w[name];
          if (!MS || typeof MS.isTypeSupported !== "function") return;
          var orig = MS.isTypeSupported;
          Object.defineProperty(MS, "isTypeSupported", {
            configurable: true, writable: true,
            value: function isTypeSupported(type) { return PSx.videoTypeAllowed(type, cap) ? orig.call(this, type) : false; }
          });
        });
        var mc = w.navigator && w.navigator.mediaCapabilities;
        if (mc && typeof mc.decodingInfo === "function") {
          var origInfo = mc.decodingInfo;
          mc.decodingInfo = function decodingInfo(config) {
            if (!PSx.videoConfigAllowed(config, cap)) return w.Promise.resolve({ supported: false, smooth: false, powerEfficient: false, configuration: config });
            return origInfo.call(this, config);
          };
        }
      } catch (e) {}
    }
    try {
      return class VideoCap extends api.ManagedPlugin {
        constructor() { super("selene-video-cap", []); }
        install(frame) {
          super.install(frame);
          this.tap(frame.hooks.init.post, function (context) {
            var host = "";
            try { host = context.client.url.hostname; } catch (e) {}
            if (PSx.capsVideo(host)) capWindow(context.window);
          });
        }
      };
    } catch (e) { return null; }
  }

  /* Settings → "Block WebRTC". WebRTC connections don't go through the proxy:
   * the browser talks to the other side (and its STUN servers) directly, so a
   * site can learn the visitor's real address and the network sees where it
   * goes. With the setting on, proxied pages (and their frames) have no
   * RTCPeerConnection, as in a browser without WebRTC. Read as each page
   * starts, so it applies to the pages opened after it's changed. */
  var RTC_NAMES = ["RTCPeerConnection", "webkitRTCPeerConnection", "mozRTCPeerConnection"];
  function removeWebrtc(w) {
    RTC_NAMES.forEach(function (name) {
      try {
        if (!(name in w)) return;
        delete w[name];
        if (name in w) Object.defineProperty(w, name, { configurable: true, writable: true, value: undefined });
      } catch (e) {}
    });
  }
  var webrtcPlugin = null;
  function makeWebrtcPlugin() {
    var api = window.$scramjetController;
    if (!api || typeof api.ManagedPlugin !== "function") return null;
    try {
      return class BlockWebrtc extends api.ManagedPlugin {
        constructor() { super("selene-block-webrtc", []); }
        install(frame) {
          super.install(frame);
          this.tap(frame.hooks.init.post, function (context) {
            if (readSettings().blockWebrtc === true) removeWebrtc(context.window);
          });
        }
      };
    } catch (e) { return null; }
  }

  /* Every proxied page, on Chromium before 161: view transitions happen
   * without their animation, so Chromium's bug with them in a proxy frame
   * can't crash the tab (YouTube's watch page; page-safety.js, section 4). */
  var skipTransitionsPlugin = null;
  function makeSkipTransitionsPlugin() {
    var api = window.$scramjetController;
    var PSx = window.SelenePageSafety;
    if (!api || typeof api.ManagedPlugin !== "function" || !PSx || typeof PSx.skipViewTransitions !== "function") return null;
    // Chrome 161 and later fixed the crash: there, pages keep their transitions.
    if (typeof PSx.transitionsCrash === "function" && !PSx.transitionsCrash(navigator)) return null;
    try {
      return class SkipViewTransitions extends api.ManagedPlugin {
        constructor() { super("selene-skip-view-transitions", []); }
        install(frame) {
          super.install(frame);
          this.tap(frame.hooks.init.post, function (context) { PSx.skipViewTransitions(context.window); });
        }
      };
    } catch (e) { return null; }
  }

  /* Every proxied page: the pictures it gives the browser's media controls
   * (navigator.mediaSession) load through the proxy, not straight from the
   * site (page-safety.js, section 5). */
  var artworkPlugin = null;
  function makeArtworkPlugin() {
    var api = window.$scramjetController;
    var PSx = window.SelenePageSafety;
    if (!api || typeof api.ManagedPlugin !== "function" || !PSx || typeof PSx.proxyMediaArtwork !== "function") return null;
    try {
      return class MediaArtwork extends api.ManagedPlugin {
        constructor() { super("selene-media-artwork", []); }
        install(frame) {
          super.install(frame);
          this.tap(frame.hooks.init.post, function (context) {
            var client = context.client;
            if (!client || typeof client.rewriteUrl !== "function") return;
            PSx.proxyMediaArtwork(context.window,
              function (u) { return client.rewriteUrl(u); },
              function () { return client.url && client.url.href; });
          });
        }
      };
    } catch (e) { return null; }
  }

  function buildScramPlugins(onUrlChange) {
    var plugins = [];
    if (artworkPlugin === null) artworkPlugin = makeArtworkPlugin() || false;
    if (artworkPlugin) { try { plugins.push(new artworkPlugin()); } catch (e) {} }
    if (skipTransitionsPlugin === null) skipTransitionsPlugin = makeSkipTransitionsPlugin() || false;
    if (skipTransitionsPlugin) { try { plugins.push(new skipTransitionsPlugin()); } catch (e) {} }
    if (videoCapPlugin === null) videoCapPlugin = makeVideoCapPlugin() || false;
    if (videoCapPlugin) { try { plugins.push(new videoCapPlugin()); } catch (e) {} }
    if (webrtcPlugin === null) webrtcPlugin = makeWebrtcPlugin() || false;
    if (webrtcPlugin) { try { plugins.push(new webrtcPlugin()); } catch (e) {} }
    var utils = window.$scramjetUtils;
    if (utils) {
      if (typeof utils.HttpCachePlugin === "function") {
        plugins.push(new utils.HttpCachePlugin());
      }
      if (typeof onUrlChange === "function" && typeof utils.UrlWatcherPlugin === "function") {
        plugins.push(new utils.UrlWatcherPlugin(function (u) {
          if (u) onUrlChange(String(u));
        }));
      }
    }
    return plugins;
  }

  // Lazily load Scramjet v2 core + controller + utils only when Scramjet is selected.
  async function ensureScramjet(reg) {
    if (scramController) return scramController;
    if (!scramLoadPromise) {
      scramLoadPromise = (async function () {
        startStep("engine");
        if (!window.$scramjet) await loadScript(eng("/scram/scramjet.js"));
        if (!window.$scramjetController) await loadScript(eng("/scram-controller/controller.api.js"));
        if (!window.$scramjetUtils) {
          try { await loadScript(eng("/scram-utils/scramjet-utils.js")); } catch (e) {}
        }
        var api = window.$scramjetController;
        if (!api || typeof api.Controller !== "function") {
          throw new Error("Scramjet v2 controller failed to load.");
        }
        var sw = reg.active || navigator.serviceWorker.controller;
        if (!sw) throw new Error("Scramjet service worker is not active.");
        startStep("transport");
        var transport = await createScramTransport();
        startTransportEarly(transport);
        startStep("handshake");
        var controller = new api.Controller({
          serviceworker: sw,
          transport: transport,
          config: {
            prefix: SJ_PREFIX,
            scramjetPath: eng("/scram/scramjet.js"),
            injectPath: eng("/scram-controller/controller.inject.js"),
            wasmPath: eng("/scram/scramjet.wasm")
          }
        });
        followActiveWorker(controller, reg, sw);
        await controller.wait();
        defaultScramFrame = controller.createFrame(undefined, { plugins: buildScramPlugins() });
        // Keep the Scramjet v2 SW alive so it does not drop its in-memory route table while idle.
        if (!scramKeepalive) {
          scramKeepalive = setInterval(function () {
            try {
              var w = (activeReg && activeReg.active) || sw;
              if (w) w.postMessage({ $lunar$ping: 1 });
            } catch (e) {}
          }, 15000);
        }
        return controller;
      })().catch(function (e) { scramLoadPromise = null; throw e; });
    }
    scramController = await scramLoadPromise;
    return scramController;
  }

  /* Scramjet's controller keeps the worker it was created with and re-links to
   * that one when asked. After a new worker version takes over (every deploy:
   * skipWaiting + claim), that's the old, redundant worker: the new one never
   * learns the controller, and proxied pages end on "The Scramjet proxy worker
   * could not start" until the tab is reopened. So: always talk to the
   * registration's current worker, and re-link as soon as a new one activates. */
  function relink(controller) {
    try { if (controller && typeof controller.setupMessagePort === "function") controller.setupMessagePort(); } catch (e) {}
  }
  function followActiveWorker(controller, reg, first) {
    var fallback = first;
    try {
      Object.defineProperty(controller, "serviceWorkerController", {
        configurable: true,
        get: function () { return (reg && reg.active) || fallback; },
        set: function (v) { fallback = v; },
      });
    } catch (e) {}
    if (!reg || reg.$lunarFollow) return;
    reg.$lunarFollow = true;
    reg.addEventListener("updatefound", function () {
      var next = reg.installing;
      if (!next) return;
      next.addEventListener("statechange", function () {
        if (next.state === "activated") relink(scramController);
      });
    });
  }
  /* For the server's "starting" page (src/proxy.mjs): it asks this before any
   * error is shown. Wait for the worker to be active, then re-link. */
  window.LunarProxyRepair = async function () {
    try {
      if (!activeReg) return false;
      try { await waitForActive(activeReg); } catch (e) {}
      relink(scramController);
      await wait(250);
      return true;
    } catch (e) { return false; }
  };

  /* The server's "starting" page (src/proxy.mjs) reports here: sj_wait (the
   * worker wasn't ready yet = a slow start) and sj_fail (it never took over),
   * with the relay kind and, for a failure, the site's registrable domain. */
  window.LunarProxyStartIssue = function (type, href) {
    var relay = onWisp() ? relayKind() : undefined;
    if (type === "sj_wait") return stat("sj_wait", null, { relay: relay });
    if (type !== "sj_fail") return;
    var site = "";
    try {
      var i = String(href).indexOf(SJ_PREFIX);
      if (i >= 0) site = siteDomain(decodeScramUrl(String(href).slice(i + SJ_PREFIX.length).split(/[?#]/)[0]));
    } catch (e) {}
    stat("sj_fail", null, { relay: relay || "none", site: site });
  };

  /* Why a start or page failed, as one of the categories the owner's stats
   * know (src/stats.mjs FAIL_CATS). */
  function failCategory(e) {
    if (e && e.failCat) return e.failCat;
    // Scramjet's page errors all start "Internal Service Worker Error:": that's the wrapper, not the cause.
    var s = String((e && (e.message || e)) || "").replace(/^\s*Internal Service Worker Error:?\s*/i, "");
    if (/service ?worker|worker (could not|took too long)|not active|failed to install|blocks service workers|won't run the proxy/i.test(s)) return "sw";
    if (/tls|handshake|certificate|rustls|UnexpectedEof|epoxy/i.test(s)) return "tls";
    if (/timed? ?out|timeout/i.test(s)) return "timeout";
    if (/MuxTaskEnded|websocket|WsImpl|stream closed|connection (closed|reset|aborted)|ConnectionReset|BrokenPipe|\bclosed\b/i.test(s)) return "ws_closed";
    if (/Error\(Connect|ConnectionRefused|refused|HostUnreachable|NetworkUnreachable|unreachable|unavailable|Hyper client/i.test(s)) return "unreachable";
    if (/\b[45]\d\d\b|status/i.test(s)) return "http";
    return "other";
  }
  /* A site's registrable domain only ("www.youtube.com/watch…" → "youtube.com"),
   * the same rule as src/stats.mjs registrableDomain, which checks it again. */
  var TWO_PART = /^(co|org|ac|gov|me)\.uk$|^(com|net|org|edu|gov)\.au$|^(co|org)\.nz$|^(co|ne|or)\.jp$|^(co|or)\.kr$|^(com|net)\.br$|^com\.(mx|cn|tw|hk|tr|ar|sg|my|ph|vn|pk|ng|eg|sa|ua)$|^co\.(in|za|id|il|th)$|^net\.in$/;
  function siteDomain(u) {
    var h = "";
    try { h = new URL(String(u)).hostname.toLowerCase().replace(/\.$/, ""); } catch (e) { return ""; }
    if (/^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.indexOf(":") >= 0 || h.charAt(0) === "[") return "(ip)";
    if (/\.onion$/.test(h)) return "(onion)";
    var l = h.split(".");
    if (l.length < 2) return "";
    var n = l.length >= 3 && TWO_PART.test(l.slice(-2).join(".")) ? 3 : 2;
    return l.slice(-n).join(".");
  }
  /* A start or page failed (app.js): counted per relay and category, with the
   * failing site's registrable domain. Successful visits are never sent. */
  function reportFailure(err, url) {
    stat("proxy_fail", null, { relay: onWisp() ? relayKind() : "none", cat: failCategory(err), site: siteDomain(url) });
  }

  function getOrCreateScramFrame(iframeEl, onUrlChange) {
    if (!scramController) return null;
    var entry = scramFrames && scramFrames.get(iframeEl);
    if (entry) {
      entry.onUrlChange = onUrlChange || entry.onUrlChange;
      return entry.frame;
    }
    var holder = { onUrlChange: onUrlChange || null, frame: null };
    var frame = scramController.createFrame(iframeEl, {
      plugins: buildScramPlugins(function (u) {
        if (holder.onUrlChange) holder.onUrlChange(u);
      })
    });
    holder.frame = frame;
    if (scramFrames) scramFrames.set(iframeEl, holder);
    return frame;
  }

  var activeReg = null;

  function syncAdBlock(enabled) {
    // On unless the visitor has switched it off themselves (adBlockChosen; app.js).
    var st = readSettings();
    var flag = typeof enabled === "boolean" ? enabled : (st.adBlockChosen ? !!st.adBlock : true);
    // Saved where the proxy workers can always read it, even after the browser
    // stopped and restarted them (see /assets/js/sw-adblock.js).
    try {
      if (window.caches) caches.open("lunar-settings").then(function (c) { return c.put("/__lunar/adblock", new Response(flag ? "1" : "0")); }).catch(function () {});
    } catch (e) {}
    try {
      if (activeReg && activeReg.active) {
        activeReg.active.postMessage({ type: "lunar:adblock", enabled: flag });
      }
      if (navigator.serviceWorker && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: "lunar:adblock", enabled: flag });
      }
    } catch (e) {}
  }

  /* Visitors who used Ultraviolet before still have its service worker
   * (scope /service/). Remove it: it would keep answering old /service/ links
   * with code that's no longer served. */
  function removeOldUvWorkers() {
    try {
      if (!navigator.serviceWorker || !navigator.serviceWorker.getRegistrations) return;
      navigator.serviceWorker.getRegistrations().then(function (regs) {
        regs.forEach(function (r) { if (/\/service\/$/.test(r.scope)) r.unregister(); });
      }).catch(function () {});
    } catch (e) {}
  }

  /* Start timing (docs/proxy-architecture.md, Phase 0): how long each step of
   * starting the proxy takes, and which step a failed start stopped at. Sent
   * anonymously with the setup (stats.js "start" report; no URL). */
  var startRun = null;
  var SLOW_START_MS = 8000;
  var startFailed = {};
  function startStep(name) {
    if (!startRun) return;
    var now = performance.now();
    if (startRun.step) startRun.steps[startRun.step] = Math.round(now - startRun.at);
    startRun.step = name;
    startRun.at = now;
  }
  function startDone(ok, err) {
    if (!startRun) return;
    var run = startRun;
    startRun = null;
    var now = performance.now();
    if (run.step) run.steps[run.step] = Math.round(now - run.at);
    var step = ok ? "ok" : (err && (err.swBlocked || (err.openTab && /service workers/i.test(err.message || "")))) ? "blocked" : (run.step || "pass");
    // A failed start is reported once per page and step: a warm start that
    // failed (app.js) and the click that retries it are one visitor's failure.
    if (!ok) { if (startFailed[step]) return; startFailed[step] = 1; }
    // A start that worked but took 8 s or more counts as slow for its relay.
    if (ok && now - run.t0 >= SLOW_START_MS && onWisp()) stat("proxy_slow", null, { relay: relayKind() });
    try {
      if (window.LunarStats && window.LunarStats.report) window.LunarStats.report("start", { ms: Math.round(now - run.t0), step: step, steps: run.steps });
    } catch (e) {}
  }

  async function initEngine() {
    // When the server requires a relay pass (RELAY_PASS_REQUIRED=1), give the
    // background check (relay-pass.js) up to 5 s before connecting to a relay.
    // needed() also waits while it doesn't know yet whether a pass is needed:
    // a click right after the page loads used to skip the wait (required was
    // still false), so /wisp/ got no cookie (401).
    startStep("pass");
    try {
      if (window.LunarPass) {
        if (typeof window.LunarPass.needed === "function") await window.LunarPass.needed(5000);
        else if (window.LunarPass.required && !window.LunarPass.valid) await window.LunarPass.ready(5000);
      }
    } catch (e) {}
    startStep("register");
    activeReg = await registerSW("/scram-sw.js", SJ_PREFIX);
    await ensureScramjet(activeReg);
  }

  async function init() {
    removeOldUvWorkers();
    startRun = { t0: performance.now(), at: performance.now(), step: "", steps: {} };
    try {
      await initEngine();
    } catch (e) {
      startDone(false, e);
      reportError("start", "scramjet failed to start: " + (e && e.reportMsg ? e.reportMsg : errText(e)));
      throw e;
    }
    startDone(true);
    syncAdBlock();
    return activeTransport;
  }

  // A tab left open a long time can lose its proxy worker (the browser stops
  // idle service workers, or a new version replaced it). Check before reusing.
  function workerGone() {
    return !!(activeReg && !activeReg.active && !activeReg.installing && !activeReg.waiting);
  }
  /* A start failed because a file came back wrong (a web page instead of a
   * script: "Failed to fetch dynamically imported module", a 404 service
   * worker, "<!doctype" is not valid JSON…). Ask again, fresh, for a proxy file
   * and /version.json, and work out why (proxy-recovery.js classifyStart):
   * a blip (start again), a release since this page loaded or something in
   * front of Lunar (reload the page once), or a web filter (say so). */
  var RELOAD_KEY = "lunar:start-reload";
  function fetchFresh(url, ms) {
    var ctl = typeof AbortController === "function" ? new AbortController() : null;
    var t = setTimeout(function () { try { ctl && ctl.abort(); } catch (e) {} }, ms);
    var sep = url.indexOf("?") < 0 ? "?" : "&";
    return fetch(url + sep + "fresh=" + Date.now(), { cache: "no-store", credentials: "same-origin", redirect: "manual", signal: ctl ? ctl.signal : undefined })
      .finally(function () { clearTimeout(t); });
  }
  async function probeFiles() {
    var out = { file: null, version: null, page: { engine: window.LUNAR_ENGINE || "", version: window.LUNAR_VERSION || "" } };
    try {
      var r = await fetchFresh(eng("/scram/scramjet.js"), 6000);
      var ct = (r.headers && r.headers.get("content-type")) || "";
      out.file = { ok: r.ok, js: /javascript|ecmascript/i.test(ct), offsite: r.type === "opaqueredirect" };
    } catch (e) {}
    try {
      var v = await fetchFresh("/version.json", 5000);
      if (v.ok && /json/i.test((v.headers && v.headers.get("content-type")) || "")) {
        var j = await v.json();
        if (j && typeof j === "object" && (j.version || j.engine)) out.version = { version: String(j.version || ""), engine: String(j.engine || "") };
      }
    } catch (e) {}
    return out;
  }
  var interactiveStart = false;
  /* Returns { kind, action, message }; action "reload" has already started the reload. */
  async function diagnoseFiles() {
    var kind = R.classifyStart(await probeFiles());
    var last = 0;
    try { last = Number(sessionStorage.getItem(RELOAD_KEY)) || 0; } catch (e) {}
    var action = R.startAction(kind, last, Date.now());
    if (action === "reload" && !interactiveStart) action = "wait"; // not on a background warm-up: on the next click
    reportError("start", "files came back wrong: " + kind + " → " + action);
    if (action === "reload") {
      try { sessionStorage.setItem(RELOAD_KEY, String(Date.now())); } catch (e) {}
      setTimeout(function () { location.reload(); }, 900);
    }
    return { kind: kind, action: action, message: brandText(R.MESSAGES[kind] || R.MESSAGES.blocked) };
  }
  function ensureReady(opts) {
    if (opts && opts.interactive) interactiveStart = true;
    if (readyPromise && workerGone()) readyPromise = null;
    if (!readyPromise) {
      readyPromise = init().catch(async function (e) {
        if (!e || e.openTab || e.tor || e.explain) { readyPromise = null; throw e; }
        if (R && R.looksLikeWrongFile(e)) {
          var d = await diagnoseFiles();
          if (d.action === "reload" || d.action === "explain" || d.action === "wait") {
            readyPromise = null;
            var why = new Error(d.action === "reload" ? brandText("Reloading Lunar to fix the proxy…") : d.message);
            why.explain = d.action !== "wait";
            why.reloading = d.action === "reload";
            why.startKind = d.kind;
            throw why;
          }
        }
        // One more full try after a short pause (e.g. the server was restarting);
        // the engine files are fetched again with fresh URLs (importRetry/loadScript).
        await wait(2000);
        try { return await init(); } catch (e2) { readyPromise = null; throw e2; }
      });
    }
    return readyPromise;
  }

  function encodeScramUrl(url, frame) {
    var f = frame || defaultScramFrame;
    if (f && window.$scramjet && typeof window.$scramjet.rewriteUrl === "function") {
      var base = new URL(location.href);
      return window.$scramjet.rewriteUrl(url, f.context, { origin: base, base: base });
    }
    return SJ_PREFIX + encodeURIComponent(url);
  }

  function decodeScramUrl(encoded) {
    if (!encoded) return "";
    var s = String(encoded);
    // Strip optional <controllerId>/<frameId>/ segments from /scramjet/<ctrl>/<frame>/<url>
    if (!/^https?(%3A|:)/i.test(s)) {
      var parts = s.split("/");
      if (parts.length >= 3) s = parts.slice(2).join("/");
    }
    try { return decodeURIComponent(s); } catch (e) { return s; }
  }

  /* ---------------- warm-up while the homepage is idle ----------------
   * (docs/proxy-warmup.md) The first site a student opens used to wait for
   * the proxy's worker to install and ~1.3 MB of engine files to download.
   * After the homepage has loaded, settled (IDLE_WARM_DELAY_MS) and the
   * browser is idle, those two happen ahead of time:
   *   1. the proxy's service worker is registered (it runs in its own thread
   *      and only controls /scramjet/, so Selene's own pages are untouched);
   *   2. the engine files are downloaded into the browser's cache, one at a
   *      time at low priority. Their URLs are versioned and kept for a year,
   *      so this happens once per release.
   * Nothing is run or compiled and no relay is contacted, so a visitor who
   * only plays games pays one download and almost no CPU. A visitor who
   * opened a site through the proxy in the last week also gets the full
   * start (engine, relay, transport), as reaching for Launch does (app.js).
   * Not with save-data or a 2G connection, not in the proxy-origin viewer or
   * when the proxy runs there (proxy-remote.js), and not on a hidden page. */
  var IDLE_WARM_DELAY_MS = 2000, IDLE_WARM_WAIT_MS = 4000;
  var USED_KEY = "selene:proxy-used";
  var USED_RECENT_MS = 7 * 24 * 3600 * 1000;
  var idleWarm = { state: "", files: 0, ms: 0 };
  var api = null; // window.LunarProxy as this file made it
  // The same feature checks Epoxy's patched build makes before taking its
  // SIMD wasm (wasm-feature-detect's probes).
  function wasmSimd() {
    try {
      return WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 5, 1, 96, 0, 1, 123, 3, 2, 1, 0, 10, 10, 1, 8, 0, 65, 0, 253, 15, 253, 98, 11])) &&
        WebAssembly.validate(new Uint8Array([0, 97, 115, 109, 1, 0, 0, 0, 1, 4, 1, 96, 0, 0, 3, 2, 1, 0, 5, 3, 1, 0, 1, 10, 14, 1, 12, 0, 65, 0, 65, 0, 65, 0, 252, 10, 0, 0, 11]));
    } catch (e) { return false; }
  }
  /* The files a start downloads, most needed first: what ensureScramjet
   * loads, what each proxied page loads (controller.inject.js, the rewriter's
   * wasm) and the transport this visitor's settings pick. */
  function engineFiles() {
    var files = [eng("/scram/scramjet.js"), eng("/scram-controller/controller.api.js"), eng("/scram-utils/scramjet-utils.js"),
      eng("/scram-controller/controller.inject.js"), eng("/scram/scramjet.wasm")];
    var pref = readSettings().transport || "auto";
    if (pref === "bare" && !torMode()) return files.concat(eng("/scram-bare/index.mjs"));
    var kind = torMode() ? "epoxy" : wispKindFor(pref);
    if (kind === "libcurl") return files.concat(eng("/scram-libcurl/index.mjs"));
    if (window.LUNAR_EPOXY === "patched") {
      return files.concat(eng("/scram-epoxy-patched/index.mjs"), eng("/scram-epoxy-patched/" + (wasmSimd() ? "epoxy-simd.wasm" : "epoxy.wasm")));
    }
    return files.concat(eng("/scram-epoxy/index.mjs")); // the stock build has its wasm inside
  }
  function usedRecently() {
    try { var t = Number(localStorage.getItem(USED_KEY)) || 0; return t > 0 && Date.now() - t < USED_RECENT_MS; } catch (e) { return false; }
  }
  var usedNoted = false;
  function noteUsed() {
    if (usedNoted) return;
    usedNoted = true;
    try { localStorage.setItem(USED_KEY, String(Date.now())); } catch (e) {}
  }
  function warmSkipReason() {
    if (window.LUNAR_NO_IDLE_WARM) return "off";
    if (window.LunarProxy !== api) return "remote"; // the proxy runs on its own origin (proxy-remote.js)
    if (!document.getElementById("launch-form")) return "not home"; // the viewer and other pages
    if (!("serviceWorker" in navigator) || !/^https?:$/.test(location.protocol)) return "no worker";
    try {
      var c = navigator.connection;
      if (c && (c.saveData || /(^|-)2g$/.test(c.effectiveType || ""))) return "save data";
    } catch (e) {}
    if (readyPromise) return "started"; // already started (a click or reaching for Launch)
    return "";
  }
  function idle(ms) {
    return new Promise(function (resolve) {
      if (typeof requestIdleCallback === "function") requestIdleCallback(function () { resolve(); }, { timeout: ms });
      else setTimeout(resolve, 200);
    });
  }
  // One file into the HTTP cache, its body read and dropped.
  async function prefetchFile(url) {
    var r = await fetch(url, { credentials: "same-origin", priority: "low" });
    if (!r.ok || !r.body) return false;
    var rd = r.body.getReader();
    for (;;) { var x = await rd.read(); if (x.done) break; }
    return true;
  }
  async function warmWhileIdle() {
    var why = warmSkipReason();
    if (why) { idleWarm.state = "skipped: " + why; return; }
    var t0 = performance.now();
    idleWarm.state = "worker";
    try { await navigator.serviceWorker.register("/scram-sw.js", { scope: SJ_PREFIX }); } catch (e) { idleWarm.state = "skipped: worker refused"; return; }
    idleWarm.state = "files";
    var files = engineFiles();
    for (var i = 0; i < files.length; i++) {
      if (document.hidden || readyPromise) break; // hidden, or a start is fetching them itself
      try { if (await prefetchFile(files[i])) idleWarm.files++; } catch (e) {}
    }
    idleWarm.ms = Math.round(performance.now() - t0);
    if (usedRecently() && !readyPromise && !document.hidden) {
      idleWarm.state = "starting";
      await idle(IDLE_WARM_WAIT_MS);
      try { await ensureReady(); idleWarm.state = "ready"; } catch (e) { idleWarm.state = "start failed"; }
    } else idleWarm.state = "files ready";
    idleWarm.ms = Math.round(performance.now() - t0);
  }
  /* IDLE_WARM_DELAY_MS after load, then the browser's next idle moment, or
   * IDLE_WARM_WAIT_MS at most: a slow Chromebook animating the homepage may
   * never look idle, and these downloads are cheap for it. A homepage opened
   * in a background tab waits until it is shown. */
  function scheduleIdleWarm() {
    var go = function () {
      if (document.hidden) {
        document.addEventListener("visibilitychange", function shown() {
          if (document.hidden) return;
          document.removeEventListener("visibilitychange", shown);
          go();
        });
        return;
      }
      setTimeout(function () {
        idle(IDLE_WARM_WAIT_MS).then(function () { warmWhileIdle().catch(function () {}); });
      }, IDLE_WARM_DELAY_MS);
    };
    if (document.readyState === "complete") go();
    else window.addEventListener("load", go, { once: true });
  }

  window.LunarProxy = api = {
    get relay() { return onWisp() ? relayName() : null; },
    get tor() { return torMode(); },
    validCustomRelay: validCustomRelay,
    // Can .onion addresses be opened? (Tor for everything, or for .onion only.)
    get onion() { return torMode() || onionMode(); },
    ensureReady: ensureReady,
    // A proxied page said a file came back as a web page ("<!doctype"… not valid JSON): see diagnoseFiles.
    diagnoseFiles: function (opts) {
      if (!R) return Promise.resolve({ kind: "", action: "", message: "" });
      if (opts && opts.interactive) interactiveStart = true;
      return diagnoseFiles();
    },
    reconfigure: pickAndSetTransport,
    failover: failover,
    switchWorked: switchWorked,
    beginStart: beginStart,
    reportFailure: reportFailure,
    failCategory: failCategory,
    siteDomain: siteDomain,
    // For Settings: { lunar: up?, nodesUp, publicUp, publicTotal } from the health check, or null.
    health: function () {
      return healthReady(2500).then(function () {
        if (!relayHealth) return null;
        var pub = allPublicUrls();
        var nodes = nodeUrlList();
        return {
          lunar: !healthDown(OWN_WISP),
          nodesUp: nodes.filter(function (u) { return !healthDown(u); }).length,
          nodesTotal: nodes.length,
          publicUp: pub.filter(function (u) { return !healthDown(u); }).length,
          publicTotal: pub.length,
        };
      });
    },
    _softStrike: softStrike, // tests
    setAdBlock: syncAdBlock,
    encode: function (url) { return encodeScramUrl(url); },
    decode: function (encoded) { return decodeScramUrl(encoded); },
    navigateFrame: function (iframeEl, url, onUrlChange) {
      var frame = getOrCreateScramFrame(iframeEl, onUrlChange);
      if (!frame) throw new Error("The proxy isn't ready yet.");
      frame.go(url);
      noteUsed();
      return encodeScramUrl(url, frame);
    },
    // The idle warm-up's progress (tests, test/manual/proxy-warmup-bench.mjs):
    // { state, files, ms }.
    get idleWarm() { return { state: idleWarm.state, files: idleWarm.files, ms: idleWarm.ms }; },
    engineFiles: engineFiles,
    get prefix() { return SJ_PREFIX; },
    get engine() { return activeEngine; },
    get transport() { return activeTransport === "epoxy" && socketsVia === "libcurl" ? "split" : activeTransport; },
    // "patched" only while the patched Epoxy is the one in use (stats.js).
    get epoxyBuild() { return activeTransport === "epoxy" && epoxyBuild === "patched" ? "patched" : "stock"; },
    // Kind of relay in use for stats/reports ("lunar", a public relay id, "custom", "tor") — never a custom URL.
    get relayKind() { return onWisp() ? relayKind() : "none"; },
    wispUrl: wispUrl,
    bareUrl: bareUrl
  };
  scheduleIdleWarm();
})();
