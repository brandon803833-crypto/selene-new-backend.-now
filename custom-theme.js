/* Lunar — custom themes (docs/custom-themes.md).
 *
 * A custom theme starts from one of the built-in themes and picks four
 * colours (background, surface, accent, text), a background from a fixed
 * gallery, and whether the starfield and particles show. No uploads and no
 * CSS: a theme is a small validated object, applied only as CSS variables
 * and two attributes. It can turn effects off, never on, so the performance
 * mode (effects off) always wins.
 *
 * Saved to the account (POST /api/auth/theme) so it follows you; guests keep
 * it in localStorage. Share code: LT1.<base>.<bg>.<surface>.<accent>.<text>.<bg-preset>.<stars><particles>
 *
 * window.LunarTheme: validate, encode, decode, contrast, get, set, applyFor,
 * starsOff, particlesOff, openEditor. app.js calls applyFor() from
 * applyAppearance() and asks starsOff()/particlesOff() before drawing.
 */
(function () {
  "use strict";
  var BASES = ["midnight", "ocean", "crimson", "matrix", "stealth"];
  var PRESETS = ["plain", "nebula", "aurora", "horizon", "vignette", "dusk"];
  var HEX = /^#[0-9a-f]{6}$/;
  var LS_KEY = "lunar:custom-theme";
  // Starting colours for each built-in theme.
  var BASE_COLORS = {
    midnight: { bg: "#020205", surface: "#0a0a10", accent: "#a5b4fc", text: "#eceef5" },
    ocean: { bg: "#03111c", surface: "#071c2b", accent: "#38bdf8", text: "#eceef5" },
    crimson: { bg: "#14050a", surface: "#1f0a11", accent: "#fb7185", text: "#eceef5" },
    matrix: { bg: "#010a05", surface: "#04140b", accent: "#34d399", text: "#e6fff2" },
    stealth: { bg: "#f4f6fa", surface: "#ffffff", accent: "#2563eb", text: "#0f172a" },
  };
  var VARS = ["--bg", "--bg2", "--panel", "--panel-solid", "--text", "--muted", "--accent", "--accent2", "--line", "--line-strong", "--chat-tint"];

  function fromBase(base) {
    var b = BASES.indexOf(base) >= 0 ? base : "midnight";
    var c = BASE_COLORS[b];
    return { base: b, bg: c.bg, surface: c.surface, accent: c.accent, text: c.text, preset: b === "stealth" ? "plain" : "nebula", stars: b !== "stealth", particles: b !== "stealth" };
  }
  /* A clean copy, or null if anything is off. */
  function validate(t) {
    if (!t || typeof t !== "object") return null;
    var out = {
      base: String(t.base || ""), bg: String(t.bg || "").toLowerCase(), surface: String(t.surface || "").toLowerCase(),
      accent: String(t.accent || "").toLowerCase(), text: String(t.text || "").toLowerCase(), preset: String(t.preset || ""),
      stars: t.stars === true, particles: t.particles === true,
    };
    if (BASES.indexOf(out.base) < 0 || PRESETS.indexOf(out.preset) < 0) return null;
    if (!HEX.test(out.bg) || !HEX.test(out.surface) || !HEX.test(out.accent) || !HEX.test(out.text)) return null;
    return out;
  }
  function encode(t) {
    var v = validate(t);
    if (!v) return "";
    return ["LT1", v.base, v.bg.slice(1), v.surface.slice(1), v.accent.slice(1), v.text.slice(1), v.preset, (v.stars ? "1" : "0") + (v.particles ? "1" : "0")].join(".");
  }
  function decode(code) {
    var p = String(code || "").trim().split(".");
    if (p.length !== 8 || p[0] !== "LT1" || !/^[01]{2}$/.test(p[7])) return null;
    return validate({ base: p[1], bg: "#" + p[2], surface: "#" + p[3], accent: "#" + p[4], text: "#" + p[5], preset: p[6], stars: p[7][0] === "1", particles: p[7][1] === "1" });
  }

  /* WCAG 2 contrast ratio of two #rrggbb colours (1 to 21). */
  function luminance(hex) {
    var n = parseInt(hex.slice(1), 16);
    var ch = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map(function (v) {
      v /= 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    });
    return 0.2126 * ch[0] + 0.7152 * ch[1] + 0.0722 * ch[2];
  }
  function contrast(a, b) {
    var la = luminance(a), lb = luminance(b);
    var hi = Math.max(la, lb), lo = Math.min(la, lb);
    return Math.round(((hi + 0.05) / (lo + 0.05)) * 100) / 100;
  }
  /* Problems to warn about (AA: 4.5:1 for text, 3:1 for the accent). */
  function contrastProblems(t) {
    var out = [];
    var r1 = contrast(t.text, t.bg), r2 = contrast(t.text, t.surface), r3 = contrast(t.accent, t.bg);
    if (r1 < 4.5) out.push("Text on the background is hard to read (" + r1 + ":1, needs 4.5:1).");
    if (r2 < 4.5) out.push("Text on panels is hard to read (" + r2 + ":1, needs 4.5:1).");
    if (r3 < 3) out.push("The accent colour is hard to see on the background (" + r3 + ":1, needs 3:1).");
    if (t.base !== "stealth" && luminance(t.bg) > 0.4) out.push("Light backgrounds look best when you start from Stealth Light.");
    return out;
  }

  function rgb(hex) { var n = parseInt(hex.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; }
  function rgba(hex, a) { var c = rgb(hex); return "rgba(" + c[0] + ", " + c[1] + ", " + c[2] + ", " + a + ")"; }
  function mix(a, b, w) {
    var x = rgb(a), y = rgb(b);
    return "#" + [0, 1, 2].map(function (i) { return ("0" + Math.round(x[i] * (1 - w) + y[i] * w).toString(16)).slice(-2); }).join("");
  }

  /* ---------- storage ---------- */
  var current = null;
  try { current = validate(JSON.parse(localStorage.getItem(LS_KEY) || "null")); } catch (e) {}
  function get() { return current; }
  function account() { return window.LunarAuth && window.LunarAuth.getAccount ? window.LunarAuth.getAccount() : null; }
  function saveToAccount(t) {
    if (!account()) return Promise.resolve(false);
    var u = window.LunarBackend ? window.LunarBackend.http("/api/auth/theme") : "/api/auth/theme";
    var creds = window.LunarBackend ? window.LunarBackend.credentials() : "same-origin";
    var headers = { "Content-Type": "application/json" };
    var tok = ""; try { tok = localStorage.getItem("lunar:auth-token") || ""; } catch (e) {}
    if (tok && window.LunarBackend && window.LunarBackend.crossOrigin) headers.Authorization = "Bearer " + tok;
    return fetch(u, { method: "POST", credentials: creds, headers: headers, body: JSON.stringify({ theme: t }) })
      .then(function (r) { return r.ok; }).catch(function () { return false; });
  }
  function set(t, opts) {
    var v = t ? validate(t) : null;
    if (t && !v) return false;
    current = v;
    try { if (v) localStorage.setItem(LS_KEY, JSON.stringify(v)); else localStorage.removeItem(LS_KEY); } catch (e) {}
    if (!(opts && opts.local)) saveToAccount(v);
    reapply();
    return true;
  }

  /* ---------- applying ---------- */
  var active = false;
  function themeSetting() {
    try { return (JSON.parse(localStorage.getItem("lunar:settings") || "{}").theme) || "midnight"; } catch (e) { return "midnight"; }
  }
  function clear(root) {
    VARS.forEach(function (v) { root.style.removeProperty(v); });
    root.removeAttribute("data-custom-theme");
    root.removeAttribute("data-bg-preset");
  }
  /* Called by app.js's applyAppearance() with the chosen theme id. */
  function applyFor(themeId) {
    var root = document.documentElement;
    active = themeId === "custom";
    if (ed) {
      ed.hidden = !active;
      if (active && !draft) fillEditor();
    }
    if (!active) { clear(root); return; }
    var t = current || fromBase("midnight");
    if (t.base === "midnight") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", t.base);
    var light = luminance(t.bg) > 0.4;
    root.style.setProperty("--bg", t.bg);
    root.style.setProperty("--bg2", mix(t.bg, t.surface, 0.5));
    root.style.setProperty("--panel", rgba(t.surface, light ? 0.92 : 0.84));
    root.style.setProperty("--panel-solid", t.surface);
    root.style.setProperty("--text", t.text);
    root.style.setProperty("--muted", mix(t.text, t.bg, 0.45));
    root.style.setProperty("--accent", t.accent);
    root.style.setProperty("--accent2", mix(t.accent, light ? "#000000" : t.bg, 0.25));
    root.style.setProperty("--line", rgba(t.accent, 0.2));
    root.style.setProperty("--line-strong", rgba(t.accent, 0.44));
    root.style.setProperty("--chat-tint", t.accent);
    root.setAttribute("data-custom-theme", light ? "light" : "dark");
    root.setAttribute("data-bg-preset", t.preset);
  }
  function reapply() {
    // Let app.js redo the whole appearance (perf flags, star loop) when it can.
    if (typeof window.LunarApplyAppearance === "function") window.LunarApplyAppearance();
    else applyFor(themeSetting());
  }
  function starsOff() { return active && !!current && !current.stars; }
  function particlesOff() { return active && !!current && !current.particles; }

  /* ---------- the editor (settings → Theme → Custom) ---------- */
  var ed = document.getElementById("ct-editor");
  var draft = null;
  function $(id) { return document.getElementById(id); }
  function fillEditor() {
    if (!ed) return;
    draft = Object.assign({}, current || fromBase("midnight"));
    fillEditorFromDraft();
  }
  function markPreset() {
    Array.prototype.forEach.call(ed.querySelectorAll("[data-ct-preset]"), function (b) {
      var on = b.getAttribute("data-ct-preset") === draft.preset;
      b.classList.toggle("active", on);
      b.setAttribute("aria-checked", on ? "true" : "false");
    });
  }
  function check() {
    // Stealth Light has no sky, so its star switches do nothing.
    $("ct-stars").disabled = $("ct-particles").disabled = draft.base === "stealth";
    var warn = $("ct-warn");
    var probs = contrastProblems(draft);
    warn.hidden = !probs.length;
    warn.textContent = probs.join(" ");
    $("ct-code").value = encode(draft);
  }
  function note(msg, good) {
    var el = $("ct-msg");
    el.textContent = msg || "";
    el.hidden = !msg;
    el.classList.toggle("ok", !!good);
  }
  function openEditor() {
    if (!ed) return;
    fillEditor();
    ed.hidden = false;
    ed.open = true;
    try { ed.scrollIntoView({ block: "nearest" }); } catch (e) {}
  }
  if (ed) {
    $("ct-base").addEventListener("change", function () {
      var b = fromBase($("ct-base").value);
      draft = Object.assign(draft, b);
      fillEditorFromDraft();
    });
    ["bg", "surface", "accent", "text"].forEach(function (k) {
      $("ct-" + k).addEventListener("input", function () { draft[k] = $("ct-" + k).value.toLowerCase(); check(); });
    });
    $("ct-stars").addEventListener("change", function () { draft.stars = $("ct-stars").checked; check(); });
    $("ct-particles").addEventListener("change", function () { draft.particles = $("ct-particles").checked; check(); });
    Array.prototype.forEach.call(ed.querySelectorAll("[data-ct-preset]"), function (b) {
      b.addEventListener("click", function () { draft.preset = b.getAttribute("data-ct-preset"); markPreset(); check(); });
    });
    $("ct-save").addEventListener("click", function () {
      if (!set(draft)) return note("Something's off with those colours.");
      note(account() ? "Saved to your account ✓" : "Saved on this device ✓ Sign in to keep it everywhere.", true);
    });
    $("ct-reset").addEventListener("click", function () { draft = fromBase(draft.base); fillEditorFromDraft(); });
    $("ct-copy").addEventListener("click", function () {
      var code = encode(draft);
      try { navigator.clipboard.writeText(code).then(function () { note("Code copied ✓", true); }, function () { $("ct-code").select(); note("Copy the code above."); }); }
      catch (e) { $("ct-code").select(); note("Copy the code above."); }
    });
    $("ct-import").addEventListener("click", function () {
      var t = decode($("ct-code").value);
      if (!t) return note("That isn't a Lunar theme code (it starts with LT1.).");
      draft = t;
      fillEditorFromDraft();
      note("Loaded — press Save to use it.", true);
    });
  }
  function fillEditorFromDraft() {
    $("ct-base").value = draft.base;
    ["bg", "surface", "accent", "text"].forEach(function (k) { $("ct-" + k).value = draft[k]; });
    $("ct-stars").checked = draft.stars;
    $("ct-particles").checked = draft.particles;
    markPreset();
    check();
  }

  /* Signed in: the account's theme wins and is kept locally too. */
  function onAccount(e) {
    var acc = e && e.detail && e.detail.account;
    if (!acc) return;
    var t = validate(acc.theme);
    if (t && encode(t) !== encode(current)) { set(t, { local: true }); draft = null; if (ed && !ed.hidden) fillEditor(); }
    else if (!acc.theme && current) saveToAccount(current); // first sign-in: keep what you made as a guest
  }
  window.addEventListener("lunar:auth", onAccount);    // signed in just now
  window.addEventListener("lunar:account", onAccount); // already signed in on page load

  window.LunarTheme = {
    validate: validate, encode: encode, decode: decode, contrast: contrast, contrastProblems: contrastProblems,
    fromBase: fromBase, get: get, set: set, applyFor: applyFor, starsOff: starsOff, particlesOff: particlesOff,
    openEditor: openEditor, BASES: BASES, PRESETS: PRESETS,
  };
})();
