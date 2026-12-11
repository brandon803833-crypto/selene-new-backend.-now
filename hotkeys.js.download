/* Lunar — keyboard shortcuts for the proxy viewer's tabs (window.LunarHotkeys).
 *
 * Chrome keeps Ctrl+T, Ctrl+W, Ctrl+N and Ctrl+Tab for itself: a page never
 * sees them, so they would open or close REAL Chrome tabs. Lunar's defaults
 * are Alt shortcuts a page can catch, avoiding the ones ChromeOS or Chrome
 * take first (Alt+1–9 opens shelf apps, Alt+[ / Alt+] snap the window,
 * Alt+Left/Right go back/forward, Alt+E / Alt+F open Chrome's menu…).
 *
 * In fullscreen the viewer asks for Keyboard Lock (app.js), and then the
 * browser-style ones (LOCKED below: Ctrl+T, Ctrl+W, Ctrl+Tab, Ctrl+1–9) go
 * to Lunar's tabs as well.
 *
 * Combos are strings like "Alt+Shift+T": modifiers in the order
 * Ctrl, Alt, Shift, Meta, then the key, named by its physical position
 * (KeyboardEvent.code), so Alt+Shift+[ is the same key on every layout.
 * "goToTab" is bound to modifiers only ("Alt+Shift"): those + 1–8 pick a
 * tab, + 9 the last one.
 *
 * Settings (app.js) keep only the user's changes: settings.hotkeys =
 * { actionId: combo } ("" = switched off). Pure functions, tested in
 * test/tab-hotkeys.mjs. */
