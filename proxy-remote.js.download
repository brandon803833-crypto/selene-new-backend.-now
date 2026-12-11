/* Selene — the proxy on its own origin, seen from the main page
 * (security review P1; src/proxy-origin.mjs, docs/proxy-origin.md).
 *
 * With window.LUNAR_PROXY_ORIGIN set (brand-config.js on the server,
 * backend-config.js on the mirrors), each proxy tab is a frame of
 * <proxy origin>/viewer.html (viewer.js), which runs Scramjet there. This
 * file replaces window.LunarProxy with one that has the same API, so app.js
 * and games.js don't change much: encode(url) is the viewer's address,
 * navigateFrame() tells a viewer where to go, and what the viewer reports
 * (address, title, icon, load, errors, keys) arrives on the frame element
 * as a "selene:viewer" event.
 *
 * Unset (the default), or the proxy origin doesn't answer (a school filter
 * that blocks the new subdomain, DNS not ready): the proxy runs on this
 * origin exactly as before (proxy.js), remembered for 30 minutes.
 *
 * Messages are only taken from frames this page made or that show the
 * viewer, and only from the proxy origin; they only ever go to the proxy
 * origin. The viewer never gets anything of the account.
 */
(function () {
  "use strict";
  var local = window.LunarProxy;
  if (!local) return;
  var PO = "";
  try {
    var u = new URL(String(window.LUNAR_PROXY_ORIGIN || ""));
    if ((u.protocol === "https:" || (u.protocol === "http:" && location.protocol === "http:")) && u.origin !== location.origin) PO = u.origin;
  } catch (e) {}
  // A mirror the viewer doesn't let in (one on someone else's domain): stay here.
  var parents = window.LUNAR_PROXY_PARENTS;
  if (Array.isArray(parents) && parents.indexOf(location.origin) < 0) PO = "";
  if (!PO) return;

  var VIEWER = PO + "/viewer.html";
  var DOWN_KEY = "selene:proxy-origin-down";
  var DOWN_MS = 30 * 60 * 1000;
  var SLOW = (navigator.hardwareConcurrency || 8) <= 4;
  var HELLO_MS = Number(window.SELENE_VIEWER_HELLO_MS) || (SLOW ? 12000 : 8000);
  var mode = down() ? "local" : "remote";
  var state = { transport: "none", relay: null, relayKind: "none", epoxyBuild: "stock" };
  var entries = []; // { el, onUrl, ready, url, timer }
  var probeEl = null, probePromise = null, probeResolve = null;
  var asks = {}, askId = 1;

  function down() {
    try { var t = Number(sessionStorage.getItem(DOWN_KEY)) || 0; return !!t && Date.now() - t < DOWN_MS; } catch (e) { return false; }
  }
  function markDown(why) {
    if (mode === "local") return;
    mode = "local";
    try { sessionStorage.setItem(DOWN_KEY, String(Date.now())); } catch (e) {}
    try { if (window.LunarStats) window.LunarStats.event("proxy_origin_down", null, { cat: why }); } catch (e) {}
  }

  function readJson(k) { try { return JSON.parse(localStorage.getItem(k) || "{}") || {}; } catch (e) { return {}; } }
  /* Only what the proxy needs: relays, Tor, ad block, the panic key. */
  function viewerSettings() {
    var s = readJson("lunar:settings"), out = {};
    ["relay", "customRelay", "tor", "adBlock", "adBlockChosen", "relayAutoSwitch", "panicKey", "transport", "blockWebrtc"].forEach(function (k) {
      if (typeof s[k] === "boolean" || typeof s[k] === "string") out[k] = s[k];
    });
    return out;
  }
  function post(entryOrEl, msg) {
    var el = entryOrEl && (entryOrEl.el || entryOrEl);
    msg.selene = "host";
    try { if (el && el.contentWindow) el.contentWindow.postMessage(msg, PO); } catch (e) {}
  }
  function live() { return entries.filter(function (e) { return e.el.isConnected && e.ready; }); }
  function broadcast(msg) { live().forEach(function (e) { post(e, JSON.parse(JSON.stringify(msg))); }); }
  function activeEntry() {
    var f = document.getElementById("frame");
    var e = f && entryFor(f);
    if (e && e.ready) return e;
    var all = live();
    return all[all.length - 1] || null;
  }
  function entryFor(el) {
    for (var i = 0; i < entries.length; i++) if (entries[i].el === el) return entries[i];
    return null;
  }
  function ensureEntry(el) {
    var e = entryFor(el);
    if (!e) { e = { el: el, onUrl: null, ready: false, url: "", timer: 0 }; entries.push(e); }
    entries = entries.filter(function (x) { return x === e || x.el.isConnected; });
    return e;
  }
  /* The frame a message came from: one this page made, or any frame showing
   * the viewer (games.js sets src = encode(url) itself). */
  function entryForSource(src) {
    if (!src) return null;
    if (probeEl && probeEl.contentWindow === src) return { el: probeEl, probe: true };
    for (var i = 0; i < entries.length; i++) if (entries[i].el.contentWindow === src) return entries[i];
    var frames = document.getElementsByTagName("iframe");
    for (var j = 0; j < frames.length; j++) {
      if (frames[j].contentWindow === src && String(frames[j].src).indexOf(VIEWER) === 0) return ensureEntry(frames[j]);
    }
    return null;
  }

  function isPageUrl(v) { return typeof v === "string" && v.length <= 4096 && /^https?:\/\//i.test(v); }
  function emit(el, detail) {
    try { el.dispatchEvent(new CustomEvent("selene:viewer", { detail: detail })); } catch (e) {}
  }

  window.addEventListener("message", function (ev) {
    if (ev.origin !== PO) return;
    var d = ev.data;
    if (!d || typeof d !== "object" || d.selene !== "viewer" || typeof d.ev !== "string") return;
    var e = entryForSource(ev.source);
    if (!e) return;
    var type = d.ev;
    if (type === "hello") {
      // Early (viewer.html, before its scripts): the proxy origin answers.
      // Full (viewer.js): it can take settings and orders now.
      if (e.timer) { clearTimeout(e.timer); e.timer = 0; }
      if (e.probe && probeResolve) probeResolve(true);
      if (d.early) return;
      e.ready = true;
      post(e, { cmd: "settings", settings: viewerSettings() });
      return;
    }
    if (type === "status") {
      state = {
        transport: String(d.transport || "none").slice(0, 16),
        relay: d.relay == null ? null : String(d.relay).slice(0, 64),
        relayKind: String(d.relayKind || "none").slice(0, 32),
        epoxyBuild: d.epoxyBuild === "patched" ? "patched" : "stock",
      };
      return;
    }
    if (type === "ready" || type === "start-error") {
      if (e.probe) { setTimeout(removeProbe, 1000); if (type === "ready") return; }
    }
    if (type === "stat") {
      try { if (window.LunarStats && /^[a-z_]{1,32}$/.test(String(d.type))) window.LunarStats.event(d.type, d.id, d.extra && typeof d.extra === "object" ? d.extra : null); } catch (x) {}
      return;
    }
    if (type === "report") {
      try { if (window.LunarStats && window.LunarStats.report && /^[a-z]{1,16}$/.test(String(d.kind))) window.LunarStats.report(d.kind, d.data && typeof d.data === "object" ? d.data : {}); } catch (x) {}
      return;
    }
    if (type === "reply") {
      var f = asks[d.id];
      if (f) { delete asks[d.id]; f(d.value); }
      return;
    }
    if (e.probe) return;
    if (type === "url") {
      if (isPageUrl(d.url)) { e.url = d.url; if (e.onUrl) e.onUrl(d.url); }
      return;
    }
    if (type === "key") {
      // Shortcuts, function keys and the panic key only (viewer.js): give
      // them to this page's key handlers (hotkeys.js, panic.js, keylock.js).
      try {
        e.el.dispatchEvent(new KeyboardEvent("keydown", {
          key: String(d.key || "").slice(0, 24), code: String(d.code || "").slice(0, 24),
          ctrlKey: !!d.ctrlKey, shiftKey: !!d.shiftKey, altKey: !!d.altKey, metaKey: !!d.metaKey,
          bubbles: true, cancelable: true,
        }));
      } catch (x) {}
      return;
    }
    var detail = { ev: type };
    if (type === "load") {
      detail.url = isPageUrl(d.url) ? d.url : "";
      detail.title = String(d.title || "").slice(0, 200);
      detail.error = String(d.error || "").slice(0, 400);
      if (detail.url) e.url = detail.url;
    } else if (type === "title") {
      if (!isPageUrl(d.url)) return;
      detail.url = d.url; detail.title = String(d.title || "").slice(0, 200);
    } else if (type === "icon") {
      if (!isPageUrl(d.url) || typeof d.data !== "string" || d.data.length > 20000 || !/^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(d.data)) return;
      detail.url = d.url; detail.data = d.data;
    } else if (type === "open") {
      if (!isPageUrl(d.url)) return;
      detail.url = d.url;
    } else if (type === "download") {
      detail.state = /^(start|done|fail)$/.test(d.state) ? d.state : "fail";
      detail.name = String(d.name || "").replace(/[\u0000-\u001f]/g, "").slice(0, 150);
    } else if (type === "start-error") {
      detail.message = String(d.message || "").slice(0, 400);
      detail.explain = !!d.explain; detail.openTab = !!d.openTab; detail.tor = !!d.tor; detail.reloading = !!d.reloading;
    } else if (type !== "nested") {
      return;
    }
    emit(e.el, detail);
  });

  /* Can this browser reach the proxy origin? A hidden viewer must say hello
   * in time. It then starts the engine there (registers the worker, loads
   * the files), so the first real tab starts warm; it's removed after. */
  function removeProbe() {
    if (probeEl) { try { probeEl.remove(); } catch (e) {} probeEl = null; }
  }
  function probe() {
    if (probePromise) return probePromise;
    probePromise = new Promise(function (resolve) {
      probeResolve = resolve;
      probeEl = document.createElement("iframe");
      probeEl.setAttribute("aria-hidden", "true");
      probeEl.tabIndex = -1;
      probeEl.title = "";
      probeEl.style.cssText = "position:fixed;width:1px;height:1px;left:-10px;top:-10px;border:0;opacity:0;pointer-events:none";
      probeEl.src = VIEWER + "#probe";
      document.body.appendChild(probeEl);
      setTimeout(function () { resolve(false); }, HELLO_MS);
      setTimeout(removeProbe, 60000);
    }).then(function (ok) {
      probeResolve = null;
      if (!ok) { removeProbe(); markDown("unreachable"); }
      return ok;
    });
    return probePromise;
  }

  function encode(url) { return mode === "remote" ? VIEWER + "#" + encodeURIComponent(url) : local.encode(url); }
  function ask(e, cmd, data, ms, fallback) {
    if (!e) return Promise.resolve(fallback);
    return new Promise(function (resolve) {
      var id = askId++;
      asks[id] = resolve;
      setTimeout(function () { if (asks[id]) { delete asks[id]; resolve(fallback); } }, ms);
      var m = data || {};
      m.cmd = cmd; m.id = id;
      post(e, m);
    });
  }
  // The viewer didn't say hello: the proxy origin is out of reach after all.
  // Run this tab on this origin instead.
  function helloTimeout(e, url) {
    e.timer = 0;
    if (e.ready || !e.el.isConnected || mode === "local") return;
    markDown("no-hello");
    local.ensureReady({ interactive: true }).then(function () {
      if (e.el.isConnected) local.navigateFrame(e.el, url, function (u) { if (e.onUrl) e.onUrl(u); });
    }).catch(function (err) {
      emit(e.el, { ev: "start-error", message: String(err && err.message || "The proxy couldn't start."), explain: !!(err && err.explain), openTab: !!(err && err.openTab), tor: false, reloading: false });
    });
  }

  var remote = {
    get relay() { return mode === "local" ? local.relay : (state.transport === "epoxy" ? state.relay : null); },
    get tor() { return local.tor; },
    get onion() { return local.onion; },
    validCustomRelay: local.validCustomRelay,
    ensureReady: function (opts) {
      if (mode === "local") return local.ensureReady(opts);
      return probe().then(function (ok) { return ok ? "remote" : local.ensureReady(opts); });
    },
    diagnoseFiles: function (opts) {
      if (mode === "local") return local.diagnoseFiles(opts);
      return ask(activeEntry(), "diagnose", null, 15000, null).then(function (r) { return r || { kind: "", action: "", message: "" }; });
    },
    reconfigure: function () {
      if (mode === "local") return local.reconfigure();
      broadcast({ cmd: "settings", settings: viewerSettings() });
      broadcast({ cmd: "reconfigure" });
      return Promise.resolve();
    },
    failover: function (opts) {
      if (mode === "local") return local.failover(opts);
      var o = opts || {};
      return ask(activeEntry(), "failover", { opts: { soft: !!o.soft, manual: !!o.manual, host: String(o.host || "") } }, 20000, false).then(function (v) { return !!v; });
    },
    switchWorked: function () { if (mode === "local") return local.switchWorked && local.switchWorked(); post(activeEntry(), { cmd: "switchWorked" }); },
    beginStart: function (url) { if (mode === "local" && local.beginStart) local.beginStart(url); },
    reportFailure: function (err, url) {
      if (mode === "local") return local.reportFailure(err, url);
      post(activeEntry(), { cmd: "reportFailure", msg: String((err && err.message) || err || "").slice(0, 400), url: String(url || "").slice(0, 4096) });
    },
    failCategory: local.failCategory,
    siteDomain: local.siteDomain,
    health: local.health,
    _softStrike: local._softStrike,
    setAdBlock: function (flag) {
      local.setAdBlock(flag);
      if (mode === "remote") broadcast({ cmd: "settings", settings: viewerSettings() });
    },
    encode: encode,
    decode: function (s) {
      s = String(s || "");
      if (s.indexOf(VIEWER + "#") === 0) { try { return decodeURIComponent(s.slice(VIEWER.length + 1)); } catch (e) { return ""; } }
      return local.decode(s);
    },
    navigateFrame: function (el, url, onUrlChange) {
      if (mode === "local") return local.navigateFrame(el, url, onUrlChange);
      var e = ensureEntry(el);
      e.onUrl = onUrlChange || e.onUrl;
      e.url = url;
      if (e.ready && String(el.src).indexOf(VIEWER) === 0) {
        post(e, { cmd: "go", url: url });
      } else {
        e.ready = false;
        el.src = encode(url);
        if (e.timer) clearTimeout(e.timer);
        e.timer = setTimeout(function () { helloTimeout(e, url); }, HELLO_MS);
      }
      return encode(url);
    },
    /* The reload button (app.js): the viewer reloads its page. */
    reloadFrame: function (el) {
      var e = mode === "remote" && entryFor(el);
      if (!e || !e.ready) return false;
      post(e, { cmd: "reload" });
      return true;
    },
    focusFrame: function (el) {
      var e = mode === "remote" && entryFor(el);
      if (e && e.ready) post(e, { cmd: "focus" });
    },
    /* "" when the proxy runs on this origin (off, or fell back). */
    get remoteOrigin() { return mode === "remote" ? PO : ""; },
    get prefix() { return local.prefix; },
    get engine() { return "scramjet"; },
    get transport() { return mode === "local" ? local.transport : state.transport; },
    get epoxyBuild() { return mode === "local" ? local.epoxyBuild : state.epoxyBuild; },
    get relayKind() { return mode === "local" ? local.relayKind : (state.transport === "epoxy" ? state.relayKind : "none"); },
    wispUrl: local.wispUrl,
    bareUrl: local.bareUrl
  };
  window.LunarProxy = remote;
  // Settings changed in another way (another tab, sync): tell the viewers.
  window.addEventListener("storage", function (ev) {
    if (ev.key === "lunar:settings" && mode === "remote") broadcast({ cmd: "settings", settings: viewerSettings() });
  });
})();
