/* Lunar — night-themed proxy UI:
 * multi-tab browser, bookmarks & history, live search suggestions,
 * custom cloaks, panic key/URL, anti-close, themes, performance mode,
 * ad-block toggle, DevTools (Eruda), backup export/import, and custom apps. */
(function () {
  "use strict";
  // The site's name in visible text (brand-config.js; src/brand.mjs).
  var brandText = self.lunarBrandText || function (s) { return s; };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  /* ---------------- settings ---------------- */
  var PERF_PRESETS = {
    ultra: {
      stars: false, constellations: false, fpsCap: true,
      ambient: false, blur: false, animations: false, shadows: false, lazyGrid: true
    },
    balanced: {
      stars: true, constellations: false, fpsCap: true,
      ambient: false, blur: false, animations: true, shadows: false, lazyGrid: true
    },
    regular: {
      stars: true, constellations: true, fpsCap: false,
      ambient: true, blur: true, animations: true, shadows: true, lazyGrid: false
    }
  };
  var PERF_HINTS = {
    ultra: "(max speed · Chromebook / low-GPU)",
    balanced: "(lighter visuals · smooth 30fps sky)",
    regular: "(default · full visuals)",
    custom: "(custom mix)"
  };
  // DuckDuckGo by default: Google keeps asking for a reCAPTCHA through the
  // proxy (its shared exit addresses are flagged). Google stays selectable.
  var DEFAULTS = {
    engine: "duckduckgo",
    transport: "auto",
    openMode: "embed",
    cloak: "none",
    customCloakTitle: "",
    customCloakIcon: "",
    theme: "midnight",
    perfMode: false,
    perfLevel: "regular",
    perfAdvanced: false,
    perfOpts: Object.assign({}, PERF_PRESETS.regular),
    adBlock: true,
    panicKey: "`",
    panicUrl: "https://classroom.google.com",
    panicAction: "url",
    panicCover: "black",
    antiClose: true,
    blockShortcuts: false, // keylock.js: block browser shortcuts (games)
    autoBlank: false,
    relayAutoSwitch: true, // proxy.js: retry on the next relay if one fails
    blockWebrtc: false // proxy.js: no RTCPeerConnection in proxied pages
  };
  var ENGINES = {
    google: { name: "Google", url: "https://www.google.com/search?q=%s" },
    duckduckgo: { name: "DuckDuckGo", url: "https://duckduckgo.com/?q=%s" },
    bing: { name: "Bing", url: "https://www.bing.com/search?q=%s" },
    brave: { name: "Brave", url: "https://search.brave.com/search?q=%s" }
  };
  var settings = Object.assign({}, DEFAULTS);
  var hadSavedSettings = false;
  try { hadSavedSettings = !!localStorage.getItem("lunar:settings"); } catch (e) {}
  try { Object.assign(settings, JSON.parse(localStorage.getItem("lunar:settings") || "{}")); } catch (e) {}
  // In the installed app (keylock.js), "Block browser shortcuts" is on until
  // switched off: Ctrl+W can be stopped there, and that's what it's for.
  var inApp = !!(window.SeleneKeyLock && window.SeleneKeyLock.isApp());
  if (inApp) {
    var savedBlock;
    try { savedBlock = JSON.parse(localStorage.getItem("lunar:settings") || "{}").blockShortcuts; } catch (e) {}
    if (typeof savedBlock !== "boolean") settings.blockShortcuts = true;
  }
  // The proxied ad & tracker blocker is on by default (Dec 2026). Older saved
  // settings stored adBlock: false without anyone choosing it; only a visitor
  // who used the toggle since (adBlockChosen) keeps it off.
  if (!settings.adBlockChosen) settings.adBlock = true;
  // Older saved settings hold the old default ("google") without anyone having
  // picked it: move those to the new default; a deliberate choice is kept.
  if (settings.engine === "google" && !settings.engineChosen) settings.engine = DEFAULTS.engine;
  // Ultraviolet was removed (Dec 2026): Scramjet is the only engine now.
  if ("proxyEngine" in settings) { delete settings.proxyEngine; try { localStorage.setItem("lunar:settings", JSON.stringify(settings)); } catch (e) {} }
  // Migrate legacy boolean perfMode -> 3-state perfLevel + perfOpts
  if (!settings.perfLevel || !PERF_PRESETS[settings.perfLevel] && settings.perfLevel !== "custom") {
    settings.perfLevel = settings.perfMode ? "ultra" : "regular";
  }
  if (settings.perfMode && settings.perfLevel === "regular" && !localStorage.getItem("lunar:perf-v2")) {
    settings.perfLevel = "ultra";
    settings.perfOpts = Object.assign({}, PERF_PRESETS.ultra);
  }
  localStorage.setItem("lunar:perf-v2", "1");
  var basePreset = PERF_PRESETS[settings.perfLevel] || PERF_PRESETS.regular;
  settings.perfOpts = Object.assign({}, basePreset, settings.perfOpts || {});

  /* Auto performance, for school Chromebooks and other slow devices. Until
   * someone picks a performance level themselves (settings.perfChosen):
   *  - a first visit from a slow device starts lighter (slowDeviceLevel);
   *  - if the homepage visibly struggles, step down one level (watchFrameRate).
   * A level the visitor chose is never changed. */
  function slowDeviceLevel() {
    var cores = navigator.hardwareConcurrency || 0, mem = navigator.deviceMemory || 0;
    if ((cores && cores <= 2) || (mem && mem <= 2)) return "ultra";
    // Plenty of ordinary laptops have 4 cores; only with little memory too.
    if (/CrOS/.test(navigator.userAgent || "") || (cores && cores <= 4 && mem && mem <= 4)) return "balanced";
    return "";
  }
  if (!hadSavedSettings && !settings.perfChosen) {
    var autoLevel = slowDeviceLevel();
    if (autoLevel) {
      settings.perfLevel = autoLevel;
      settings.perfOpts = Object.assign({}, PERF_PRESETS[autoLevel]);
      settings.perfAuto = true;
    }
  }
  function saveSettings() { localStorage.setItem("lunar:settings", JSON.stringify(settings)); localChanged("settings"); }
  // Tells sync.js (cloud sync for signed-in accounts) that something changed here.
  function localChanged(what) {
    try { window.dispatchEvent(new CustomEvent("lunar:local-change", { detail: { what: what } })); } catch (e) {}
  }
  // For scripts that keep their own settings in lunar:settings (weather.js).
  window.LunarSettings = {
    get: function (k) { return settings[k]; },
    set: function (patch) { for (var k in patch) settings[k] = patch[k]; saveSettings(); }
  };

  function detectPerfPreset(opts) {
    var keys = Object.keys(PERF_PRESETS.regular);
    var names = ["ultra", "balanced", "regular"];
    for (var i = 0; i < names.length; i++) {
      var p = PERF_PRESETS[names[i]];
      var match = true;
      for (var k = 0; k < keys.length; k++) {
        if (!!opts[keys[k]] !== !!p[keys[k]]) { match = false; break; }
      }
      if (match) return names[i];
    }
    return "custom";
  }

  function safeHttpUrl(raw) {
    var t = String(raw || "").trim();
    if (!t) return "";
    // Same-origin path only — "//host" would be a protocol-relative URL to another site.
    if (t.charAt(0) === "/" && t.charAt(1) !== "/" && t.charAt(1) !== "\\") return t;
    if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(t)) t = "https://" + t;
    try {
      var u = new URL(t);
      if (u.protocol === "https:" || u.protocol === "http:") return u.href;
    } catch (e) {}
    return "";
  }
  function safeIconUrl(raw) {
    var t = String(raw || "").trim();
    if (!t) return "";
    if (/^data:image\//i.test(t)) return t;
    return safeHttpUrl(t);
  }

  /* ---------------- toast ---------------- */
  var toastTimer;
  /* Toasts: on screen just long enough to read (about 1.8 s, plus a little per
   * word, 4.5 s at most), and gone at a tap, a click or a swipe. */
  function hideToast() {
    var t = $("#toast");
    clearTimeout(toastTimer);
    if (t) { t.classList.remove("show"); t.style.transform = ""; t.style.opacity = ""; }
  }
  function toast(msg, ms) {
    var t = $("#toast");
    if (!t) return;
    t.textContent = brandText(msg);
    t.classList.add("show");
    clearTimeout(toastTimer);
    var readMs = Math.min(4000, Math.max(1800, 1400 + String(msg || "").length * 40));
    toastTimer = setTimeout(hideToast, Math.min(4500, ms || readMs));
  }
  window.LunarToast = toast;
  (function () {
    var t = $("#toast");
    if (!t) return;
    var start = null;
    t.addEventListener("pointerdown", function (e) { start = { x: e.clientX, y: e.clientY }; try { t.setPointerCapture(e.pointerId); } catch (err) {} });
    t.addEventListener("pointermove", function (e) {
      if (!start) return;
      var dx = e.clientX - start.x, dy = Math.max(0, e.clientY - start.y);
      t.style.transition = "none";
      t.style.transform = "translateX(calc(-50% + " + dx + "px)) translateY(" + dy + "px)";
      t.style.opacity = String(Math.max(0.2, 1 - (Math.abs(dx) + dy) / 160));
    });
    t.addEventListener("pointerup", function () { start = null; t.style.transition = ""; hideToast(); });
    t.addEventListener("pointercancel", function () { start = null; t.style.transition = ""; t.style.transform = ""; t.style.opacity = ""; });
  })();

  /* ---------------- apps that need WebGPU (Blender) ----------------
   * Blender can't run inside the proxy (it needs WebGPU and threads, which a
   * proxied frame can't get), so it's the one app that opens outside Lunar.
   * Never silently: without WebGPU a card says it needs a newer browser or
   * device (no broken page); with it, a card says why it opens in its own tab. */
  function hasWebGPU() {
    if (!navigator.gpu || typeof navigator.gpu.requestAdapter !== "function") return Promise.resolve(false);
    return Promise.race([
      navigator.gpu.requestAdapter().then(function (a) { return !!a; }, function () { return false; }),
      new Promise(function (r) { setTimeout(function () { r(false); }, 2500); }),
    ]);
  }
  function appCard(title, text, actions) {
    var old = document.getElementById("app-card-modal");
    if (old) old.remove();
    var m = document.createElement("div");
    m.id = "app-card-modal";
    m.className = "modal";
    m.setAttribute("role", "dialog");
    m.setAttribute("aria-modal", "true");
    m.setAttribute("aria-label", title);
    var card = document.createElement("div"); card.className = "modal-card";
    var head = document.createElement("div"); head.className = "modal-head";
    var h = document.createElement("h2"); h.textContent = brandText(title);
    var x = document.createElement("button"); x.className = "icon-btn"; x.setAttribute("aria-label", "Close");
    x.innerHTML = '<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    head.append(h, x);
    var body = document.createElement("div"); body.className = "modal-body";
    var p = document.createElement("p"); p.className = "modal-sub"; p.textContent = brandText(text);
    var row = document.createElement("div"); row.className = "app-card-actions";
    row.style.cssText = "display:flex;gap:10px;justify-content:flex-end;flex-wrap:wrap";
    var close = function () { m.remove(); };
    (actions || [{ label: "OK" }]).forEach(function (a, i) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = i === 0 ? "primary-btn" : "ghost-btn";
      btn.style.padding = "11px 18px";
      btn.textContent = a.label;
      btn.addEventListener("click", function () { close(); if (a.run) a.run(); });
      row.appendChild(btn);
    });
    body.append(p, row);
    card.append(head, body);
    m.appendChild(card);
    x.addEventListener("click", close);
    m.addEventListener("click", function (e) { if (e.target === m) close(); });
    document.body.appendChild(m);
    var first = row.querySelector("button");
    if (first) setTimeout(function () { first.focus(); }, 30);
    return m;
  }
  function appNeedsWebGPU(q) {
    hasWebGPU().then(function (ok) {
      if (!ok) {
        appCard(q.name + " needs a newer browser or device",
          q.name + " runs on WebGPU, which this browser or device doesn't support yet. Try the latest Chrome or Edge on a recent computer. On a Chromebook it needs an up-to-date ChromeOS and a graphics chip that supports WebGPU.");
        return;
      }
      var host = "";
      try { host = new URL(q.url).hostname; } catch (e) {}
      appCard(q.name + " opens in its own tab",
        q.name + " needs WebGPU and threads, which it can't get inside Lunar's proxy, so it opens directly in a new tab" + (host ? " (" + host + ")" : "") + ", outside Lunar. A school filter can see that address.",
        [{ label: "Open " + q.name, run: function () { window.open(q.url, "_blank", "noopener"); } }, { label: "Cancel" }]);
    });
  }

  /* ---------------- status ---------------- */
  function setStatus(state, label) {
    var dot = $("#status-dot"), txt = $("#status-text");
    dot.className = "dot " + state;
    txt.textContent = label;
  }

  /* ---------------- appearance (themes + 3-state performance mode) ---------------- */
  var starLoopRunning = false;
  var starRafId = 0;
  var onPerfChanged = null;
  function applyAppearance() {
    var root = document.documentElement;
    var th = settings.theme || "midnight";
    if (th === "midnight") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", th);
    if (window.LunarTheme) window.LunarTheme.applyFor(th); // custom theme (custom-theme.js)

    var opts = settings.perfOpts || PERF_PRESETS.regular;
    var lvl = detectPerfPreset(opts);
    settings.perfLevel = lvl;
    settings.perfMode = (lvl === "ultra");

    if (lvl === "regular") root.removeAttribute("data-perf");
    else root.setAttribute("data-perf", lvl);

    function setFlag(attr, val, offVal) {
      if (val) root.removeAttribute(attr);
      else root.setAttribute(attr, offVal || "off");
    }
    setFlag("data-perf-stars", !!opts.stars && !themeOff("stars"));
    setFlag("data-perf-ambient", !!opts.ambient && !themeOff("particles"));
    setFlag("data-perf-blur", !!opts.blur);
    setFlag("data-perf-anim", !!opts.animations);
    setFlag("data-perf-shadows", !!opts.shadows);
    if (opts.lazyGrid) root.setAttribute("data-perf-lazy", "on");
    else root.removeAttribute("data-perf-lazy");

    var kbd = $("#panic-kbd");
    if (kbd) kbd.textContent = formatKeyLabel(settings.panicKey || "`");
    if (typeof onPerfChanged === "function") onPerfChanged();
    if (window.LunarWeather) window.LunarWeather.sync();
  }
  window.LunarApplyAppearance = applyAppearance;
  /* The theme can only turn sky effects off (stealth, or a custom theme), never on. */
  function themeOff(kind) {
    if (settings.theme === "stealth") return true;
    var T = window.LunarTheme;
    return !!T && (kind === "stars" ? T.starsOff() : T.particlesOff());
  }
  function formatKeyLabel(k) {
    if (k === " ") return "Space";
    if (k === "Escape") return "Esc";
    return k || "`";
  }

  /* ---------------- tab cloak ---------------- */
  function activeCloakInfo() {
    if (settings.cloak === "custom" && settings.customCloakTitle) {
      return {
        title: settings.customCloakTitle,
        icon: safeIconUrl(settings.customCloakIcon) || "/assets/icons/moon.svg"
      };
    }
    var c = (window.LUNAR_CLOAKS || {})[settings.cloak];
    return c || null;
  }
  function applyCloak() {
    var c = activeCloakInfo();
    var link = $("link[rel~='icon']") || document.createElement("link");
    link.rel = "icon";
    if (c) { document.title = c.title; link.href = c.icon; }
    else { document.title = brandText("Lunar"); link.href = (self.LUNAR_BRAND && self.LUNAR_BRAND.logo) || "/assets/icons/moon.svg"; }
    if (!link.parentNode) document.head.appendChild(link);
  }
  // panic.js re-applies the cloak after the cover screen comes down.
  window.LunarApplyCloak = applyCloak;

  /* ---------------- URL handling ---------------- */
  /* A page address the address bar, tab titles and History may show: http(s)
   * only. Pages and ads inside the proxy navigate to javascript:, data: or
   * blob: addresses (Scramjet reports those back unchanged); those are never
   * shown, and the bar keeps the last real address. */
  function isPageUrl(u) {
    return /^https?:\/\//i.test(String(u || "").replace(/^[\s\u0000-\u001f]+/, ""));
  }
  function toURL(raw) {
    var t = (raw || "").trim();
    if (!t) return null;
    // Typed or pasted javascript:/data:/blob:/vbscript: text is searched for,
    // never navigated to (scheme matched loosely, as browsers do).
    if (/^(javascript|data|blob|vbscript|file)\s*:/i.test(t.replace(/[\u0000-\u001f]/g, ""))) {
      var engJs = ENGINES[settings.engine] || ENGINES.google;
      return engJs.url.replace("%s", encodeURIComponent(t));
    }
    if (/^https?:\/\//i.test(t)) return t;
    // .onion sites almost always serve plain http:// (Tor already encrypts the
    // connection); defaulting them to https:// fails with "tls handshake eof".
    if (/^[\w-]+(\.[\w-]+)*\.onion(:\d+)?([/?#].*)?$/i.test(t)) return "http://" + t;
    if (/^[\w-]+(\.[\w-]+)+(:\d+)?([/?#].*)?$/.test(t) && !/\s/.test(t)) return "https://" + t;
    if (/^localhost(:\d+)?/.test(t)) return "http://" + t;
    var eng = ENGINES[settings.engine] || ENGINES.google;
    return eng.url.replace("%s", encodeURIComponent(t));
  }
  function hostLabel(url) {
    try { return new URL(url).hostname.replace(/^www\./, ""); }
    catch (e) { return url || "New Tab"; }
  }

  /* ---------------- bookmarks & history ---------------- */
  var BM_KEY = "lunar:bookmarks";
  var HIST_KEY = "lunar:history";
  function loadList(key) {
    try {
      var arr = JSON.parse(localStorage.getItem(key) || "[]");
      return Array.isArray(arr) ? arr : [];
    } catch (e) { return []; }
  }
  function saveList(key, arr) {
    try { localStorage.setItem(key, JSON.stringify(arr)); } catch (e) {}
    localChanged(key === BM_KEY ? "bookmarks" : "history");
    if (key === BM_KEY) renderHomeBookmarks();
  }
  var BM_MAX = 200;
  /* Bookmarks on the start page, under the search box (the first 8). Titles
   * and addresses only ever go in with textContent. */
  function renderHomeBookmarks() {
    var box = document.getElementById("home-bookmarks");
    if (!box) return;
    box.textContent = "";
    var list = (typeof bookmarks !== "undefined" && bookmarks) || [];
    box.hidden = !list.length;
    list.slice(0, 8).forEach(function (b) {
      var a = document.createElement("button");
      a.type = "button";
      a.className = "home-bm";
      a.textContent = b.title || hostLabel(b.url);
      a.title = b.url;
      a.addEventListener("click", function () { launch(b.url); });
      box.appendChild(a);
    });
    var all = document.createElement("button");
    all.type = "button";
    all.className = "home-bm home-bm-all";
    all.textContent = list.length > 8 ? "All bookmarks (" + list.length + ")" : "Bookmarks";
    all.addEventListener("click", function () { openLibrary("bookmarks"); });
    box.appendChild(all);
  }
  var bookmarks = loadList(BM_KEY);
  var historyItems = loadList(HIST_KEY);

  function isBookmarked(url) {
    return !!url && bookmarks.some(function (b) { return b.url === url; });
  }
  function toggleBookmark(url, title) {
    if (!url) return;
    var idx = bookmarks.findIndex(function (b) { return b.url === url; });
    if (idx >= 0) {
      bookmarks.splice(idx, 1);
      saveList(BM_KEY, bookmarks);
      toast("Bookmark removed");
    } else {
      bookmarks.unshift({ url: url, title: (title || hostLabel(url)).slice(0, 60), ts: Date.now() });
      bookmarks = bookmarks.slice(0, BM_MAX);
      saveList(BM_KEY, bookmarks);
      toast("Bookmarked ★");
    }
    syncBookmarkStar();
    renderLibrary();
  }
  /* One entry per page visit. kind (from noteUrl, the tab's own navigation
   * list): "launch" or "new" = a new visit; "redirect" = where the last visit
   * really went (update that entry); "same" = the same page again (only the
   * title can change); "moved" = Back/Forward (a visit, but never a repeat of
   * the newest entry). The same address twice in a row is never two entries. */
  function recordHistory(url, title, kind) {
    if (!url || !/^https?:\/\//i.test(url)) return;
    var top = historyItems[0], now = Date.now();
    var t = (title || hostLabel(url)).slice(0, 80);
    if (top && sameUrl(top.url, url)) {
      if (title) top.title = t;
      top.ts = now;
    } else if (kind === "same") {
      return;
    } else if (top && kind === "redirect") {
      var below = historyItems[1];
      if (below && sameUrl(below.url, url)) {
        historyItems.shift(); // redirected back to the page just before: one entry
        below.title = t;
        below.ts = now;
      } else {
        top.url = url;
        top.title = t;
        top.ts = now;
      }
    } else {
      historyItems.unshift({ url: url, title: t, ts: now });
      historyItems = historyItems.slice(0, 100);
    }
    saveList(HIST_KEY, historyItems);
  }
  /* The page's real title, for the tab and the history entry (pages that
   * change address without reloading only set it a moment later). */
  function refreshTitle(tab) {
    var t = "", url = tab.url;
    try {
      t = (tab.frame.contentDocument && tab.frame.contentDocument.title || "").trim();
      var href = tab.frame.contentWindow.location.href, i = href.indexOf(LunarProxy.prefix);
      if (i >= 0) url = LunarProxy.decode(href.slice(i + LunarProxy.prefix.length).split(/[?#]/)[0]);
    } catch (e) { return; }
    // When this page is left (a link clicked before the timers below ran),
    // save its title one last time.
    try {
      var w = tab.frame.contentWindow, d = tab.frame.contentDocument;
      tab.titleDoc = d; tab.titleUrl = url; tab.titleText = t;
      if (w && d && w.__lunarTitleHook !== d) {
        w.__lunarTitleHook = d;
        var pageUrl = url;
        w.addEventListener("pagehide", function () { try { titleForHistory(pageUrl, (d.title || "").trim()); } catch (e) {} });
      }
    } catch (e) {}
    if (!t) return;
    titleForHistory(url, t);
    if (sameUrl(url, tab.url) && t !== tab.title) { tab.title = t; renderTabs(); }
  }
  /* The newest history entry for this page (the visitor may already have
   * clicked on: then it's not the top one) gets its real title. */
  function titleForHistory(url, t) {
    if (!t) return;
    for (var k = 0; k < Math.min(5, historyItems.length); k++) {
      if (sameUrl(historyItems[k].url, url)) {
        if (historyItems[k].title !== t.slice(0, 80)) { historyItems[k].title = t.slice(0, 80); saveList(HIST_KEY, historyItems); }
        break;
      }
    }
  }
  function refreshTitleSoon(tab) {
    refreshTitle(tab);
    [300, 1200, 3000].forEach(function (ms) { setTimeout(function () { refreshTitle(tab); }, ms); });
  }

  /* ---------------- multi-tab proxy viewer ---------------- */
  var viewer = $("#viewer");
  var framesWrap = $("#frames-wrap");
  var initialFrame = $("#frame");
  var loader = $("#loader");
  var addrInput = $("#addr-input");
  var addrStar = $("#addr-star");
  var navBackBtn = $("#nav-back");
  var navFwdBtn = $("#nav-fwd");
  var tabsList = $("#tabs-list");

  var tabs = [];
  var activeTabId = null;
  var nextTabId = 1;

  function activeTab() {
    return tabs.filter(function (t) { return t.id === activeTabId; })[0] || null;
  }
  function activeFrame() {
    var t = activeTab();
    return (t && t.frame) || initialFrame;
  }

  function syncBookmarkStar() {
    if (!addrStar) return;
    var t = activeTab();
    var on = t && isBookmarked(t.url);
    addrStar.textContent = on ? "★" : "☆";
    addrStar.classList.toggle("on", !!on);
  }

  /* The new tab page (newtab.js) covers a tab that has no address yet. Its
   * search box and tiles open inside Selene, in that tab. */
  var newTabApi = {
    mount: framesWrap,
    open: function (raw) { launch(raw, { forceEmbed: true }); },
    links: function () {
      return bookmarks.map(function (b) { return { url: b.url, title: b.title, bookmark: true }; })
        .concat(historyItems.map(function (h) { return { url: h.url, title: h.title }; }));
    }
  };
  function syncNewTab() {
    if (!window.SeleneNewTab) return;
    var t = activeTab();
    window.SeleneNewTab.sync(!viewer.hidden && !!t && !t.url && !t.lazy, newTabApi);
  }

  function renderTabs() {
    saveTabsSoon();
    syncNewTab();
    if (!tabsList) return;
    if (tabDrag && tabDrag.moved) { tabDrag.renderLater = true; return; } // after the drop
    tabsList.textContent = "";
    tabs.forEach(function (t) {
      var btn = document.createElement("div");
      btn.className = "browser-tab" + (t.id === activeTabId ? " active" : "");
      btn.setAttribute("role", "tab");
      btn.setAttribute("aria-selected", t.id === activeTabId ? "true" : "false");
      btn.setAttribute("data-tab-id", String(t.id));
      btn.title = t.url || "New Tab";

      var dot;
      if (t.icon) {
        dot = document.createElement("img");
        dot.className = "browser-tab-icon";
        dot.alt = "";
        dot.src = t.icon;
        dot.draggable = false;
      } else {
        dot = document.createElement("span");
        dot.className = "browser-tab-dot";
      }
      var label = document.createElement("span");
      label.className = "browser-tab-title";
      label.textContent = t.title || hostLabel(t.url) || "New Tab";
      var close = document.createElement("span");
      close.className = "browser-tab-close";
      close.textContent = "×";
      close.setAttribute("role", "button");
      close.setAttribute("aria-label", "Close tab");
      close.addEventListener("click", function (e) {
        e.stopPropagation();
        closeTab(t.id);
      });

      btn.append(dot, label, close);
      btn.addEventListener("click", function () {
        if (tabDragJustEnded) return;
        activateTab(t.id);
      });
      // Middle click closes, like Chrome.
      btn.addEventListener("auxclick", function (e) { if (e.button === 1) { e.preventDefault(); closeTab(t.id); } });
      btn.addEventListener("mousedown", function (e) { if (e.button === 1) e.preventDefault(); }); // no autoscroll
      btn.addEventListener("pointerdown", function (e) { startTabDrag(e, t, btn); });
      tabsList.appendChild(btn);
    });
  }

  /* ---- reordering tabs: drag one along the bar (mouse, touch or pen) ----
   * The bar isn't redrawn while dragging; on release the tab moves to where
   * its middle is. */
  var tabDrag = null, tabDragJustEnded = false;
  function startTabDrag(e, t, el) {
    if (e.button !== 0 || (e.target.closest && e.target.closest(".browser-tab-close"))) return;
    tabDrag = { id: t.id, el: el, x: e.clientX, pointerId: e.pointerId, moved: false, to: -1 };
  }
  function tabDropIndex() {
    var from = tabs.findIndex(function (x) { return x.id === tabDrag.id; });
    var r = tabDrag.el.getBoundingClientRect(), mid = r.left + r.width / 2, to = from;
    Array.prototype.forEach.call(tabsList.children, function (el, i) {
      if (i === from) return;
      var b = el.getBoundingClientRect(), m = b.left + b.width / 2;
      if (i < from && mid < m) to = Math.min(to, i);
      if (i > from && mid > m) to = Math.max(to, i);
    });
    return { from: from, to: to };
  }
  document.addEventListener("pointermove", function (e) {
    if (!tabDrag || e.pointerId !== tabDrag.pointerId) return;
    var dx = e.clientX - tabDrag.x;
    if (!tabDrag.moved) {
      if (Math.abs(dx) < 6) return;
      tabDrag.moved = true;
      tabDrag.el.classList.add("dragging");
      try { tabDrag.el.setPointerCapture(e.pointerId); } catch (err) {}
    }
    tabDrag.el.style.transform = "translateX(" + dx + "px)";
    var d = tabDropIndex();
    Array.prototype.forEach.call(tabsList.children, function (el, i) {
      el.classList.toggle("drop-before", d.to !== d.from && i === d.to && d.to < d.from);
      el.classList.toggle("drop-after", d.to !== d.from && i === d.to && d.to > d.from);
    });
  });
  function endTabDrag(e) {
    if (!tabDrag || (e && e.pointerId !== tabDrag.pointerId)) return;
    var drag = tabDrag;
    if (drag.moved) {
      var d = tabDropIndex();
      tabDrag = null;
      tabDragJustEnded = true;
      setTimeout(function () { tabDragJustEnded = false; }, 0);
      if (d.to !== d.from && d.from >= 0) moveTab(d.from, d.to);
      else renderTabs();
    } else {
      tabDrag = null;
    }
  }
  document.addEventListener("pointerup", endTabDrag);
  document.addEventListener("pointercancel", endTabDrag);
  function moveTab(from, to) {
    if (from < 0 || from >= tabs.length) return;
    to = Math.max(0, Math.min(tabs.length - 1, to));
    if (from !== to) tabs.splice(to, 0, tabs.splice(from, 1)[0]);
    renderTabs();
  }

  /* ---- tab icons ----
   * The page's own icon (or /favicon.ico), fetched through that page (Lunar's
   * own page isn't run by the proxy worker, so it can't load a proxied
   * address itself) and shrunk to a small 32×32 picture that's cheap to keep
   * with the saved tabs. */
  function hostOf(u) { try { return new URL(u).host; } catch (e) { return ""; } }
  function refreshFavicon(tab) {
    var w, d;
    try { w = tab.frame.contentWindow; d = tab.frame.contentDocument; } catch (e) { return; }
    if (!w || !d || !d.head || tab.iconDoc === d || !tab.url) return;
    tab.iconDoc = d;
    var href = "";
    try {
      var link = d.querySelector('link[rel~="icon" i]');
      if (link && link.href) href = proxiedToReal(link.href);
      if (!href) href = new URL("/favicon.ico", tab.url).href;
    } catch (e) { return; }
    if (!/^https?:\/\//i.test(href)) return;
    var host = hostOf(tab.url);
    w.fetch(href).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      return r.blob();
    }).then(function (b) {
      if (!/^image\//i.test(b.type || "") || b.size > 300000) throw new Error("not an icon");
      return new Promise(function (resolve, reject) {
        var src = URL.createObjectURL(b), img = new Image();
        img.onload = function () {
          try {
            var c = document.createElement("canvas");
            c.width = c.height = 32;
            c.getContext("2d").drawImage(img, 0, 0, 32, 32);
            resolve(c.toDataURL("image/png"));
          } catch (err) { reject(err); }
          URL.revokeObjectURL(src);
        };
        img.onerror = function () { URL.revokeObjectURL(src); reject(new Error("bad image")); };
        img.src = src;
      });
    }).then(function (data) {
      if (tab.iconDoc !== d || hostOf(tab.url) !== host || tabs.indexOf(tab) < 0) return;
      if (data && data.length < 20000 && data !== tab.icon) { tab.icon = data; renderTabs(); }
    }).catch(function () {});
  }

  /* Lunar's own addresses (own-hosts.js): never opened in the proxy. */
  function lunarHosts() {
    var hosts = [location.hostname];
    try { if (window.LunarBackend && LunarBackend.origin) hosts.push(new URL(LunarBackend.origin).hostname); } catch (e) {}
    return hosts;
  }
  function isLunarUrl(u) {
    return !!(window.LunarOwnHosts && LunarOwnHosts.isOwnUrl(u, lunarHosts()));
  }
  /* A proxy frame must only ever show a proxied page. If it lands on one of
   * Lunar's own pages (an error/retry path, or a site linking back to Lunar),
   * blank it instead of letting a second Lunar load inside the viewer. */
  function guardFrame(tab) {
    var bad = false;
    try {
      var loc = tab.frame.contentWindow.location;
      if (loc.href !== "about:blank" && loc.origin === location.origin) {
        var p = loc.pathname;
        var inProxy = p.indexOf("/scramjet/") === 0;
        if (!inProxy) bad = true;
        else {
          var i = loc.href.indexOf(LunarProxy.prefix);
          if (i >= 0 && isLunarUrl(LunarProxy.decode(loc.href.slice(i + LunarProxy.prefix.length).split(/[?#]/)[0]))) bad = true;
        }
      }
      if (!bad && tab.frame.contentWindow.LUNAR_APP) bad = true;
    } catch (e) {} // a cross-origin frame isn't Lunar
    if (!bad) return false;
    tab.frame.src = "about:blank";
    tab.url = "";
    tab.title = "New Tab";
    if (tab.id === activeTabId) { addrInput.value = ""; hideLoader(); }
    renderTabs();
    toast("That page tried to open Lunar inside itself — stopped.");
    return true;
  }

  // Called by a nested copy of Lunar that stopped itself (index.html head guard).
  window.LunarOnNested = function (win) {
    var tab = tabs.filter(function (t) { try { return t.frame.contentWindow === win; } catch (e) { return false; } })[0];
    if (tab) { guardFrame(tab); return; }
    if (window.LunarGames && window.LunarGames.blockNested) window.LunarGames.blockNested(win);
  };

  /* After a proxied page loads: report how long it took and whether the proxy
   * showed its own error page (Scramjet's "Internal Service Worker Error…").
   * Only the error text and timing are sent — never
   * the address (see stats.js / src/reports.mjs). */
  function reportFrame(tab, viewerError) {
    if (!window.LunarStats || !window.LunarStats.report) return;
    var started = tab.loadStart;
    tab.loadStart = 0;
    var errMsg = typeof viewerError === "string" ? viewerError : "";
    if (typeof viewerError !== "string") try {
      var doc = tab.frame.contentDocument;
      var body = doc && doc.body ? (doc.body.innerText || doc.body.textContent || "") : "";
      if (/^\s*Internal Service Worker Error/.test(body)) errMsg = body.trim().split("\n")[0];
    } catch (e) {}
    if (errMsg) {
      // The raw text goes to the owner's error stats only; the visitor gets a
      // friendly card over the page (never the proxy's own error page).
      window.LunarStats.report("error", { where: "page", msg: errMsg });
      if (LunarProxy.reportFailure) LunarProxy.reportFailure(errMsg, tab.url);
      // The proxy worker got a web page where it wanted one of Lunar's files
      // ("<!doctype" … is not valid JSON): not the site's fault. Find out why
      // (proxy.js diagnoseFiles): reload once, or say a filter is in the way.
      if (/not valid JSON|Unexpected token '<'/i.test(errMsg) && LunarProxy.diagnoseFiles) {
        showErrorCard(tab, errMsg, false, "Checking the connection to " + brandText("Lunar") + "…");
        LunarProxy.diagnoseFiles({ interactive: true }).then(function (d) {
          if (d && d.action === "reload") showErrorCard(tab, errMsg, true, d.message, brandText("Reloading Lunar…"));
          else if (d && d.action === "retry") { hideErrorCard(tab); navigateTab(tab, tab.url, "launch"); }
          else showErrorCard(tab, errMsg, false, d && d.message);
        }, function () { showErrorCard(tab, errMsg, false); });
        return;
      }
      var retrying = retryOnAnotherRelay(tab, errMsg);
      showErrorCard(tab, errMsg, retrying);
      return;
    }
    if (tab.errorCard) hideErrorCard(tab);
    if (tab.afterSwitch) { tab.afterSwitch = false; if (LunarProxy.switchWorked) LunarProxy.switchWorked(); }
    if (started) window.LunarStats.report("load", { ms: performance.now() - started });
  }

  /* The relay broke the page (dropped TLS handshake, closed stream…), not the
   * site: on Auto, switch to another relay and load the page again — at most
   * twice per address, so a site that is really down isn't retried forever. */
  var RELAY_FAULT = /tls handshake|Hyper client|WsImpl|Wisp|websocket|UnexpectedEof|connection (closed|reset|aborted)|stream closed|ConnectionReset|BrokenPipe/i;
  // The relay couldn't reach the site: maybe the site, maybe the relay (see proxy.js failover).
  var SITE_CONNECT = /Error\(Connect|ConnectionRefused|connection refused|HostUnreachable|NetworkUnreachable/i;
  // "Error(Connect, … tls handshake eof)" is soft: it failed on every relay
  // alike in the live reports (the site, not the relay), and proxy.js already
  // sent the request a second time before the page showed it.
  var HARD_RELAY = /WsImpl|Wisp|websocket|stream closed|MuxTaskEnded/i;
  var NOT_RELAY = /lookup|dns|resolve|not known|invalid url|InvalidHeader/i;
  // Returns true when it's switching relays and reloading by itself.
  function retryOnAnotherRelay(tab, errMsg) {
    if (!RELAY_FAULT.test(errMsg) || NOT_RELAY.test(errMsg)) return false;
    if (!window.LunarProxy || !LunarProxy.failover || !tab.url) return false;
    if (tab.failoverUrl !== tab.url) { tab.failoverUrl = tab.url; tab.failovers = 0; }
    if (tab.failovers >= 2) return false;
    tab.failovers++;
    var soft = SITE_CONNECT.test(errMsg) && !HARD_RELAY.test(errMsg);
    var host = "";
    try { host = new URL(tab.url).hostname; } catch (e) {}
    LunarProxy.failover({ soft: soft, host: host }).then(function (switched) {
      if (!switched) { showErrorCard(tab, errMsg, false); return; }
      tab.afterSwitch = true;
      setStatus("ok", transportLabel());
      if (tab.id === activeTabId) launch(tab.url);
      else if (tab.target) navigateTab(tab, tab.url, "launch");
    }).catch(function () { showErrorCard(tab, errMsg, false); });
    return true;
  }

  /* A tab showing one of the Movies & TV sites (movies-config.js): its error
   * card names the site and explains streaming sites are sometimes busy. */
  function isMovieUrl(u) {
    var h = "";
    try { h = new URL(u).hostname.toLowerCase(); } catch (e) { return false; }
    return (window.LUNAR_MOVIES || []).some(function (m) {
      var mh = "";
      try { mh = new URL(m.url).hostname.toLowerCase().replace(/^(www|watch)\./, ""); } catch (e) { return false; }
      return !!mh && (h === mh || h.slice(-(mh.length + 1)) === "." + mh);
    });
  }

  /* ---------- friendly proxy errors ----------
   * What a visitor sees instead of "Internal Service Worker Error: … tls
   * handshake eof". */
  function friendlyReason(raw) {
    var s = String(raw || "");
    if (/lookup|dns|not known|ENOTFOUND|resolve/i.test(s)) return "That site couldn't be found. Check the address and try again.";
    if (/timed? ?out|timeout/i.test(s)) return "The site took too long to answer.";
    if (RELAY_FAULT.test(s)) return "The connection to this site dropped on the way.";
    return "This page couldn't load through the proxy.";
  }
  function hideErrorCard(tab) {
    if (tab.errorCard) { tab.errorCard.remove(); tab.errorCard = null; }
    tab.frame.style.visibility = "";
  }
  /* why/title: replace the usual explanation (and heading), e.g. a web filter. */
  function showErrorCard(tab, raw, retrying, why, title) {
    if (tab.errorCard) tab.errorCard.remove();
    tab.frame.style.visibility = "hidden"; // never show the raw error page
    if (tab.id === activeTabId) hideLoader();
    var card = document.createElement("div");
    card.className = "proxy-error-card";
    card.setAttribute("role", "status");
    var box = document.createElement("div");
    box.className = "proxy-error-box";
    var h = document.createElement("b");
    h.className = "proxy-error-title";
    var movie = isMovieUrl(tab.url);
    h.textContent = title ? title : retrying ? "Trying another relay…" : movie ? hostLabel(tab.url) + " didn't load here" : "This page didn't load";
    var p = document.createElement("p");
    p.className = "proxy-error-why";
    p.textContent = why ? why : retrying ? "The current relay couldn't reach it. Switching now." : movie ? friendlyReason(raw) + " Streaming sites are sometimes busy: try again, or switch to another relay." : friendlyReason(raw);
    box.append(h, p);
    if (!retrying) {
      var actions = document.createElement("div");
      actions.className = "proxy-error-actions";
      var other = document.createElement("button");
      other.type = "button";
      other.className = "primary-btn";
      other.textContent = "Try another relay";
      other.addEventListener("click", function () {
        other.disabled = true;
        tab.failovers = 0;
        Promise.resolve(window.LunarProxy && LunarProxy.failover ? LunarProxy.failover({ manual: true }) : false).catch(function () { return false; }).then(function (switched) {
          if (!switched) toast("No other relay to try — reloading on Lunar's own relay.");
          hideErrorCard(tab);
          if (tab.id === activeTabId) launch(tab.url, { forceEmbed: true });
          else navigateTab(tab, tab.url, "launch");
        });
      });
      // Every page stays inside Lunar: retry on the same relay, never a new tab.
      var again = document.createElement("button");
      again.type = "button";
      again.className = "ghost-btn proxy-error-retry";
      again.textContent = "Try again";
      again.addEventListener("click", function () {
        hideErrorCard(tab);
        if (tab.id === activeTabId) launch(tab.url, { forceEmbed: true });
        else navigateTab(tab, tab.url, "launch");
      });
      other.className += " proxy-error-relay";
      actions.append(again, other);
      box.appendChild(actions);
    }
    card.appendChild(box);
    tab.errorCard = card;
    card.hidden = tab.id !== activeTabId;
    framesWrap.appendChild(card);
  }

  /* The proxy on its own origin (proxy-remote.js, docs/proxy-origin.md): the
   * tab's frame is the viewer, which this page can't look into. It reports
   * here instead, as "selene:viewer" events on the frame. */
  function isViewerFrame(frame) {
    var po = window.LunarProxy && LunarProxy.remoteOrigin;
    return !!po && String(frame.src || "").indexOf(po + "/") === 0;
  }
  function bindViewerEvents(frame) {
    frame.addEventListener("selene:viewer", function (e) {
      var d = e.detail || {};
      var tab = tabs.filter(function (t) { return t.frame === frame; })[0];
      if (!tab) return;
      if (d.ev === "load") {
        reportFrame(tab, d.error || "");
        if (d.error) return;
        if (tab.id === activeTabId) hideLoader();
        if (d.url && isPageUrl(d.url)) {
          var kind = noteUrl(tab, d.url);
          if (hostOf(d.url) !== hostOf(tab.url)) tab.icon = "";
          tab.url = d.url;
          tab.target = LunarProxy.encode(d.url);
          tab.title = d.title || hostLabel(d.url);
          recordHistory(d.url, tab.title, kind);
          if (tab.id === activeTabId) { addrInput.value = d.url; syncBookmarkStar(); }
          renderTabs();
        }
        if (tab.nav) tab.nav.landing = 0;
      } else if (d.ev === "title") {
        titleForHistory(d.url, d.title);
        if (sameUrl(d.url, tab.url) && d.title && d.title !== tab.title) { tab.title = d.title.slice(0, 80); renderTabs(); }
      } else if (d.ev === "icon") {
        if (hostOf(d.url) === hostOf(tab.url) && d.data !== tab.icon) { tab.icon = d.data; renderTabs(); }
      } else if (d.ev === "open") {
        openLunarTab(d.url);
      } else if (d.ev === "nested") {
        tab.url = "";
        tab.title = "New Tab";
        if (tab.id === activeTabId) { addrInput.value = ""; hideLoader(); }
        renderTabs();
        toast("That page tried to open Lunar inside itself — stopped.");
      } else if (d.ev === "download") {
        toast(d.state === "start" ? "Downloading…" : d.state === "done" ? "Downloaded " + d.name : "Download failed");
      } else if (d.ev === "start-error") {
        if (tab.id === activeTabId) hideLoader();
        setStatus("err", "worker blocked");
        if (d.reloading) { toast(d.message, 4000); return; }
        showErrorCard(tab, d.message, false, d.explain || d.tor ? d.message : "", d.explain ? "The proxy couldn't start" : "");
      }
    });
  }

  function bindFrameEvents(tab) {
    bindViewerEvents(tab.frame);
    tab.frame.addEventListener("load", function () {
      if (isViewerFrame(tab.frame)) return; // the viewer reports its own loads
      if (guardFrame(tab)) return;
      reportFrame(tab);
      if (tab.frame.src && tab.frame.src !== "about:blank") {
        if (tab.id === activeTabId) hideLoader();
        syncTabFromFrame(tab);
        if (tab.nav) tab.nav.landing = 0; // loaded: later changes are new pages, not redirects
      }
    });
  }

  /* opts: lazy (a restored tab: loads when first shown), title, icon,
   * index (where in the bar), background (don't switch to it). */
  var MAX_TABS = 20; // each tab is a whole page: keep school Chromebooks usable
  function createTab(url, target, opts) {
    opts = opts || {};
    if (tabs.length >= MAX_TABS) {
      toast("That's " + MAX_TABS + " tabs — close one to open another.");
      return null;
    }
    var frameEl;
    if (tabs.length === 0) {
      frameEl = initialFrame;
    } else {
      frameEl = document.createElement("iframe");
      frameEl.className = "tab-frame";
      frameEl.title = "Proxied page";
      frameEl.allow = "fullscreen; autoplay; pointer-lock; gamepad; clipboard-read; clipboard-write; encrypted-media";
      framesWrap.insertBefore(frameEl, loader);
    }
    var tab = {
      id: nextTabId++,
      url: url || "",
      target: target || "",
      title: opts.title || (url ? hostLabel(url) : "New Tab"),
      icon: opts.icon || "",
      lazy: !!(opts.lazy && url),
      frame: frameEl
    };
    if (typeof opts.index === "number" && opts.index >= 0 && opts.index < tabs.length) tabs.splice(opts.index, 0, tab);
    else tabs.push(tab);
    if (frameEl !== initialFrame) bindFrameEvents(tab);
    if (opts.background) { frameEl.hidden = true; if (frameEl.id === "frame" && activeTabId != null) frameEl.removeAttribute("id"); renderTabs(); }
    else activateTab(tab.id);
    if (!tab.lazy) {
      if (target && url) navigateTab(tab, url, "launch");
      else if (target) tab.frame.src = target;
    }
    return tab;
  }

  /* Recently closed tabs, for "Reopen closed tab" (newest last). */
  var closedTabs = [];
  function reopenClosedTab() {
    var c = closedTabs.pop();
    if (!c) { toast("No closed tabs to reopen."); return; }
    var tab = createTab(c.url, LunarProxy.encode(c.url), { title: c.title, icon: c.icon, index: c.index });
    if (!tab) closedTabs.push(c);
  }
  function switchTabBy(step) {
    if (tabs.length < 2) return;
    var i = tabs.findIndex(function (t) { return t.id === activeTabId; });
    activateTab(tabs[(i + step + tabs.length) % tabs.length].id);
  }

  /* ---- each tab's own back/forward list ----
   * Browsers keep ONE history for a page and all its frames, so
   * frame.contentWindow.history.back() could move another tab's page (or
   * Lunar itself). Each tab keeps its own list of addresses instead; Back and
   * Forward load the previous/next one in that tab only. */
  var MAX_TAB_HISTORY = 50;
  var LANDING_MS = 8000; // address changes this soon after Lunar starts a navigation are redirects
  function sameUrl(a, b) { return String(a || "").replace(/#.*$/, "") === String(b || "").replace(/#.*$/, ""); }
  function tabNav(tab) { return tab.nav || (tab.nav = { list: [], idx: -1, pending: -1, landing: 0 }); }
  function noteUrl(tab, url, how) {
    var n = tabNav(tab), now = Date.now(), kind;
    if (how === "launch") {
      // A new navigation from Lunar (address bar, search, launch): drop the
      // forward entries, add this one; the next change is its redirect.
      if (!(n.idx >= 0 && sameUrl(n.list[n.idx], url))) {
        n.list = n.list.slice(0, n.idx + 1).concat(url).slice(-MAX_TAB_HISTORY);
        n.idx = n.list.length - 1;
      }
      n.pending = -1;
      n.landing = now;
      kind = "launch";
    } else if (n.pending >= 0) {
      // Back/Forward landed (possibly redirected): that entry is current now.
      n.list[n.pending] = url;
      n.idx = n.pending;
      n.pending = -1;
      n.landing = 0;
      kind = "moved";
    } else if (n.idx >= 0 && sameUrl(n.list[n.idx], url)) {
      kind = "same"; // a load event after the URL watcher, a hash change
      n.landing = 0;  // the page arrived at the address Lunar opened: no redirect any more
    } else if (n.landing && now - n.landing < LANDING_MS && n.idx >= 0) {
      n.list[n.idx] = url; // redirect of the navigation Lunar started
      n.landing = 0;
      kind = "redirect";
    } else {
      n.list = n.list.slice(0, n.idx + 1).concat(url).slice(-MAX_TAB_HISTORY);
      n.idx = n.list.length - 1;
      n.landing = 0;
      kind = "new";
    }
    if (tab.id === activeTabId) syncNavButtons();
    return kind;
  }
  function syncNavButtons() {
    var t = activeTab(), n = t && t.nav;
    navBackBtn.disabled = !(n && n.idx > 0);
    navFwdBtn.disabled = !(n && n.idx >= 0 && n.idx < n.list.length - 1);
  }
  /* The proxied page's address changed (link, redirect, pushState, load). */
  function onFrameUrl(tab, newUrl) {
    if (!newUrl || !isPageUrl(newUrl)) return;
    // In-page navigation (pushState): same document, new address. Keep the
    // title the page had at the old address before it changes.
    try {
      if (tab.titleDoc && tab.titleDoc === tab.frame.contentDocument && tab.titleUrl && !sameUrl(tab.titleUrl, newUrl)) titleForHistory(tab.titleUrl, (tab.titleDoc.title || "").trim() || tab.titleText);
    } catch (e) {}
    try { attachHotkeys(tab.frame.contentDocument); } catch (e) {}
    var kind = noteUrl(tab, newUrl);
    refreshTitleSoon(tab);
    if (newUrl === tab.url) return;
    if (hostOf(newUrl) !== hostOf(tab.url)) tab.icon = "";
    tab.url = newUrl;
    tab.title = hostLabel(newUrl);
    recordHistory(newUrl, tab.title, kind);
    if (tab.id === activeTabId) {
      addrInput.value = newUrl;
      syncBookmarkStar();
    }
    renderTabs();
  }
  /* Load an address in a tab. how: "launch" (a new navigation), "back",
   * "forward" (move in the tab's own list). */
  function navigateTab(tab, url, how) {
    var n = tabNav(tab);
    if (how === "back" || how === "forward") n.pending = how === "back" ? n.idx - 1 : n.idx + 1;
    else noteUrl(tab, url, "launch");
    if (hostOf(url) !== hostOf(tab.url)) tab.icon = "";
    tab.url = url;
    tab.addrDraft = "";
    tab.title = hostLabel(url);
    if (tab.errorCard) hideErrorCard(tab);
    if (tab.id === activeTabId) { addrInput.value = url; showLoader(); }
    tab.loadStart = performance.now();
    tab.target = LunarProxy.navigateFrame(tab.frame, url, function (newUrl) { onFrameUrl(tab, newUrl); });
    if (how === "launch") recordHistory(url, tab.title, "launch");
    syncBookmarkStar();
    renderTabs();
    if (tab.id === activeTabId) syncNavButtons();
  }
  function goBack() {
    var t = activeTab(), n = t && t.nav;
    if (!n || n.idx <= 0) return;
    navigateTab(t, n.list[n.idx - 1], "back");
  }
  function goForward() {
    var t = activeTab(), n = t && t.nav;
    if (!n || n.idx >= n.list.length - 1) return;
    navigateTab(t, n.list[n.idx + 1], "forward");
  }

  function activateTab(id) {
    // Each tab keeps what was typed in the address bar but not opened yet.
    var prev = activeTab();
    if (prev && prev.id !== id) prev.addrDraft = addrInput.value !== prev.url ? addrInput.value : "";
    activeTabId = id;
    tabs.forEach(function (t) {
      var isAct = t.id === id;
      t.frame.hidden = !isAct;
      if (t.errorCard) t.errorCard.hidden = !isAct;
      if (isAct) t.frame.id = "frame";
      else if (t.frame.id === "frame") t.frame.removeAttribute("id");
    });
    var cur = activeTab();
    addrInput.value = cur ? (cur.addrDraft || cur.url) : "";
    if (cur) cur.addrDraft = "";
    if (prev && prev.id !== id && !loader.hidden) hideLoader();
    syncBookmarkStar();
    syncNavButtons();
    renderTabs();
    // A restored tab loads the first time it's shown, unless it froze or
    // crashed Lunar last time (restoreTabs): then it waits for a click.
    if (cur && cur.lazy) {
      if (cur.held) { showHeldCard(cur); return; }
      cur.lazy = false;
      try { navigateTab(cur, cur.url, "restore"); } catch (e) { cur.lazy = true; }
      tabBeat();
    }
  }

  /* A restored tab that stopped responding (or crashed Lunar) last time: it
   * isn't loaded again by itself, so one bad page can't freeze every new
   * Lunar tab. One click loads it. */
  function showHeldCard(tab) {
    if (tab.errorCard) tab.errorCard.remove();
    if (tab.id === activeTabId) hideLoader();
    var card = document.createElement("div");
    card.className = "proxy-error-card tab-held-card";
    card.setAttribute("role", "status");
    var box = document.createElement("div");
    box.className = "proxy-error-box";
    var h = document.createElement("b");
    h.className = "proxy-error-title";
    h.textContent = "This tab is paused";
    var p = document.createElement("p");
    p.className = "proxy-error-why";
    p.textContent = brandText(hostLabel(tab.url) + " stopped responding last time, so Lunar didn't reopen it by itself. Other tabs work as normal.");
    var actions = document.createElement("div");
    actions.className = "proxy-error-actions";
    var go = document.createElement("button");
    go.type = "button";
    go.className = "primary-btn tab-held-reload";
    go.textContent = "Click to reload";
    go.addEventListener("click", function () {
      tab.held = false;
      hideErrorCard(tab);
      if (tab.id === activeTabId) activateTab(tab.id);
    });
    actions.appendChild(go);
    box.append(h, p, actions);
    card.appendChild(box);
    tab.errorCard = card;
    card.hidden = tab.id !== activeTabId;
    framesWrap.appendChild(card);
  }

  /* ---- heartbeat (page-safety.js) ----
   * While this page has tabs it writes, every 2 s, which tab is showing; on
   * a clean exit it says so. A page that froze (or was killed while frozen)
   * leaves a record that isn't clean and stops beating: the next Lunar page
   * then doesn't load that tab by itself (restoreTabs). */
  var BEAT_KEY = "lunar:tabs-beat";
  var PS = window.SelenePageSafety || null;
  var pageId = Math.random().toString(36).slice(2, 10);
  var beating = false;
  function tabBeat() {
    if (!PS || !ownsSavedTabs) return;
    try {
      if (tabs.length && document.visibilityState === "hidden") return; // marked clean when hidden
      if (!tabs.length) {
        if (beating) localStorage.setItem(BEAT_KEY, JSON.stringify(PS.cleanExit({ p: pageId }, Date.now())));
        beating = false;
        return;
      }
      var t = activeTab();
      var url = t && !t.lazy && !t.held && t.url ? t.url : "";
      localStorage.setItem(BEAT_KEY, JSON.stringify(PS.beat(pageId, url, Date.now())));
      beating = true;
    } catch (e) {}
  }
  function tabBeatClean() {
    if (!PS || !beating) return;
    try {
      var rec = JSON.parse(localStorage.getItem(BEAT_KEY) || "null");
      if (rec && rec.p && rec.p !== pageId) return; // another Lunar page beats now
      localStorage.setItem(BEAT_KEY, JSON.stringify(PS.cleanExit({ p: pageId, u: rec && rec.u }, Date.now())));
    } catch (e) {}
  }
  if (PS) {
    setInterval(tabBeat, PS.BEAT_MS);
    window.addEventListener("pagehide", tabBeatClean);
    // Hidden (another tab, the lid closed): a page the browser may freeze or
    // drop without a pagehide. Showing again starts beating again.
    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") tabBeatClean();
      else tabBeat();
    });
  }
  function readBeat() {
    try { return JSON.parse(localStorage.getItem(BEAT_KEY) || "null"); } catch (e) { return null; }
  }

  function closeTab(id) {
    var idx = tabs.findIndex(function (t) { return t.id === id; });
    if (idx < 0) return;
    var gone = tabs[idx];
    if (gone.url && isPageUrl(gone.url)) {
      closedTabs.push({ url: gone.url, title: gone.title, icon: gone.icon, index: idx });
      if (closedTabs.length > 10) closedTabs.shift();
    }
    if (tabs.length === 1) { closeViewer(); return; }
    var removed = tabs.splice(idx, 1)[0];
    if (removed.frame === initialFrame) {
      // Promote next tab's frame to become initialFrame anchor cleanly
      if (removed.errorCard) hideErrorCard(removed);
      removed.frame.src = "about:blank";
      removed.frame.remove();
      initialFrame = tabs[0].frame;
    } else {
      if (removed.errorCard) hideErrorCard(removed);
      removed.frame.src = "about:blank";
      removed.frame.remove();
    }
    if (activeTabId === id) {
      var next = tabs[Math.min(idx, tabs.length - 1)];
      activateTab(next.id);
    } else {
      renderTabs();
    }
  }

  /* ---- popups and new-window links ----
   * A proxied page opening a window (window.open, a target="_blank" link, a
   * Ctrl/middle click) got a raw /scramjet/ address in a real browser tab,
   * outside Lunar. Catch those in each loaded page and open a Lunar tab. */
  function proxiedToReal(href) {
    var s = String(href || "");
    var at = s.indexOf(location.origin + LunarProxy.prefix);
    if (at === 0) return LunarProxy.decode(s.slice((location.origin + LunarProxy.prefix).length).split(/[?#]/)[0]);
    return /^https?:\/\//i.test(s) ? s : "";
  }
  function openLunarTab(url) {
    if (!url || isLunarUrl(url)) return;
    createTab(url, LunarProxy.encode(url));
  }
  function downloadName(url, wanted) {
    var n = String(wanted || "").replace(/[\\\/:*?"<>|\u0000-\u001f]/g, "_").trim();
    if (!n) { try { n = decodeURIComponent(new URL(url).pathname.split("/").pop() || ""); } catch (e) {} }
    return (n || "download").slice(0, 150);
  }
  function proxiedDownload(w, url, wanted) {
    toast("Downloading…");
    w.fetch(url).then(function (r) {
      if (!r.ok) throw new Error("HTTP " + r.status);
      var cd = r.headers.get("content-disposition") || "";
      var m = /filename\*?=(?:UTF-8'')?"?([^";]+)"?/i.exec(cd);
      var name = downloadName(url, wanted || (m && decodeURIComponent(m[1])));
      return r.blob().then(function (b) {
        var href = URL.createObjectURL(b);
        var link = document.createElement("a");
        link.href = href;
        link.download = name;
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(function () { URL.revokeObjectURL(href); }, 60000);
        toast("Downloaded " + name);
      });
    }).catch(function (err) { toast("Download failed (" + ((err && err.message) || err) + ")"); });
  }
  function hookFrameWindow(tab) {
    var w, d;
    try { w = tab.frame.contentWindow; d = tab.frame.contentDocument; } catch (e) { return; }
    attachHotkeys(d); // the tab shortcuts work while the page has the keyboard
    if (!w || !d || w.__lunarHooked === d) return;
    try {
      w.__lunarHooked = d;
      var nativeOpen = w.open;
      w.open = function (u, target, features) {
        var t = String(target == null ? "_blank" : target);
        if (/^_(self|parent|top)$/i.test(t)) return nativeOpen.apply(w, arguments);
        // Login / OAuth popups ("Sign in with Google" and co) ask for a size or
        // popup=1, or a named window, and then talk to it: they need the real
        // handle, window.opener in the popup, postMessage and close(). Give
        // them a real proxied popup; it lives only for the sign-in.
        var wantsPopup = (features != null && String(features).replace(/\bnoopener\b|\bnoreferrer\b|[\s,]/gi, "") !== "") || (t !== "" && !/^_blank$/i.test(t));
        if (wantsPopup) return nativeOpen.apply(w, arguments);
        var abs = "";
        try { abs = proxiedToReal(new URL(String(u == null ? "" : u), tab.url).href); } catch (e) {}
        if (!abs) return nativeOpen.apply(w, arguments);
        openLunarTab(abs);
        return null;
      };
      var onClick = function (e) {
        if (e.defaultPrevented || e.button > 1) return;
        var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
        if (!a) return;
        if (a.hasAttribute("download")) {
          // <a download>: the browser's own download skips the proxy's route
          // and saved an HTML page instead of the file. Fetch it through the
          // proxied page and save that.
          var durl = proxiedToReal(a.href);
          if (!durl) return;
          e.preventDefault();
          e.stopPropagation();
          proxiedDownload(w, durl, a.getAttribute("download"));
          return;
        }
        var tgt = (a.getAttribute("target") || "").toLowerCase();
        var newWindow = (tgt && !/^_(self|parent|top)$/.test(tgt)) || e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1;
        if (!newWindow) return;
        var url = proxiedToReal(a.href);
        if (!url) return;
        e.preventDefault();
        e.stopPropagation();
        openLunarTab(url);
      };
      d.addEventListener("click", onClick, true);
      d.addEventListener("auxclick", onClick, true);
    } catch (e) {}
  }

  function syncTabFromFrame(tab) {
    hookFrameWindow(tab);
    try {
      var href = tab.frame.contentWindow.location.href;
      var i = href.indexOf(LunarProxy.prefix);
      if (i >= 0) {
        var enc = href.slice(i + LunarProxy.prefix.length).split(/[?#]/)[0];
        var url = LunarProxy.decode(enc);
        if (!isPageUrl(url)) return; // a javascript:/data:/blob: address is never shown (isPageUrl)
        var docTitle = "";
        try { docTitle = (tab.frame.contentDocument && tab.frame.contentDocument.title || "").trim(); } catch (e) {}
        var kind = noteUrl(tab, url);
        if (hostOf(url) !== hostOf(tab.url)) tab.icon = "";
        tab.url = url;
        tab.target = LunarProxy.encode(url);
        tab.title = docTitle || hostLabel(url);
        recordHistory(url, tab.title, kind);
        if (tab.id === activeTabId) {
          addrInput.value = url;
          syncBookmarkStar();
        }
        renderTabs();
        refreshFavicon(tab);
      }
    } catch (e) {}
  }

  // Bind load listener on the initial static #frame once
  bindViewerEvents(initialFrame);
  initialFrame.addEventListener("load", function () {
    var tab = tabs.filter(function (t) { return t.frame === initialFrame; })[0];
    if (!tab) return;
    if (isViewerFrame(initialFrame)) return; // the viewer reports its own loads
    if (guardFrame(tab)) return;
    reportFrame(tab);
    if (initialFrame.src && initialFrame.src !== "about:blank") {
      if (tab.id === activeTabId) hideLoader();
      syncTabFromFrame(tab);
      if (tab.nav) tab.nav.landing = 0; // loaded: later changes are new pages, not redirects
    }
  });

  async function launch(raw, opts) {
    // Lunar's own pages (/linux/, /emulator/, the built-in games) open as
    // they are in the game viewer, never through the proxy and a relay.
    if (openBuiltIn(raw)) return;
    var url = toURL(raw);
    if (!url) { toast("Type something to launch 🌙"); return; }
    if (openBuiltIn(url)) return;
    if (isLunarUrl(url)) { toast("That's Lunar itself — it can't open inside its own proxy 🌙"); return; }
    var isOnion = false;
    try { isOnion = /\.onion$/i.test(new URL(url).hostname); } catch (e) {}
    if (isOnion && !LunarProxy.onion) {
      toast("Set Settings → Route through Tor to \"Only .onion sites\" to open .onion sites");
      return;
    }
    hideSuggestions();
    setStatus("busy", "connecting…");
    if (LunarProxy.beginStart) LunarProxy.beginStart(url);
    try {
      await LunarProxy.ensureReady({ interactive: true });
      setStatus("ok", transportLabel());
      // Counted per relay kind too (fail % per relay on /owner/stats).
      if (window.LunarStats) window.LunarStats.event("proxy", LunarProxy.relayKind);
      var target = LunarProxy.encode(url);
      if (!opts || !opts.forceEmbed) {
        if (settings.openMode === "blank") return openAboutBlank(openLink(url));
        if (settings.openMode === "tab") { window.open(openLink(url), "_blank"); return; }
      }
      viewer.hidden = false;
      document.body.classList.add("viewing");
      if (opts && opts.newTab) {
        createTab(url, target);
      } else {
        var cur = activeTab();
        if (!cur) createTab(url, target);
        else navigateTab(cur, url, "launch");
      }
    } catch (e) {
      console.error(e);
      setStatus("err", "worker blocked");
      if (window.LunarStats && window.LunarStats.report) window.LunarStats.report("error", { where: "start", msg: (e && e.message) || "could not start the proxy" });
      if (LunarProxy.reportFailure) LunarProxy.reportFailure(e, url);
      // Reloading to fix it (a release, or something in front of Lunar wanted
      // the page reloaded): proxy.js reloads in a moment; the tabs come back.
      if (e && e.reloading) { setStatus("busy", "reloading…"); toast(e.message, 4000); return; }
      // Can't be fixed from here (a web filter, service workers turned off):
      // proxy.js wrote what's wrong and the best way round it.
      if (e && e.explain) { toast(e.message, 12000); return; }
      if (e && e.openTab && !(opts && opts.movie)) {
        // This window can't run service workers (about:blank launchers, some
        // embeds): open Lunar as a normal tab instead.
        var home = /^https?:$/.test(location.protocol) ? location.origin + "/" : "https://larp.asia/";
        var w = null;
        try { w = window.open(home, "_blank"); } catch (err) {}
        toast(w ? "This window can't run the proxy — opened Lunar in a normal tab." : "This window can't run the proxy. Open " + home.replace(/^https?:\/\//, "").replace(/\/$/, "") + " in a normal tab.", 7000);
        return;
      }
      // The raw message is in the error stats (reported above); keep the toast plain.
      toast(e && e.tor ? e.message : opts && opts.movie ? "The proxy couldn't start. Reload Lunar and try again." : "The proxy couldn't start. Reload Lunar, or open it in a new tab.", 6000);
    }
  }

  /* A built-in page's address ("/linux/", "https://<this site>/emulator/"):
   * open it in the game viewer and say so (true), or false. */
  function openBuiltIn(raw) {
    var PSx = window.SelenePageSafety;
    var path = PSx ? PSx.builtInPath(raw, isLunarUrl) : "";
    if (!path || !window.LunarGames || !window.LunarGames.open) return false;
    hideSuggestions();
    var bare = path.replace(/[?#].*$/, "");
    var app = APPS.filter(function (a) { return a.url === bare; })[0];
    if (app && app.gameId && window.LunarGames.openById) { window.LunarViews && window.LunarViews.closeAll(); window.LunarGames.openById(app.gameId); return true; }
    window.LunarViews && window.LunarViews.closeAll();
    window.LunarGames.open({ id: "app:" + bare, title: app ? app.name : brandText("Lunar"), url: path }, { noRecord: true, returnTo: app ? "apps" : "" });
    return true;
  }

  function transportLabel() {
    var tr = LunarProxy.transport;
    var t = tr === "epoxy" || tr === "libcurl" || tr === "split" ? tr + " ws" + (LunarProxy.relay ? " · " + LunarProxy.relay : "") : "http relay";
    return "ready · " + t + " · scramjet";
  }

  /* Exit shield. Closing a viewer tears down heavy frames and the main thread
   * stalls for a moment; clicks queued meanwhile, or a quick second click on
   * Home / ×, would then land on whatever sits behind it on the homepage.
   * A transparent layer swallows every pointer event until the close has
   * settled (two frames after it, and at least `ms`), then goes away.
   * Also used by the game viewer (games.js) via window.LunarExitShield. */
  var exitShield = null, exitShieldTimer = null;
  var SHIELD_EVENTS = ["pointerdown", "pointerup", "mousedown", "mouseup", "click", "dblclick", "auxclick", "contextmenu", "touchstart", "touchend"];
  function armExitShield(ms) {
    if (!exitShield) {
      exitShield = document.createElement("div");
      exitShield.id = "exit-shield";
      exitShield.setAttribute("aria-hidden", "true");
      exitShield.style.cssText = "position:fixed;inset:0;z-index:2147483646;background:transparent;touch-action:none;pointer-events:auto";
      SHIELD_EVENTS.forEach(function (t) {
        exitShield.addEventListener(t, function (e) { e.preventDefault(); e.stopPropagation(); }, { capture: true, passive: false });
      });
    }
    document.body.appendChild(exitShield);
    clearTimeout(exitShieldTimer);
    var started = performance.now();
    function settle() {
      requestAnimationFrame(function () {
        requestAnimationFrame(function () {
          var left = Math.max(0, (ms || 400) - (performance.now() - started));
          exitShieldTimer = setTimeout(function () { if (exitShield && exitShield.parentNode) exitShield.remove(); }, left);
        });
      });
    }
    // Leaving fullscreen (the game viewer) finishes later: wait for it too (2 s at most).
    if (document.fullscreenElement || document.webkitFullscreenElement) {
      var done = false;
      var finish = function () { if (done) return; done = true; document.removeEventListener("fullscreenchange", finish); document.removeEventListener("webkitfullscreenchange", finish); settle(); };
      document.addEventListener("fullscreenchange", finish);
      document.addEventListener("webkitfullscreenchange", finish);
      setTimeout(finish, 2000);
    } else {
      settle();
    }
  }
  window.LunarExitShield = { arm: armExitShield };

  function closeViewer() {
    armExitShield();
    hideLoader();
    viewer.hidden = true;
    document.body.classList.remove("viewing");
    // Destroy extra tab frames, reset initialFrame cleanly
    tabs.forEach(function (t) {
      t.frame.src = "about:blank";
      if (t.frame !== initialFrame) t.frame.remove();
    });
    initialFrame.id = "frame";
    initialFrame.hidden = false;
    tabs = [];
    activeTabId = null;
    renderTabs();
    try { if (document.fullscreenElement === viewer) document.exitFullscreen().catch(function () {}); } catch (e) {}
  }

  /* ---- saved tabs ----
   * The open tabs (address, title, icon) and which one was showing are kept
   * in localStorage, so a reload or an accidentally closed Lunar tab brings
   * them back. Closing the viewer (×, Home) forgets them. Only the tab that
   * was showing loads straight away; the others load when clicked. */
  var TABS_KEY = "lunar:tabs";
  var saveTabsTimer = null;
  // Another open Lunar page may be keeping its own tabs there: a page only
  // writes (or clears) the saved tabs once it has opened tabs itself.
  var ownsSavedTabs = false;
  function saveTabsNow() {
    clearTimeout(saveTabsTimer);
    saveTabsTimer = null;
    if (tabs.length) ownsSavedTabs = true;
    if (!ownsSavedTabs) return;
    try {
      var list = tabs.filter(function (t) { return !t.url || isPageUrl(t.url); });
      if (!list.length) { localStorage.removeItem(TABS_KEY); return; }
      var active = Math.max(0, list.indexOf(activeTab()));
      localStorage.setItem(TABS_KEY, JSON.stringify({
        v: 1,
        active: active,
        tabs: list.map(function (t) {
          var o = { u: t.url || "", t: String(t.title || "").slice(0, 80) };
          if (t.icon && /^data:image\/png;base64,/.test(t.icon) && t.icon.length < 20000) o.i = t.icon;
          return o;
        })
      }));
    } catch (e) {}
  }
  function saveTabsSoon() {
    if (saveTabsTimer) return;
    saveTabsTimer = setTimeout(saveTabsNow, 300);
  }
  window.addEventListener("pagehide", function () { if (saveTabsTimer) saveTabsNow(); });
  function readSavedTabs() {
    try {
      var o = JSON.parse(localStorage.getItem(TABS_KEY) || "null");
      if (!o || o.v !== 1 || !Array.isArray(o.tabs)) return null;
      var list = o.tabs.filter(function (t) {
        return t && typeof t.u === "string" && (t.u === "" || (isPageUrl(t.u) && /^https?:\/\//i.test(t.u) && !isLunarUrl(t.u)));
      }).slice(0, MAX_TABS);
      if (!list.length || !list.some(function (t) { return t.u; })) return null;
      return { active: Math.min(Math.max(0, o.active | 0), list.length - 1), tabs: list };
    } catch (e) { return null; }
  }
  // Lunar pages answer "who has tabs open?", so a second Lunar page (Open in
  // new tab, a duplicate tab) doesn't reopen the first one's tabs too.
  var tabsChannel = null;
  try {
    tabsChannel = new BroadcastChannel("lunar:tabs");
    tabsChannel.onmessage = function (e) {
      if (e.data && e.data.q === "open?" && tabs.length) tabsChannel.postMessage({ a: "open" });
    };
  } catch (e) {}
  function tabsOpenElsewhere() {
    return new Promise(function (resolve) {
      if (!tabsChannel) return resolve(false);
      var done = false, ask = null;
      try { ask = new BroadcastChannel("lunar:tabs"); } catch (e) { return resolve(false); }
      var finish = function (v) { if (done) return; done = true; try { ask.close(); } catch (e) {} resolve(v); };
      ask.onmessage = function (e) { if (e.data && e.data.a === "open") finish(true); };
      ask.postMessage({ q: "open?" });
      setTimeout(function () { finish(false); }, 250);
    });
  }
  async function restoreTabs() {
    var saved = readSavedTabs();
    if (!saved) return false;
    if (await tabsOpenElsewhere()) return false;
    setStatus("busy", "reopening your tabs…");
    try {
      await LunarProxy.ensureReady();
    } catch (e) {
      setStatus("err", "worker blocked");
      toast("Couldn't reopen your tabs: the proxy didn't start. Reload to try again.", 6000);
      return false;
    }
    setStatus("ok", transportLabel());
    if (tabs.length) return true; // something opened meanwhile
    viewer.hidden = false;
    document.body.classList.add("viewing");
    // The tab that was showing froze or crashed Lunar last time (no clean
    // exit, no heartbeat): it waits for a click (showHeldCard).
    var activeSaved = saved.tabs[saved.active] || saved.tabs[0];
    var hold = !!(PS && activeSaved && activeSaved.u && PS.restorePlan(readBeat(), activeSaved.u, Date.now()) === "hold");
    saved.tabs.forEach(function (t, i) {
      var icon = typeof t.i === "string" && /^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(t.i) ? t.i : "";
      var tab = createTab(t.u, "", { lazy: true, title: t.t || (t.u ? hostLabel(t.u) : "New Tab"), icon: icon, background: true });
      if (tab && hold && t === activeSaved) tab.held = true;
    });
    if (tabs.length) activateTab((tabs[saved.active] || tabs[0]).id);
    return true;
  }

  /* ---- tab shortcuts (hotkeys.js) ----
   * Alt-based by default (Chrome never lets a page have Ctrl+T/W/Tab). They
   * work in the proxied page too: hotkeys.js listens in every same-origin
   * frame, and proxied pages are same-origin. */
  var HK = window.LunarHotkeys || null;
  var keyboardLocked = false;
  var recordingHotkey = null;
  var NO_REPEAT = { newTab: 1, closeTab: 1, reopenTab: 1 };
  function onHotkey(e) {
    if (!HK || recordingHotkey || viewer.hidden) return;
    if ($$(".modal").some(function (m) { return !m.hidden; })) return;
    if (window.LunarGames && window.LunarGames.isOpen && window.LunarGames.isOpen()) return;
    // In the installed app Chrome hands Ctrl+T/W/Tab to the page, as with Keyboard Lock.
    var action = HK.match(e, settings.hotkeys, { locked: keyboardLocked || inApp });
    if (!action) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    var name = action.split(":")[0];
    if (e.repeat && NO_REPEAT[name]) return;
    // Out of the key event first: the page sending it may be about to close.
    setTimeout(function () { runTabAction(action); }, 0);
  }
  var attachHotkeys = HK ? HK.frameWatcher(onHotkey) : function () {};
  attachHotkeys(document);
  function focusActiveFrame() {
    var t = activeTab();
    if (t && !t.lazy && t.url) { try { t.frame.focus(); } catch (e) {} }
    else addrInput.focus();
  }
  function runTabAction(action) {
    if (viewer.hidden) return;
    var parts = action.split(":"), name = parts[0];
    var idx = tabs.findIndex(function (t) { return t.id === activeTabId; });
    switch (name) {
      case "newTab":
        if (createTab("", "")) { addrInput.value = ""; addrInput.focus(); }
        break;
      case "closeTab":
        if (activeTabId != null) closeTab(activeTabId);
        if (!viewer.hidden) focusActiveFrame();
        break;
      case "reopenTab": reopenClosedTab(); break;
      case "nextTab": switchTabBy(1); focusActiveFrame(); break;
      case "prevTab": switchTabBy(-1); focusActiveFrame(); break;
      case "goToTab": {
        var n = parseInt(parts[1], 10);
        var t = n === 9 ? tabs[tabs.length - 1] : tabs[n - 1];
        if (t) { activateTab(t.id); focusActiveFrame(); }
        break;
      }
      case "moveTabLeft": moveTab(idx, idx - 1); break;
      case "moveTabRight": moveTab(idx, idx + 1); break;
      case "focusAddress": addrInput.focus(); addrInput.select(); break;
      case "reload": $("#nav-reload").click(); break;
    }
  }
  window.LunarTabs = { run: runTabAction, get count() { return tabs.length; } }; // tests

  /* Fullscreen: Keyboard Lock (keylock.js), so Ctrl+T, Ctrl+W, Ctrl+Tab and
   * Ctrl+1–9 come to Lunar's tabs instead of the browser. With "Block browser
   * shortcuts" on, keylock.js locks every key; otherwise only these (Esc
   * stays free then: it leaves fullscreen as usual). */
  var KL = window.SeleneKeyLock || null;
  if (KL) {
    KL.setBaseKeys(function (fs) { return fs === viewer && HK ? HK.LOCK_KEYS : null; });
    KL.onChange(function (st) { keyboardLocked = st.any && document.fullscreenElement === viewer; });
  }

  /* With two or more tabs open, a stray Ctrl+W (or a closed window) asks
   * "Leave site?" first. They'd come back anyway (saved tabs), but this
   * keeps the pages as they were. */
  window.addEventListener("beforeunload", function (e) {
    if (viewer.hidden || tabs.length < 2) return;
    if (window.LunarPanic && window.LunarPanic.panicking) return;
    saveTabsNow();
    e.preventDefault();
    e.returnValue = "";
  });

  /* Loader: hide as soon as the proxied DOM is parsed, with iframe load + fallback timeout. */
  var loaderPoll = null, loaderFallback = null;
  function hideLoader() {
    loader.hidden = true;
    if (loaderPoll) { clearInterval(loaderPoll); loaderPoll = null; }
    if (loaderFallback) { clearTimeout(loaderFallback); loaderFallback = null; }
  }
  function showLoader() {
    loader.hidden = false;
    if (loaderPoll) clearInterval(loaderPoll);
    if (loaderFallback) clearTimeout(loaderFallback);
    loaderPoll = setInterval(function () {
      var cur = activeTab();
      if (!cur) return;
      try {
        var doc = cur.frame.contentDocument;
        if (doc && doc.readyState !== "loading" && doc.body && doc.body.children.length > 0) {
          hideLoader();
          syncTabFromFrame(cur);
        }
      } catch (e) {}
    }, 250);
    loaderFallback = setTimeout(hideLoader, 15000);
  }

  /* A link to Lunar that opens this address in Lunar's own viewer. Opening
   * the raw /scramjet/ address elsewhere only worked while this tab stayed open. */
  function openLink(url) { return "/#open=" + encodeURIComponent(url); }

  /* ---------------- about:blank ---------------- */
  function openAboutBlank(target) {
    var win = window.open("about:blank", "_blank");
    if (!win) { toast("Popup blocked — allow popups, then try again."); return false; }
    var c = activeCloakInfo();
    var doc = win.document;
    doc.open();
    doc.write("<!doctype html><html><head><meta charset='utf-8'><title>" +
      (c ? c.title.replace(/</g, "&lt;") : brandText("Lunar")) + "</title>" +
      (c ? "<link rel='icon' href='" + c.icon.replace(/'/g, "%27") + "'>" : "") +
      "<style>html,body{margin:0;padding:0;height:100%;overflow:hidden;background:#050510}" +
      "iframe{border:0;width:100%;height:100%;display:block}</style></head><body>" +
      "<iframe allow='fullscreen; autoplay; pointer-lock; gamepad; clipboard-read; clipboard-write; encrypted-media'></iframe></body></html>");
    doc.close();
    win.document.querySelector("iframe").src = new URL(target || "/", location.origin).href;
    return true;
  }

  /* ---------------- panic ---------------- */
  /* forceNavigate: always go to the panic URL, even when the panic action is
   * the cover screen (auto about:blank uses it to send this tab away). */
  function panic(forceNavigate) {
    if (window.LunarPanic && typeof window.LunarPanic.trigger === "function") {
      window.LunarPanic.setConfig({
        panicKey: settings.panicKey, panicUrl: settings.panicUrl,
        panicAction: settings.panicAction, panicCover: settings.panicCover
      });
      window.LunarPanic.trigger(forceNavigate ? { navigate: true } : undefined);
      return;
    }
    var dest = safeHttpUrl(settings.panicUrl) || "https://classroom.google.com";
    try { window.top.location.replace(dest); }
    catch (e) { window.location.replace(dest); }
  }

  /* ---------------- anti-close ---------------- */
  window.addEventListener("beforeunload", function (e) {
    if (!settings.antiClose) return;
    if (window.LunarPanic && window.LunarPanic.panicking) return;
    e.preventDefault();
    e.returnValue = "";
  });

  /* ---------------- apps (built-in + custom) ---------------- */
  var APPS_KEY = "lunar:apps";
  var APPS = [
    { name: "YouTube", url: "https://www.youtube.com", icon: "youtube", color: "#ff4e45" },
    { name: "Invidious", url: "https://inv.nadeko.net", icon: "youtube", color: "#ff8a80" },
    { name: "Discord", url: "https://discord.com/app", icon: "discord", color: "#7d8cff" },
    { name: "TikTok", url: "https://www.tiktok.com", icon: "tiktok", color: "#69f0ee" },
    { name: "Scoopz", url: "https://thescoopz.com/", icon: "scoopz", color: "#ff5a5f" },
    { name: "Instagram", url: "https://www.instagram.com", icon: "instagram", color: "#f472b6" },
    { name: "X", url: "https://x.com", icon: "x", color: "#e6edf3" },
    { name: "Snapchat", url: "https://web.snapchat.com", icon: "snapchat", color: "#fde047" },
    { name: "Twitch", url: "https://www.twitch.tv", icon: "twitch", color: "#a970ff" },
    { name: "Kick", url: "https://kick.com", icon: "kick", color: "#53fc18" },
    { name: "Spotify", url: "https://open.spotify.com", icon: "spotify", color: "#1ed760" },
    { name: "SoundCloud", url: "https://soundcloud.com", icon: "soundcloud", color: "#ff7700" },
    { name: "Netflix", url: "https://www.netflix.com", icon: "netflix", color: "#e50914" },
    { name: "JustWatch", url: "https://www.justwatch.com/", icon: "justwatch", color: "#fbc500" },
    { name: "AniWatch", url: "https://aniwatchla.net/", icon: "aniwatch", color: "#ffdd95" },
    { name: "Reddit", url: "https://www.reddit.com", icon: "reddit", color: "#ff6a3d" },
    { name: "Pinterest", url: "https://www.pinterest.com", icon: "pinterest", color: "#e60023" },
    { name: "ChatGPT", url: "https://chatgpt.com", icon: "openai", color: "#10a37f" },
    { name: "Google", url: "https://www.google.com", icon: "google", color: "#60a5fa" },
    { name: "Roblox", url: "https://web.cloudmoonapp.com/game/com.roblox.client/", icon: "roblox", color: "#cbd5e1" },
    { name: "GeForce NOW", url: "https://play.geforcenow.com", icon: "nvidia", color: "#76b900" },
    { name: "Xbox Cloud", url: "https://www.xbox.com/play", icon: "xbox", color: "#22c55e" },
    { name: "Poki", url: "https://poki.com", icon: "poki", color: "#38bdf8" },
    { name: "Coolmath", url: "https://www.coolmathgames.com", icon: "coolmath", color: "#facc15" },
    { name: "Steam", url: "https://store.steampowered.com", icon: "steam", color: "#66c0f4" },
    { name: "Minecraft 26.3 Tiny", url: "/games/minecraft/minecraft-26.3-tiny.html", icon: "minecraft", color: "#4ade80", gameId: "minecraft-26-3-tiny" },
    { name: "Minecraft 26.3 Offline", url: "/games/minecraft/minecraft-26.3-offline-silent.xhtml", icon: "minecraft", color: "#22c55e", gameId: "minecraft-26-3-offline" },
    { name: "Linux (Unkernel)", url: "/linux/", icon: "linux", color: "#38bdf8", direct: true },
    // EmulatorJS, self-hosted: NES / Game Boy / GBA homebrew shelf + your own ROMs.
    { name: "Emulator", url: "/emulator/", icon: "gamepad", color: "#a78bfa", direct: true },
    // Blender 5 compiled to WebAssembly (github.com/HeyPuter/blender-wasm). It needs
    // cross-origin isolation (threads) and WebGPU, which it can't get inside a
    // frame or through the proxy, so it opens in its own tab.
    // Lunar checks WebGPU first and says so before anything leaves Lunar (appNeedsWebGPU).
    { name: "Blender", url: "https://developer.puter.com/labs/blender-web/", icon: "blender", color: "#f5792a", ownTab: true, needs: "webgpu" },
    { name: "GitHub", url: "https://github.com", icon: "github", color: "#e6edf3" }
  ];
  var customApps = loadList(APPS_KEY);
  var appsGrid = $("#apps-grid");

  function renderApps() {
    appsGrid.textContent = "";
    var list = customApps.concat(APPS);
    list.forEach(function (q) {
      var b = document.createElement("button");
      b.className = "tile app-tile";
      b.type = "button";
      // Apps that don't use the proxy (site-hosted, own tab, games): hovering
      // them doesn't warm it up (warmProxy).
      if (q.direct || q.ownTab || q.needs || q.gameId) b.dataset.local = "1";
      b.style.setProperty("--brand", q.color || "#8b7cf6");

      var icoWrap = document.createElement("span");
      icoWrap.className = "tile-icon";
      if (q.custom) {
        var imgSrc = q.img || ("https://www.google.com/s2/favicons?domain=" + encodeURIComponent(hostLabel(q.url)) + "&sz=128");
        var img = document.createElement("img");
        img.className = "app-tile-img";
        img.src = imgSrc;
        img.alt = "";
        img.addEventListener("error", function () { img.remove(); icoWrap.textContent = (q.name || "A").slice(0, 2).toUpperCase(); });
        icoWrap.appendChild(img);
      } else {
        icoWrap.innerHTML = (window.LUNAR_ICONS && window.LUNAR_ICONS[q.icon]) || "";
      }

      var nameEl = document.createElement("span");
      nameEl.className = "tile-name";
      nameEl.textContent = q.name;
      b.append(icoWrap, nameEl);

      if (q.custom) {
        var del = document.createElement("span");
        del.className = "app-del";
        del.textContent = "×";
        del.setAttribute("role", "button");
        del.setAttribute("aria-label", "Remove " + q.name);
        del.title = "Remove app";
        del.addEventListener("click", function (e) {
          e.stopPropagation();
          customApps = customApps.filter(function (a) { return a.id !== q.id; });
          saveList(APPS_KEY, customApps);
          renderApps();
        });
        b.appendChild(del);
      }

      b.addEventListener("click", function () {
        // Apps that can't run through the proxy (Blender: WebGPU + threads) get a
        // Lunar card first: "needs a newer device", or why it opens in its own tab.
        if (q.needs === "webgpu") { appNeedsWebGPU(q); return; }
        window.LunarViews && window.LunarViews.closeAll();
        if (q.gameId && window.LunarGames && window.LunarGames.openById) {
          window.LunarGames.openById(q.gameId);
          return;
        }
        // Site-hosted apps (e.g. /linux/) open embedded in the viewer instead of leaving Lunar.
        if (q.direct && /^\/(?!\/)/.test(q.url) && window.LunarGames && window.LunarGames.open) {
          window.LunarGames.open({ id: "app:" + q.name, title: q.name, url: q.url }, { noRecord: true, returnTo: "apps" });
          return;
        }
        if (q.ownTab) { window.open(q.url, "_blank", "noopener"); return; }
        if (q.direct) { window.location.href = q.url; return; }
        openInLunar(q.url);
      });
      appsGrid.appendChild(b);
    });
  }
  renderApps();

  /* ---------------- Movies & TV (movies-config.js) ----------------
   * Lunar only links to these sites; it never hosts movies. A tile opens the
   * site inside Lunar's own proxy viewer (never a new tab or window), so
   * students stay in Lunar. Counted anonymously per site (movie_proxy). */
  /* Outbound links in Lunar's own UI (Apps, Movies & TV, community links)
   * open in Lunar's proxy viewer, never a new tab or window, whatever
   * Settings → open mode says. Also window.LunarOpen for other scripts. */
  function openInLunar(url, opts) {
    window.LunarViews && window.LunarViews.closeAll();
    var o = { forceEmbed: true, newTab: !viewer.hidden && tabs.length > 0 };
    if (opts && opts.movie) o.movie = true;
    launch(url, o);
  }
  window.LunarOpen = function (url) {
    if (openBuiltIn(String(url || ""))) return;
    if (/^https?:\/\//i.test(String(url || ""))) openInLunar(String(url));
  };
  function movieSlug(url) { return hostLabel(url).replace(/[^a-z0-9.-]/gi, "").toLowerCase().slice(0, 48) || "site"; }
  function openMovie(m) {
    if (window.LunarStats) window.LunarStats.event("movie_proxy", movieSlug(m.url));
    openInLunar(m.url, { movie: true });
  }
  function renderMovies() {
    var section = $("#movies-section"), grid = $("#movies-grid");
    if (!section || !grid) return;
    var list = (window.LUNAR_MOVIES || []).filter(function (m) { return m && m.name && /^https:\/\//i.test(m.url || ""); });
    grid.textContent = "";
    section.hidden = !list.length;
    list.forEach(function (m) {
      var b = document.createElement("button");
      b.className = "tile app-tile movie-tile";
      b.type = "button";
      b.title = "Open " + m.name + " inside " + brandText("Lunar");
      b.style.setProperty("--brand", m.color || "#8b7cf6");
      var icoWrap = document.createElement("span");
      icoWrap.className = "tile-icon";
      var svg = m.icon && window.LUNAR_ICONS && window.LUNAR_ICONS[m.icon];
      if (svg) icoWrap.innerHTML = svg;
      else {
        var img = document.createElement("img");
        img.className = "app-tile-img";
        img.alt = "";
        img.src = "https://www.google.com/s2/favicons?domain=" + encodeURIComponent(hostLabel(m.url)) + "&sz=128";
        img.addEventListener("error", function () { img.remove(); icoWrap.textContent = m.name.slice(0, 2).toUpperCase(); });
        icoWrap.appendChild(img);
      }
      var nameEl = document.createElement("span");
      nameEl.className = "tile-name";
      nameEl.textContent = m.name;
      b.append(icoWrap, nameEl);
      b.addEventListener("click", function () { openMovie(m); });
      grid.appendChild(b);
    });
  }
  renderMovies();
  $("#apps-close").addEventListener("click", function () { window.LunarViews && window.LunarViews.closeAll(); });

  var addAppBtn = $("#btn-add-app");
  var customAppModal = $("#custom-app-modal");
  var customAppForm = $("#custom-app-form");
  if (addAppBtn && customAppModal && customAppForm) {
    addAppBtn.addEventListener("click", function () {
      customAppForm.reset();
      var err = $("#ca-error");
      if (err) { err.textContent = ""; err.hidden = true; }
      customAppModal.hidden = false;
      setTimeout(function () { $("#ca-name").focus(); }, 40);
    });
    customAppForm.addEventListener("submit", function (e) {
      e.preventDefault();
      var err = $("#ca-error");
      var name = ($("#ca-name").value || "").trim().slice(0, 32);
      var url = safeHttpUrl($("#ca-url").value);
      var rawIcon = ($("#ca-icon").value || "").trim();
      var iconUrl = rawIcon ? safeIconUrl(rawIcon) : "";
      if (!name) { err.textContent = "Enter an app name."; err.hidden = false; return; }
      if (!url) { err.textContent = "Enter a valid http(s):// URL."; err.hidden = false; return; }
      if (rawIcon && !iconUrl) { err.textContent = "Enter a valid icon URL."; err.hidden = false; return; }
      customApps.unshift({
        id: "app-" + Date.now().toString(36),
        name: name,
        url: url,
        img: iconUrl,
        color: "#67e8f9",
        custom: true
      });
      saveList(APPS_KEY, customApps);
      customAppModal.hidden = true;
      renderApps();
      toast("Pinned " + name + " to Apps");
    });
  }

  $$(".section-btn").forEach(function (btn) {
    btn.addEventListener("click", function () {
      var section = btn.getAttribute("data-section");
      if (section === "apps") return window.LunarViews && window.LunarViews.open("apps");
      if (section === "games") return window.LunarViews && window.LunarViews.open("games");
      if (section === "chat") {
        btn.blur();
        if (window.LunarChat && window.LunarChat.open) {
          window.LunarChat.open(true);
        } else {
          var fab = document.getElementById("chat-fab");
          if (fab) fab.click();
        }
        return;
      }
      if (section === "proxy") {
        // Open the proxy: back to the open tabs, or a new one on the search
        // engine's home page.
        if (tabs.some(function (t) { return t.url; })) {
          viewer.hidden = false;
          document.body.classList.add("viewing");
          return;
        }
        var eng = ENGINES[settings.engine] || ENGINES.duckduckgo;
        launch(new URL(eng.url.replace("%s", "")).origin + "/", { forceEmbed: true });
      }
    });
  });

  /* ---------------- live search autocomplete ---------------- */
  var qInput = $("#q");
  var suggestBox = $("#search-suggest");
  var suggestTimer = null;
  var suggestItems = [];
  var suggestIdx = -1;

  function hideSuggestions() {
    if (!suggestBox) return;
    suggestBox.hidden = true;
    suggestBox.textContent = "";
    suggestItems = [];
    suggestIdx = -1;
  }
  function renderSuggestions(list) {
    if (!suggestBox) return;
    suggestItems = list || [];
    suggestIdx = -1;
    suggestBox.textContent = "";
    if (!suggestItems.length) { suggestBox.hidden = true; return; }
    suggestItems.forEach(function (text, idx) {
      var item = document.createElement("button");
      item.type = "button";
      item.className = "suggest-item";
      item.setAttribute("role", "option");
      item.innerHTML = "<span class='suggest-ico'>🔍</span>";
      var span = document.createElement("span");
      span.textContent = text;
      item.appendChild(span);
      item.addEventListener("mousedown", function (e) {
        e.preventDefault();
        qInput.value = text;
        hideSuggestions();
        launch(text);
      });
      item.dataset.idx = String(idx);
      suggestBox.appendChild(item);
    });
    suggestBox.hidden = false;
  }
  function highlightSuggest(idx) {
    suggestIdx = idx;
    $$(".suggest-item", suggestBox).forEach(function (el, i) {
      el.classList.toggle("active", i === suggestIdx);
    });
  }
  if (qInput && suggestBox) {
    qInput.addEventListener("input", function () {
      var v = qInput.value.trim();
      clearTimeout(suggestTimer);
      if (!v || v.length < 2 || /^https?:\/\//i.test(v) || (/^[\w-]+\.[\w-]+/.test(v) && !/\s/.test(v))) {
        hideSuggestions();
        return;
      }
      suggestTimer = setTimeout(function () {
        var sugUrl = "/api/suggest?q=" + encodeURIComponent(v);
        fetch(window.LunarBackend ? window.LunarBackend.http(sugUrl) : sugUrl, { cache: "no-store" })
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (d) {
            if (document.activeElement === qInput && qInput.value.trim() === v && d && Array.isArray(d.suggestions)) {
              renderSuggestions(d.suggestions);
            }
          })
          .catch(function () {});
      }, 180);
    });
    qInput.addEventListener("keydown", function (e) {
      if (suggestBox.hidden || !suggestItems.length) return;
      if (e.key === "ArrowDown") {
        e.preventDefault();
        highlightSuggest((suggestIdx + 1) % suggestItems.length);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        highlightSuggest((suggestIdx - 1 + suggestItems.length) % suggestItems.length);
      } else if (e.key === "Enter" && suggestIdx >= 0) {
        e.preventDefault();
        var chosen = suggestItems[suggestIdx];
        qInput.value = chosen;
        hideSuggestions();
        launch(chosen);
      } else if (e.key === "Escape") {
        hideSuggestions();
      }
    });
    document.addEventListener("click", function (e) {
      if (!suggestBox.hidden && !$("#launch-form").contains(e.target)) hideSuggestions();
    });
  }

  /* ---------------- search form ---------------- */
  $("#launch-form").addEventListener("submit", function (e) {
    e.preventDefault();
    launch($("#q").value);
  });

  /* ---------------- proxy toolbar + multi-tab controls ---------------- */
  $("#tab-new").addEventListener("click", function () {
    createTab("", "");
    addrInput.focus();
  });
  navBackBtn.addEventListener("click", goBack);
  navFwdBtn.addEventListener("click", goForward);
  $("#nav-reload").addEventListener("click", function () {
    var cur = activeTab();
    if (!cur) return;
    showLoader();
    if (LunarProxy.reloadFrame && LunarProxy.reloadFrame(cur.frame)) return; // the viewer reloads its page
    try { cur.frame.contentWindow.location.reload(); } catch (e) { if (cur.target) cur.frame.src = cur.target; }
  });
  $("#nav-home").addEventListener("click", closeViewer);
  $("#view-close").addEventListener("click", closeViewer);
  $("#view-newtab").addEventListener("click", function () {
    var cur = activeTab();
    if (cur && cur.url) window.open(openLink(cur.url), "_blank");
  });
  $("#view-blank").addEventListener("click", function () {
    var cur = activeTab();
    openAboutBlank(cur && cur.url ? openLink(cur.url) : "/");
  });
  if (addrStar) {
    addrStar.addEventListener("click", function () {
      var cur = activeTab();
      if (cur && cur.url) toggleBookmark(cur.url, cur.title);
    });
  }
  $("#view-fullscreen").addEventListener("click", function () {
    if (document.fullscreenElement) { document.exitFullscreen(); return; }
    if (viewer.requestFullscreen) viewer.requestFullscreen().catch(function () {});
  });
  $("#view-devtools").addEventListener("click", function () {
    var f = activeFrame();
    try {
      var w = f.contentWindow;
      var d = f.contentDocument;
      if (!w || !d || !d.body) { toast("Open a page first to inspect."); return; }
      if (w.eruda) {
        if (w._lunarErudaOpen) { w.eruda.hide(); w._lunarErudaOpen = false; }
        else { w.eruda.show(); w._lunarErudaOpen = true; }
        return;
      }
      var s = d.createElement("script");
      s.src = "https://cdn.jsdelivr.net/npm/eruda@3.4.3/eruda.js"; // pinned: never load an unversioned script into a page
      s.onload = function () {
        if (w.eruda) { w.eruda.init(); w.eruda.show(); w._lunarErudaOpen = true; }
      };
      s.onerror = function () { toast("Could not load Eruda DevTools on this page."); };
      d.body.appendChild(s);
      toast("Loading DevTools (Eruda)…");
    } catch (e) {
      toast("DevTools unavailable for this page.");
    }
  });
  /* ---------------- "Something wrong?" (flag button in the toolbar) ----------------
   * One tap reports the open site; picking a reason is optional. The report
   * goes out when a reason is tapped, when the box is closed (a tap anywhere
   * else, Esc, the flag again) or after 6 s. "Don't send" cancels it.
   * stats.js problem() sends the site's name only (never the address), with
   * the device type, the proxy setup and the last proxy error. */
  (function () {
    var btn = $("#view-report"), pop = $("#report-pop");
    if (!btn || !pop) return;
    var WAIT_MS = 6000;
    var pending = null; // { site, timer } while a report waits for a reason
    var gen = 0;
    var sub = $("#report-sub"), reasons = $("#report-reasons"), foot = pop.querySelector(".report-foot"), bar = $("#report-bar");
    function close() {
      pop.hidden = true;
      btn.setAttribute("aria-expanded", "false");
    }
    function send(reason) {
      var p = pending;
      if (!p) return;
      pending = null;
      clearTimeout(p.timer);
      var mine = gen;
      reasons.hidden = true;
      foot.hidden = true;
      sub.textContent = "Sending…";
      var done = window.LunarStats && window.LunarStats.problem ? window.LunarStats.problem(p.site, reason) : Promise.resolve("failed");
      done.then(function (r) {
        var msg = r === "sent" ? "Sent — thanks! This helps us fix it."
          : r === "already" ? "Already sent for this site — thanks, we're on it."
          : "Couldn't send it right now. Try again in a bit.";
        if (mine !== gen) return;
        if (pop.hidden) { toast(msg); return; }
        sub.textContent = msg;
        setTimeout(function () { if (mine === gen && !pending) close(); }, 2200);
      });
    }
    function open() {
      var t = activeTab();
      var site = t && t.url && window.LunarProxy && LunarProxy.siteDomain ? LunarProxy.siteDomain(t.url) : "";
      if (!site) { toast("Open a site first, then tap the flag if it isn't working."); return; }
      gen++;
      pending = { site: site, timer: setTimeout(function () { send("none"); }, WAIT_MS) };
      $("#report-site").textContent = site;
      sub.textContent = "We'll tell the team. Pick what's wrong (optional):";
      reasons.hidden = false;
      foot.hidden = false;
      var tb = btn.closest(".toolbar");
      if (tb) pop.style.top = Math.round(tb.getBoundingClientRect().bottom + 6) + "px";
      pop.hidden = false;
      btn.setAttribute("aria-expanded", "true");
      if (bar) {
        bar.style.transition = "none";
        bar.style.width = "100%";
        void bar.offsetWidth;
        bar.style.transition = "width " + WAIT_MS + "ms linear";
        bar.style.width = "0%";
      }
      var first = reasons.querySelector("button");
      if (first) first.focus({ preventScroll: true });
    }
    // Closing the box sends a report that's waiting (one tap = a report).
    function dismiss() {
      if (pop.hidden) return;
      if (pending) send("none");
      close();
    }
    btn.addEventListener("click", function () {
      if (!pop.hidden) { dismiss(); return; }
      open();
    });
    reasons.addEventListener("click", function (e) {
      var b = e.target.closest("button[data-reason]");
      if (b) send(b.getAttribute("data-reason"));
    });
    $("#report-cancel").addEventListener("click", function () {
      if (pending) { clearTimeout(pending.timer); pending = null; }
      gen++;
      close();
      toast("OK, nothing was sent.");
    });
    document.addEventListener("pointerdown", function (e) {
      if (!pop.hidden && !pop.contains(e.target) && !btn.contains(e.target)) dismiss();
    }, true);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") dismiss(); });
    // A tap inside the proxied page (an iframe) only blurs this window.
    window.addEventListener("blur", function () { setTimeout(function () { if (document.activeElement && document.activeElement.tagName === "IFRAME") dismiss(); }, 0); });
  })();

  $("#addr-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var url = toURL(addrInput.value);
    if (!url) return;
    launch(url, { forceEmbed: true });
  });

  /* ---------------- bookmarks & history modal ---------------- */
  var libModal = $("#history-modal");
  var libList = $("#lib-list");
  var libEmpty = $("#lib-empty");
  var libSearch = $("#lib-search");
  var libClearBtn = $("#btn-clear-history");
  var activeLibTab = "bookmarks";

  function openLibrary(tabName) {
    activeLibTab = tabName || "bookmarks";
    $$(".lib-tab", libModal).forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-lib-tab") === activeLibTab);
    });
    if (libSearch) libSearch.value = "";
    renderLibrary();
    openModal("#history-modal");
  }
  function renderLibrary() {
    if (!libList) return;
    var q = (libSearch && libSearch.value || "").trim().toLowerCase();
    var items = (activeLibTab === "bookmarks" ? bookmarks : historyItems).filter(function (it) {
      if (!q) return true;
      return ((it.title || "") + " " + (it.url || "")).toLowerCase().indexOf(q) >= 0;
    });
    if (libClearBtn) libClearBtn.hidden = activeLibTab !== "history" || historyItems.length === 0;
    libList.textContent = "";
    libEmpty.hidden = items.length !== 0;
    items.forEach(function (it, idx) {
      var row = document.createElement("div");
      row.className = "lib-row";
      var body = document.createElement("div");
      body.className = "lib-row-body";
      var tEl = document.createElement("span");
      tEl.className = "lib-row-title";
      tEl.textContent = it.title || hostLabel(it.url);
      var uEl = document.createElement("span");
      uEl.className = "lib-row-url";
      uEl.textContent = it.url;
      body.append(tEl, uEl);

      var del = document.createElement("button");
      del.type = "button";
      del.className = "lib-row-del";
      del.textContent = "×";
      del.setAttribute("aria-label", "Remove");
      del.addEventListener("click", function (e) {
        e.stopPropagation();
        if (activeLibTab === "bookmarks") {
          bookmarks = bookmarks.filter(function (b) { return b.url !== it.url; });
          saveList(BM_KEY, bookmarks);
          syncBookmarkStar();
        } else {
          historyItems.splice(idx, 1);
          saveList(HIST_KEY, historyItems);
        }
        renderLibrary();
      });

      row.append(body);
      // Bookmarks can be moved up and down (when the list isn't filtered).
      if (activeLibTab === "bookmarks" && !q) {
        [["↑", -1, "Move up"], ["↓", 1, "Move down"]].forEach(function (m) {
          var mv = document.createElement("button");
          mv.type = "button";
          mv.className = "lib-row-del lib-row-move";
          mv.textContent = m[0];
          mv.setAttribute("aria-label", m[2]);
          var to = idx + m[1];
          mv.disabled = to < 0 || to >= bookmarks.length;
          mv.addEventListener("click", function (e) {
            e.stopPropagation();
            if (to < 0 || to >= bookmarks.length) return;
            var it2 = bookmarks.splice(idx, 1)[0];
            bookmarks.splice(to, 0, it2);
            saveList(BM_KEY, bookmarks);
            renderLibrary();
          });
          row.appendChild(mv);
        });
      }
      row.appendChild(del);
      row.addEventListener("click", function () {
        libModal.hidden = true;
        launch(it.url, { forceEmbed: !viewer.hidden, newTab: !viewer.hidden && tabs.length > 0 });
      });
      libList.appendChild(row);
    });
  }
  if (libModal) {
    $$(".lib-tab", libModal).forEach(function (b) {
      b.addEventListener("click", function () { openLibrary(b.getAttribute("data-lib-tab")); });
    });
    if (libSearch) libSearch.addEventListener("input", renderLibrary);
    if (libClearBtn) {
      libClearBtn.addEventListener("click", function () {
        historyItems = [];
        saveList(HIST_KEY, historyItems);
        renderLibrary();
        toast(window.LunarSync && window.LunarSync.historyOn() ? "History cleared here and on your account" : "History cleared");
      });
    }
  }
  $("#btn-bookmarks").addEventListener("click", function () { openLibrary("bookmarks"); });
  renderHomeBookmarks();
  /* For sync.js: re-read bookmarks and history after the account's copy was
   * written to this device. */
  window.LunarLibrary = {
    reload: function () {
      bookmarks = loadList(BM_KEY);
      historyItems = loadList(HIST_KEY);
      syncBookmarkStar();
      renderLibrary();
      renderHomeBookmarks();
    },
    open: openLibrary
  };
  $("#view-bookmarks").addEventListener("click", function () { openLibrary("bookmarks"); });

  /* ---------------- dock / header buttons ---------------- */
  $("#btn-blank").addEventListener("click", function () { openAboutBlank("/"); });
  $("#btn-newtab").addEventListener("click", function () { window.open(location.href, "_blank"); });
  $("#btn-cloak").addEventListener("click", function () {
    $("#cloak-custom-title").value = settings.customCloakTitle || "";
    $("#cloak-custom-icon").value = settings.customCloakIcon || "";
    openModal("#cloak-modal");
  });
  $("#btn-settings").addEventListener("click", function () { openModal("#settings-modal"); });
  if ($("#btn-changelog")) $("#btn-changelog").addEventListener("click", function () { openModal("#changelog-modal"); });
  // The same from Settings (the header tag is hidden on small touch screens).
  if ($("#btn-changelog-settings")) $("#btn-changelog-settings").addEventListener("click", function () { $("#settings-modal").hidden = true; openModal("#changelog-modal"); });

  /* ---------------- modals ---------------- */
  function openModal(sel) { $(sel).hidden = false; }
  $$(".modal").forEach(function (m) {
    m.addEventListener("click", function (e) { if (e.target === m) m.hidden = true; });
    $$("[data-close]", m).forEach(function (b) {
      b.addEventListener("click", function () { m.hidden = true; });
    });
  });

  /* ---------------- settings controls ---------------- */
  var themeSel = $("#set-theme");
  var perfSeg = $("#perf-seg");
  var perfSegBtns = $$("[data-perf-preset]", perfSeg || document);
  var perfHint = $("#perf-hint");
  var perfCustomBadge = $("#perf-custom-badge");
  var perfAdvChk = $("#set-perf-advanced");
  var perfAdvPanel = $("#perf-adv-panel");
  var perfOptMap = {
    stars: $("#perf-opt-stars"),
    constellations: $("#perf-opt-constellations"),
    fpsCap: $("#perf-opt-fpscap"),
    ambient: $("#perf-opt-ambient"),
    blur: $("#perf-opt-blur"),
    animations: $("#perf-opt-animations"),
    shadows: $("#perf-opt-shadows"),
    lazyGrid: $("#perf-opt-lazygrid")
  };
  var engineSel = $("#set-engine");
  var transportSel = $("#set-transport");
  var relaySel = $("#set-relay");
  var openSel = $("#set-open");
  var adBlockChk = $("#set-adblock");
  var panicUrlInput = $("#set-panic-url");
  var panicKeyInput = $("#set-panic-key");
  var panicActionSel = $("#set-panic-action");
  var panicCoverSel = $("#set-panic-cover");
  var panicCoverImgRow = $("#panic-cover-img-row");
  var panicCoverFile = $("#set-panic-cover-file");
  var panicCoverStatus = $("#panic-cover-img-status");
  var antiCloseChk = $("#set-anti-close");
  var blockWebrtcChk = $("#set-block-webrtc");
  var blockKeysChk = $("#set-block-shortcuts");
  var blockKeysNote = $("#block-shortcuts-note");
  var autoSwitchChk = $("#set-relay-autoswitch");
  var autoBlankChk = $("#set-auto-blank");
  var recordingPanicKey = false;

  function syncPerfUI() {
    var opts = settings.perfOpts || PERF_PRESETS.regular;
    var lvl = detectPerfPreset(opts);
    settings.perfLevel = lvl;
    if (perfHint) perfHint.textContent = settings.perfAuto && lvl !== "regular" && lvl !== "custom"
      ? "(picked for this device · change it any time)" : PERF_HINTS[lvl] || PERF_HINTS.regular;
    if (perfCustomBadge) perfCustomBadge.hidden = (lvl !== "custom");
    if (perfSeg) perfSeg.classList.toggle("is-custom", lvl === "custom");
    perfSegBtns.forEach(function (btn) {
      var active = btn.getAttribute("data-perf-preset") === lvl;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-checked", active ? "true" : "false");
    });
    Object.keys(perfOptMap).forEach(function (key) {
      if (perfOptMap[key]) perfOptMap[key].checked = !!opts[key];
    });
    if (perfAdvChk) perfAdvChk.checked = !!settings.perfAdvanced;
    if (perfAdvPanel) perfAdvPanel.hidden = !settings.perfAdvanced;
  }

  themeSel.value = settings.theme || "midnight";
  syncPerfUI();
  engineSel.value = settings.engine;
  // libcurl only where the server has it (brand-config.js LUNAR_LIBCURL).
  if (window.LUNAR_LIBCURL === false) {
    ["libcurl", "split"].forEach(function (v) {
      var o = transportSel.querySelector('option[value="' + v + '"]');
      if (o) o.remove();
    });
    if (settings.transport === "libcurl" || settings.transport === "split") settings.transport = "auto";
  }
  transportSel.value = settings.transport;
  // Relay: auto / lunar / custom. (Older settings naming one public relay → auto.)
  var customRelayField = $("#custom-relay-field");
  var customRelayInput = $("#set-custom-relay");
  var customRelayErr = $("#custom-relay-error");
  if (relaySel) relaySel.value = settings.relay === "lunar" || settings.relay === "custom" ? settings.relay : "auto";
  if (customRelayInput) customRelayInput.value = settings.customRelay || "";
  if (customRelayField) customRelayField.hidden = !relaySel || relaySel.value !== "custom";
  // settings.tor: false = off, "onion" = only .onion sites, true = everything.
  var torSel = $("#set-tor");
  function torValue() { return settings.tor === true ? "all" : settings.tor === "onion" ? "onion" : "off"; }
  if (torSel) torSel.value = torValue();
  if (relaySel) relaySel.disabled = settings.tor === true; // Tor-for-everything always uses the Tor relay
  openSel.value = settings.openMode;
  adBlockChk.checked = !!settings.adBlock;
  panicUrlInput.value = settings.panicUrl || "https://classroom.google.com";
  panicKeyInput.value = formatKeyLabel(settings.panicKey || "`");
  if (panicActionSel) panicActionSel.value = settings.panicAction === "cover" ? "cover" : "url";
  if (panicCoverSel) panicCoverSel.value = settings.panicCover || "black";
  antiCloseChk.checked = !!settings.antiClose;
  if (blockWebrtcChk) blockWebrtcChk.checked = !!settings.blockWebrtc;
  if (blockKeysChk) blockKeysChk.checked = !!settings.blockShortcuts;
  if (blockKeysNote && KL && !KL.supported()) {
    blockKeysNote.textContent = "Works in fullscreen on Chrome. This browser can't lock the keyboard, so only the shortcuts a page may cancel are blocked, and closing the tab asks first.";
  }
  if (autoSwitchChk) autoSwitchChk.checked = settings.relayAutoSwitch !== false;
  autoBlankChk.checked = !!settings.autoBlank;
  var engineNameEl = $("#engine-name");
  if (engineNameEl) engineNameEl.textContent = (ENGINES[settings.engine] || ENGINES.google).name;

  themeSel.addEventListener("change", function () {
    settings.theme = themeSel.value; saveSettings();
    applyAppearance();
    if (themeSel.value === "custom" && window.LunarTheme) window.LunarTheme.openEditor();
    toast("Theme → " + themeSel.options[themeSel.selectedIndex].text.split(" · ")[0]);
  });
  perfSegBtns.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var preset = btn.getAttribute("data-perf-preset");
      if (!PERF_PRESETS[preset]) return;
      settings.perfChosen = true;
      settings.perfAuto = false;
      settings.perfLevel = preset;
      settings.perfOpts = Object.assign({}, PERF_PRESETS[preset]);
      saveSettings();
      applyAppearance();
      syncPerfUI();
      var label = preset === "ultra" ? "Ultra Light (max speed)" : preset === "balanced" ? "Balanced (lighter visuals)" : "Regular (full visuals)";
      toast("Performance → " + label);
    });
  });
  if (perfAdvChk) {
    perfAdvChk.addEventListener("change", function () {
      settings.perfAdvanced = perfAdvChk.checked;
      saveSettings();
      if (perfAdvPanel) perfAdvPanel.hidden = !settings.perfAdvanced;
    });
  }
  Object.keys(perfOptMap).forEach(function (key) {
    var el = perfOptMap[key];
    if (!el) return;
    el.addEventListener("change", function () {
      settings.perfOpts = Object.assign({}, settings.perfOpts || PERF_PRESETS.regular);
      settings.perfOpts[key] = el.checked;
      settings.perfChosen = true;
      settings.perfAuto = false;
      settings.perfLevel = detectPerfPreset(settings.perfOpts);
      saveSettings();
      applyAppearance();
      syncPerfUI();
    });
  });
  engineSel.addEventListener("change", function () {
    settings.engine = engineSel.value; settings.engineChosen = true; saveSettings();
    if (engineNameEl) engineNameEl.textContent = ENGINES[settings.engine].name;
    toast("Search engine → " + ENGINES[settings.engine].name);
  });
  openSel.addEventListener("change", function () {
    settings.openMode = openSel.value; saveSettings();
    toast("Open mode → " + openSel.options[openSel.selectedIndex].text);
  });
  adBlockChk.addEventListener("change", function () {
    settings.adBlock = adBlockChk.checked; settings.adBlockChosen = true; saveSettings();
    if (window.LunarProxy && window.LunarProxy.setAdBlock) window.LunarProxy.setAdBlock(settings.adBlock);
    toast(settings.adBlock ? "Proxied ad & tracker blocker enabled" : "Ad & tracker blocker disabled");
  });
  panicUrlInput.addEventListener("change", function () {
    var u = safeHttpUrl(panicUrlInput.value);
    if (!u) { panicUrlInput.value = settings.panicUrl; toast("Enter a valid http(s):// panic URL"); return; }
    settings.panicUrl = u; panicUrlInput.value = u; saveSettings();
    if (window.LunarPanic) window.LunarPanic.setConfig({ panicUrl: u });
    toast("Panic URL updated ✓");
  });
  /* ---- Panic action: go to the URL, or a cover screen over the tab ---- */
  var COVER_IMG_KEY = "lunar:panic-cover-img";
  var COVER_IMG_MAX_CHARS = 1800000; // about 1.3 MB of JPEG; localStorage is ~5 MB for everything
  function hasCoverImage() {
    try { return !!localStorage.getItem(COVER_IMG_KEY); } catch (e) { return false; }
  }
  function syncPanicCoverUI() {
    if (panicCoverImgRow) panicCoverImgRow.hidden = !panicCoverSel || panicCoverSel.value !== "custom";
    if (panicCoverStatus) panicCoverStatus.textContent = hasCoverImage() ? "Image saved in this browser" : "No image yet (shows black)";
  }
  function pushPanicConfig() {
    if (window.LunarPanic) window.LunarPanic.setConfig({ panicAction: settings.panicAction, panicCover: settings.panicCover });
  }
  /* Downscale to 1600px max and re-encode as JPEG, all in this browser: the
   * image is never uploaded anywhere. */
  function saveCoverImage(file) {
    if (!file) return;
    if (!/^image\//.test(file.type || "")) { toast("That file isn't an image. Pick a JPG, PNG or WebP."); return; }
    if (file.size > 30 * 1024 * 1024) { toast("That image is too big (over 30 MB). Try a smaller one."); return; }
    var url = URL.createObjectURL(file);
    var img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      var max = 1600;
      var scale = Math.min(1, max / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
      var w = Math.max(1, Math.round(img.naturalWidth * scale));
      var h = Math.max(1, Math.round(img.naturalHeight * scale));
      var canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      var ctx = canvas.getContext("2d");
      ctx.fillStyle = "#000"; ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);
      var data = "";
      var qualities = [0.85, 0.7, 0.55, 0.4];
      for (var i = 0; i < qualities.length; i++) {
        data = canvas.toDataURL("image/jpeg", qualities[i]);
        if (data.length <= COVER_IMG_MAX_CHARS) break;
      }
      if (!data || data.length > COVER_IMG_MAX_CHARS) { toast("That image is too detailed to store. Try a smaller or simpler one."); return; }
      try { localStorage.setItem(COVER_IMG_KEY, data); }
      catch (e) { toast("Not enough browser storage for that image. Try a smaller one."); return; }
      syncPanicCoverUI();
      toast("Cover image saved (it stays in this browser) ✓");
    };
    img.onerror = function () { URL.revokeObjectURL(url); toast("Couldn't read that image. Try a JPG or PNG."); };
    img.src = url;
  }
  if (panicActionSel) {
    panicActionSel.addEventListener("change", function () {
      settings.panicAction = panicActionSel.value === "cover" ? "cover" : "url";
      saveSettings(); pushPanicConfig();
      toast(settings.panicAction === "cover" ? "Panic key → cover screen (your tabs stay open)" : "Panic key → go to panic URL");
    });
  }
  if (panicCoverSel) {
    panicCoverSel.addEventListener("change", function () {
      settings.panicCover = panicCoverSel.value;
      saveSettings(); pushPanicConfig(); syncPanicCoverUI();
      if (settings.panicCover === "custom" && !hasCoverImage() && panicCoverFile) panicCoverFile.click();
    });
  }
  var coverUploadBtn = $("#btn-panic-cover-upload");
  if (coverUploadBtn && panicCoverFile) coverUploadBtn.addEventListener("click", function () { panicCoverFile.click(); });
  if (panicCoverFile) {
    panicCoverFile.addEventListener("change", function () {
      saveCoverImage(panicCoverFile.files && panicCoverFile.files[0]);
      panicCoverFile.value = "";
    });
  }
  var coverClearBtn = $("#btn-panic-cover-clear");
  if (coverClearBtn) {
    coverClearBtn.addEventListener("click", function () {
      try { localStorage.removeItem(COVER_IMG_KEY); } catch (e) {}
      syncPanicCoverUI();
      toast("Cover image removed");
    });
  }
  var coverPreviewBtn = $("#btn-panic-preview");
  if (coverPreviewBtn) {
    coverPreviewBtn.addEventListener("click", function () {
      if (!window.LunarPanic || !window.LunarPanic.showCover) return;
      coverPreviewBtn.blur();
      window.LunarPanic.showCover({ preview: true, cover: panicCoverSel ? panicCoverSel.value : settings.panicCover });
    });
  }
  syncPanicCoverUI();

  panicKeyInput.addEventListener("click", function () {
    recordingPanicKey = true;
    if (window.LunarPanic) window.LunarPanic.setRecording(true);
    panicKeyInput.classList.add("recording");
    panicKeyInput.value = "Press key…";
  });
  panicKeyInput.addEventListener("blur", function () {
    if (recordingPanicKey) {
      recordingPanicKey = false;
      if (window.LunarPanic) window.LunarPanic.setRecording(false);
      panicKeyInput.classList.remove("recording");
      panicKeyInput.value = formatKeyLabel(settings.panicKey || "`");
    }
  });

  /* ---- Settings → Tab shortcuts: click one, press the new keys ---- */
  var hotkeyList = $("#hotkey-list"), hotkeyMsg = $("#hotkey-msg");
  function hotkeyNote(text, bad) {
    if (!hotkeyMsg) return;
    hotkeyMsg.hidden = !text;
    hotkeyMsg.textContent = text || "";
    hotkeyMsg.classList.toggle("bad", !!bad);
  }
  function renderHotkeys() {
    if (!hotkeyList || !HK) return;
    var b = HK.bindings(settings.hotkeys);
    hotkeyList.textContent = "";
    HK.ACTIONS.forEach(function (a) {
      var row = document.createElement("div");
      row.className = "hotkey-row";
      row.setAttribute("role", "listitem");
      var name = document.createElement("span");
      name.className = "hotkey-name";
      name.textContent = a.label;
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "hotkey-btn" + (b[a.id] ? "" : " off");
      btn.setAttribute("data-action", a.id);
      btn.setAttribute("aria-label", a.label + ": " + HK.label(b[a.id], a.id) + ". Click to change.");
      btn.textContent = HK.label(b[a.id], a.id);
      btn.addEventListener("click", function () { startHotkeyRecording(a, btn); });
      btn.addEventListener("keydown", function (e) { recordHotkeyKey(e, a, btn); });
      btn.addEventListener("blur", function () { if (recordingHotkey === a.id) stopHotkeyRecording(); });
      row.append(name, btn);
      hotkeyList.appendChild(row);
    });
  }
  function startHotkeyRecording(a, btn) {
    recordingHotkey = a.id;
    if (window.LunarPanic) window.LunarPanic.setRecording(true);
    btn.classList.add("recording");
    btn.textContent = a.digits ? "Press keys + a number…" : "Press keys…";
    hotkeyNote("");
    btn.focus();
  }
  function stopHotkeyRecording() {
    recordingHotkey = null;
    if (window.LunarPanic) window.LunarPanic.setRecording(false);
    renderHotkeys();
  }
  function setHotkey(id, combo) {
    settings.hotkeys = Object.assign({}, settings.hotkeys || {});
    settings.hotkeys[id] = combo;
    var a = HK.ACTIONS.filter(function (x) { return x.id === id; })[0];
    if (a && combo === a.def) delete settings.hotkeys[id];
    if (!Object.keys(settings.hotkeys).length) delete settings.hotkeys;
    saveSettings();
  }
  function recordHotkeyKey(e, a, btn) {
    if (recordingHotkey !== a.id) return;
    e.preventDefault();
    e.stopPropagation();
    var key = HK.keyOf(e);
    if (!key) return; // a modifier on its own: wait for the key
    var plain = !e.ctrlKey && !e.altKey && !e.metaKey && !e.shiftKey;
    if (key === "Escape" && plain) { stopHotkeyRecording(); btn.focus(); return; }
    if ((key === "Backspace" || key === "Delete") && plain) {
      setHotkey(a.id, "");
      stopHotkeyRecording();
      hotkeyNote(a.label + ": off.");
      return;
    }
    var combo = HK.fromEvent(e);
    if (a.digits) {
      if (!/^[1-9]$/.test(key)) { hotkeyNote("Hold the modifier keys and press a number, like Alt+Shift+1.", true); return; }
      combo = combo.split("+").slice(0, -1).join("+");
    }
    var r = HK.check(combo, a.id);
    if (!r.ok) { hotkeyNote(r.why, true); return; }
    // Taken by another shortcut (Go to tab counts its numbers)? That one is switched off.
    var other = HK.actionFor(a.digits ? r.combo + "+1" : r.combo, settings.hotkeys);
    var clash = other && other !== a.id ? other : "";
    if (clash) setHotkey(clash, "");
    setHotkey(a.id, r.combo);
    stopHotkeyRecording();
    var clashLabel = clash ? HK.ACTIONS.filter(function (x) { return x.id === clash; })[0].label : "";
    hotkeyNote(a.label + ": " + HK.label(r.combo, a.id) + (clash ? ". " + clashLabel + " had it before and is now off." : "."));
  }
  if ($("#btn-hotkeys-reset")) {
    $("#btn-hotkeys-reset").addEventListener("click", function () {
      delete settings.hotkeys;
      saveSettings();
      renderHotkeys();
      hotkeyNote("Shortcuts are back to the defaults.");
    });
  }
  renderHotkeys();

  if (autoSwitchChk) autoSwitchChk.addEventListener("change", function () {
    settings.relayAutoSwitch = autoSwitchChk.checked; saveSettings();
    toast(settings.relayAutoSwitch ? "Auto-switch relay on" : "Auto-switch relay off — you'll stay on your relay");
  });
  /* Relay picker: grey out what the server's health check saw down
   * (proxy.js health(); /api/relays/health). Auto always works: it falls back. */
  var relayHealthNote = $("#relay-health-note");
  function showRelayHealth() {
    if (!relaySel || !window.LunarProxy || !LunarProxy.health) return;
    LunarProxy.health().then(function (h) {
      if (!h) return;
      var lunarOpt = relaySel.querySelector('option[value="lunar"]');
      var lunarDown = !h.lunar && h.nodesUp === 0;
      if (lunarOpt) {
        lunarOpt.textContent = brandText("Lunar only") + (lunarDown ? " — down" : "");
        lunarOpt.disabled = lunarDown && relaySel.value !== "lunar";
        lunarOpt.classList.toggle("relay-down", lunarDown);
      }
      if (relayHealthNote) {
        relayHealthNote.textContent = "Public relays: " + h.publicUp + " of " + h.publicTotal + " up" + (lunarDown ? " · " + brandText("Lunar") + "'s relay is down" : "");
        relayHealthNote.hidden = false;
      }
    }).catch(function () {});
  }
  if (relaySel) relaySel.addEventListener("focus", showRelayHealth);
  showRelayHealth();
  if (blockKeysChk) blockKeysChk.addEventListener("change", function () {
    settings.blockShortcuts = blockKeysChk.checked; saveSettings();
    if (KL) KL.setEnabled(settings.blockShortcuts);
    toast(settings.blockShortcuts ? "Browser shortcuts blocked. Go fullscreen to block Ctrl+W, Ctrl+T and Esc too." : "Browser shortcuts work again");
  });
  /* ---- Install as an app (manifest.webmanifest) ----
   * In its own app window Chrome hands Ctrl+W, Ctrl+T and Ctrl+N to the page,
   * so "Block browser shortcuts" stops them without fullscreen. */
  var installBtn = $("#btn-install-app");
  var installNote = $("#install-app-note");
  var installPrompt = null;
  function syncInstallUI() {
    if (!installBtn) return;
    if (inApp) {
      installBtn.hidden = true;
      if (installNote) installNote.textContent = brandText("You're in the Lunar app: Ctrl+W, Ctrl+T and Ctrl+N are blocked here while \"Block browser shortcuts\" is on.");
      return;
    }
    installBtn.hidden = false;
    installBtn.disabled = false;
  }
  window.addEventListener("beforeinstallprompt", function (e) {
    e.preventDefault(); // our button, not Chrome's pop-up
    installPrompt = e;
    syncInstallUI();
  });
  window.addEventListener("appinstalled", function () {
    installPrompt = null;
    settings.blockShortcuts = true; saveSettings();
    if (blockKeysChk) blockKeysChk.checked = true;
    if (KL) KL.setEnabled(true);
    toast(brandText("Lunar is installed. Open it from your apps: Ctrl+W can't close it there."), 5000);
  });
  if (installBtn) installBtn.addEventListener("click", function () {
    if (installPrompt) {
      var p = installPrompt;
      installPrompt = null;
      try { p.prompt(); } catch (e) {}
      return;
    }
    // No prompt yet (already installed, or Chrome hasn't offered it): say how.
    toast("In Chrome: menu ⋮ → Cast, save and share → Install page as app. If it's already installed, open it from your apps.", 7000);
  });
  syncInstallUI();

  // proxy.js: takes effect on the next page opened.
  if (blockWebrtcChk) blockWebrtcChk.addEventListener("change", function () {
    settings.blockWebrtc = blockWebrtcChk.checked; saveSettings();
    toast(settings.blockWebrtc ? "WebRTC blocked on pages you open next" : "WebRTC allowed again on pages you open next");
  });
  antiCloseChk.addEventListener("change", function () {
    settings.antiClose = antiCloseChk.checked; saveSettings();
    toast(settings.antiClose ? "Anti-close warning enabled" : "Anti-close warning disabled");
  });
  autoBlankChk.addEventListener("change", function () {
    settings.autoBlank = autoBlankChk.checked; saveSettings();
    toast(settings.autoBlank ? "Auto about:blank enabled for next visit" : "Auto about:blank disabled");
  });
  if (torSel) torSel.addEventListener("change", async function () {
    var v = torSel.value;
    settings.tor = v === "all" ? true : v === "onion" ? "onion" : false;
    saveSettings();
    if (relaySel) relaySel.disabled = settings.tor === true;
    setStatus("busy", settings.tor === true ? "connecting to Tor…" : "reconnecting…");
    try {
      await LunarProxy.reconfigure();
      setStatus("ok", transportLabel());
      toast(v === "all" ? "Tor on — every page now goes through Tor"
        : v === "onion" ? "Tor for .onion sites only — everything else stays fast"
        : "Tor off");
    } catch (e) {
      setStatus("err", settings.tor === true ? "Tor unavailable" : "relay error");
      toast(e.message);
    }
  });
  function showCustomRelayError(msg) {
    if (!customRelayErr) return;
    customRelayErr.textContent = brandText(msg || "");
    customRelayErr.hidden = !msg;
  }
  async function applyRelay(okMsg) {
    setStatus("busy", "reconnecting…");
    try {
      await LunarProxy.reconfigure();
      setStatus("ok", transportLabel());
      toast(okMsg || ("Relay → " + (LunarProxy.relay || "HTTP relay")));
    } catch (e) {
      setStatus("err", "relay error");
      toast("Could not switch relay: " + e.message);
    }
  }
  // Custom relay: checked here and again in proxy.js; a relay that doesn't
  // answer falls back to Lunar's own.
  if (customRelayInput) {
    var useCustom = async function () {
      var url = window.LunarProxy && LunarProxy.validCustomRelay ? LunarProxy.validCustomRelay(customRelayInput.value) : "";
      if (!url) { showCustomRelayError("Enter a wss:// address (no username or password)."); return; }
      showCustomRelayError("");
      settings.customRelay = url; settings.relay = "custom"; saveSettings();
      customRelayInput.value = url;
      await applyRelay();
      if (LunarProxy.relay && !/Custom/.test(LunarProxy.relay)) showCustomRelayError("That relay didn't answer — using Lunar's own relay for now.");
    };
    $("#btn-custom-relay").addEventListener("click", useCustom);
    customRelayInput.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); useCustom(); } });
  }
  if (relaySel) relaySel.addEventListener("change", async function () {
    if (customRelayField) customRelayField.hidden = relaySel.value !== "custom";
    showCustomRelayError("");
    if (relaySel.value === "custom") {
      // Takes effect once a valid address is entered.
      if (!(window.LunarProxy && LunarProxy.validCustomRelay && LunarProxy.validCustomRelay(settings.customRelay))) {
        if (customRelayInput) customRelayInput.focus();
        return;
      }
    }
    settings.relay = relaySel.value; saveSettings();
    setStatus("busy", "reconnecting…");
    try {
      await LunarProxy.reconfigure();
      setStatus("ok", transportLabel());
      toast("Relay → " + (LunarProxy.relay || "HTTP relay"));
    } catch (e) {
      setStatus("err", "relay error");
      toast("Could not switch relay: " + e.message);
    }
  });
  transportSel.addEventListener("change", async function () {
    settings.transport = transportSel.value; saveSettings();
    setStatus("busy", "reconnecting…");
    try {
      await LunarProxy.reconfigure();
      setStatus("ok", transportLabel());
      toast("Transport → " + transportLabel().replace("ready · ", ""));
    } catch (e) {
      setStatus("err", "transport error");
      toast("Could not switch transport: " + e.message);
    }
  });

  /* Export / Import backup + Reset / Clear all data */
  $("#btn-export-data").addEventListener("click", function () {
    var data = {};
    for (var i = 0; i < localStorage.length; i++) {
      var k = localStorage.key(i);
      if (k && k.indexOf("lunar:") === 0) data[k] = localStorage.getItem(k);
    }
    var payload = JSON.stringify({ app: "lunar", version: 1, exportedAt: new Date().toISOString(), data: data }, null, 2);
    var blob = new Blob([payload], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "lunar-backup-" + new Date().toISOString().slice(0, 10) + ".json";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    toast("Backup exported ✓");
  });
  var importFile = $("#import-data-file");
  $("#btn-import-data").addEventListener("click", function () { importFile.click(); });
  importFile.addEventListener("change", function () {
    var f = importFile.files && importFile.files[0];
    if (!f) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var parsed = JSON.parse(String(reader.result || ""));
        if (!parsed || typeof parsed.data !== "object" || !parsed.data) throw new Error("Invalid backup file.");
        var count = 0;
        Object.keys(parsed.data).forEach(function (k) {
          if (k.indexOf("lunar:") === 0 && typeof parsed.data[k] === "string") {
            localStorage.setItem(k, parsed.data[k]);
            count++;
          }
        });
        if (!count) throw new Error("No Lunar backup entries found.");
        toast("Restored " + count + " data items — reloading…");
        setTimeout(function () { location.reload(); }, 500);
      } catch (e) {
        toast("Import failed: " + (e.message || "invalid JSON"));
      }
    };
    reader.readAsText(f);
    importFile.value = "";
  });
  $("#btn-reset").addEventListener("click", function () {
    localStorage.removeItem("lunar:settings");
    location.reload();
  });
  $("#btn-clear-data").addEventListener("click", function () {
    localStorage.clear();
    sessionStorage.clear();
    // Game files the proxy kept between visits (/assets/js/sw-asset-cache.js).
    var gone = window.caches ? caches.delete("selene-game-assets").catch(function () {}) : Promise.resolve();
    Promise.race([gone, new Promise(function (r) { setTimeout(r, 1500); })]).then(function () { location.reload(); });
  });

  /* ---------------- cloak presets + custom cloak ---------------- */
  var cloakGrid = $("#cloak-grid");
  function buildCloaks() {
    cloakGrid.innerHTML = "";
    var none = document.createElement("button");
    none.className = "cloak-card" + (settings.cloak === "none" ? " active" : "");
    none.type = "button";
    none.innerHTML = brandText("<span class='cloak-ico'>🌙</span><span>Lunar<small>default</small></span>");
    none.addEventListener("click", function () { setCloak("none"); });
    cloakGrid.appendChild(none);
    Object.keys(window.LUNAR_CLOAKS || {}).forEach(function (k) {
      var c = window.LUNAR_CLOAKS[k];
      var b = document.createElement("button");
      b.className = "cloak-card" + (settings.cloak === k ? " active" : "");
      b.type = "button";
      // Built with the DOM, not an HTML string: an icon URL with quotes in it
      // (the old inline SVGs) broke the src attribute.
      var ico = document.createElement("img");
      ico.className = "cloak-ico"; ico.alt = ""; ico.src = c.icon;
      var label = document.createElement("span");
      label.textContent = c.title.split(" - ")[0].split(" | ")[0];
      var small = document.createElement("small");
      small.textContent = k;
      label.appendChild(small);
      b.replaceChildren(ico, label);
      b.addEventListener("click", function () { setCloak(k); });
      cloakGrid.appendChild(b);
    });
  }
  function setCloak(k) {
    settings.cloak = k; saveSettings(); applyCloak(); buildCloaks();
    toast(k === "none" ? "Cloak removed" : "Tab cloaked ✓");
  }
  $("#custom-cloak-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var title = ($("#cloak-custom-title").value || "").trim().slice(0, 80);
    var rawIco = ($("#cloak-custom-icon").value || "").trim();
    var ico = rawIco ? safeIconUrl(rawIco) : "";
    if (!title) { toast("Enter a custom tab title"); return; }
    if (rawIco && !ico) { toast("Enter a valid icon URL"); return; }
    settings.customCloakTitle = title;
    settings.customCloakIcon = ico;
    setCloak("custom");
    $("#cloak-modal").hidden = true;
  });
  buildCloaks();
  applyCloak();
  applyAppearance();
  watchFrameRate();

  /* Auto performance, part 2: measure the frame rate for 4 s once the page
   * has settled. Under 20 fps (a struggling device), step down one level —
   * only while the visitor hasn't picked a level and not past Ultra Light. */
  function watchFrameRate() {
    var lvl = detectPerfPreset(settings.perfOpts || PERF_PRESETS.regular);
    // navigator.webdriver: automated browsers (tests, CI) render in software,
    // so they'd always look slow; leave their visuals alone.
    if (settings.perfChosen || lvl === "ultra" || lvl === "custom" || !window.requestAnimationFrame || navigator.webdriver) return;
    var start = 0, frames = 0;
    function tick(t) {
      if (document.visibilityState !== "visible") { start = 0; frames = 0; requestAnimationFrame(tick); return; }
      if (!start) start = t;
      frames++;
      if (t - start < 4000) { requestAnimationFrame(tick); return; }
      var fps = frames * 1000 / (t - start);
      if (fps >= 20 || settings.perfChosen) return;
      var next = lvl === "regular" ? "balanced" : "ultra";
      settings.perfOpts = Object.assign({}, PERF_PRESETS[next]);
      settings.perfLevel = next;
      settings.perfAuto = true;
      saveSettings();
      applyAppearance();
      syncPerfUI();
      toast("Lighter visuals for this device. Change it in Settings → Performance.");
    }
    setTimeout(function () { requestAnimationFrame(tick); }, 2500);
  }

  /* ---------------- keyboard ---------------- */
  var lastEscAt = 0;
  document.addEventListener("keydown", function (e) {
    if (recordingPanicKey) {
      e.preventDefault();
      if (["Shift", "Control", "Alt", "Meta"].indexOf(e.key) >= 0) return;
      settings.panicKey = e.key;
      saveSettings();
      recordingPanicKey = false;
      if (window.LunarPanic) {
        window.LunarPanic.setConfig({ panicKey: e.key });
        window.LunarPanic.setRecording(false);
      }
      panicKeyInput.classList.remove("recording");
      panicKeyInput.value = formatKeyLabel(e.key);
      panicKeyInput.blur();
      applyAppearance();
      toast("Panic key set to " + formatKeyLabel(e.key));
      return;
    }
    var typing = window.LunarPanic
      ? window.LunarPanic.isUserBusy(e, document)
      : !!(document.activeElement && /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName));
    if (!window.LunarPanic) {
      var pKey = settings.panicKey || "`";
      if (e.key === pKey && !typing) { e.preventDefault(); panic(); return; }
    }
    if (e.key === "Escape") {
      var open = $$(".modal").filter(function (m) { return !m.hidden; });
      if (open.length) { open.forEach(function (m) { m.hidden = true; }); return; }
      if (window.LunarGames && window.LunarGames.isOpen && window.LunarGames.isOpen()) { window.LunarGames.close(); return; }
      if (window.LunarViews && window.LunarViews.anyOpen()) { window.LunarViews.closeAll(); return; }
      if (!viewer.hidden) {
        // With several tabs, Esc closes them all only when pressed twice.
        if (tabs.length > 1 && Date.now() - lastEscAt > 2000) {
          lastEscAt = Date.now();
          toast("Press Esc again to close all " + tabs.length + " tabs");
          return;
        }
        lastEscAt = 0;
        closeViewer();
      }
      return;
    }
    if (e.key === "/" && !typing && viewer.hidden) { e.preventDefault(); $("#q").focus(); }
  });

  /* ---------------- clock + greeting ---------------- */
  function tick() {
    var d = new Date();
    var h = d.getHours(), m = d.getMinutes();
    var ampm = h >= 12 ? "PM" : "AM";
    var h12 = h % 12 || 12;
    $("#clock").textContent = h12 + ":" + (m < 10 ? "0" : "") + m + " " + ampm;
    var g = h < 5 ? "up late" : h < 12 ? "good morning" : h < 17 ? "good afternoon" : h < 21 ? "good evening" : "good night";
    $("#greeting").textContent = g + " · the web, after dark";
  }
  tick();
  setInterval(tick, 15000);

  /* ---------------- interactive animated constellation starfield ---------------- */
  var canvas = $("#stars"), ctx = canvas.getContext("2d");
  var stars = [], W = 0, H = 0, DPR = 1, lastT = 0;
  var ptrX = -9999, ptrY = -9999, smoothX = -9999, smoothY = -9999, ptrActive = false;
  var ripples = [];
  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  window.addEventListener("pointermove", function (e) {
    ptrX = e.clientX;
    ptrY = e.clientY;
    if (!ptrActive) {
      smoothX = ptrX;
      smoothY = ptrY;
      ptrActive = true;
    }
  }, { passive: true });

  window.addEventListener("pointerleave", function () {
    ptrActive = false;
  }, { passive: true });

  window.addEventListener("touchmove", function (e) {
    if (!e.touches || !e.touches.length) return;
    ptrX = e.touches[0].clientX;
    ptrY = e.touches[0].clientY;
    if (!ptrActive) { smoothX = ptrX; smoothY = ptrY; ptrActive = true; }
  }, { passive: true });

  window.addEventListener("touchend", function () {
    ptrActive = false;
  }, { passive: true });

  window.addEventListener("pointerdown", function (e) {
    var po = settings.perfOpts || PERF_PRESETS.regular;
    if (reduced || !po.stars || !po.constellations || themeOff("stars")) return;
    ripples.push({ x: e.clientX, y: e.clientY, r: 8, alpha: 0.45 });
    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      var dx = st.x - e.clientX, dy = st.y - e.clientY;
      var d = Math.hypot(dx, dy);
      if (d > 1 && d < 210) {
        var push = (1 - d / 210) * 3.8 * st.d;
        st.ivx += (dx / d) * push;
        st.ivy += (dy / d) * push;
      }
    }
  }, { passive: true });

  var lastFpsCapState = null;
  function resize() {
    var po = settings.perfOpts || PERF_PRESETS.regular;
    lastFpsCapState = !!po.fpsCap;
    DPR = po.fpsCap ? 1 : Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    canvas.style.width = W + "px";
    canvas.style.height = H + "px";
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var baseN = Math.min(160, Math.max(75, Math.floor((W * H) / 10500)));
    var n = po.fpsCap ? Math.max(36, Math.round(baseN * 0.5)) : baseN;
    stars = [];
    for (var i = 0; i < n; i++) {
      var depth = 0.35 + Math.random() * 0.85;
      var angle = Math.random() * Math.PI * 2;
      var spd = (0.18 + Math.random() * 0.34) * depth;
      stars.push({
        x: Math.random() * W,
        y: Math.random() * H,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd,
        ivx: 0,
        ivy: 0,
        r: (0.75 + Math.random() * 1.25) * depth,
        d: depth,
        p: Math.random() * Math.PI * 2,
        s: 0.8 + Math.random() * 1.4
      });
    }
    if (reduced && po.stars && !themeOff("stars")) draw(0, 0);
  }

  function draw(t, dt) {
    var po = settings.perfOpts || PERF_PRESETS.regular;
    var showLinks = !!po.constellations;
    ctx.clearRect(0, 0, W, H);
    var step = Math.min(dt || 16, 48) * 0.06;

    if (showLinks && ptrActive) {
      smoothX += (ptrX - smoothX) * 0.16;
      smoothY += (ptrY - smoothY) * 0.16;
      // Soft ambient nebula aura following the cursor
      var aura = ctx.createRadialGradient(smoothX, smoothY, 0, smoothX, smoothY, 210);
      aura.addColorStop(0, "rgba(129, 140, 248, 0.13)");
      aura.addColorStop(0.45, "rgba(99, 102, 241, 0.045)");
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(smoothX, smoothY, 210, 0, 6.2832);
      ctx.fill();
    }

    // Expanding click ripples
    if (showLinks && ripples.length) {
      for (var rIdx = ripples.length - 1; rIdx >= 0; rIdx--) {
        var rp = ripples[rIdx];
        rp.r += 5.5 * step;
        rp.alpha *= Math.pow(0.92, step);
        if (rp.alpha < 0.015) { ripples.splice(rIdx, 1); continue; }
        ctx.strokeStyle = "rgba(165, 180, 252," + rp.alpha.toFixed(3) + ")";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(rp.x, rp.y, rp.r, 0, 6.2832);
        ctx.stroke();
      }
    } else if (!showLinks && ripples.length) {
      ripples.length = 0;
    }

    var mouseRadius = 185;
    var mouseRadius2 = mouseRadius * mouseRadius;

    for (var i = 0; i < stars.length; i++) {
      var st = stars[i];
      if (!reduced) {
        if (showLinks && ptrActive) {
          var mdx = st.x - smoothX, mdy = st.y - smoothY;
          var md2 = mdx * mdx + mdy * mdy;
          if (md2 > 1 && md2 < 16900) { // gentle magnetic push within 130px
            var md = Math.sqrt(md2);
            var force = (1 - md / 130) * 0.22 * st.d;
            st.ivx += (mdx / md) * force * step;
            st.ivy += (mdy / md) * force * step;
          }
        }
        st.ivx *= Math.pow(0.93, step);
        st.ivy *= Math.pow(0.93, step);
        st.x += (st.vx + st.ivx) * step;
        st.y += (st.vy + st.ivy) * step;
        if (st.x < -12) st.x = W + 12;
        if (st.x > W + 12) st.x = -12;
        if (st.y < -12) st.y = H + 12;
        if (st.y > H + 12) st.y = -12;
      }
      st.px = st.x;
      st.py = st.y;
    }

    // Star-to-star constellation mesh
    if (showLinks) {
      ctx.lineWidth = 0.8;
      for (var a = 0; a < stars.length; a++) {
        var sa = stars[a];
        if (sa.d < 0.55) continue;
        for (var b = a + 1; b < stars.length; b++) {
          var sb = stars[b];
          if (sb.d < 0.55) continue;
          var dx = sa.px - sb.px, dy = sa.py - sb.py;
          var dist2 = dx * dx + dy * dy;
          if (dist2 < 16900) { // 130px
            var op = (1 - Math.sqrt(dist2) / 130) * 0.22;
            ctx.strokeStyle = "rgba(165, 180, 252," + op.toFixed(3) + ")";
            ctx.beginPath();
            ctx.moveTo(sa.px, sa.py);
            ctx.lineTo(sb.px, sb.py);
            ctx.stroke();
          }
        }
      }

      // Interactive cursor-to-star constellation links
      if (ptrActive) {
        ctx.lineWidth = 1.0;
        for (var c = 0; c < stars.length; c++) {
          var sc = stars[c];
          var cdx = sc.px - smoothX, cdy = sc.py - smoothY;
          var cd2 = cdx * cdx + cdy * cdy;
          if (cd2 < mouseRadius2) {
            var cop = (1 - Math.sqrt(cd2) / mouseRadius) * 0.48;
            ctx.strokeStyle = "rgba(199, 210, 254," + cop.toFixed(3) + ")";
            ctx.beginPath();
            ctx.moveTo(smoothX, smoothY);
            ctx.lineTo(sc.px, sc.py);
            ctx.stroke();
          }
        }
      }
    }

    // Draw stars (brightening near the cursor when constellations enabled)
    for (var k = 0; k < stars.length; k++) {
      var s = stars[k];
      var boost = 0;
      if (showLinks && ptrActive) {
        var bdx = s.px - smoothX, bdy = s.py - smoothY;
        var bd2 = bdx * bdx + bdy * bdy;
        if (bd2 < mouseRadius2) boost = (1 - Math.sqrt(bd2) / mouseRadius);
      }
      var alpha = reduced ? 0.65 : (0.26 + 0.62 * Math.abs(Math.sin(s.p + t * 0.001 * s.s))) * s.d + boost * 0.45;
      ctx.globalAlpha = Math.min(1, alpha);
      ctx.fillStyle = boost > 0.25 ? "#ffffff" : "#d8dff5";
      ctx.beginPath();
      ctx.arc(s.px, s.py, s.r + boost * 1.1, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // A proxied tab or a game covers the sky, and that's where students spend
  // most of their time: don't animate what nobody sees (it's heavy without a
  // GPU). Hidden pages already get no animation frames from the browser.
  var skyCovers = [document.getElementById("viewer"), document.getElementById("game-viewer")].filter(Boolean);
  function skyCovered() {
    for (var i = 0; i < skyCovers.length; i++) if (!skyCovers[i].hidden) return true;
    return false;
  }

  function shouldRunStars() {
    var po = settings.perfOpts || PERF_PRESETS.regular;
    return !reduced && !!po.stars && !themeOff("stars") && !skyCovered();
  }

  function loop(t) {
    if (!shouldRunStars()) {
      starLoopRunning = false;
      starRafId = 0;
      ctx.clearRect(0, 0, W, H);
      return;
    }
    var po = settings.perfOpts || PERF_PRESETS.regular;
    var dt = lastT ? (t - lastT) : 16;
    if (!po.fpsCap || dt >= 32) {
      lastT = t;
      draw(t, dt);
    }
    starRafId = requestAnimationFrame(loop);
  }

  function syncStarLoop() {
    var po = settings.perfOpts || PERF_PRESETS.regular;
    if (lastFpsCapState !== !!po.fpsCap) resize();
    if (shouldRunStars()) {
      if (!starLoopRunning) {
        starLoopRunning = true;
        lastT = 0;
        starRafId = requestAnimationFrame(loop);
      }
    } else {
      if (starRafId) { cancelAnimationFrame(starRafId); starRafId = 0; }
      starLoopRunning = false;
      ctx.clearRect(0, 0, W, H);
    }
  }

  onPerfChanged = syncStarLoop;
  if (window.MutationObserver) {
    var coverWatch = new MutationObserver(function () { syncStarLoop(); });
    skyCovers.forEach(function (el) { coverWatch.observe(el, { attributes: true, attributeFilter: ["hidden"] }); });
  }
  window.addEventListener("resize", resize);
  resize();
  syncStarLoop();

  /* shooting stars */
  function shoot() {
    var po = settings.perfOpts || PERF_PRESETS.regular;
    if (!reduced && po.ambient && !themeOff("particles") && !skyCovered() && !document.hidden) {
      var s = document.createElement("div");
      s.className = "shooting-star";
      s.style.top = Math.random() * 45 + "%";
      s.style.left = 25 + Math.random() * 65 + "%";
      s.style.animationDuration = 0.8 + Math.random() * 0.6 + "s";
      document.body.appendChild(s);
      setTimeout(function () { s.remove(); }, 2000);
    }
    setTimeout(shoot, 2600 + Math.random() * 4500);
  }
  setTimeout(shoot, 1400);

  /* ---------------- auto about:blank on top-level visit ---------------- */
  if (settings.autoBlank && window.self === window.top && !sessionStorage.getItem("lunar:autoblank-tried")) {
    sessionStorage.setItem("lunar:autoblank-tried", "1");
    if (openAboutBlank("/")) {
      panic(true);
      return;
    }
  }

  /* ---------------- boot ---------------- */
  (function openFromLink() {
    var m = /^#open=(.+)$/.exec(location.hash);
    var url = "";
    if (m) {
      try { url = decodeURIComponent(m[1]); } catch (e) {}
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
      if (!/^https?:\/\//i.test(url)) url = "";
    }
    // Saved tabs come back first; a link to open goes in a new tab next to them.
    var restoring = readSavedTabs() ? restoreTabs() : Promise.resolve(false);
    if (url) restoring.then(function (restored) { launch(url, { forceEmbed: true, newTab: restored && tabs.length > 0 }); });
  })();
  sessionStorage.removeItem("lunar:retry");
  sessionStorage.removeItem("lunar:retry-scramjet");
  // Keep the landing page lightweight. Proxy workers and transports initialize
  // when launch() calls LunarProxy.ensureReady(), or a moment earlier on intent
  // (warmProxy below), never on a plain visit.
  setStatus("ok", "ready · launch to browse");

  /* Warm start on intent (docs/proxy-architecture.md, Phase 1): when someone
   * starts typing an address, or reaches for Launch or an app, start the proxy
   * in the background (worker, engine, relay) so it's ready by the click.
   * Not on a plain visit (game-only visitors don't download the engine), and
   * not when the device asks to save data. A failed warm start is silent: the
   * click starts again as before. */
  var warmState = "";
  function warmProxy() {
    if (warmState) return;
    try { if (navigator.connection && navigator.connection.saveData) { warmState = "skipped"; return; } } catch (e) {}
    if (!window.LunarProxy || typeof window.LunarProxy.ensureReady !== "function") return;
    warmState = "warming";
    window.LunarProxy.ensureReady().then(function () { warmState = "ready"; }, function () { warmState = ""; });
  }
  window.LunarWarm = { state: function () { return warmState; } };
  (function () {
    var q = $("#q");
    if (q) { q.addEventListener("focus", warmProxy); q.addEventListener("input", warmProxy); }
    var addr = $("#addr-input");
    if (addr) addr.addEventListener("focus", warmProxy);
    var launchBtn = $(".launch-btn");
    if (launchBtn) ["pointerenter", "touchstart", "focus"].forEach(function (ev) { launchBtn.addEventListener(ev, warmProxy, { passive: true }); });
    var grid = $("#apps-grid");
    if (grid) grid.addEventListener("pointerover", function (e) {
      // Only apps that open through the proxy (not Linux/Emulator/Blender).
      if (e.target && e.target.closest && e.target.closest(".app-tile:not([data-local])")) warmProxy();
    }, { passive: true });
  })();
})();
