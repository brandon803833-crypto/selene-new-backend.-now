/* Selene — "Block browser shortcuts" (window.SeleneKeyLock).
 *
 * For games: a stray Ctrl+W, Ctrl+T, Ctrl+R, Ctrl+Shift+I, Esc or Alt+Left
 * shouldn't close the tab, leave the page or open DevTools.
 *
 * What a page may do in Chrome:
 *   - Outside fullscreen, Chrome keeps Ctrl+W/T/N, Ctrl+Tab, Ctrl+PageUp/Down,
 *     Ctrl+Shift+T/W/N for itself: a page never gets them. Every other browser
 *     shortcut reaches the page first and stops if the page cancels it
 *     (preventDefault): reload, DevTools, view source, find, print, save,
 *     back/forward, zoom… Those are BLOCKED_ANYWHERE. For a stray Ctrl+W the
 *     setting turns on the "Leave site?" prompt (beforeunload).
 *   - In fullscreen (requestFullscreen), with Keyboard Lock
 *     (navigator.keyboard.lock(), secure pages, top window only), every key
 *     reaches the page first, Esc and system keys like Alt+Tab and the
 *     Windows/Search key included. Esc no longer leaves at once: holding it
 *     does. Browser shortcuts still run unless the page cancels them, so the
 *     keydown listener below cancels BLOCKED_ANYWHERE + BLOCKED_LOCKED.
 *     Chrome never gives up F11 and Ctrl+Shift+Q.
 *
 * Installed as an app (manifest.webmanifest, Settings → Install), Selene runs
 * in its own window, where Chrome reserves nothing: BLOCKED_LOCKED is
 * cancelled there too, without fullscreen. The setting is on by default in
 * the app.
 *
 * Keys are cancelled in Selene's own window and every same-origin frame in it
 * (games hosted on Selene, the emulator, proxied pages: Scramjet serves them
 * from Selene's origin). A cross-origin game frame can't be reached; there the
 * "Leave site?" prompt is the safety net.
 *
 * The panic key is never touched: this file never stops other listeners for
 * it, and panic.js listens first anyway.
 *
 * Setting: settings.blockShortcuts in lunar:settings (app.js shows the
 * switch). Self-contained, so pages without app.js (the emulator) can load it.
 * Tested in test/keylock.mjs. */
