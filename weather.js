/* Lunar — weather: optional rain or snow over the night sky.
 *
 * One full-screen <canvas id="weather"> (pointer-events: none) just above the
 * starfield and behind the page content. It exists only while weather is on;
 * turning it off removes the canvas and stops the loop.
 *
 * Settings (in lunar:settings, like every other setting):
 *   weather          "off" | "rain" | "snow"      (default: WEATHER_DEFAULT)
 *   weatherIntensity 0 light | 1 medium | 2 heavy  (default 1)
 *   weatherChosen    true once the visitor picked a weather themselves
 *
 * Cheap on school Chromebooks:
 *   - at most ~30 fps, devicePixelRatio at most 1.5 (1 on Ultra Light / 30fps cap)
 *   - the number of drops follows the screen area, with a hard cap
 *   - all drops of one shade are drawn as one path (a handful of draw calls)
 *   - stops while the tab is hidden, while a proxied site or a game is open,
 *     and while anything is full-screen
 *   - prefers-reduced-motion: off unless the visitor turned it on themselves
 *   - Stealth theme: always off (it's meant to look like a plain docs page);
 *     light custom themes get darker drops so they still show
 *
 * Cursor (two settings, both in lunar:settings):
 *   cursor          the pointer style, CSS only (cursor: url() SVGs, crisp at
 *                   any zoom, no lag):
 *     moonlight     a pale moonlight arrow plus a matching hand on links and
 *                   buttons (CURSOR_DEFAULT: everyone gets it until they pick)
 *     crescent      a crescent-moon arrow, same hand
 *     off           the normal system cursor
 *   cursorSparkles  true/false (default false): a short fading trail of small
 *                   sparkles drawn on the shared canvas, on top of any style
 *   cursorChosen / cursorSparklesChosen  true once the visitor picked them
 * Text fields keep the I-beam; disabled, dragging and busy cursors stay as the
 * page sets them. Old saved values: "trail" → moonlight + sparkles, "glow" →
 * moonlight, "moon" → crescent; an explicit "off" stays off.
 * Never on touch-only devices, off in Stealth, off while a proxied site or a
 * game is open (normal cursor, no canvas). Sparkles: off under reduced motion
 * unless the visitor turned them on; at most TRAIL_MAX of them; the loop runs
 * only while the pointer moves and the sparkles fade, then sleeps. With rain
 * on and a custom cursor or sparkles, drops splash off the pointer.
 *
 * window.LunarWeather: sync(), set(mode, intensity), setCursor(style),
 *   setSparkles(on), state().
 * app.js calls sync() from applyAppearance() (theme or performance changed).
 */
