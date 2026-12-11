/* Lunar — Safe Multi-Slot Ad Loader (Adsterra / AdSense / Custom).
 * Reads window.LUNAR_ADS from ads-config.js.
 *
 * Guarantees:
 *   - Runs ONLY on top-level Lunar pages (never inside iframes or #frame).
 *   - Isolates each Adsterra display banner inside its own srcdoc iframe so
 *     multiple banners on the same page never overwrite window.atOptions.
 *   - Automatically picks 160x300 vs 160x600 skyscrapers based on screen height.
 *   - Mounts hidden panels lazily only when visible (offsetWidth > 0).
 */
(function () {
  "use strict";

  var cfg = window.LUNAR_ADS || {};
  var PLACEMENT_META = {
    home:        { format: "auto",       responsive: true },
    homeBottom:  { format: "horizontal", responsive: true },
    leftRail:    { format: "vertical",   responsive: false, rail: true },
    rightRail:   { format: "vertical",   responsive: false, rail: true },
    appsBottom:  { format: "auto",       responsive: true,  rect: true },
    gamesBottom: { format: "auto",       responsive: true,  rect: true },
    gameLeft:    { format: "vertical",   responsive: false, rail: true },
    gameRight:   { format: "vertical",   responsive: false, rail: true },
    gameViewer:  { format: "horizontal", responsive: true,  compact: true },
    chat:        { format: "horizontal", responsive: false, chat: true },
    gamesFeed:   { format: "auto",       responsive: true,  feed: true },
    proxyLeft:   { format: "vertical",   responsive: false, rail: true },
    proxyRight:  { format: "vertical",   responsive: false, rail: true },
    proxyBottom: { format: "horizontal", responsive: true,  compact: true }
  };

  function allStaticSlots() {
    return Array.prototype.slice.call(document.querySelectorAll(".ad-slot"));
  }

  function syncRailBodyClass() {
    var l = document.getElementById("ad-rail-left");
    var r = document.getElementById("ad-rail-right");
    var any =
      (l && !l.hidden && !l.classList.contains("ad-pending") && l.dataset.adMounted === "1") ||
      (r && !r.hidden && !r.classList.contains("ad-pending") && r.dataset.adMounted === "1");
    document.body.classList.toggle("has-side-rails", !!any);
  }

  // Slots beside/below the game and proxy viewers. While one of these loads it
  // keeps its space in the layout (invisible) instead of being parked
  // off-screen, so the game/proxy frame is never resized when the ad appears.
  var VIEWER_SELECTOR = "#game-viewer, #viewer";

  function inViewer(el) {
    return !!(el && el.closest && el.closest(VIEWER_SELECTOR));
  }

  function inOpenViewer(el) {
    var v = el && el.closest && el.closest(VIEWER_SELECTOR);
    return !!(v && !v.hidden);
  }

  function hideEl(el) {
    if (!el) return;
    el.classList.remove("ad-pending", "ad-reserving", "ad-ready");
    el.hidden = true;
    if (el.id === "ad-rail-left" || el.id === "ad-rail-right") {
      syncRailBodyClass();
    }
  }

  function revealSlot(el) {
    if (!el || !el.isConnected || el.hidden) return;
    el.classList.remove("ad-pending", "ad-reserving");
    el.classList.add("ad-ready");
    if (el.id === "ad-rail-left" || el.id === "ad-rail-right") {
      syncRailBodyClass();
    }
  }

  function hideAll() {
    allStaticSlots().forEach(hideEl);
    document.body.classList.remove("has-side-rails");
  }

  var api = {
    isActive: function () { return false; },
    // games.js waits on this before loading a game (AdinPlay's optional pre-game video).
    beforeGame: function () { return Promise.resolve(); },
    mountSlot: function () {},
    scan: function () {}
  };
  window.LunarAds = api;

  // Never run ads inside embedded iframes / previews — except Lunar's own
  // about:blank launcher tab, which is still a top-level Lunar page for the user.
  if (window.top !== window.self) {
    var isAboutBlank = false;
    try { isAboutBlank = window.top.location.href === "about:blank"; } catch (e) {}
    if (!isAboutBlank) { hideAll(); return; }
  }

  hideAll();

  if (typeof fetch === "function") {
    fetch(window.LunarBackend ? window.LunarBackend.http("/api/ads-config") : "/api/ads-config", { cache: "no-store" })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (srv) {
        // ADS_PROVIDER=adinplay: AdinPlay owns ads (ads-adinplay.js), the
        // Adsterra slots below never start. adinplay is null while switched off.
        if (srv && srv.provider === "adinplay") {
          if (srv.adinplay && window.LunarAdinPlay) window.LunarAdinPlay.boot(srv.adinplay, api);
          return;
        }
        if (srv && typeof srv.enabled === "boolean") {
          cfg.enabled = srv.enabled;
          cfg.preset = srv.preset || (srv.enabled ? "some" : "none");
          if (srv.placements && typeof srv.placements === "object") {
            cfg.placements = Object.assign({}, cfg.placements || {}, srv.placements);
          }
        }
        if (cfg.enabled) bootAds();
        else hideAll();
      })
      .catch(function () {
        if (cfg.enabled) bootAds();
        else hideAll();
      });
  } else if (cfg.enabled) {
    bootAds();
  }

  function bootAds() {

  function isHttpsUrl(u) {
    return /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\/[^\s"'<>]+$/i.test(String(u || "").trim());
  }

  /* ---------------- progressive time-based ad ramp-up ---------------- */
  var USAGE_KEY = "lunar:adUsageSec";
  var rampCfg = cfg.rampUp && cfg.rampUp.enabled && Array.isArray(cfg.rampUp.stages) ? cfg.rampUp : null;

  function loadUsageSec() {
    try {
      var v = Number(localStorage.getItem(USAGE_KEY) || 0);
      return Number.isFinite(v) && v >= 0 ? v : 0;
    } catch (e) {
      return 0;
    }
  }

  function saveUsageSec(sec) {
    try { localStorage.setItem(USAGE_KEY, String(Math.floor(sec))); } catch (e) {}
  }

  var usageSec = loadUsageSec();

  function placementConfigured(name) {
    var map = cfg.placements;
    if (!map) return true;
    return map[name] !== false;
  }

  function isUnlockedByRamp(name) {
    if (!rampCfg) return true;
    var stages = rampCfg.stages;
    var listedAnywhere = false;
    for (var i = 0; i < stages.length; i++) {
      var list = stages[i].placements || [];
      if (list.indexOf(name) !== -1) {
        listedAnywhere = true;
        if (usageSec >= (Number(stages[i].afterSeconds) || 0)) return true;
      }
    }
    // Any placement not listed in stages unlocks after the first stage threshold
    if (!listedAnywhere && stages.length) {
      return usageSec >= (Number(stages[0].afterSeconds) || 0);
    }
    return false;
  }

  function placementEnabled(name) {
    return placementConfigured(name) && isUnlockedByRamp(name);
  }

  function unlockedStageCount() {
    if (!rampCfg) return 0;
    var c = 0;
    for (var i = 0; i < rampCfg.stages.length; i++) {
      if (usageSec >= (Number(rampCfg.stages[i].afterSeconds) || 0)) c++;
    }
    return c;
  }

  var feedCounter = 0;

  /* ---------------- provider validation ---------------- */
  function validAdsense(placement) {
    var a = cfg.adsense || {};
    var client = String(a.client || "").trim();
    var slotMap = a.slots || {};
    var adSlot = String((placement && slotMap[placement]) || a.slot || "").trim();
    if (!/^ca-pub-\d{16}$/.test(client) || !/^\d{6,20}$/.test(adSlot)) return null;
    return { client: client, slot: adSlot };
  }

  function validAdsterraBanner(unit) {
    if (!unit) return null;
    var key = String(unit.key || "").trim();
    var src = String(unit.src || "").trim();
    var w = Number(unit.width) || 0;
    var h = Number(unit.height) || 0;
    if (!/^[a-f0-9]{16,64}$/i.test(key) || !isHttpsUrl(src) || w <= 0 || h <= 0) return null;
    return { key: key, src: src, width: w, height: h };
  }

  function pickHorizontalBanner(b, availWidth) {
    if (availWidth >= 760) {
      return validAdsterraBanner(b.banner728x90) || validAdsterraBanner(b.banner468x60) || validAdsterraBanner(b.banner320x50);
    }
    if (availWidth >= 500) {
      return validAdsterraBanner(b.banner468x60) || validAdsterraBanner(b.banner320x50) || validAdsterraBanner(b.banner728x90);
    }
    return validAdsterraBanner(b.banner320x50) || validAdsterraBanner(b.banner468x60) || validAdsterraBanner(b.banner300x250);
  }

  function pickAdsterraUnit(placement, feedIdx) {
    var a = cfg.adsterra || {};
    var b = a.banners || {};
    var meta = PLACEMENT_META[placement] || PLACEMENT_META.home;

    // Homepage / Guide main banner -> Native Banner (4:1) when configured
    if (placement === "home") {
      var n = a.native || {};
      var cid = String(n.containerId || "").trim();
      var nsrc = String(n.src || "").trim();
      if (/^[a-zA-Z0-9_-]{8,80}$/.test(cid) && isHttpsUrl(nsrc) && !document.getElementById(cid)) {
        return { kind: "native", containerId: cid, src: nsrc };
      }
      var fallbackHome = pickHorizontalBanner(b, window.innerWidth - 40);
      return fallbackHome ? { kind: "banner", unit: fallbackHome } : null;
    }

    // Side skyscrapers -> use DISTINCT Adsterra keys on left vs right so Adsterra
    // never deduplicates identical keys on the same page into a blank box.
    if (meta.rail) {
      var isRight = placement === "rightRail" || placement === "gameRight" || placement === "proxyRight";
      var shortScreen = window.innerHeight < 760;
      var railUnit = (isRight || shortScreen)
        ? (validAdsterraBanner(b.banner160x300) || validAdsterraBanner(b.banner160x600))
        : (validAdsterraBanner(b.banner160x600) || validAdsterraBanner(b.banner160x300));
      return railUnit ? { kind: "banner", unit: railUnit } : null;
    }

    // In-feed (between game tiles) -> alternate leaderboard and 300x250 rectangle
    if (meta.feed) {
      var grid = document.getElementById("games-grid");
      var feedW = (grid && grid.clientWidth) || (window.innerWidth - 40);
      var useRect = (Number(feedIdx) % 2 === 1) && validAdsterraBanner(b.banner300x250);
      var feedUnit = useRect ? validAdsterraBanner(b.banner300x250) : pickHorizontalBanner(b, feedW);
      return feedUnit ? { kind: "banner", unit: feedUnit } : null;
    }

    // Proxy viewer bottom bar -> responsive leaderboard
    if (placement === "proxyBottom") {
      var proxyUnit = pickHorizontalBanner(b, window.innerWidth - 180);
      return proxyUnit ? { kind: "banner", unit: proxyUnit } : null;
    }

    // Homepage bottom / Games bottom -> responsive horizontal leaderboard (728x90 / 468x60 / 320x50)
    if (placement === "gamesBottom" || placement === "homeBottom") {
      var gamesUnit = pickHorizontalBanner(b, window.innerWidth - (window.innerWidth >= 1360 ? 440 : 40));
      return gamesUnit ? { kind: "banner", unit: gamesUnit } : null;
    }

    // Apps bottom -> 300x250 medium rectangle (falls back cleanly on tiny screens)
    if (meta.rect) {
      var rectUnit = window.innerWidth < 360
        ? (validAdsterraBanner(b.banner320x50) || validAdsterraBanner(b.banner300x250))
        : (validAdsterraBanner(b.banner300x250) || pickHorizontalBanner(b, window.innerWidth - 40));
      return rectUnit ? { kind: "banner", unit: rectUnit } : null;
    }

    // Chat sidebar -> 160x300 fits neatly inside full-screen chat sidebar
    if (meta.chat) {
      var chatUnit = validAdsterraBanner(b.banner160x300) || validAdsterraBanner(b.banner320x50);
      return chatUnit ? { kind: "banner", unit: chatUnit } : null;
    }

    // Game Viewer bottom bar -> responsive leaderboard (728x90 desktop, 468x60 tablet, 320x50 mobile)
    var viewerUnit = pickHorizontalBanner(b, window.innerWidth - 180);
    return viewerUnit ? { kind: "banner", unit: viewerUnit } : null;
  }

  function hasValidAdsterra() {
    var a = cfg.adsterra || {};
    if (isHttpsUrl(a.popunderSrc) || isHttpsUrl(a.socialBarSrc)) return true;
    if (a.native && isHttpsUrl(a.native.src)) return true;
    var b = a.banners || {};
    return !!(
      validAdsterraBanner(b.banner728x90) ||
      validAdsterraBanner(b.banner468x60) ||
      validAdsterraBanner(b.banner320x50) ||
      validAdsterraBanner(b.banner160x300) ||
      validAdsterraBanner(b.banner160x600) ||
      validAdsterraBanner(b.banner300x250)
    );
  }

  function validCustom(placement) {
    var c = cfg.custom || {};
    var slots = c.slots || {};
    var html = String((placement && slots[placement]) || c.html || "").trim();
    if (!html) return null;
    return { html: html };
  }

  function hasValidProvider(name, placement) {
    if (name === "adsterra") return placement ? !!pickAdsterraUnit(placement) : hasValidAdsterra();
    if (name === "adsense") return !!validAdsense(placement);
    if (name === "custom") return !!validCustom(placement);
    return false;
  }

  var primary = String(cfg.provider || "adsterra").toLowerCase();
  var fallback = cfg.fallback ? String(cfg.fallback).toLowerCase() : null;
  if (fallback === primary) fallback = null;

  if (!hasValidProvider(primary, "home") && !hasValidProvider(primary, null) && !(fallback && hasValidProvider(fallback, "home"))) {
    if (primary === "adsense") {
      console.warn("[lunar ads] Set a real ca-pub-… client ID and numeric ad slot in ads-config.js.");
    }
    hideAll();
    return;
  }

  /* ---------------- Adsterra global Popunder, Social Bar & Direct Link ---------------- */
  function loadAdsterraGlobals() {
    if (primary !== "adsterra" && fallback !== "adsterra") return;
    var a = cfg.adsterra || {};

    // 1. Popunder script once in <head> (top-level page only)
    if (placementEnabled("popunder") && isHttpsUrl(a.popunderSrc) && !document.querySelector("script[data-lunar-popunder]")) {
      var ps = document.createElement("script");
      ps.setAttribute("data-cfasync", "false");
      ps.setAttribute("data-lunar-popunder", "1");
      ps.src = a.popunderSrc;
      document.head.appendChild(ps);
    }

    // 2. Social Bar script once on top-level page
    if (placementEnabled("socialBar") && isHttpsUrl(a.socialBarSrc) && !document.querySelector("script[data-lunar-socialbar]")) {
      var sb = document.createElement("script");
      sb.setAttribute("data-cfasync", "false");
      sb.setAttribute("data-lunar-socialbar", "1");
      sb.src = a.socialBarSrc;
      (document.body || document.head).appendChild(sb);
    }

    // 3. Wire optional subtle "Sponsor" direct link in homepage footer if configured
    if (isHttpsUrl(a.directLink)) {
      var legal = document.querySelector(".dock-legal");
      if (legal && !legal.querySelector("[data-lunar-sponsor]")) {
        var sep = document.createElement("span");
        sep.textContent = "·";
        var link = document.createElement("a");
        link.href = a.directLink;
        link.target = "_blank";
        link.rel = "noopener noreferrer sponsored";
        link.setAttribute("data-lunar-sponsor", "1");
        link.textContent = "Sponsor";
        legal.appendChild(sep);
        legal.appendChild(link);
      }
    }
  }

  /* ---------------- AdSense script bootstrap (loaded ONCE) ---------------- */
  var adsenseState = "idle";
  var adsenseQueue = [];

  function flushAdsenseQueue() {
    while (adsenseQueue.length) {
      var fn = adsenseQueue.shift();
      try { fn(); } catch (e) {}
    }
  }

  function ensureAdsenseScript(client, onReady, onFail) {
    if (adsenseState === "ready") { onReady(); return; }
    if (adsenseState === "failed") { if (onFail) onFail(); return; }
    adsenseQueue.push(onReady);
    if (adsenseState === "loading") return;

    var existing = document.querySelector("script[data-lunar-ads]");
    if (existing) {
      adsenseState = "ready";
      flushAdsenseQueue();
      return;
    }

    adsenseState = "loading";
    var s = document.createElement("script");
    s.async = true;
    s.crossOrigin = "anonymous";
    s.setAttribute("data-lunar-ads", "1");
    s.src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(client);
    s.onload = function () {
      adsenseState = "ready";
      flushAdsenseQueue();
    };
    s.onerror = function () {
      adsenseState = "failed";
      adsenseQueue = [];
      console.warn("[lunar ads] Ad script could not load (network/ad blocker).");
      if (onFail) onFail();
    };
    document.head.appendChild(s);
  }

  /* ---------------- per-provider slot renderers ---------------- */
  function clearSlotBody(el) {
    Array.prototype.slice.call(el.children).forEach(function (child) {
      if (!child.classList.contains("ad-label")) {
        child.remove();
      }
    });
  }

  function markLoading(el) {
    el.classList.remove("ad-ready");
    el.classList.add(inViewer(el) ? "ad-reserving" : "ad-pending");
  }

  function renderAdsterra(el, placement, opts) {
    var pick = pickAdsterraUnit(placement, el.dataset.feedIdx || 0);
    if (!pick) return false;
    if (pick.kind === "banner" && opts && opts.swap) return renderAdsterraBanner(el, pick.unit, opts);
    clearSlotBody(el);

    if (pick.kind === "native") {
      el.classList.add("ad-pending");
      el.classList.remove("ad-ready");
      var wrap = document.createElement("div");
      wrap.className = "ad-native-wrap";
      var container = document.createElement("div");
      container.id = pick.containerId;
      wrap.appendChild(container);
      el.appendChild(wrap);

      if (!document.querySelector('script[data-lunar-native="' + pick.containerId + '"]')) {
        var ns = document.createElement("script");
        ns.async = true;
        ns.setAttribute("fetchpriority", "high");
        ns.setAttribute("data-cfasync", "false");
        ns.setAttribute("data-lunar-native", pick.containerId);
        ns.src = pick.src;
        el.appendChild(ns);
      }

      // Poll quietly off-screen; reveal only if Native Banner actually populates.
      var nativeElapsed = 0;
      var nativeTimer = setInterval(function () {
        if (!el.isConnected || el.hidden) { clearInterval(nativeTimer); return; }
        if (container.children.length > 0 && container.offsetHeight >= 20) {
          clearInterval(nativeTimer);
          revealSlot(el);
          return;
        }
        nativeElapsed += 250;
        if (nativeElapsed >= 4000) {
          clearInterval(nativeTimer);
          var b = (cfg.adsterra && cfg.adsterra.banners) || {};
          var fb = pickHorizontalBanner(b, window.innerWidth - 40);
          if (fb) renderAdsterraBanner(el, fb);
          else hideEl(el);
        }
      }, 250);
      return true;
    }

    return renderAdsterraBanner(el, pick.unit);
  }

  function hasAdsterraCreative(ifr) {
    try {
      var doc = ifr.contentDocument;
      if (!doc || !doc.body) return false;
      var nodes = doc.body.children;
      for (var i = 0; i < nodes.length; i++) {
        var tag = nodes[i].tagName;
        if (tag === "SCRIPT" || tag === "STYLE" || tag === "NOSCRIPT") continue;
        if (tag === "IFRAME" || tag === "IMG" || tag === "A" || tag === "CANVAS" || tag === "VIDEO" || nodes[i].offsetHeight >= 10) {
          return true;
        }
      }
    } catch (e) {
      // Cross-origin navigation inside iframe means an ad loaded.
      return true;
    }
    return false;
  }

  function renderAdsterraBanner(el, u, opts) {
    // Refresh of a slot that is already showing a creative: load the new banner
    // invisibly on top and swap only once it has rendered. If it fails, keep the
    // old creative. The slot never leaves the layout, so nothing beside it moves.
    var previous = (opts && opts.swap && el.classList.contains("ad-ready"))
      ? el.querySelector("iframe.ad-adsterra-iframe")
      : null;
    if (!previous) {
      clearSlotBody(el);
      markLoading(el);
      el.classList.toggle("ad-rail-short", u.height === 300);
    }

    // Isolated srcdoc iframe so window.atOptions never collides across multiple banners,
    // without sandbox so the browser sends the real site Referer for Adsterra domain verification.
    var ifr = document.createElement("iframe");
    ifr.className = "ad-iframe ad-adsterra-iframe";
    ifr.width = String(u.width);
    ifr.height = String(u.height);
    ifr.style.width = u.width + "px";
    ifr.style.height = u.height + "px";
    ifr.scrolling = "no";
    ifr.title = "Advertisement";
    ifr.setAttribute("referrerpolicy", "no-referrer-when-downgrade");
    ifr.srcdoc =
      "<!doctype html><html><head><style>html,body{margin:0;padding:0;overflow:hidden;background:transparent;display:grid;place-items:center;width:100%;height:100%;}</style></head><body>" +
      "<script>atOptions={'key':'" + u.key + "','format':'iframe','height':" + u.height + ",'width':" + u.width + ",'params':{}};<\/script>" +
      "<script data-cfasync='false' src='" + u.src + "'><\/script>" +
      "</body></html>";
    if (previous) ifr.classList.add("ad-iframe-incoming");
    el.appendChild(ifr);

    // Stay invisible until a real creative actually renders; if blocked or
    // unfilled after 4.5s, give up silently.
    var elapsed = 0;
    var timer = setInterval(function () {
      if (!el.isConnected || el.hidden || !ifr.isConnected) { clearInterval(timer); return; }
      if (hasAdsterraCreative(ifr)) {
        clearInterval(timer);
        if (previous) {
          if (previous.isConnected) previous.remove();
          ifr.classList.remove("ad-iframe-incoming");
          el.classList.toggle("ad-rail-short", u.height === 300);
        } else {
          revealSlot(el);
        }
        return;
      }
      elapsed += 250;
      if (elapsed >= 4500) {
        clearInterval(timer);
        if (previous) ifr.remove();
        else hideEl(el);
      }
    }, 250);
    return true;
  }

  function renderCustom(el, placement) {
    var conf = validCustom(placement);
    if (!conf) return false;
    clearSlotBody(el);
    var wrap = document.createElement("div");
    wrap.className = "ad-custom-wrap";
    wrap.innerHTML = conf.html;
    el.appendChild(wrap);
    return true;
  }

  function renderAdsense(el, placement, allowFallback) {
    var conf = validAdsense(placement);
    if (!conf) return false;

    var meta = PLACEMENT_META[placement] || PLACEMENT_META.home;
    clearSlotBody(el);

    var ins = document.createElement("ins");
    ins.className = "adsbygoogle";
    ins.style.display = "block";
    ins.setAttribute("data-ad-client", conf.client);
    ins.setAttribute("data-ad-slot", conf.slot);
    ins.setAttribute("data-ad-format", meta.format || "auto");
    if (meta.responsive) {
      ins.setAttribute("data-full-width-responsive", "true");
    }
    el.appendChild(ins);

    function handleUnfilled() {
      if (allowFallback && fallback && renderWithProvider(el, placement, fallback, false)) return;
      hideEl(el);
    }

    ensureAdsenseScript(
      conf.client,
      function () {
        if (el.hidden || !el.isConnected) return;
        try {
          (window.adsbygoogle = window.adsbygoogle || []).push({});
        } catch (e) {
          console.warn("[lunar ads] AdSense push failed (" + placement + "):", e);
        }
      },
      handleUnfilled
    );

    if (window.MutationObserver) {
      var mo = new MutationObserver(function () {
        if (ins.getAttribute("data-ad-status") === "unfilled") {
          mo.disconnect();
          handleUnfilled();
        }
      });
      mo.observe(ins, { attributes: true, attributeFilter: ["data-ad-status"] });
    }
    return true;
  }

  function renderWithProvider(el, placement, providerName, allowFallback) {
    if (providerName === "adsterra") return renderAdsterra(el, placement);
    if (providerName === "adsense") return renderAdsense(el, placement, allowFallback);
    if (providerName === "custom") return renderCustom(el, placement);
    return false;
  }

  /* ---------------- visibility & lazy mounting ---------------- */
  function hasHiddenAncestor(el) {
    var cur = el;
    while (cur && cur !== document.body) {
      if (cur.hidden) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  function isLayoutVisible(el) {
    if (!el || !el.isConnected) return false;
    if (hasHiddenAncestor(el.parentElement)) return false;
    var cs = window.getComputedStyle(el);
    if (cs.display === "none" || cs.visibility === "hidden") return false;
    return el.offsetWidth > 0;
  }

  function mountSlot(el) {
    if (!el || el.dataset.adMounted === "1") return;
    var placement = el.getAttribute("data-ad-placement") || "home";
    if (!placementEnabled(placement)) {
      hideEl(el);
      return;
    }
    if (!hasValidProvider(primary, placement) && !(fallback && hasValidProvider(fallback, placement))) {
      hideEl(el);
      return;
    }

    el.hidden = false;
    if (!isLayoutVisible(el)) {
      if (hasHiddenAncestor(el.parentElement)) el.hidden = true;
      return;
    }

    el.dataset.adMounted = "1";
    el.dataset.adLastMount = String(Date.now());
    if (el.id === "ad-rail-left" || el.id === "ad-rail-right") {
      syncRailBodyClass();
    }

    var ok = renderWithProvider(el, placement, primary, true);
    if (!ok && fallback) {
      ok = renderWithProvider(el, placement, fallback, false);
    }
    if (!ok) {
      el.dataset.adMounted = "";
      hideEl(el);
    }
  }

  // In-feed slots load lazily as they scroll near the viewport
  var feedObserver = ("IntersectionObserver" in window)
    ? new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          feedObserver.unobserve(entry.target);
          entry.target.dataset.adObserved = "";
          mountSlot(entry.target);
        });
      }, { rootMargin: "300px 0px" })
    : null;

  // opts.deferOpenViewers: don't start NEW slots inside a game/proxy viewer that
  // is already open (ramp-up unlocks and window resizes happen mid-session);
  // they mount the next time that viewer opens instead of squeezing the frame.
  function scan(root, opts) {
    var scope = root || document;
    var defer = !!(opts && opts.deferOpenViewers);
    Array.prototype.slice.call(scope.querySelectorAll(".ad-slot")).forEach(function (el) {
      if (el.dataset.adMounted === "1") return;
      if (hasHiddenAncestor(el.parentElement)) return;
      if (defer && inOpenViewer(el)) return;
      var placement = el.getAttribute("data-ad-placement");
      if (feedObserver && PLACEMENT_META[placement] && PLACEMENT_META[placement].feed) {
        if (!placementEnabled(placement)) return;
        if (el.dataset.adObserved === "1") return;
        el.hidden = false;
        el.dataset.adObserved = "1";
        feedObserver.observe(el);
        return;
      }
      mountSlot(el);
    });
  }

  function createSlot(placement, className) {
    if (!placementConfigured(placement)) return null;
    var el = document.createElement("aside");
    el.className = className || "ad-slot";
    el.setAttribute("data-ad-placement", placement);
    el.setAttribute("aria-label", "Advertisement");
    el.hidden = true;
    if (PLACEMENT_META[placement] && PLACEMENT_META[placement].feed) {
      el.dataset.feedIdx = String(feedCounter++);
    }
    return el;
  }

  if (rampCfg) {
    var lastStages = unlockedStageCount();

    function applyServerSeconds(sec) {
      var n = Number(sec);
      if (!Number.isFinite(n) || n < 0) return;
      if (n > usageSec) {
        usageSec = Math.floor(n);
        saveUsageSec(usageSec);
      }
      var nowStages = unlockedStageCount();
      if (nowStages > lastStages) {
        lastStages = nowStages;
        scan(document, { deferOpenViewers: true });
      }
    }

    // Immediately pull server-side persisted usage time (immune to reload / localStorage clear)
    var usageUrl = window.LunarBackend ? window.LunarBackend.http("/api/ad-usage") : "/api/ad-usage";
    var usageCreds = window.LunarBackend ? window.LunarBackend.credentials() : "same-origin";
    if (window.fetch) {
      fetch(usageUrl, { credentials: usageCreds, cache: "no-store" })
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (d) { if (d && typeof d.seconds === "number") applyServerSeconds(d.seconds); })
        .catch(function () {});
    }

    var tickCount = 0;
    setInterval(function () {
      if (document.visibilityState === "hidden") return;
      usageSec += 5;
      saveUsageSec(usageSec);
      var nowStages = unlockedStageCount();
      if (nowStages > lastStages) {
        lastStages = nowStages;
        scan(document, { deferOpenViewers: true });
      }
      // Heartbeat server every 15s so server-side timer stays constant across reloads & incognito
      tickCount++;
      if (tickCount % 3 === 0 && window.fetch) {
        fetch(usageUrl, { method: "POST", credentials: usageCreds, cache: "no-store" })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) { if (d && typeof d.seconds === "number") applyServerSeconds(d.seconds); })
          .catch(function () {});
      }
    }, 5000);
  }

  function syncOverlayState() {
    var proxyOpen = document.getElementById("viewer") && !document.getElementById("viewer").hidden;
    var gameOpen = document.getElementById("game-viewer") && !document.getElementById("game-viewer").hidden;
    document.body.classList.toggle("ad-chrome-hidden", !!(proxyOpen || gameOpen));
  }

  function isInViewport(el) {
    var r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < window.innerHeight && r.right > 0 && r.left < window.innerWidth;
  }

  var REFRESH_MS = (cfg.refreshSeconds === 0) ? 0 : Math.max(30, Number(cfg.refreshSeconds) || 90) * 1000;
  var NAV_REFRESH_MIN_MS = Math.min(45000, REFRESH_MS || 45000);

  // opts.allowRemount: also retry empty slots (used when a view has just been
  // opened). The periodic timer only swaps creatives that are already showing
  // inside an open game/proxy viewer, so it can never resize the frame.
  function refreshSlot(el, minAgeMs, opts) {
    if (!el || !el.isConnected || primary !== "adsterra") return;
    if (!(opts && opts.allowRemount) && inOpenViewer(el) && !el.classList.contains("ad-ready")) return;
    if (document.visibilityState === "hidden") return;
    // Never touch ads while a game or page is fullscreen or has pointer lock.
    if (document.fullscreenElement || document.pointerLockElement) return;
    var placement = el.getAttribute("data-ad-placement") || "home";
    if (!placementEnabled(placement)) return;
    if (hasHiddenAncestor(el.parentElement)) return;
    // Don't re-run the one-shot Native Banner script if it's actively showing
    if (placement === "home" && el.querySelector(".ad-native-wrap")) return;

    var last = Number(el.dataset.adLastMount || 0);
    if (minAgeMs && last && (Date.now() - last) < minAgeMs) return;

    var wasHidden = el.hidden;
    el.hidden = false;
    if (!isLayoutVisible(el) || !isInViewport(el)) {
      // Put a previously hidden (unfilled) slot back exactly as it was instead
      // of leaving an empty box in the layout.
      if (wasHidden || hasHiddenAncestor(el.parentElement)) el.hidden = true;
      return;
    }

    el.dataset.adMounted = "1";
    el.dataset.adLastMount = String(Date.now());
    if (el.id === "ad-rail-left" || el.id === "ad-rail-right") syncRailBodyClass();
    var ok = renderAdsterra(el, placement, { swap: true });
    if (!ok) {
      el.dataset.adMounted = "";
      hideEl(el);
    }
  }

  function refreshVisible(root, minAgeMs, opts) {
    if (document.visibilityState === "hidden" || primary !== "adsterra") return;
    var scope = root || document;
    Array.prototype.slice.call(scope.querySelectorAll(".ad-slot")).forEach(function (el) {
      refreshSlot(el, minAgeMs, opts);
    });
  }

  if (REFRESH_MS > 0 && primary === "adsterra") {
    setInterval(function () {
      refreshVisible(document, REFRESH_MS - 1000);
    }, Math.min(30000, REFRESH_MS));
  }

  if (window.MutationObserver) {
    ["apps-view", "games-view", "game-viewer", "chat-panel", "viewer"].forEach(function (id) {
      var panel = document.getElementById(id);
      if (!panel) return;
      var mo = new MutationObserver(function () {
        syncOverlayState();
        if (!panel.hidden) {
          requestAnimationFrame(function () {
            scan(panel);
            refreshVisible(panel, NAV_REFRESH_MIN_MS, { allowRemount: true });
          });
        } else if (id === "viewer" || id === "game-viewer") {
          requestAnimationFrame(function () {
            scan(document, { deferOpenViewers: true });
            refreshVisible(document, NAV_REFRESH_MIN_MS);
          });
        }
      });
      mo.observe(panel, { attributes: true, attributeFilter: ["hidden"] });
    });
  }

  var resizeTimer = null;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { scan(document, { deferOpenViewers: true }); }, 250);
  });

  api.isActive = function () { return true; };
  api.mountSlot = mountSlot;
  api.scan = scan;
  api.refresh = function (root) { refreshVisible(root, NAV_REFRESH_MIN_MS, { allowRemount: true }); };
  api.createSlot = createSlot;

  loadAdsterraGlobals();
  syncOverlayState();
  scan(document);
  // Ads start after an async server check, so pages that already drew their
  // content (e.g. the games grid's in-feed slots) listen for this and redraw.
  try { window.dispatchEvent(new Event("lunar:ads-ready")); } catch (e) {}
  }
})();