(function () {
  "use strict";

  var ACTIONS = [
    { id: "newTab", label: "New tab", def: "Alt+T" },
    { id: "closeTab", label: "Close tab", def: "Alt+W" },
    { id: "reopenTab", label: "Reopen closed tab", def: "Alt+Shift+T" },
    { id: "nextTab", label: "Next tab", def: "Alt+Shift+]" },
    { id: "prevTab", label: "Previous tab", def: "Alt+Shift+[" },
    { id: "goToTab", label: "Go to tab 1–8 (9 = last)", def: "Alt+Shift", digits: true },
    { id: "moveTabLeft", label: "Move tab left", def: "Alt+Shift+," },
    { id: "moveTabRight", label: "Move tab right", def: "Alt+Shift+." },
    { id: "focusAddress", label: "Go to the address bar", def: "Alt+L" },
    { id: "reload", label: "Reload the page", def: "Alt+R" }
  ];
  var BY_ID = {};
  ACTIONS.forEach(function (a) { BY_ID[a.id] = a; });

  // Fullscreen with Keyboard Lock: the browser's own tab keys come to Lunar.
  var LOCKED = {
    "Ctrl+T": "newTab", "Ctrl+N": "newTab", "Ctrl+W": "closeTab", "Ctrl+Shift+T": "reopenTab",
    "Ctrl+Tab": "nextTab", "Ctrl+Shift+Tab": "prevTab"
  };
  var LOCK_KEYS = ["KeyT", "KeyN", "KeyW", "Tab", "Digit1", "Digit2", "Digit3", "Digit4", "Digit5", "Digit6", "Digit7", "Digit8", "Digit9"];

  // Never reach a page (outside fullscreen): Chrome handles them first.
  var BROWSER_RESERVED = ["Ctrl+T", "Ctrl+W", "Ctrl+N", "Ctrl+Shift+T", "Ctrl+Shift+W", "Ctrl+Shift+N", "Ctrl+Tab", "Ctrl+Shift+Tab", "Ctrl+PageUp", "Ctrl+PageDown", "Ctrl+Shift+Q"];
  // ChromeOS, Windows or Chrome itself use these (some before the page sees
  // them, some do something else if a page misses them).
  var SYSTEM_TAKEN = [
    "Alt+1", "Alt+2", "Alt+3", "Alt+4", "Alt+5", "Alt+6", "Alt+7", "Alt+8", "Alt+9",
    "Alt+[", "Alt+]", "Alt+=", "Alt+-", "Alt+Tab", "Alt+Shift+Tab", "Alt+Up", "Alt+Down",
    "Alt+Left", "Alt+Right", "Alt+Home", "Alt+Backspace", "Alt+Space", "Alt+F4",
    "Alt+E", "Alt+F", "Alt+D", "Alt+Shift+L", "Alt+Shift+M", "Alt+Shift+N", "Alt+Shift+S", "Alt+Shift+I",
    "Ctrl+Space", "Ctrl+Shift+Space", "Ctrl+Shift+L"
  ];
  var EDITING = ["Ctrl+A", "Ctrl+C", "Ctrl+V", "Ctrl+X", "Ctrl+Z", "Ctrl+Y", "Ctrl+Shift+Z", "Ctrl+Shift+V"];

  var CODE_NAMES = {
    BracketLeft: "[", BracketRight: "]", Comma: ",", Period: ".", Slash: "/", Semicolon: ";",
    Quote: "'", Minus: "-", Equal: "=", Backquote: "`", Backslash: "\\",
    ArrowLeft: "Left", ArrowRight: "Right", ArrowUp: "Up", ArrowDown: "Down",
    Tab: "Tab", PageUp: "PageUp", PageDown: "PageDown", Home: "Home", End: "End",
    Space: "Space", Enter: "Enter", NumpadEnter: "Enter", Escape: "Escape",
    Backspace: "Backspace", Delete: "Delete", Insert: "Insert"
  };
  var KEY_NAMES = { " ": "Space", ArrowLeft: "Left", ArrowRight: "Right", ArrowUp: "Up", ArrowDown: "Down", Esc: "Escape" };
  var MODS = ["Ctrl", "Alt", "Shift", "Meta"];

  /* The key of a keydown, without modifiers ("" for a modifier on its own). */
  function keyOf(e) {
    var c = String((e && e.code) || ""), m;
    if ((m = /^Key([A-Z])$/.exec(c))) return m[1];
    if ((m = /^(?:Digit|Numpad)([0-9])$/.exec(c))) return m[1];
    if (CODE_NAMES[c]) return CODE_NAMES[c];
    if (/^F([1-9]|1[0-9]|2[0-4])$/.test(c)) return c;
    var k = String((e && e.key) || "");
    if (!k || /^(Shift|Control|Alt|AltGraph|Meta|OS|CapsLock|Fn|Dead|Unidentified|Process)$/.test(k)) return "";
    if (KEY_NAMES[k]) return KEY_NAMES[k];
    return k.length === 1 ? k.toUpperCase() : k;
  }
  function modsOf(e) {
    var p = [];
    if (e.ctrlKey) p.push("Ctrl");
    if (e.altKey) p.push("Alt");
    if (e.shiftKey) p.push("Shift");
    if (e.metaKey) p.push("Meta");
    return p;
  }
  function fromEvent(e) {
    var k = keyOf(e);
    return k ? modsOf(e).concat(k).join("+") : "";
  }
  /* "shift+alt+t" → "Alt+Shift+T"; "" if it isn't a combo. allowBare: a
   * modifiers-only combo (goToTab). */
  function normalize(s, allowBare) {
    if (typeof s !== "string" || !s) return "";
    var parts = s.split("+"), mods = {}, key = "";
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i].trim();
      if (!p) return "";
      var mod = MODS.filter(function (m) { return m.toLowerCase() === p.toLowerCase(); })[0] || (/^control$/i.test(p) ? "Ctrl" : "");
      if (mod) { mods[mod] = true; continue; }
      if (key || i !== parts.length - 1) return "";
      key = p.length === 1 ? p.toUpperCase() : p.charAt(0).toUpperCase() + p.slice(1);
    }
    var out = MODS.filter(function (m) { return mods[m]; });
    if (!key && !(allowBare && out.length)) return "";
    if (key) out.push(key);
    return out.join("+");
  }
  function label(combo, action) {
    if (!combo) return "Off";
    return (action && BY_ID[action] && BY_ID[action].digits) ? combo + "+1…9" : combo;
  }

  /* Can a combo be used for a shortcut? { ok, why }. */
  function check(combo, action) {
    var digits = !!(action && BY_ID[action] && BY_ID[action].digits);
    var c = normalize(combo, digits);
    if (!c) return { ok: false, why: "Press a key together with Alt or Ctrl." };
    if (digits) {
      if (MODS.indexOf(c.split("+").pop()) < 0) return { ok: false, why: "Press only the modifier keys with a number, like Alt+Shift+1." };
      for (var d = 1; d <= 9; d++) {
        var r = check(c + "+" + d);
        if (!r.ok) return r;
      }
      return { ok: true, combo: c };
    }
    var parts = c.split("+"), key = parts[parts.length - 1];
    var has = function (m) { return parts.indexOf(m) >= 0 && parts.indexOf(m) < parts.length - 1; };
    if (key === "Escape") return { ok: false, why: "Esc is kept for closing menus and leaving fullscreen." };
    if (!has("Ctrl") && !has("Alt") && !has("Meta") && !/^F\d+$/.test(key)) return { ok: false, why: "Add Alt or Ctrl, so typing on a page never sets it off." };
    if (has("Ctrl") && has("Alt")) return { ok: false, why: "Ctrl+Alt types letters on many keyboards (AltGr). Use Alt or Ctrl with Shift." };
    if (BROWSER_RESERVED.indexOf(c) >= 0) return { ok: false, why: "Chrome keeps " + c + " for itself, so a page never gets it (it works in fullscreen)." };
    if (SYSTEM_TAKEN.indexOf(c) >= 0) return { ok: false, why: "ChromeOS or Chrome already uses " + c + "." };
    if (EDITING.indexOf(c) >= 0) return { ok: false, why: c + " is needed for copy, paste and undo." };
    return { ok: true, combo: c };
  }

  /* action → combo, the user's changes on top of the defaults. A changed
   * action takes its combo away from a default one that had it. */
  function bindings(overrides) {
    var o = overrides && typeof overrides === "object" ? overrides : {};
    var out = {}, used = {};
    ACTIONS.forEach(function (a) {
      if (!Object.prototype.hasOwnProperty.call(o, a.id)) return;
      var v = o[a.id];
      if (v === "") { out[a.id] = ""; return; }
      var r = check(v, a.id);
      if (r.ok && !used[r.combo]) { out[a.id] = r.combo; used[r.combo] = a.id; }
    });
    ACTIONS.forEach(function (a) {
      if (Object.prototype.hasOwnProperty.call(out, a.id)) return;
      out[a.id] = used[a.def] ? "" : a.def;
      if (out[a.id]) used[a.def] = a.id;
    });
    return out;
  }

  /* The action for a keydown: "newTab", "goToTab:3", … or "". opts.locked:
   * fullscreen with Keyboard Lock (the browser-style keys work too). */
  function match(e, overrides, opts) {
    var combo = fromEvent(e);
    if (!combo) return "";
    var parts = combo.split("+"), key = parts.pop(), mods = parts.join("+");
    if (opts && opts.locked) {
      if (LOCKED[combo]) return LOCKED[combo];
      if (mods === "Ctrl" && /^[1-9]$/.test(key)) return "goToTab:" + key;
    }
    var b = bindings(overrides);
    for (var i = 0; i < ACTIONS.length; i++) {
      var a = ACTIONS[i], v = b[a.id];
      if (!v) continue;
      if (a.digits) { if (mods === v && /^[1-9]$/.test(key)) return a.id + ":" + key; }
      else if (v === combo) return a.id;
    }
    return "";
  }

  /* Which action a combo would run now ("" if none): for spotting clashes
   * when the user picks a new one. */
  function actionFor(combo, overrides) {
    var c = normalize(combo);
    if (!c) return "";
    var parts = c.split("+"), key = parts.pop();
    var codeOf = /^[A-Z]$/.test(key) ? "Key" + key : /^[0-9]$/.test(key) ? "Digit" + key : "";
    if (!codeOf) Object.keys(CODE_NAMES).forEach(function (k) { if (!codeOf && CODE_NAMES[k] === key) codeOf = k; });
    if (!codeOf) codeOf = key;
    var a = match({ code: codeOf, key: key, ctrlKey: parts.indexOf("Ctrl") >= 0, altKey: parts.indexOf("Alt") >= 0, shiftKey: parts.indexOf("Shift") >= 0, metaKey: parts.indexOf("Meta") >= 0 }, overrides);
    return a.split(":")[0];
  }

  /* Run handler for keydowns in a document and every same-origin frame in
   * it, nested ones too (proxied pages are same-origin: Scramjet serves them
   * from /scramjet/). Kept per document, so a frame that navigates is
   * picked up again when its new page loads. Returns attach(doc). */
  function frameWatcher(handler) {
    var seen = typeof WeakSet === "function" ? new WeakSet() : null;
    function attach(doc) {
      try {
        if (!doc || !doc.defaultView || (seen && seen.has(doc))) return;
        if (seen) seen.add(doc);
        doc.defaultView.addEventListener("keydown", handler, true);
        // load doesn't bubble, but capture on the document sees every frame's.
        doc.addEventListener("load", function (e) {
          var t = e.target;
          if (t && t.tagName === "IFRAME") { try { attach(t.contentDocument); } catch (err) {} }
        }, true);
        var frames = doc.querySelectorAll ? doc.querySelectorAll("iframe") : [];
        for (var i = 0; i < frames.length; i++) { try { attach(frames[i].contentDocument); } catch (err) {} }
      } catch (e) {} // cross-origin
    }
    return attach;
  }

  var api = {
    ACTIONS: ACTIONS,
    LOCKED: LOCKED,
    LOCK_KEYS: LOCK_KEYS,
    BROWSER_RESERVED: BROWSER_RESERVED,
    SYSTEM_TAKEN: SYSTEM_TAKEN,
    keyOf: keyOf,
    fromEvent: fromEvent,
    normalize: normalize,
    label: label,
    check: check,
    bindings: bindings,
    match: match,
    actionFor: actionFor,
    frameWatcher: frameWatcher
  };
  if (typeof window !== "undefined") window.LunarHotkeys = api;
  if (typeof module !== "undefined" && module.exports) module.exports = api;
})();
