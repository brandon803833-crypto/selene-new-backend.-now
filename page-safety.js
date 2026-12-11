/* Selene — keeping Selene's own pages and restored tabs safe. No DOM work here:
 * app.js and games.js call these, and test/page-safety.mjs runs them in node.
 *
 * 1. Built-in pages (/games/…, /linux/, /emulator/) are Selene's own files.
 *    They always open straight in the game viewer, never through the proxy
 *    (builtInPath). They are also the only pages Selene loads from its own
 *    server after it starts: proxied sites come from the service worker and
 *    the relays. So when something in front of Selene stops letting this
 *    visitor through (the KindPath gateway's 20-minute session ran out, or the
 *    school's /24 moved), a built-in page is where it shows: the frame gets a
 *    404 "Page not found" page instead of the game. builtInFailed spots that,
 *    and reloadPlan decides whether to reload Selene once (which renews the
 *    session) and reopen the page, or say so.
 *
 * 2. Restored tabs. A proxied page runs on Selene's own origin, so it shares
 *    Selene's thread: a page that hangs (a YouTube watch page did) freezes
 *    Selene too, and every new Selene tab reopened the same tab and froze as
 *    well. Selene writes a heartbeat while it has tabs and marks a clean exit
 *    on pagehide. If the last page that had tabs didn't exit cleanly and
 *    isn't beating any more, restorePlan says not to load the tab that was
 *    showing: the visitor gets "click to reload" instead.
 *
 * 3. Video through the proxy (proxy.js installs it on each proxied page):
 *    YouTube's player is told it can't play above 480p/720p or AV1, so the
 *    stream Selene's thread decrypts stays small.
 *
 * Exposes window.SelenePageSafety (module.exports in node).
 */
