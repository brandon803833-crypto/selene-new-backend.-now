/* Selene — proxy recovery rules: when to retry a request, when to leave a
 * relay, and what a failed start means. Pure functions on plain data, used by
 * proxy.js and app.js and tested without a browser (test/proxy-recovery.mjs).
 * Window.LunarProxyRecovery (also module.exports under Node).
 *
 * Why (the live error reports, Dec 2026):
 *  - "Hyper client … Connect … tls handshake eof" failed about 1 page in 10 on
 *    EVERY relay, Lunar's own included, mostly on slow Chromebooks. It is not
 *    one bad relay, so switching relays doesn't fix it: retrying the request
 *    once does (no byte of the request reached the site yet).
 *  - The automatic fallback flipped back and forth (lunar ↔ freewisp…), because
 *    each single error switched at once and nothing stopped it from going back.
 *    Now: a relay must fail twice before it is left, a relay just left cools
 *    down (doubling each time), and a fresh switch stays put for a minute.
 *  - Start failures where a Selene file came back as a web page ("<!doctype"
 *    is not valid JSON, failed module imports, a 404 service worker): see
 *    classifyStart().
 */
(function (root) {
  "use strict";

  function msgOf(e) { return String((e && (e.message || e)) || ""); }

  /* ---------------- 1. one request ---------------- */

  // Failed before the request reached the site: always safe to send again.
  var CONNECT_PHASE = /Error\(Connect|tls handshake|WebSocketConnectFailed|websocket did not open|ConnectionRefused/i;
  // The connection dropped before any answer: safe again for GET/HEAD only.
  var EARLY_CLOSE = /IncompleteMessage|connection closed before message completed|UnexpectedEof|ConnectionReset|connection reset|BrokenPipe/i;
  function replayableBody(b) {
    if (b == null || typeof b === "string") return true;
    if (typeof ArrayBuffer !== "undefined" && (b instanceof ArrayBuffer || ArrayBuffer.isView(b))) return true;
    if (typeof Blob !== "undefined" && b instanceof Blob) return true;
    if (typeof URLSearchParams !== "undefined" && b instanceof URLSearchParams) return true;
    return false; // a stream (an upload) can only be read once
  }
  /* Send a failed request again on the same relay? attempt = retries so far.
   * A connect-phase failure gets two more tries: on live these come in short
   * bursts (Lunar's relay leaves through WARP, whose local proxy drops dials
   * under load), so one quick retry often hit the same burst. An early close
   * gets one (the site may have seen the request). */
  var CONNECT_TRIES = 2, CLOSE_TRIES = 1;
  function shouldRetryRequest(err, method, body, attempt, signal) {
    attempt = attempt || 0;
    if (attempt >= CONNECT_TRIES) return false;
    if (signal && signal.aborted) return false;
    var s = msgOf(err);
    if (!s || /abort/i.test(s) || (err && err.name === "AbortError")) return false;
    if (!replayableBody(body)) return false;
    if (CONNECT_PHASE.test(s)) return true;
    if (attempt >= CLOSE_TRIES) return false;
    var m = String(method || "GET").toUpperCase();
    return (m === "GET" || m === "HEAD" || m === "OPTIONS") && EARLY_CLOSE.test(s);
  }
  /* A short, jittered pause before a retry (slow devices get a bit longer):
   * 200–500 ms first, then 800–1300 ms, to get past a burst. */
  function retryDelay(slowDevice, rand, attempt) {
    var r = typeof rand === "number" ? rand : Math.random();
    var base = (slowDevice ? 400 : 200) + (attempt ? 600 : 0);
    return Math.round(base + r * (attempt ? 500 : 300));
  }

  /* ---------------- 2. leaving a relay (hysteresis + backoff) ----------------
   * state (kept by proxy.js in sessionStorage, so it sticks for the tab):
   *   { r: { <url>: { f: [fail times], left: n, cool: until, ok: last ok } }, sw: last switch time } */
  var FAIL_WINDOW = 5 * 60 * 1000;   // fails counted over this long
  var WS_WINDOW = 2 * 60 * 1000;     // dead sockets counted over this long
  var DWELL_MS = 60 * 1000;          // after a switch, stay at least this long (unless the relay is gone)
  var COOL_OWN = [2 * 60 * 1000, 20 * 60 * 1000];      // Lunar's own relays: 2 min, doubling, at most 20
  var COOL_PUBLIC = [10 * 60 * 1000, 2 * 60 * 60 * 1000]; // public ones: 10 min, doubling, at most 2 h

  function fresh() { return { r: {}, sw: 0 }; }
  function valid(state) { return state && typeof state === "object" && state.r && typeof state.r === "object" ? state : fresh(); }
  function entry(state, url) {
    var e = state.r[url];
    if (!e || typeof e !== "object") e = state.r[url] = { f: [], left: 0, cool: 0, ok: 0 };
    if (!Array.isArray(e.f)) e.f = [];
    return e;
  }
  function prune(state, now) {
    for (var u in state.r) {
      var e = state.r[u];
      e.f = (e.f || []).filter(function (t) { return now - t < 30 * 60 * 1000; }).slice(-20);
    }
    return state;
  }
  function noteOk(state, url, now) { state = valid(state); entry(state, url).ok = now; return state; }
  function noteFail(state, url, now) { state = valid(state); entry(state, url).f.push(now); return prune(state, now); }
  function failsWithin(state, url, ms, now) {
    var e = valid(state).r[url];
    return e ? e.f.filter(function (t) { return now - t < ms; }).length : 0;
  }
  /* What to do after a relay problem (the problem is already noted with noteFail):
   *   "switch"     move to the next relay
   *   "reconnect"  open a fresh connection to the SAME relay (dead socket, relay still answers)
   *   "stay"       keep the relay; the page shows its error card (retry / try another relay)
   * p: { url, cat: "ws_closed" | "timeout" | "failed pages", reachable, manual, now } */
  function decide(state, p) {
    state = valid(state);
    var now = p.now;
    if (p.manual) return "switch";
    if (p.cat === "timeout") return "switch"; // never answered anything
    if (p.cat === "ws_closed") {
      if (p.reachable === false) return "switch";
      return failsWithin(state, p.url, WS_WINDOW, now) >= 2 ? "switch" : "reconnect";
    }
    if (state.sw && now - state.sw < DWELL_MS) return "stay";
    return failsWithin(state, p.url, FAIL_WINDOW, now) >= 2 ? "switch" : "stay";
  }
  /* The relay was left: it cools down (twice as long each time this tab leaves it). */
  function noteLeft(state, url, own, now) {
    state = valid(state);
    var e = entry(state, url);
    e.left = (e.left || 0) + 1;
    var c = own ? COOL_OWN : COOL_PUBLIC;
    e.cool = now + Math.min(c[0] * Math.pow(2, e.left - 1), c[1]);
    e.f = [];
    state.sw = now;
    return state;
  }
  function cooling(state, url, now) { var e = valid(state).r[url]; return !!(e && e.cool > now); }
  /* Fallback order: own relays, then public ones (as given), then the ones
   * cooling down (soonest back first). A relay is never dropped entirely, so a
   * tab with every relay cooling still has somewhere to go. */
  function order(state, own, pub, now) {
    state = valid(state);
    var warm = [], cold = [];
    own.concat(pub).forEach(function (u) { (cooling(state, u, now) ? cold : warm).push(u); });
    cold.sort(function (a, b) { return state.r[a].cool - state.r[b].cool; });
    return warm.concat(cold);
  }
  /* Two or more public relays failed in this tab in the last 30 minutes: Auto
   * stays on Lunar's own relay for the rest of the tab's session. */
  function preferOwn(state, publicUrls, now) {
    state = valid(state);
    var bad = 0;
    (publicUrls || []).forEach(function (u) {
      var e = state.r[u];
      if (e && (e.cool > now || e.f.some(function (t) { return now - t < 30 * 60 * 1000; }))) bad++;
    });
    return bad >= 2;
  }

  /* ---------------- 3. a failed start ----------------
   * Files that came back as something else (a web page instead of a script). */
  var WRONG_FILE = /dynamically imported module|Importing a module script failed|bad HTTP response code|controller failed to load|Could not load \/|not valid JSON|Unexpected token '<'|Script .* load failed|\bLoad failed\b|MIME type|Failed to fetch/i;
  function looksLikeWrongFile(err) { return WRONG_FILE.test(msgOf(err)); }
  /* probe: what fetching a proxy file and /version.json just now gave
   *   { file: { ok, js, offsite } | null (network error), version: { version, engine } | null,
   *     page: { version, engine } (what this page was built with) }
   * Returns:
   *   "ok"      the file is fine now: it was a blip, start again
   *   "stale"   Selene was updated since this page loaded: reload the page
   *   "filter"  a web filter sent the file somewhere else (its block page)
   *   "blocked" something in front of Selene answered with a web page instead
   *             (a filter, or a site check that wants the page reloaded)
   *   "offline" nothing answered */
  function classifyStart(probe) {
    probe = probe || {};
    var f = probe.file, v = probe.version, pg = probe.page || {};
    var stale = !!(v && ((v.engine && pg.engine && v.engine !== pg.engine) || (v.version && pg.version && v.version !== pg.version)));
    if (f && f.offsite) return "filter";
    if (stale) return "stale";
    if (f && f.ok && f.js) return "ok";
    if (!f && !v) return "offline";
    if (v) return "ok"; // Selene itself answers; the file was a blip (retry fetches it fresh)
    return "blocked";
  }
  /* What to do about it. lastReload: when this tab last reloaded for this (ms, or 0). */
  function startAction(kind, lastReload, now) {
    var recent = lastReload && now - lastReload < 5 * 60 * 1000;
    if (kind === "ok" || kind === "offline") return "retry";
    if (kind === "stale" || kind === "blocked") return recent ? "explain" : "reload";
    return "explain";
  }
  // What the visitor reads ("Lunar" becomes the site's name: brandText).
  var MESSAGES = {
    filter: "A web filter on this network is blocking the files the proxy needs, so websites can't open here. Games and chat still work. Try again later, or on another network.",
    blocked: "Something on this network answered instead of Lunar, so the proxy couldn't start. Reload the page; if it keeps happening, a web filter is probably blocking it here. Games and chat still work.",
    stale: "Lunar was just updated. Reload the page to finish the update.",
    offline: "Lunar couldn't be reached. Check your connection and try again.",
  };

  /* The browser won't run service workers here: the best thing to suggest. */
  function blockedAdvice(ctx) {
    ctx = ctx || {};
    if (ctx.frame) return "This window can't run the proxy (it's inside another page). Open Lunar in its own tab.";
    if (ctx.ios) return "Safari isn't letting Lunar run its proxy here (Lockdown Mode, Private Browsing or a content blocker can do that). Turn those off for this site or use a normal Safari tab. Games and chat still work.";
    if (ctx.firefox) return "Firefox doesn't run the proxy in private windows. Open Lunar in a normal window, or use Chrome or Edge. Games and chat still work.";
    if (ctx.insecure) return "The proxy only runs on a secure (https://) page. Open Lunar from its normal address.";
    return "This browser has service workers turned off (often a school or browser setting), so websites can't open through the proxy here. Games and chat still work; for websites, try another browser or device.";
  }

  var api = {
    shouldRetryRequest: shouldRetryRequest, retryDelay: retryDelay, replayableBody: replayableBody,
    noteOk: noteOk, noteFail: noteFail, noteLeft: noteLeft, decide: decide, cooling: cooling, order: order, preferOwn: preferOwn, failsWithin: failsWithin, fresh: fresh,
    looksLikeWrongFile: looksLikeWrongFile, classifyStart: classifyStart, startAction: startAction, MESSAGES: MESSAGES, blockedAdvice: blockedAdvice,
    DWELL_MS: DWELL_MS, COOL_OWN: COOL_OWN, COOL_PUBLIC: COOL_PUBLIC,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.LunarProxyRecovery = api;
})(typeof self !== "undefined" ? self : this);
