/* Lunar global panic key — works on every page and inside same-origin iframes
 * (proxy tabs, games, embeds) unless the user is actively typing/editing or
 * recording a new panic key.
 *
 * Two panic actions (settings.panicAction):
 *   "url"   — go to the panic URL (default; the original behaviour)
 *   "cover" — draw a cover screen over the whole tab without navigating, so
 *             games and proxy tabs keep their state. The cover is drawn in
 *             the top-most same-origin window, pauses media it can reach and
 *             swaps the tab title/icon. Only the panic key again or
 *             Ctrl+Shift+H takes it down: clicks and other keys don't. */
(function () {
  "use strict";

  var SETTINGS_KEY = "lunar:settings";
  var DEFAULT_KEY = "`";
  var DEFAULT_URL = "https://classroom.google.com";
  var COVER_IMG_KEY = "lunar:panic-cover-img";
  var COVERS = { black: 1, error: 1, offline: 1, docs: 1, classroom: 1, custom: 1 };
  var STATE_PROP = "__seleneCover";
  var NON_TYPING_INPUT_TYPES = {
    button: true,
    checkbox: true,
    color: true,
    file: true,
    hidden: true,
    image: true,
    radio: true,
    range: true,
    reset: true,
    submit: true
  };
  var EDITABLE_ROLES = {
    textbox: true,
    searchbox: true,
    combobox: true
  };

  var attachedWindows = typeof WeakSet === "function" ? new WeakSet() : null;
  var attachedIframes = typeof WeakSet === "function" ? new WeakSet() : null;
  var recording = false;
  var panicking = false;
  var overrideConfig = null;

  function safeHttpUrl(raw) {
    if (!raw || typeof raw !== "string") return "";
    try {
      var u = new URL(raw.trim());
      if (u.protocol === "http:" || u.protocol === "https:") return u.href;
    } catch (e) {}
    return "";
  }

  function getConfig() {
    var key = DEFAULT_KEY;
    var url = DEFAULT_URL;
    var action = "url";
    var cover = "black";
    try {
      var raw = localStorage.getItem(SETTINGS_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") {
          if (typeof parsed.panicKey === "string" && parsed.panicKey.length > 0) key = parsed.panicKey;
          var valid = safeHttpUrl(parsed.panicUrl);
          if (valid) url = valid;
          if (parsed.panicAction === "cover") action = "cover";
          if (COVERS[parsed.panicCover]) cover = parsed.panicCover;
        }
      }
    } catch (e) {}
    if (overrideConfig) {
      if (typeof overrideConfig.panicKey === "string" && overrideConfig.panicKey.length > 0) {
        key = overrideConfig.panicKey;
      }
      var ovUrl = safeHttpUrl(overrideConfig.panicUrl);
      if (ovUrl) url = ovUrl;
      if (overrideConfig.panicAction === "cover" || overrideConfig.panicAction === "url") action = overrideConfig.panicAction;
      if (COVERS[overrideConfig.panicCover]) cover = overrideConfig.panicCover;
    }
    return { panicKey: key, panicUrl: url, panicAction: action, panicCover: cover };
  }

  function setConfig(partial) {
    if (!partial || typeof partial !== "object") {
      overrideConfig = null;
      return;
    }
    overrideConfig = Object.assign({}, overrideConfig || {}, partial);
  }

  function isEditableElement(el) {
    if (!el || el.nodeType !== 1) return false;
    var tag = (el.tagName || "").toUpperCase();
    if (tag === "TEXTAREA") return !el.readOnly && !el.disabled;
    if (tag === "SELECT") return !el.disabled;
    if (tag === "INPUT") {
      if (el.readOnly || el.disabled) return false;
      var type = (el.getAttribute("type") || "text").toLowerCase();
      return !NON_TYPING_INPUT_TYPES[type];
    }
    if (el.isContentEditable) return true;
    var ce = el.getAttribute && el.getAttribute("contenteditable");
    if (ce === "" || ce === "true" || ce === "plaintext-only") return true;
    var role = el.getAttribute && (el.getAttribute("role") || "").toLowerCase();
    if (role && EDITABLE_ROLES[role]) {
      return el.getAttribute("aria-readonly") !== "true" && el.getAttribute("aria-disabled") !== "true";
    }
    return false;
  }

  function isElementOrAncestorEditable(el) {
    var cur = el;
    while (cur && cur.nodeType === 1) {
      if (isEditableElement(cur)) return true;
      cur = cur.parentElement;
    }
    return false;
  }

  function isUserBusy(event, doc) {
    if (recording) return true;
    if (!event) return false;
    if (event.isComposing || event.keyCode === 229) return true;
    if (event.ctrlKey || event.metaKey || event.altKey) return true;
    if (isElementOrAncestorEditable(event.target)) return true;
    var d = doc || (event.target && event.target.ownerDocument) || document;
    if (d && d.activeElement && isElementOrAncestorEditable(d.activeElement)) return true;
    return false;
  }

  function matchesKey(event, panicKey) {
    if (!event || !panicKey) return false;
    var k = event.key;
    if (k === panicKey) return true;
    if (typeof k === "string" && k.length === 1 && panicKey.length === 1) {
      if (/^[a-zA-Z]$/.test(k) && /^[a-zA-Z]$/.test(panicKey)) {
        return k.toLowerCase() === panicKey.toLowerCase();
      }
    }
    return false;
  }

  /* ---------------- cover screen ---------------- */

  /* The top-most window we can still reach (same origin). The cover lives
   * there so it sits above every iframe, game and proxy tab. */
  function hostWindow() {
    var w = window;
    for (var i = 0; i < 20; i++) {
      var p;
      try { p = w.parent; } catch (e) { break; }
      if (!p || p === w) break;
      try {
        if (!p.document) break;
      } catch (e2) { break; }
      w = p;
    }
    return w;
  }

  function coverState() {
    var host = hostWindow();
    try { return host[STATE_PROP] || null; } catch (e) { return null; }
  }

  function isCoverUp() {
    var st = coverState();
    return !!(st && st.up);
  }

  function esc(t) {
    return String(t).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
  }

  function svgIcon(svg) {
    return "data:image/svg+xml," + encodeURIComponent(svg);
  }

  // Simple, generic icons drawn for Selene (no third-party artwork).
  var ICON_PAGE = svgIcon("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><path d='M3 1h7l3 3v11H3z' fill='#9aa0a6'/><path d='M10 1v3h3' fill='#dadce0'/></svg>");
  var ICON_DOC = svgIcon("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><rect x='2.5' y='1' width='11' height='14' rx='1.5' fill='#3b78e7'/><path d='M5 6h6M5 8.5h6M5 11h4' stroke='#fff' stroke-width='1.2'/></svg>");
  var ICON_CLASS = svgIcon("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><rect x='1' y='2' width='14' height='12' rx='2' fill='#1e8e3e'/><circle cx='8' cy='7' r='2' fill='#fff'/><path d='M4.5 12c.6-2 2-3 3.5-3s2.9 1 3.5 3' fill='#fff'/></svg>");
  var ICON_BLANK = svgIcon("<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 16 16'><circle cx='8' cy='8' r='6' fill='#5f6368'/></svg>");
  var OFFLINE_ART = "<svg viewBox='0 0 72 72' width='72' height='72' aria-hidden='true'><path d='M20 50a12 12 0 0 1 1-24 16 16 0 0 1 30 2 11 11 0 0 1 1 22z' fill='none' stroke='#5f6368' stroke-width='4' stroke-linejoin='round'/><path d='M14 60L58 16' stroke='#5f6368' stroke-width='4' stroke-linecap='round'/></svg>";
  var ERROR_ART = "<svg viewBox='0 0 72 72' width='72' height='72' aria-hidden='true'><path d='M18 8h26l12 12v44H18z' fill='none' stroke='#5f6368' stroke-width='4' stroke-linejoin='round'/><circle cx='30' cy='38' r='2.6' fill='#5f6368'/><circle cx='44' cy='38' r='2.6' fill='#5f6368'/><path d='M29 52c4-4 11-4 15 0' fill='none' stroke='#5f6368' stroke-width='3.4' stroke-linecap='round'/></svg>";

  var BASE_CSS =
    ":host{all:initial}" +
    "*{box-sizing:border-box}" +
    ".c{position:absolute;inset:0;overflow:hidden;font-family:system-ui,'Segoe UI',Roboto,Arial,sans-serif;-webkit-user-select:none;user-select:none;cursor:default}";

  function hostName(url) {
    try { return new URL(url).hostname || "classroom.google.com"; } catch (e) { return "classroom.google.com"; }
  }

  function chromeErrorHtml(kind, cfg) {
    var host = esc(hostName(cfg.panicUrl));
    var css =
      ".c{background:#fff;color:#202124;font-size:15px;line-height:1.55}" +
      ".w{max-width:600px;margin:14vh auto 0;padding:0 24px}" +
      "h1{font-size:1.6em;font-weight:500;margin:28px 0 14px;color:#202124}" +
      "p{margin:0 0 12px;color:#5f6368}ul{margin:0 0 14px;padding-left:22px;color:#5f6368}li{margin:2px 0}" +
      ".code{font-size:.8em;color:#5f6368;text-transform:uppercase;letter-spacing:.02em;margin-top:18px}" +
      ".btns{display:flex;justify-content:space-between;margin-top:40px}" +
      ".b{font:500 14px system-ui,'Segoe UI',Roboto,Arial,sans-serif;border-radius:4px;padding:8px 16px}" +
      ".b1{background:#1a73e8;color:#fff;border:1px solid #1a73e8}.b2{background:#fff;color:#1a73e8;border:1px solid #dadce0}";
    var body;
    if (kind === "offline") {
      body = OFFLINE_ART + "<h1>No internet</h1><p>Try:</p><ul>" +
        "<li>Checking the network cables, modem and router</li><li>Reconnecting to Wi-Fi</li>" +
        "<li>Running Network Diagnostics</li></ul><div class='code'>ERR_INTERNET_DISCONNECTED</div>";
    } else {
      body = ERROR_ART + "<h1>This site can’t be reached</h1><p><b style='color:#202124'>" + host +
        "</b> took too long to respond.</p><p>Try:</p><ul><li>Checking the connection</li>" +
        "<li>Checking the proxy and the firewall</li><li>Running Network Diagnostics</li></ul>" +
        "<div class='code'>ERR_CONNECTION_TIMED_OUT</div>";
    }
    return {
      css: css,
      html: "<div class='w'>" + body + "<div class='btns'><span class='b b2'>Details</span><span class='b b1'>Reload</span></div></div>",
      title: hostName(cfg.panicUrl),
      icon: ICON_PAGE
    };
  }

  function docsHtml() {
    var css =
      ".c{background:#f9fbfd;color:#202124;font-size:14px}" +
      ".top{background:#fff;height:64px;display:flex;align-items:center;padding:0 16px;gap:12px}" +
      ".ic{width:28px;height:36px;border-radius:3px;background:#3b78e7;position:relative}" +
      ".ic:after{content:'';position:absolute;left:6px;right:6px;top:12px;height:12px;border-top:2px solid #fff;border-bottom:2px solid #fff}" +
      ".t{font-size:18px;color:#202124}.m{font-size:14px;color:#444746;margin-top:2px;word-spacing:10px}" +
      ".sh{margin-left:auto;background:#c2e7ff;color:#001d35;border-radius:18px;padding:9px 22px;font-weight:500}" +
      ".av{width:32px;height:32px;border-radius:50%;background:#7e57c2}" +
      ".tb{margin:6px 16px 0;height:40px;border-radius:20px;background:#edf2fa}" +
      ".ru{height:22px;margin:8px auto 0;width:816px;max-width:92vw;border-bottom:1px solid #dadce0}" +
      ".pg{width:816px;max-width:92vw;height:1056px;margin:12px auto;background:#fff;border:1px solid #e0e3e7;box-shadow:0 1px 3px rgba(60,64,67,.15);position:relative}" +
      ".cur{position:absolute;left:96px;top:96px;width:1.5px;height:18px;background:#202124}";
    return {
      css: css,
      html: "<div class='top'><div class='ic'></div><div><div class='t'>Untitled document</div>" +
        "<div class='m'>File Edit View Insert Format Tools Extensions Help</div></div>" +
        "<div class='sh'>Share</div><div class='av'></div></div><div class='tb'></div><div class='ru'></div>" +
        "<div class='pg'><div class='cur'></div></div>",
      title: "Untitled document",
      icon: ICON_DOC
    };
  }

  function classroomHtml() {
    var css =
      ".c{background:#fff;color:#3c4043;font-size:14px}" +
      ".top{height:64px;border-bottom:1px solid #dadce0;display:flex;align-items:center;padding:0 16px;gap:16px}" +
      ".hb{width:20px;height:14px;border-top:2px solid #5f6368;border-bottom:2px solid #5f6368;position:relative}" +
      ".hb:after{content:'';position:absolute;left:0;right:0;top:4px;border-top:2px solid #5f6368}" +
      ".lg{width:30px;height:24px;border-radius:4px;background:#1e8e3e}.nm{font-size:22px;color:#5f6368}" +
      ".pl{margin-left:auto;font-size:26px;color:#5f6368}.av{width:32px;height:32px;border-radius:50%;background:#e8710a}" +
      ".bd{display:flex;height:calc(100% - 64px)}" +
      ".nav{width:280px;padding-top:8px;border-right:1px solid #dadce0}" +
      ".ni{height:48px;display:flex;align-items:center;padding-left:24px;gap:22px;border-radius:0 24px 24px 0;margin-right:12px}" +
      ".ni i{width:20px;height:20px;border-radius:4px;border:2px solid #5f6368;display:inline-block}" +
      ".ni.on{background:#e6f4ea;color:#137333;font-weight:500}.ni.on i{border-color:#137333}" +
      ".cards{display:flex;flex-wrap:wrap;gap:24px;padding:24px;align-content:flex-start}" +
      ".cd{width:300px;height:296px;border:1px solid #dadce0;border-radius:8px;overflow:hidden}" +
      ".ch{height:100px;padding:16px;color:#fff}.ch b{display:block;font-size:22px;font-weight:400}.ch s{text-decoration:none;font-size:14px}";
    var classes = [
      ["Biology – Period 2", "Ms. Rivera", "#1967d2"],
      ["English 10", "Mr. Chen", "#137333"],
      ["Algebra II", "Mrs. Patel", "#c26401"],
      ["World History", "Mr. Okafor", "#7627bb"]
    ];
    var cards = "";
    for (var i = 0; i < classes.length; i++) {
      cards += "<div class='cd'><div class='ch' style='background:" + classes[i][2] + "'><b>" + esc(classes[i][0]) +
        "</b><s>" + esc(classes[i][1]) + "</s></div></div>";
    }
    return {
      css: css,
      html: "<div class='top'><div class='hb'></div><div class='lg'></div><div class='nm'>Classroom</div>" +
        "<div class='pl'>+</div><div class='av'></div></div><div class='bd'><div class='nav'>" +
        "<div class='ni on'><i></i>Home</div><div class='ni'><i></i>Calendar</div><div class='ni'><i></i>To-do</div>" +
        "<div class='ni'><i></i>Archived classes</div><div class='ni'><i></i>Settings</div></div>" +
        "<div class='cards'>" + cards + "</div></div>",
      title: "Classes",
      icon: ICON_CLASS
    };
  }

  function readCoverImage() {
    try {
      var v = localStorage.getItem(COVER_IMG_KEY) || "";
      return /^data:image\/(jpeg|png|webp);base64,/.test(v) ? v : "";
    } catch (e) { return ""; }
  }

  function buildCover(kind, cfg) {
    if (kind === "error" || kind === "offline") return chromeErrorHtml(kind, cfg);
    if (kind === "docs") return docsHtml();
    if (kind === "classroom") return classroomHtml();
    var black = { css: ".c{background:#000}", html: "", title: "New Tab", icon: ICON_BLANK };
    if (kind === "custom") {
      var img = readCoverImage();
      if (!img) return black;
      return {
        css: ".c{background:#000}img{width:100%;height:100%;object-fit:cover;display:block;pointer-events:none}",
        html: "<img alt='' draggable='false' src='" + img + "'>",
        title: "New Tab",
        icon: ICON_BLANK
      };
    }
    return black;
  }

  function eachDocument(win, fn, depth) {
    if ((depth || 0) > 8) return;
    var doc;
    try { doc = win.document; } catch (e) { return; }
    if (!doc) return;
    try { fn(doc); } catch (e2) {}
    var frames;
    try { frames = doc.querySelectorAll("iframe,frame"); } catch (e3) { return; }
    for (var i = 0; i < frames.length; i++) {
      var cw = null;
      try { cw = frames[i].contentWindow; } catch (e4) {}
      if (cw) eachDocument(cw, fn, (depth || 0) + 1);
    }
  }

  function pauseMedia(host) {
    var paused = [];
    eachDocument(host, function (doc) {
      var els = doc.querySelectorAll("audio,video");
      for (var i = 0; i < els.length; i++) {
        var m = els[i];
        try {
          if (!m.paused) { m.pause(); paused.push({ el: m, kind: "play" }); }
          else if (!m.muted) { m.muted = true; paused.push({ el: m, kind: "mute" }); }
        } catch (e) {}
      }
    });
    return paused;
  }

  function resumeMedia(list) {
    for (var i = 0; i < (list || []).length; i++) {
      var item = list[i];
      try {
        if (item.kind === "mute") item.el.muted = false;
        else {
          var pr = item.el.play();
          if (pr && typeof pr.catch === "function") pr.catch(function () {});
        }
      } catch (e) {}
    }
  }

  function iconLinks(doc) {
    try { return Array.prototype.slice.call(doc.querySelectorAll("link[rel~='icon']")); } catch (e) { return []; }
  }

  function setTabLook(st, title, icon) {
    var doc = st.doc;
    st.applying = true;
    try {
      if (doc.title !== title) doc.title = title;
      var links = iconLinks(doc);
      if (!links.length) {
        var l = doc.createElement("link");
        l.rel = "icon";
        l.setAttribute("data-selene-cover", "1");
        (doc.head || doc.documentElement).appendChild(l);
        links = [l];
      }
      for (var i = 0; i < links.length; i++) {
        if (links[i].getAttribute("href") !== icon) links[i].setAttribute("href", icon);
      }
    } catch (e) {}
    st.applying = false;
  }

  function blockEvent(e) {
    if (!isCoverUp()) return;
    if (e.type === "keydown") {
      handleKeydown(e);
      return;
    }
    e.preventDefault();
    if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
  }

  function isRevealCombo(e) {
    return !!(e && e.ctrlKey && e.shiftKey && !e.altKey && !e.metaKey &&
      (e.code === "KeyH" || e.key === "H" || e.key === "h"));
  }

  function showCover(opts) {
    opts = opts || {};
    var host = hostWindow();
    var doc;
    try { doc = host.document; } catch (e) { return false; }
    if (!doc || !doc.documentElement) return false;
    var existing = coverState();
    if (existing && existing.up) return true;

    var cfg = getConfig();
    var kind = COVERS[opts.cover] ? opts.cover : cfg.panicCover;
    var built = buildCover(kind, cfg);

    var el = doc.createElement("div");
    el.setAttribute("data-selene-cover", kind);
    el.setAttribute("tabindex", "-1");
    el.style.cssText = "position:fixed;inset:0;left:0;top:0;width:100vw;height:100vh;max-width:none;max-height:none;" +
      "margin:0;padding:0;border:0;background:#000;z-index:2147483647;display:block;overflow:hidden;outline:none;color-scheme:light";
    var useTopLayer = typeof el.showPopover === "function";
    if (useTopLayer) el.setAttribute("popover", "manual");
    var root = el;
    if (typeof el.attachShadow === "function") {
      try { root = el.attachShadow({ mode: "closed" }); } catch (e2) { root = el; }
    }
    root.innerHTML = "<style>" + BASE_CSS + built.css +
      (opts.preview ? ".pv{position:absolute;left:50%;bottom:24px;transform:translateX(-50%);background:rgba(32,33,36,.92);color:#fff;font:14px system-ui,sans-serif;padding:10px 18px;border-radius:8px;pointer-events:none;transition:opacity .4s}" : "") +
      "</style><div class='c'>" + built.html + "</div>" +
      (opts.preview ? "<div class='pv'>Preview — click or press your panic key to close</div>" : "");

    (doc.body || doc.documentElement).appendChild(el);
    if (useTopLayer) {
      try { el.showPopover(); } catch (e3) { useTopLayer = false; }
    }
    // Without the top layer, a fullscreen game would sit above the cover.
    if (!useTopLayer && doc.fullscreenElement && doc.exitFullscreen) {
      try { doc.exitFullscreen(); } catch (e4) {}
    }

    var links = iconLinks(doc);
    var st = {
      up: true,
      kind: kind,
      preview: !!opts.preview,
      host: host,
      doc: doc,
      el: el,
      title: doc.title,
      icons: links.map(function (l) { return { el: l, href: l.getAttribute("href") }; }),
      media: pauseMedia(host),
      blockers: [],
      timer: null,
      applying: false
    };
    try { host[STATE_PROP] = st; } catch (e5) {}

    setTabLook(st, built.title, built.icon);
    // Other code (tab titles, cloak) may rename the tab while the cover is up.
    st.timer = host.setInterval(function () { setTabLook(st, built.title, built.icon); }, 400);

    // Swallow keys and pointer input everywhere we can reach so nothing
    // underneath reacts (a game, a text box) while the cover is up.
    var types = ["keydown", "keyup", "keypress"];
    eachDocument(host, function (d) {
      var w = d.defaultView;
      if (!w) return;
      for (var i = 0; i < types.length; i++) {
        w.addEventListener(types[i], blockEvent, true);
        st.blockers.push([w, types[i]]);
      }
    });
    try {
      var active = doc.activeElement;
      if (active && active !== doc.body && typeof active.blur === "function") active.blur();
      el.focus({ preventScroll: true });
    } catch (e6) {}

    if (opts.preview) {
      el.addEventListener("click", function () { hideCover(); });
      var pv = root.querySelector ? root.querySelector(".pv") : null;
      if (pv) host.setTimeout(function () { pv.style.opacity = "0"; }, 2500);
    }
    api.coverUp = true;
    return true;
  }

  function hideCover() {
    var st = coverState();
    if (!st || !st.up) return false;
    st.up = false;
    try { st.host.clearInterval(st.timer); } catch (e) {}
    for (var i = 0; i < st.blockers.length; i++) {
      try { st.blockers[i][0].removeEventListener(st.blockers[i][1], blockEvent, true); } catch (e2) {}
    }
    try { if (typeof st.el.hidePopover === "function" && st.el.matches(":popover-open")) st.el.hidePopover(); } catch (e3) {}
    try { st.el.remove(); } catch (e4) {}
    try {
      st.doc.title = st.title;
      for (var j = 0; j < st.icons.length; j++) {
        if (st.icons[j].href == null) st.icons[j].el.removeAttribute("href");
        else st.icons[j].el.setAttribute("href", st.icons[j].href);
      }
      var added = st.doc.querySelectorAll("link[data-selene-cover]");
      for (var k = 0; k < added.length; k++) added[k].remove();
    } catch (e5) {}
    // The tab cloak may have changed while covered: let the app re-apply it.
    try {
      if (typeof st.host.LunarApplyCloak === "function") st.host.LunarApplyCloak();
    } catch (e6) {}
    resumeMedia(st.media);
    try { st.host[STATE_PROP] = null; } catch (e7) {}
    api.coverUp = false;
    return true;
  }

  function toggleCover(opts) {
    if (isCoverUp()) { hideCover(); return false; }
    return showCover(opts);
  }

  /* opts.navigate forces the panic URL (auto about:blank uses it to send the
   * original tab away, whatever the panic action is). */
  function trigger(opts) {
    var cfg = getConfig();
    if (cfg.panicAction === "cover" && !(opts && opts.navigate)) {
      toggleCover();
      return "cover";
    }
    if (isCoverUp()) hideCover();
    var dest = safeHttpUrl(cfg.panicUrl) || DEFAULT_URL;
    panicking = true;
    api.panicking = true;
    if (typeof api._navigate === "function") {
      api._navigate(dest);
      return dest;
    }
    try {
      window.top.location.replace(dest);
    } catch (e) {
      window.location.replace(dest);
    }
    return dest;
  }

  function handleKeydown(e) {
    if (recording) return;
    var cfg = getConfig();
    if (isCoverUp()) {
      // While covered every key is swallowed; only the panic key (no
      // modifiers) or Ctrl+Shift+H takes the cover down.
      e.preventDefault();
      if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
      if (e.repeat) return;
      var plain = !(e.ctrlKey || e.metaKey || e.altKey);
      if ((plain && matchesKey(e, cfg.panicKey)) || isRevealCombo(e)) hideCover();
      return;
    }
    if (!matchesKey(e, cfg.panicKey)) return;
    var doc = (e.currentTarget && e.currentTarget.document) || document;
    if (isUserBusy(e, doc)) return;
    e.preventDefault();
    if (typeof e.stopImmediatePropagation === "function") e.stopImmediatePropagation();
    trigger();
  }

  function attachWindow(win) {
    if (!win) return false;
    try {
      // Touching win.document throws SecurityError on cross-origin iframes.
      var doc = win.document;
      if (!doc) return false;
      if (attachedWindows) {
        if (attachedWindows.has(win)) return true;
        attachedWindows.add(win);
      }
      win.addEventListener("keydown", handleKeydown, true);
      scanDocumentIframes(doc);
      return true;
    } catch (e) {
      return false;
    }
  }

  function attachIframe(iframe) {
    if (!iframe || iframe.tagName !== "IFRAME") return;
    if (!attachedIframes || !attachedIframes.has(iframe)) {
      if (attachedIframes) attachedIframes.add(iframe);
      iframe.addEventListener("load", function () {
        try {
          attachWindow(iframe.contentWindow);
        } catch (e) {}
      });
    }
    try {
      if (iframe.contentWindow) attachWindow(iframe.contentWindow);
    } catch (e) {}
  }

  function scanDocumentIframes(doc) {
    if (!doc || !doc.querySelectorAll) return;
    try {
      var frames = doc.querySelectorAll("iframe");
      for (var i = 0; i < frames.length; i++) attachIframe(frames[i]);
    } catch (e) {}
  }

  function observeIframes(doc) {
    if (!doc || typeof MutationObserver !== "function") return;
    var root = doc.documentElement || doc.body;
    if (!root) return;
    try {
      var obs = new MutationObserver(function (mutations) {
        for (var i = 0; i < mutations.length; i++) {
          var added = mutations[i].addedNodes;
          for (var j = 0; j < added.length; j++) {
            var node = added[j];
            if (!node || node.nodeType !== 1) continue;
            if (node.tagName === "IFRAME") attachIframe(node);
            else if (node.querySelectorAll) {
              var nested = node.querySelectorAll("iframe");
              for (var k = 0; k < nested.length; k++) attachIframe(nested[k]);
            }
          }
        }
      });
      obs.observe(root, { childList: true, subtree: true });
    } catch (e) {}
  }

  var api = {
    panicking: false,
    _navigate: null,
    getConfig: getConfig,
    setConfig: setConfig,
    setRecording: function (flag) { recording = !!flag; },
    isRecording: function () { return recording; },
    isEditableElement: isEditableElement,
    isUserBusy: isUserBusy,
    matchesKey: matchesKey,
    trigger: trigger,
    coverUp: false,
    showCover: showCover,
    hideCover: hideCover,
    toggleCover: toggleCover,
    isCoverUp: isCoverUp,
    COVER_IMG_KEY: COVER_IMG_KEY,
    attachWindow: attachWindow,
    attachIframe: attachIframe
  };

  window.LunarPanic = api;
  attachWindow(window);
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      scanDocumentIframes(document);
      observeIframes(document);
    });
  } else {
    scanDocumentIframes(document);
    observeIframes(document);
  }
})();