(function (root) {
  "use strict";

  /* ---------------- 1. built-in pages ---------------- */

  // Selene's own pages that open in the game viewer.
  var BUILTIN = /^\/(games|linux|emulator)(\/|$)/;

  /* The path of a built-in page ("/linux/"), or "" when url isn't one.
   * url: "/linux/" or a full address; isOwn(url): is that host Selene itself
   * (own-hosts.js). A relative address is always Selene's. */
  function builtInPath(url, isOwn) {
    var s = String(url == null ? "" : url).trim();
    if (!s) return "";
    var path = "", rest = "";
    if (/^\/(?!\/)/.test(s)) {
      var m = /^([^?#]*)(.*)$/.exec(s);
      path = m[1]; rest = m[2];
    } else if (/^https?:\/\//i.test(s)) {
      var u;
      try { u = new URL(s); } catch (e) { return ""; }
      if (!isOwn || !isOwn(u.href)) return "";
      path = u.pathname; rest = u.search + u.hash;
    } else {
      return "";
    }
    if (/(^|\/)\.\.?(\/|$)/.test(path) || path.indexOf("\\") >= 0) return "";
    return BUILTIN.test(path) ? path + rest : "";
  }

  /* After a built-in page loaded in a frame: did the server refuse it?
   * status: the frame's navigation responseStatus (0 when the browser doesn't
   * say). Only Chrome-family browsers report it; Chromebooks are those. */
  function builtInFailed(status) {
    status = Number(status) || 0;
    return status >= 400;
  }

  /* Why it failed, from a fresh look at /version.json (proxy.js fetchFresh):
   * probe = { ok, json } or null when the request failed outright.
   *  - "missing": Selene answers normally, so that page really isn't there
   *  - "session": something answered with a web page instead of Selene's JSON
   *    (the gateway's session ran out): reloading Selene fixes it
   *  - "offline": nothing answered */
  function classifyFailure(probe) {
    if (!probe) return "offline";
    if (probe.ok && probe.json) return "missing";
    return "session";
  }

  var RELOAD_GAP = 5 * 60 * 1000;
  /* "reload" (reload Selene once and reopen the page) or "explain" (it
   * already reloaded for this a moment ago: say so instead of looping).
   * lastReload: when this tab last reloaded for it (ms, or 0). */
  function reloadPlan(kind, lastReload, now) {
    if (kind !== "session") return "explain";
    return lastReload && now - lastReload < RELOAD_GAP ? "explain" : "reload";
  }

  /* What to remember across that reload, and reading it back: only a
   * built-in path, at most two minutes old. */
  var REOPEN_TTL = 2 * 60 * 1000;
  function reopenRecord(g, opts, now) {
    var path = builtInPath(g && g.url);
    if (!path) return null;
    return {
      id: String((g && g.id) || "").slice(0, 80),
      title: String((g && g.title) || "").slice(0, 80),
      url: path,
      returnTo: opts && opts.returnTo === "apps" ? "apps" : "",
      noRecord: !!(opts && opts.noRecord),
      at: now
    };
  }
  function readReopen(raw, now) {
    var o;
    try { o = JSON.parse(raw || "null"); } catch (e) { return null; }
    if (!o || typeof o !== "object" || typeof o.at !== "number") return null;
    if (now - o.at > REOPEN_TTL || o.at > now + 1000) return null;
    var path = builtInPath(o.url);
    if (!path) return null;
    return {
      game: { id: String(o.id || "").slice(0, 80) || "app:" + path, title: String(o.title || "").slice(0, 80) || "Selene", url: path },
      opts: { returnTo: o.returnTo === "apps" ? "apps" : "", noRecord: !!o.noRecord }
    };
  }

  /* ---------------- 2. restored tabs ---------------- */

  var BEAT_MS = 2000;            // a page with tabs writes its heartbeat this often
  var STALE_MS = 3 * BEAT_MS + 1000; // no beat for this long: that page is frozen or gone

  /* The heartbeat record. url: the tab that was showing and loaded ("" for none). */
  function beat(pageId, url, now) {
    return { p: String(pageId), u: String(url || ""), at: now, clean: false };
  }
  function cleanExit(rec, now) {
    var o = rec && typeof rec === "object" ? rec : {};
    return { p: String(o.p || ""), u: String(o.u || ""), at: now, clean: true };
  }

  /* Restoring the saved tabs on this page: may the tab that was showing load
   * straight away? rec: the last heartbeat (parsed), or null.
   *  - "load": the last page exited cleanly (or there's no record)
   *  - "hold": it didn't exit cleanly and isn't beating: it crashed, was
   *    killed while frozen, or is frozen right now. Show "click to reload".
   * savedUrl: the address of the tab that would load; only that address is
   * held (a crash on another page shouldn't stop this one). */
  function restorePlan(rec, savedUrl, now) {
    if (!rec || typeof rec !== "object" || rec.clean) return "load";
    if (typeof rec.at !== "number") return "load";
    if (now - rec.at < STALE_MS) return "load"; // still beating: alive and responsive
    if (!rec.u) return "load"; // nothing was loaded in a tab then
    return sameAddress(rec.u, savedUrl) ? "hold" : "load";
  }
  function sameAddress(a, b) {
    return String(a || "").replace(/#.*$/, "") === String(b || "").replace(/#.*$/, "");
  }

  /* ---------------- 3. video through the proxy ----------------
   * Every byte of a proxied video is decrypted by Epoxy (TLS in wasm) on
   * Selene's own thread, which the proxied page shares. A YouTube watch page
   * picking 1080p60 or 4K would keep that thread busy
   * enough to freeze the page and Selene with it. On video sites Selene tells
   * the player it can't play above a modest size: the player then picks a
   * stream a few times smaller. AV1 is refused too (heavy to decode on
   * Chromebooks without a hardware decoder); the player falls back to VP9/H.264. */
  var VIDEO_HOSTS = /(^|\.)(youtube\.com|youtube-nocookie\.com|youtube\.googleapis\.com)$/i;
  function capsVideo(host) { return VIDEO_HOSTS.test(String(host || "")); }
  /* The tallest picture allowed: 480 on a slow device (≤ 4 cores), else 720. */
  function videoCap(cores) { return (Number(cores) || 0) > 4 ? 720 : 480; }
  /* May the player use this MediaSource type? ('video/webm; codecs="vp9"; width=3840; height=2160; framerate=60') */
  function videoTypeAllowed(type, cap) {
    var s = String(type || "").toLowerCase();
    if (!/^\s*video\//.test(s)) return true;
    if (/codecs\s*=\s*"?[^"]*\bav01\b/.test(s)) return false;
    // Frame rate is left alone: some videos only come at 60 fps, and refusing
    // every stream left YouTube's player spinning forever (a frozen page).
    var h = /[;\s]height\s*=\s*(\d+)/.exec(s), w = /[;\s]width\s*=\s*(\d+)/.exec(s);
    // The short side is the "p" number (a portrait video's width is its p).
    var side = Math.min(h ? +h[1] : Infinity, w ? +w[1] : Infinity);
    if (side !== Infinity && side > cap) return false;
    return true;
  }
  /* The same for navigator.mediaCapabilities.decodingInfo({ video: {…} }). */
  function videoConfigAllowed(config, cap) {
    var v = config && config.video;
    if (!v) return true;
    if (/\bav01\b/i.test(String(v.contentType || ""))) return false;
    var side = Math.min(Number(v.height) || Infinity, Number(v.width) || Infinity);
    if (side !== Infinity && side > cap) return false;
    return true;
  }

  /* ---------------- 4. page transitions through the proxy ----------------
   * A Chromium bug crashes the whole tab (STATUS_BREAKPOINT) when a page in a
   * Scramjet frame runs a view transition (document.startViewTransition):
   * YouTube's watch page does, so long videos crashed while Shorts played
   * (Scramjet issue #222; fixed in Chrome 161). Selene lets every transition
   * happen without its animation: the page's update still runs, and its
   * promises settle as they would after transition.skipTransition(). */
  /* Only browsers with the bug skip: Chromium (Chrome, Edge, …) before 161.
   * The Chromium version comes from navigator.userAgentData's "Chromium"
   * brand, else the user agent's "Chrome/<n>". Firefox and Safari never had
   * it; a Chromium-looking browser whose version can't be read skips, to be safe. */
  var TRANSITIONS_FIXED_IN = 161;
  function chromiumMajor(nav) {
    try {
      var brands = nav && nav.userAgentData && nav.userAgentData.brands;
      if (brands && brands.length) {
        for (var i = 0; i < brands.length; i++) {
          if (brands[i] && brands[i].brand === "Chromium") return parseInt(brands[i].version, 10) || 0;
        }
      }
      var m = /\b(?:Chrome|Chromium|CriOS)\/(\d+)/.exec(String((nav && nav.userAgent) || ""));
      return m ? parseInt(m[1], 10) : -1;
    } catch (e) { return 0; }
  }
  function transitionsCrash(nav) {
    var v = chromiumMajor(nav);
    if (v === -1) return false; // not Chromium
    return v === 0 || v < TRANSITIONS_FIXED_IN;
  }
  function skipViewTransitions(w) {
    try {
      var D = w && w.Document && w.Document.prototype;
      var orig = D && D.startViewTransition;
      if (typeof orig !== "function" || orig.__seleneSkips) return false;
      var skipping = function startViewTransition() {
        var t = orig.apply(this, arguments);
        try { if (t && typeof t.skipTransition === "function") t.skipTransition(); } catch (e) {}
        return t;
      };
      skipping.__seleneSkips = true;
      Object.defineProperty(D, "startViewTransition", { configurable: true, writable: true, value: skipping });
      return true;
    } catch (e) { return false; }
  }

  /* ---------------- 5. media artwork through the proxy ----------------
   * A page playing audio or video sets navigator.mediaSession.metadata =
   * new MediaMetadata({ artwork: [{ src }] }) for the browser's media controls
   * (YouTube: the video's thumbnail; Twitch: the streamer's picture). The
   * browser fetches that picture itself, and Scramjet doesn't rewrite it, so
   * it went straight to i.ytimg.com / static-cdn.jtvnw.net from the student's
   * own network, outside the proxy (a school filter sees it; it fails where
   * those hosts are blocked). Selene rewrites each artwork address through
   * the proxy: in the constructor and when artwork is set later.
   * rewrite(absoluteUrl) gives the proxied address; base is the page's real
   * address, for relative ones. data: and blob: pictures are left as they are. */
  function proxiedArtwork(list, rewrite, base) {
    if (!list || typeof list.length !== "number" || typeof list === "string") return list;
    var out = [];
    for (var i = 0; i < list.length; i++) {
      var a = list[i];
      if (!a || typeof a !== "object" || a.src == null) { out.push(a); continue; }
      var copy = {};
      for (var k in a) copy[k] = a[k];
      try {
        var abs = new URL(String(a.src), base).href;
        if (/^https?:/i.test(abs)) copy.src = rewrite(abs);
      } catch (e) {}
      out.push(copy);
    }
    return out;
  }
  function proxyMediaArtwork(w, rewrite, base) {
    try {
      var MM = w && w.MediaMetadata;
      if (typeof MM !== "function" || typeof rewrite !== "function" || MM.__seleneArtwork) return false;
      var baseOf = function () { try { return typeof base === "function" ? base() : base; } catch (e) { return undefined; } };
      var desc = Object.getOwnPropertyDescriptor(MM.prototype, "artwork");
      if (desc && typeof desc.set === "function" && typeof desc.get === "function") {
        var set = desc.set;
        Object.defineProperty(MM.prototype, "artwork", {
          configurable: true, enumerable: desc.enumerable, get: desc.get,
          set: function (v) { return set.call(this, proxiedArtwork(v, rewrite, baseOf())); }
        });
      }
      var Wrapped = new Proxy(MM, {
        construct: function (target, args, newTarget) {
          var init = args[0];
          if (init && typeof init === "object" && "artwork" in init) {
            var copy = {};
            for (var k in init) copy[k] = init[k];
            copy.artwork = proxiedArtwork(init.artwork, rewrite, baseOf());
            args = [copy].concat(Array.prototype.slice.call(args, 1));
          }
          return Reflect.construct(target, args, newTarget === Wrapped ? target : newTarget);
        },
        get: function (target, key) { return key === "__seleneArtwork" ? true : Reflect.get(target, key); }
      });
      Object.defineProperty(w, "MediaMetadata", { configurable: true, writable: true, value: Wrapped });
      return true;
    } catch (e) { return false; }
  }

  var api = {
    proxyMediaArtwork: proxyMediaArtwork,
    skipViewTransitions: skipViewTransitions, transitionsCrash: transitionsCrash, TRANSITIONS_FIXED_IN: TRANSITIONS_FIXED_IN,
    builtInPath: builtInPath, builtInFailed: builtInFailed, classifyFailure: classifyFailure,
    reloadPlan: reloadPlan, reopenRecord: reopenRecord, readReopen: readReopen,
    beat: beat, cleanExit: cleanExit, restorePlan: restorePlan,
    capsVideo: capsVideo, videoCap: videoCap, videoTypeAllowed: videoTypeAllowed, videoConfigAllowed: videoConfigAllowed,
    BEAT_MS: BEAT_MS, STALE_MS: STALE_MS, RELOAD_GAP: RELOAD_GAP, REOPEN_TTL: REOPEN_TTL
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.SelenePageSafety = api;
})(typeof self !== "undefined" ? self : this);