(function () {
  "use strict";

  /* The weather a visitor gets before choosing one. The owner may flip this
   * to "rain" or "snow" later; reduced-motion visitors still stay off. */
  var WEATHER_DEFAULT = "off";
  var WEATHER_INTENSITY_DEFAULT = 1;
  /* The cursor style a visitor gets before choosing one ("moonlight",
   * "crescent" or "off"). Sparkles are a separate toggle, off by default. */
  var CURSOR_DEFAULT = "moonlight";
  var CURSOR_STYLES = ["moonlight", "crescent", "off"];
  var SPARKLES_DEFAULT = false;
  // Saved values from before the style/sparkles split.
  var CURSOR_OLD = { trail: ["moonlight", true], glow: ["moonlight", false], moon: ["crescent", false] };

  var MODES = ["off", "rain", "snow"];
  var KEY = "lunar:settings";
  var FRAME_MS = 1000 / 30;
  var MAX_DPR = 1.5;
  // Drops by intensity on a 1280×720 screen (fewer on smaller screens, never
  // more on bigger ones). Smoothness beats drop count.
  var REF_AREA = 1280 * 720;
  var RAIN_MAX = [60, 120, 200];
  var SNOW_MAX = [45, 85, 140];
  var SPLASH_MAX = 24;
  /* Frame budget. The average cost of a frame (drawing only) is checked every
   * CHECK_FRAMES frames: over budget once → half the drops; still over → the
   * weather turns itself off and says so. window.LUNAR_WEATHER_BUDGET_MS
   * overrides the budget (tests). localStorage "lunar:debug-weather" = "1"
   * logs the cost to the console every check. */
  var BUDGET_MS = 2;
  var WARMUP_FRAMES = 15, CHECK_FRAMES = 45;

  var reducedMq = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : null;
  var canvas = null, ctx = null;
  var W = 0, H = 0, DPR = 1;
  var drops = [], splashes = [];
  var builtFor = "";        // mode|intensity|W|H the drops were made for
  var rafId = 0, lastT = 0, lastDraw = 0;
  var tint = "dark";        // "dark" theme (light drops) or "light" theme (dark drops)
  var throttle = 0;         // 0 full, 1 half the drops (2 = turned off, see checkCost)
  var costSum = 0, costN = 0, framesSeen = 0, lastAvg = 0, checks = 0;
  var finePointerMq = window.matchMedia ? window.matchMedia("(any-hover: hover) and (any-pointer: fine)") : null;
  var ptr = { x: 0, y: 0, on: false, moved: 0 };
  var trail = [];
  var cursorMode = "off";   // the cursor style showing now
  var sparklesOn = false;   // sparkles showing now

  /* ---------- settings ---------- */
  function readSaved() {
    try { return JSON.parse(localStorage.getItem(KEY) || "{}") || {}; } catch (e) { return {}; }
  }
  function getSetting(k) {
    var S = window.LunarSettings;
    if (S && typeof S.get === "function") return S.get(k);
    return readSaved()[k];
  }
  function saveSettings(patch) {
    var S = window.LunarSettings;
    if (S && typeof S.set === "function") { S.set(patch); return; }
    // No app.js on this page: merge into the saved object ourselves.
    var cur = readSaved();
    for (var k in patch) cur[k] = patch[k];
    try { localStorage.setItem(KEY, JSON.stringify(cur)); } catch (e) {}
  }
  function savedMode() {
    var m = getSetting("weather");
    return MODES.indexOf(m) >= 0 ? m : WEATHER_DEFAULT;
  }
  function savedIntensity() {
    var i = Number(getSetting("weatherIntensity"));
    return i === 0 || i === 1 || i === 2 ? i : WEATHER_INTENSITY_DEFAULT;
  }
  function theme() {
    // The chosen theme, not data-theme: a custom theme built from Stealth sets
    // data-theme="stealth" too, and gets darker drops instead of none.
    return getSetting("theme") || "midnight";
  }

  /* What should be showing right now (ignoring pauses). */
  function effectiveMode() {
    var m = savedMode();
    if (m === "off") return "off";
    if (theme() === "stealth") return "off";
    if (reducedMq && reducedMq.matches && !getSetting("weatherChosen")) return "off";
    return m;
  }

  /* Old single "cursor" choice → style + sparkles, saved once. */
  function migrateCursor() {
    var c = getSetting("cursor");
    if (!CURSOR_OLD.hasOwnProperty(c)) return;
    var m = CURSOR_OLD[c], chosen = !!getSetting("cursorChosen");
    var patch = { cursor: m[0] };
    if (m[1]) { patch.cursorSparkles = true; patch.cursorSparklesChosen = chosen; }
    saveSettings(patch);
  }
  function savedCursor() {
    var c = getSetting("cursor");
    if (CURSOR_OLD.hasOwnProperty(c)) c = CURSOR_OLD[c][0];
    if (CURSOR_STYLES.indexOf(c) < 0) return CURSOR_DEFAULT;
    // "off" that nobody picked here (an old default) gets the new default.
    if (c === "off" && !getSetting("cursorChosen")) return CURSOR_DEFAULT;
    return c;
  }
  function savedSparkles() {
    var v = getSetting("cursorSparkles");
    if (v == null && getSetting("cursor") === "trail") return true;
    return v == null ? SPARKLES_DEFAULT : !!v;
  }
  function cursorAllowed() {
    if (finePointerMq && !finePointerMq.matches) return false;   // touch-only device
    return theme() !== "stealth";
  }
  function effectiveCursor() {
    var c = savedCursor();
    return c !== "off" && cursorAllowed() ? c : "off";
  }
  function effectiveSparkles() {
    if (!savedSparkles() || !cursorAllowed()) return false;
    if (reducedMq && reducedMq.matches && !getSetting("cursorSparklesChosen")) return false;
    return true;
  }
  function cursorDraws() { return sparklesOn; }

  /* ---------- pauses ---------- */
  function covered() {
    var ids = ["viewer", "game-viewer"];
    for (var i = 0; i < ids.length; i++) {
      var el = document.getElementById(ids[i]);
      if (el && !el.hidden) return true;
    }
    return !!(document.fullscreenElement || document.webkitFullscreenElement);
  }
  function paused() { return document.hidden || covered(); }

  /* ---------- canvas ---------- */
  function lowPower() {
    var p = document.documentElement.getAttribute("data-perf");
    return p === "ultra";
  }
  function makeCanvas() {
    if (canvas) return;
    canvas = document.createElement("canvas");
    canvas.id = "weather";
    canvas.setAttribute("aria-hidden", "true");
    // Above the starfield (z-index 0, earlier in the page), behind the content.
    canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;";
    var stars = document.getElementById("stars");
    if (stars && stars.parentNode) stars.parentNode.insertBefore(canvas, stars.nextSibling);
    else document.body.insertBefore(canvas, document.body.firstChild);
    ctx = canvas.getContext("2d");
    builtFor = "";
  }
  function removeCanvas() {
    stop();
    if (canvas && canvas.parentNode) canvas.parentNode.removeChild(canvas);
    canvas = null; ctx = null; drops = []; splashes = []; builtFor = "";
  }
  function targetDpr() { return lowPower() ? 1 : Math.min(window.devicePixelRatio || 1, MAX_DPR); }
  function sizeCanvas() {
    DPR = targetDpr();
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }
  function lightBackground() {
    // Built-in themes are dark (Stealth has no weather); custom-theme.js marks
    // a light custom theme with data-custom-theme="light".
    return document.documentElement.getAttribute("data-custom-theme") === "light";
  }

  /* ---------- drops ---------- */
  function count(mode, intensity) {
    var cap = (mode === "rain" ? RAIN_MAX : SNOW_MAX)[intensity];
    var n = Math.round(cap * Math.min(1, (W * H) / REF_AREA));
    if (lowPower()) n = Math.round(n * 0.6);
    if (throttle >= 1) n = Math.round(n / 2);
    return Math.max(10, n);
  }
  function newRain(d, anywhere) {
    var depth = Math.random();                    // 0 far … 1 near
    d.z = depth < 0.45 ? 0 : depth < 0.82 ? 1 : 2;  // shade bucket
    d.len = 9 + depth * 14 + Math.random() * 4;
    d.v = 0.85 + depth * 0.75 + Math.random() * 0.2;  // px per ms
    d.x = Math.random() * (W + 120) - 60;
    d.y = anywhere ? Math.random() * H : -d.len - Math.random() * 80;
    return d;
  }
  function newFlake(d, anywhere) {
    var depth = Math.random();
    d.z = depth < 0.45 ? 0 : depth < 0.82 ? 1 : 2;
    d.r = 0.8 + depth * 1.9;
    d.v = 0.018 + depth * 0.038 + Math.random() * 0.01;
    d.sway = 0.3 + Math.random() * 0.9;
    d.ph = Math.random() * 6.283;
    d.x = Math.random() * W;
    d.y = anywhere ? Math.random() * H : -d.r - Math.random() * 40;
    return d;
  }
  function build(mode, intensity) {
    var key = mode + "|" + intensity + "|" + W + "|" + H + "|" + (lowPower() ? 1 : 0) + "|" + throttle;
    if (key === builtFor) return;
    builtFor = key;
    var n = count(mode, intensity);
    drops = [];
    splashes = [];
    for (var i = 0; i < n; i++) drops.push(mode === "rain" ? newRain({}, true) : newFlake({}, true));
  }

  // Wind: rain falls slightly to the right; x moves SLANT px per px fallen.
  var SLANT = 0.22;
  // One colour and one stroke for all the rain: depth shows as length and speed.
  var RAIN_COLOR = { dark: "rgba(200,216,255,0.30)", light: "rgba(51,65,85,0.24)" };
  var SNOW_COLOR = { dark: "rgba(236,240,255,0.62)", light: "rgba(100,116,139,0.5)" };
  var SPLASH_COLOR = { dark: "rgba(206,222,255,0.9)", light: "rgba(51,65,85,0.8)" };
  var SPLASH_LIFE = 260;
  var splashSprite = null, splashTint = "";
  /* A splash drawn once: a small upturned arc with two droplets. */
  function sprite() {
    if (splashSprite && splashTint === tint) return splashSprite;
    var c = document.createElement("canvas");
    c.width = 20; c.height = 8;
    var x = c.getContext("2d");
    x.strokeStyle = x.fillStyle = SPLASH_COLOR[tint];
    x.lineWidth = 1;
    x.beginPath(); x.ellipse(10, 7, 8, 3, 0, Math.PI, 0); x.stroke();
    x.fillRect(3, 1, 1, 1); x.fillRect(16, 2, 1, 1);
    splashSprite = c; splashTint = tint;
    return c;
  }

  var UMBRELLA_R = 46, UMBRELLA_R2 = UMBRELLA_R * UMBRELLA_R;
  function drawRain(dt) {
    var umbrella = (cursorMode !== "off" || sparklesOn) && ptr.on;
    ctx.beginPath();
    for (var i = 0; i < drops.length; i++) {
      var d = drops[i];
      var fall = d.v * dt;
      d.y += fall;
      d.x += fall * SLANT;
      if (umbrella) {
        // Drops reaching the top half of a circle round the pointer splash off it.
        var ux = d.x - ptr.x, uy = d.y - ptr.y;
        if (uy < 0 && uy > -UMBRELLA_R && ux > -UMBRELLA_R && ux < UMBRELLA_R && ux * ux + uy * uy < UMBRELLA_R2) {
          if (d.z > 0 && splashes.length < SPLASH_MAX) splashes.push({ x: d.x, y: d.y, t: 0 });
          newRain(d, false);
          continue;
        }
      }
      if (d.y - d.len > H) {
        // The nearest drops leave a tiny splash where they land.
        if (d.z === 2 && splashes.length < SPLASH_MAX) splashes.push({ x: d.x - (d.y - H) * SLANT, y: H - 2, t: 0 });
        newRain(d, false);
        continue;
      }
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - d.len * SLANT, d.y - d.len);
    }
    ctx.strokeStyle = RAIN_COLOR[tint];
    ctx.lineWidth = 1;
    ctx.stroke();
    if (splashes.length) {
      var img = sprite();
      for (var s = splashes.length - 1; s >= 0; s--) {
        var sp = splashes[s];
        sp.t += dt;
        if (sp.t > SPLASH_LIFE) { splashes.splice(s, 1); continue; }
        var k = sp.t / SPLASH_LIFE;
        ctx.globalAlpha = 0.45 * (1 - k);
        var w = 8 + k * 12;
        ctx.drawImage(img, sp.x - w / 2, sp.y - w * 0.4, w, w * 0.4);
      }
      ctx.globalAlpha = 1;
    }
  }
  function drawSnow(dt, t) {
    ctx.beginPath();
    for (var i = 0; i < drops.length; i++) {
      var d = drops[i];
      d.y += d.v * dt;
      d.x += Math.sin(t * 0.0008 + d.ph) * d.sway * dt * 0.02 + dt * 0.006;
      if (d.y - d.r > H) { newFlake(d, false); continue; }
      if (d.x > W + 4) d.x = -4; else if (d.x < -4) d.x = W + 4;
      // Small squares look like round flakes at this size and cost far less than arcs.
      var r2 = d.r * 2;
      ctx.rect(d.x - d.r, d.y - d.r, r2, r2);
    }
    ctx.fillStyle = SNOW_COLOR[tint];
    ctx.fill();
  }

  /* Average cost of the last CHECK_FRAMES frames; slow → fewer drops → off. */
  function checkCost(ms) {
    if (++framesSeen <= WARMUP_FRAMES) return;
    costSum += ms; costN++;
    if (costN < CHECK_FRAMES) return;
    lastAvg = costSum / costN;
    checks++;
    costSum = 0; costN = 0;
    var budget = Number(window.LUNAR_WEATHER_BUDGET_MS) || BUDGET_MS;
    var debug = false;
    try { debug = localStorage.getItem("lunar:debug-weather") === "1"; } catch (e) {}
    if (debug && window.console) console.log("[weather] " + currentMode + " · " + drops.length + " drops · " + lastAvg.toFixed(3) + " ms/frame (budget " + budget + " ms)");
    if (lastAvg <= budget) return;
    if (throttle === 0) {
      throttle = 1;
      builtFor = "";
      build(currentMode, savedIntensity());
      framesSeen = 0;
    } else {
      throttle = 0;
      var was = currentMode;
      saveSettings({ weather: "off", weatherAutoOff: was });
      if (window.LunarToast) window.LunarToast((was === "snow" ? "Snow" : "Rain") + " turned off: it was slowing this device down. You can turn it back on in Settings.");
      sync();
    }
  }

  /* ---------- sparkles ---------- */
  var SPARK = { dark: "rgba(226,232,255,", light: "rgba(37,99,235," };
  var TRAIL_LIFE = 480, TRAIL_MAX = 22;
  function drawSparkles(dt) {
    for (var i = trail.length - 1; i >= 0; i--) {
      var p = trail[i];
      p.t += dt;
      if (p.t >= TRAIL_LIFE) { trail.splice(i, 1); continue; }
      var a = 1 - p.t / TRAIL_LIFE, r = 0.6 + a * 1.9;
      ctx.fillStyle = SPARK[tint] + (0.75 * a).toFixed(3) + ")";
      // a tiny four-point sparkle
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - r * 2); ctx.lineTo(p.x + r * 0.5, p.y - r * 0.5);
      ctx.lineTo(p.x + r * 2, p.y); ctx.lineTo(p.x + r * 0.5, p.y + r * 0.5);
      ctx.lineTo(p.x, p.y + r * 2); ctx.lineTo(p.x - r * 0.5, p.y + r * 0.5);
      ctx.lineTo(p.x - r * 2, p.y); ctx.lineTo(p.x - r * 0.5, p.y - r * 0.5);
      ctx.fill();
    }
  }
  // Without weather the loop only runs while sparkles are fading.
  function cursorBusy() { return sparklesOn && trail.length > 0; }

  var currentMode = "off";
  function frame(t) {
    rafId = 0;
    if (!canvas || paused()) { lastT = 0; return; }
    var weatherOn = currentMode !== "off";
    if (lastDraw && t - lastDraw < FRAME_MS - 2) { rafId = requestAnimationFrame(frame); return; } // ~30 fps cap
    var dt = lastT ? Math.min(t - lastT, 100) : FRAME_MS;
    lastT = t; lastDraw = t;
    var t0 = performance.now();
    ctx.clearRect(0, 0, W, H);
    if (currentMode === "rain") drawRain(dt); else if (currentMode === "snow") drawSnow(dt, t);
    if (sparklesOn && trail.length) drawSparkles(dt);
    if (weatherOn) checkCost(performance.now() - t0);
    if (!canvas) return;   // checkCost turned the weather off
    if (weatherOn || cursorBusy()) rafId = requestAnimationFrame(frame);
    else lastT = 0;   // idle: the last frame stays on the canvas
  }
  function start() {
    if (rafId || !canvas || paused()) return;
    lastT = 0; lastDraw = 0;
    framesSeen = 0; costSum = 0; costN = 0;
    rafId = requestAnimationFrame(frame);
  }
  function stop() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0; lastT = 0;
  }

  /* Bring the canvas in line with the settings, theme and pauses. */
  function sync() {
    var mode = effectiveMode();
    cursorMode = effectiveCursor();
    sparklesOn = effectiveSparkles() && !covered();
    syncCursorStyle();
    if (!cursorDraws()) trail = [];
    if (mode === "off" && !cursorDraws()) { currentMode = "off"; removeCanvas(); syncUI(); return; }
    makeCanvas();
    currentMode = mode;
    tint = lightBackground() ? "light" : "dark";
    if (!canvas.width || W !== window.innerWidth || H !== window.innerHeight || DPR !== targetDpr()) sizeCanvas();
    if (mode !== "off") build(mode, savedIntensity());
    else { drops = []; splashes = []; builtFor = ""; }
    if (paused()) { stop(); ctx.clearRect(0, 0, W, H); }
    else if (mode !== "off") start();
    else { stop(); ctx.clearRect(0, 0, W, H); if (cursorBusy()) start(); }
    syncUI();
  }

  /* ---------- cursor styles (CSS only) ----------
   * SVG data URIs: no request, so no flash of the system cursor on first hover.
   * Each is given as image-set() with a 2x copy (the same SVG at twice the
   * size) so HiDPI screens get it sharp, after a plain url() fallback for
   * browsers without image-set(). Hotspots are in CSS px of the 1x image. */
  var C_FILL = "<defs><linearGradient id='g' x1='0' y1='0' x2='0.35' y2='1'>" +
    "<stop offset='0' stop-color='#f4f6ff'/><stop offset='0.5' stop-color='#e0e6ff'/><stop offset='1' stop-color='#8b9cf7'/></linearGradient></defs>";
  var C_LINE = "stroke='#0b0f24' stroke-width='1.25' stroke-linejoin='round' stroke-linecap='round'";
  var CURSOR_ART = {
    // A slim arrow, tip at (3,2), with a moonlit gradient and a dark rim so it
    // reads on light pages too; a small glint near the tip.
    moonlight: { hot: [3, 2], body: C_FILL +
      "<path d='M3 2.2V19.3L7.4 15.3L10.3 21.7L13.1 20.5L10.3 14.2H16.4Z' fill='url(#g)' " + C_LINE + "/>" +
      "<path d='M4.6 6V15.6' stroke='#fff' stroke-opacity='0.75' stroke-width='0.9' stroke-linecap='round'/>" },
    // A crescent moon whose sharp horn is the tip.
    crescent: { hot: [3, 2], body: C_FILL +
      "<path d='M3 2.2C5.2 11 11.6 16.6 21 16.4C17.2 21.6 8.6 22.4 4.6 15.6C2.6 12 2.3 6.8 3 2.2Z' fill='url(#g)' " + C_LINE + "/>" },
    // The hand for links and buttons: index finger up, fingertip is the hotspot.
    hand: { hot: [10, 2], body: C_FILL +
      "<path d='M8.5 12.4V3.6A1.5 1.5 0 0 1 11.5 3.6V9.7A1.45 1.45 0 0 1 14.4 9.9V10.6A1.45 1.45 0 0 1 17.3 10.9V11.6A1.4 1.4 0 0 1 20.1 12V15.8C20.1 19.4 17.7 22 14.2 22H12.8C10.9 22 9.5 21.2 8.3 19.6L4.4 14.9A1.5 1.5 0 0 1 6.6 12.9L8.5 14.8Z' fill='url(#g)' " + C_LINE + "/>" +
      "<path d='M11.5 9.7V13.2M14.4 10.6V13.4M17.3 11.6V13.6' stroke='#0b0f24' stroke-opacity='0.55' stroke-width='1' stroke-linecap='round'/>" }
  };
  function svgUri(art, px) {
    var svg = "<svg xmlns='http://www.w3.org/2000/svg' width='" + px + "' height='" + px + "' viewBox='0 0 24 24'>" + art.body + "</svg>";
    return "url(\"data:image/svg+xml," + svg.replace(/#/g, "%23").replace(/"/g, "'") + "\")";
  }
  function cursorDecl(name, fallback) {
    var art = CURSOR_ART[name], hot = art.hot[0] + " " + art.hot[1];
    return "cursor: " + svgUri(art, 24) + " " + hot + ", " + fallback + "; " +
      "cursor: image-set(" + svgUri(art, 24) + " 1x, " + svgUri(art, 48) + " 2x) " + hot + ", " + fallback + ";";
  }
  // Clickable things: semantic elements plus Selene's own clickable classes.
  var CLICKABLE = "a[href], button, summary, select, label[for], [role='button'], [role='tab'], [role='link'], " +
    "[role='menuitem'], [role='option'], [role='switch'], [onclick], input[type='checkbox'], input[type='radio'], " +
    "input[type='range'], input[type='color'], input[type='submit'], input[type='button'], input[type='reset'], input[type='file'], " +
    "[class*='-btn'], .browser-tab, .game-tile, .home-game-card, .lib-row, .lib-tab, .acct-tab, .suggest-item, .chat-ctx-item, " +
    ".chat-mention-item, .tb-pill, .movie-proxy, .games-sort, .addr-star, .game-fav, .game-del, .app-del, #toast.show";
  var cursorStyleEl = null;
  function cursorCss() {
    var css = "";
    ["moonlight", "crescent"].forEach(function (name) {
      var root = ":root[data-cursor='" + name + "']";
      css += root + ", " + root + " body { " + cursorDecl(name, "auto") + " }\n";
      // Beats the page's own class rules for "pointer"; disabled, dragging and
      // busy elements keep what the page gives them.
      css += root + " :is(" + CLICKABLE + "):not(:disabled):not([aria-disabled='true']):not(.dragging) { " + cursorDecl("hand", "pointer") + " }\n";
    });
    // Zero specificity: text fields keep the I-beam, and any cursor the page
    // sets on them itself still wins.
    css += ":where(:root[data-cursor]) :where(input:not([type='checkbox']):not([type='radio']):not([type='range']):not([type='color']):not([type='submit']):not([type='button']):not([type='reset']):not([type='file']), textarea, [contenteditable]) { cursor: auto; }\n";
    return css;
  }
  function syncCursorStyle() {
    var name = covered() ? "off" : cursorMode;
    var root = document.documentElement;
    if (name !== "off") {
      if (!cursorStyleEl) {
        cursorStyleEl = document.createElement("style");
        cursorStyleEl.id = "cursor-style";
        cursorStyleEl.textContent = cursorCss();
        document.head.appendChild(cursorStyleEl);
      }
      if (root.getAttribute("data-cursor") !== name) root.setAttribute("data-cursor", name);
    } else if (root.hasAttribute("data-cursor")) {
      root.removeAttribute("data-cursor");
    }
  }

  function setCursor(style) {
    if (CURSOR_OLD.hasOwnProperty(style)) style = CURSOR_OLD[style][0];
    saveSettings({ cursor: CURSOR_STYLES.indexOf(style) >= 0 ? style : "off", cursorChosen: true });
    sync();
  }
  function setSparkles(on) {
    saveSettings({ cursorSparkles: !!on, cursorSparklesChosen: true });
    sync();
  }

  function set(mode, intensity) {
    var patch = {};
    if (mode != null) { patch.weather = MODES.indexOf(mode) >= 0 ? mode : "off"; patch.weatherChosen = true; patch.weatherAutoOff = ""; throttle = 0; }
    if (intensity != null) { var i = Number(intensity); patch.weatherIntensity = i === 0 || i === 2 ? i : 1; }
    saveSettings(patch);
    sync();
  }

  /* ---------- Settings panel ---------- */
  var sel = null, range = null, rangeLabel = null, rangeField = null, note = null, cursorSel = null, sparkBox = null;
  var LEVELS = ["Light", "Medium", "Heavy"];
  function syncUI() {
    if (cursorSel) cursorSel.value = savedCursor();
    if (sparkBox) sparkBox.checked = savedSparkles();
    if (!sel) return;
    var m = savedMode();
    sel.value = m;
    range.value = String(savedIntensity());
    if (rangeLabel) rangeLabel.textContent = LEVELS[savedIntensity()];
    if (rangeField) rangeField.hidden = m === "off";
    if (note) {
      var why = "";
      if ((m !== "off" || savedCursor() !== "off" || savedSparkles()) && theme() === "stealth") why = "Weather and cursor effects are hidden while the Stealth theme is on.";
      else if (m === "off" && getSetting("weatherAutoOff")) why = "Weather turned itself off because it was slowing this device down.";
      note.textContent = why;
      note.hidden = !why;
    }
  }
  function wireUI() {
    sel = document.getElementById("set-weather");
    range = document.getElementById("set-weather-intensity");
    rangeLabel = document.getElementById("weather-intensity-label");
    rangeField = document.getElementById("weather-intensity-field");
    note = document.getElementById("weather-note");
    cursorSel = document.getElementById("set-cursor");
    sparkBox = document.getElementById("set-cursor-sparkles");
    if (cursorSel) cursorSel.addEventListener("change", function () { setCursor(cursorSel.value); });
    if (sparkBox) sparkBox.addEventListener("change", function () { setSparkles(sparkBox.checked); });
    if (!sel || !range) { sel = null; return; }
    sel.addEventListener("change", function () { set(sel.value, null); });
    range.addEventListener("input", function () { set(null, range.value); });
  }

  /* ---------- events ---------- */
  window.addEventListener("pointermove", function (e) {
    if (e.pointerType === "touch") return;
    var now = performance.now();
    ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; ptr.moved = now;
    if (sparklesOn && !paused()) {
      var last = trail[trail.length - 1];
      if (!last || Math.abs(last.x - ptr.x) + Math.abs(last.y - ptr.y) > 7) {
        trail.push({ x: ptr.x + (Math.random() - 0.5) * 6, y: ptr.y + (Math.random() - 0.5) * 6, t: 0 });
        if (trail.length > TRAIL_MAX) trail.shift();
      }
    }
    if (sparklesOn && trail.length && canvas && !rafId) start();
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", function () { ptr.on = false; }, { passive: true });
  document.addEventListener("visibilitychange", sync);
  document.addEventListener("fullscreenchange", sync);
  document.addEventListener("webkitfullscreenchange", sync);
  var resizeTimer = 0;
  window.addEventListener("resize", function () {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(function () { if (canvas) { sizeCanvas(); builtFor = ""; sync(); } }, 150);
  });
  [reducedMq, finePointerMq].forEach(function (mq) {
    if (!mq) return;
    var onMq = function () { sync(); };
    if (mq.addEventListener) mq.addEventListener("change", onMq);
    else if (mq.addListener) mq.addListener(onMq);
  });
  // Theme changes (data-theme) and the viewers opening or closing.
  if (window.MutationObserver) {
    var mo = new MutationObserver(function () { sync(); });
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-perf", "data-custom-theme"] });
    ["viewer", "game-viewer"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) mo.observe(el, { attributes: true, attributeFilter: ["hidden"] });
    });
  }
  // Another tab changed the settings.
  window.addEventListener("storage", function (e) { if (e.key === KEY) sync(); });

  window.LunarWeather = {
    sync: sync,
    set: set,
    setCursor: setCursor,
    setSparkles: setSparkles,
    DEFAULT: WEATHER_DEFAULT,
    CURSOR_DEFAULT: CURSOR_DEFAULT,
    state: function () {
      return {
        mode: savedMode(), intensity: savedIntensity(), showing: currentMode,
        running: !!rafId, canvas: !!canvas, drops: drops.length, tint: tint,
        dpr: DPR, cursor: savedCursor(), cursorShowing: cursorMode, sparkles: savedSparkles(),
        sparklesShowing: sparklesOn, trail: trail.length,
        throttle: throttle, frameMs: lastAvg, checks: checks
      };
    }
  };

  function boot() { migrateCursor(); wireUI(); sync(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", boot);
  else boot();
})();