(function () {
  "use strict";

  var SETTINGS_KEY = "lunar:settings";
  var TIP_KEY = "selene:keylock-tip";

  // Combos as "Ctrl+Alt+Shift+Meta+Key", the key named by its physical
  // position (KeyboardEvent.code), letters upper-case.
  var BLOCKED_ANYWHERE = [
    // reload
    "Ctrl+R", "Ctrl+Shift+R", "F5", "Shift+F5", "Ctrl+F5",
    // DevTools, view source
    "Ctrl+Shift+I", "Ctrl+Shift+J", "Ctrl+Shift+C", "F12", "Ctrl+U",
    // save, print, open, find
    "Ctrl+S", "Ctrl+P", "Ctrl+Shift+P", "Ctrl+O", "Ctrl+F", "Ctrl+G", "Ctrl+Shift+G", "F3", "Shift+F3",
    // address bar, search, menus
    "Ctrl+L", "Alt+D", "F6", "Shift+F6", "Ctrl+E", "Ctrl+K", "Alt+E", "Alt+F", "F10", "F1",
    // bookmarks, history, downloads, clear data, tab search
    "Ctrl+D", "Ctrl+Shift+D", "Ctrl+H", "Ctrl+J", "Ctrl+Shift+B", "Ctrl+Shift+O", "Ctrl+Shift+Delete", "Ctrl+Shift+A",
    // back, forward, home
    "Alt+Left", "Alt+Right", "Alt+Home",
    // zoom
    "Ctrl+=", "Ctrl+Shift+=", "Ctrl+-", "Ctrl+0",
    // switch to tab 1–9
    "Ctrl+1", "Ctrl+2", "Ctrl+3", "Ctrl+4", "Ctrl+5", "Ctrl+6", "Ctrl+7", "Ctrl+8", "Ctrl+9"
  ];
  // Only a fullscreen page with Keyboard Lock ever gets these.
  var BLOCKED_LOCKED = [
    "Ctrl+W", "Ctrl+Shift+W", "Ctrl+F4", "Ctrl+T", "Ctrl+Shift+T", "Ctrl+N", "Ctrl+Shift+N",
    "Ctrl+Tab", "Ctrl+Shift+Tab", "Ctrl+PageUp", "Ctrl+PageDown", "Alt+F4"
  ];
  var ANYWHERE = {}, LOCKED = {};
  BLOCKED_ANYWHERE.forEach(function (c) { ANYWHERE[c] = true; });
  BLOCKED_LOCKED.forEach(function (c) { LOCKED[c] = true; });

  var CODE_NAMES = {
    ArrowLeft: "Left", ArrowRight: "Right", ArrowUp: "Up", ArrowDown: "Down",
    Equal: "=", Minus: "-", NumpadAdd: "=", NumpadSubtract: "-", Tab: "Tab",
    PageUp: "PageUp", PageDown: "PageDown", Home: "Home", Delete: "Delete", Escape: "Escape"
  };

  function comboOf(e) {
    if (!e) return "";
    var c = String(e.code || ""), m, key = "";
    if ((m = /^Key([A-Z])$/.exec(c))) key = m[1];
    else if ((m = /^(?:Digit|Numpad)([0-9])$/.exec(c))) key = m[1];
    else if (CODE_NAMES[c]) key = CODE_NAMES[c];
    else if (/^F([1-9]|1[0-9]|2[0-4])$/.test(c)) key = c;
    else {
      var k = String(e.key || "");
      if (!k || /^(Shift|Control|Alt|AltGraph|Meta|OS)$/.test(k)) return "";
      key = k.length === 1 ? k.toUpperCase() : (CODE_NAMES[k] || k);
    }
    var p = [];
    if (e.ctrlKey) p.push("Ctrl");
    if (e.altKey) p.push("Alt");
    if (e.shiftKey) p.push("Shift");
    if (e.metaKey) p.push("Meta");
    p.push(key);
    return p.join("+");
  }

  /* Should this keydown be cancelled? locked: fullscreen with Keyboard Lock. */
  function shouldBlock(e, locked) {
    var c = comboOf(e);
    if (!c) return false;
    // Ctrl+Meta on a Mac is Cmd; treat Meta like Ctrl there.
    if (/\bMeta\b/.test(c) && !/\bCtrl\b/.test(c) && /Mac/i.test((typeof navigator !== "undefined" && navigator.platform) || "")) c = c.replace("Meta", "Ctrl");
    return !!(ANYWHERE[c] || (locked && LOCKED[c]));
  }

  /* ---------------- the installed app ---------------- */
  /* Is Selene running as an installed app (its own window, from
   * manifest.webmanifest)? Chrome reserves no shortcuts there, so Ctrl+W,
   * Ctrl+T, Ctrl+N and Ctrl+Tab reach the page and can be cancelled without
   * fullscreen. */
  function isApp() {
    try {
      var w = window.top;
      var mm = function (q) { return !!(w.matchMedia && w.matchMedia(q).matches); };
      return mm("(display-mode: standalone)") || mm("(display-mode: minimal-ui)") ||
        mm("(display-mode: window-controls-overlay)") || !!w.navigator.standalone;
    } catch (e) { return false; }
  }

  /* ---------------- setting ---------------- */
  var enabledCache = null;
  /* On if chosen; in the installed app it's on until switched off (that's
   * what the app is for). */
  function readEnabled() {
    try {
      var s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || "{}");
      if (s && typeof s.blockShortcuts === "boolean") return s.blockShortcuts;
    } catch (e) {}
    return isApp();
  }
  function enabled() {
    if (enabledCache === null) enabledCache = readEnabled();
    return enabledCache;
  }
  function setEnabled(on) {
    enabledCache = !!on;
    sync();
  }

  function supported() {
    try { return !!(navigator.keyboard && typeof navigator.keyboard.lock === "function"); } catch (e) { return false; }
  }

  /* ---------------- the lock ---------------- */
  var isTop = (function () { try { return window.top === window; } catch (e) { return false; } })();
  var lockedNow = false;  // every key locked (the setting is on)
  var anyLocked = false;  // some keys locked
  var listeners = [];
  // When the setting is off, app.js still locks a few keys in the proxy's
  // fullscreen so Ctrl+T/W/Tab work on its tabs: it gives those here.
  var baseKeysFn = null;

  function fsElement(doc) {
    try { return doc.fullscreenElement || doc.webkitFullscreenElement || null; } catch (e) { return null; }
  }
  /* Is this tab in fullscreen with every key locked? (any frame may ask) */
  function isLocked() {
    if (isTop) return lockedNow;
    try { return !!(window.top.SeleneKeyLock && window.top.SeleneKeyLock.isLocked()); } catch (e) { return false; }
  }
  function setState(all, any) {
    if (lockedNow === all && anyLocked === any) return;
    lockedNow = all;
    anyLocked = any;
    var st = { all: all, any: any };
    listeners.forEach(function (fn) { try { fn(st); } catch (e) {} });
  }

  var syncSeq = 0;
  /* Lock or release to match the fullscreen state and the setting. Returns a
   * promise of { all, any }: every key / some keys locked. */
  function sync() {
    if (!isTop) return Promise.resolve({ all: false, any: false });
    var seq = ++syncSeq;
    var kb = supported() ? navigator.keyboard : null;
    var fs = fsElement(document);
    var keys = null; // null: unlock; []: every key
    if (fs && enabled()) keys = [];
    else if (fs && baseKeysFn) {
      var b = null;
      try { b = baseKeysFn(fs); } catch (e) {}
      if (b && b.length) keys = b;
    }
    if (!kb || keys === null) {
      setState(false, false);
      try { if (kb && typeof kb.unlock === "function") kb.unlock(); } catch (e) {}
      return Promise.resolve({ all: false, any: false });
    }
    var all = keys.length === 0;
    var p;
    // No list = every key the browser can lock (Esc and system keys too).
    try { p = all ? kb.lock() : kb.lock(keys); } catch (e) { p = Promise.reject(e); }
    return Promise.resolve(p).then(function () {
      if (seq === syncSeq) {
        var still = !!fsElement(document);
        setState(all && still, still);
        if (all && still) showTipOnce();
      }
      return { all: lockedNow, any: anyLocked };
    }, function () {
      if (seq === syncSeq) setState(false, false);
      return { all: false, any: false };
    });
  }

  function onChange(fn) { if (typeof fn === "function") listeners.push(fn); }
  function setBaseKeys(fn) { baseKeysFn = typeof fn === "function" ? fn : null; }

  /* ---------------- one-time tip ---------------- */
  function showTip(text) {
    var doc = document;
    var tip = doc.createElement("div");
    tip.className = "selene-keylock-tip";
    tip.setAttribute("role", "status");
    tip.textContent = text || "Shortcuts are blocked in fullscreen. Hold Esc to exit.";
    tip.style.cssText = "position:fixed;left:50%;top:18px;transform:translateX(-50%);z-index:2147483646;" +
      "margin:0;border:1px solid rgba(160,170,255,.35);background:rgba(12,14,30,.94);color:#e8eaff;" +
      "font:600 14px/1.4 system-ui,sans-serif;padding:10px 16px;border-radius:12px;pointer-events:none;" +
      "box-shadow:0 8px 30px rgba(0,0,0,.45);inset:auto;max-width:90vw;text-align:center";
    // The tip has to sit above the fullscreen element: the top layer
    // (popover) does that; without it, inside the fullscreen element.
    var fs = fsElement(doc);
    var usePopover = typeof tip.showPopover === "function";
    if (usePopover) tip.setAttribute("popover", "manual");
    var host = !usePopover && fs && fs.tagName !== "IFRAME" ? fs : doc.body || doc.documentElement;
    host.appendChild(tip);
    if (usePopover) { try { tip.showPopover(); } catch (e) {} }
    setTimeout(function () {
      try { if (usePopover) tip.hidePopover(); } catch (e) {}
      if (tip.parentNode) tip.parentNode.removeChild(tip);
    }, 5000);
    return tip;
  }
  function showTipOnce() {
    try { if (localStorage.getItem(TIP_KEY)) return; localStorage.setItem(TIP_KEY, "1"); } catch (e) { return; }
    try { showTip(); } catch (e) {}
  }

  /* ---------------- keys ---------------- */
  function panicKeyIs(e) {
    try {
      var P = window.LunarPanic || (window.top && window.top.LunarPanic);
      if (P && P.getConfig && P.matchesKey) return P.matchesKey(e, P.getConfig().panicKey);
    } catch (err) {}
    return false;
  }

  function onKeydown(e) {
    if (!enabled()) return;
    if (panicKeyIs(e)) return; // panic.js owns it
    var locked = isLocked();
    if (shouldBlock(e, locked || isApp())) { e.preventDefault(); return; }
    // Fullscreen + lock: a single Esc reaches the page instead of leaving.
    // In Selene's own window it would close the game or the proxy viewer, so
    // stop it there; games in frames still get their Esc.
    if (locked && isTop && e.key === "Escape" && e.view === window) {
      e.preventDefault();
      if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
    }
  }

  var seen = typeof WeakSet === "function" ? new WeakSet() : null;
  /* Listen in a window and every same-origin frame in it, nested and later
   * ones included. */
  function attach(win) {
    var doc;
    try {
      if (!win || (seen && seen.has(win))) return;
      doc = win.document;
      if (!doc) return;
      if (seen) seen.add(win);
      win.addEventListener("keydown", onKeydown, true);
    } catch (e) { return; } // cross-origin
    function frame(f) {
      try { attach(f.contentWindow); } catch (e) {}
      if (!f.__seleneKeylock) {
        f.__seleneKeylock = true;
        f.addEventListener("load", function () { try { attach(f.contentWindow); } catch (e) {} });
      }
    }
    function scan(root) {
      var list = root && root.querySelectorAll ? root.querySelectorAll("iframe") : [];
      for (var i = 0; i < list.length; i++) frame(list[i]);
    }
    try {
      scan(doc);
      if (typeof MutationObserver === "function") {
        new MutationObserver(function (muts) {
          for (var i = 0; i < muts.length; i++) {
            var added = muts[i].addedNodes;
            for (var j = 0; j < added.length; j++) {
              var n = added[j];
              if (n.nodeType !== 1) continue;
              if (n.tagName === "IFRAME") frame(n); else scan(n);
            }
          }
        }).observe(doc.documentElement || doc, { childList: true, subtree: true });
      }
    } catch (e) {}
  }

  /* ---------------- wiring ---------------- */
  attach(window);
  if (isTop) {
    document.addEventListener("fullscreenchange", function () { enabledCache = readEnabled(); sync(); });
    // A stray Ctrl+W outside fullscreen: ask "Leave site?" first.
    window.addEventListener("beforeunload", function (e) {
      if (!enabled()) return;
      try { if (window.LunarPanic && window.LunarPanic.panicking) return; } catch (err) {}
      e.preventDefault();
      e.returnValue = "";
    });
  }
  window.addEventListener("storage", function (e) {
    if (!e || e.key === SETTINGS_KEY || e.key === null) { enabledCache = readEnabled(); sync(); }
  });

  var api = {
    BLOCKED_ANYWHERE: BLOCKED_ANYWHERE,
    BLOCKED_LOCKED: BLOCKED_LOCKED,
    comboOf: comboOf,
    shouldBlock: shouldBlock,
    enabled: enabled,
    setEnabled: setEnabled,
    supported: supported,
    isApp: isApp,
    isLocked: isLocked,
    sync: sync,
    onChange: onChange,
    setBaseKeys: setBaseKeys,
    attach: attach,
    showTip: showTip
  };
  window.SeleneKeyLock = api;
})();
