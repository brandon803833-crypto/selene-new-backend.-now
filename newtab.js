/* Selene — the proxy viewer's new tab page.
 *
 * A tab with no address shows this page over its (blank) frame: a night sky
 * with tonight's real moon phase, classical reliefs of Selene, a clock, a
 * search box and quick links to the visitor's bookmarks and recent sites.
 *
 * Everything opens inside Selene: the search box, the tiles and the art
 * credits all go through app.js's launch() into the current tab. Nothing is
 * fetched from anywhere else; the moon phase is worked out here, and the
 * images (public/assets/img/newtab/, sources and licences in CREDITS.md
 * there) are CSS backgrounds, so they only download once a new tab shows.
 *
 * app.js calls SeleneNewTab.sync(show, api) whenever the tabs change.
 * Exposes window.SeleneNewTab.
 */
(function () {
  "use strict";

  var SYNODIC = 29.530588853; // days from one new moon to the next
  var NEW_MOON_REF = Date.UTC(2000, 0, 6, 18, 14); // a known new moon

  /* Where the moon is in its cycle: 0 = new, 0.5 = full. */
  function moonAge(date) {
    var days = ((date || new Date()).getTime() - NEW_MOON_REF) / 86400000;
    var p = (days / SYNODIC) % 1;
    return p < 0 ? p + 1 : p;
  }
  /* The named phases (new, quarters, full) last about a day either side. */
  function phaseName(p) {
    var d = p * SYNODIC, q = SYNODIC / 4;
    if (d < 1 || d > SYNODIC - 1) return "New moon";
    if (Math.abs(d - q) < 1) return "First quarter";
    if (Math.abs(d - 2 * q) < 1) return "Full moon";
    if (Math.abs(d - 3 * q) < 1) return "Last quarter";
    return d < q ? "Waxing crescent" : d < 2 * q ? "Waxing gibbous" : d < 3 * q ? "Waning gibbous" : "Waning crescent";
  }
  /* The moon's dark part as an SVG path, on a disc of radius r at (r, r).
   * As seen from the northern hemisphere: lit from the right while waxing. */
  function shadowPath(p, r) {
    var rx = Math.abs(Math.cos(p * 2 * Math.PI)) * r;
    var top = r + "," + 0, bottom = r + "," + (2 * r);
    if (p < 0.5) {
      // dark on the left; past the first quarter the terminator bulges left
      return "M" + top + "A" + r + "," + r + " 0 0 0 " + bottom + "A" + rx.toFixed(2) + "," + r + " 0 0 " + (p < 0.25 ? 0 : 1) + " " + top + "Z";
    }
    return "M" + top + "A" + r + "," + r + " 0 0 1 " + bottom + "A" + rx.toFixed(2) + "," + r + " 0 0 " + (p < 0.75 ? 0 : 1) + " " + top + "Z";
  }

  /* The art, picked at random for each new tab. Sources: CREDITS.md. */
  var MEDALLIONS = [
    { cls: "nt-art-clipeus", title: "Selene with her crescent and torch — Roman sarcophagus relief, Museo Nazionale Romano (public domain)", src: "https://commons.wikimedia.org/wiki/File:Clipeus_Selene_Terme.jpg" },
    { cls: "nt-art-terracotta", title: "Selene — terracotta relief, Musée du Louvre (CC0)", src: "https://commons.wikimedia.org/wiki/File:S%C3%A9l%C3%A9n%C3%A9_-_Mus%C3%A9e_du_Louvre_AGER_NIII_198_;_MI_11.jpg" }
  ];
  var FRIEZE = { title: "Selene steps down from her chariot — Roman sarcophagus, mid-2nd century CE, The Met (CC0)", src: "https://www.metmuseum.org/art/collection/search/251474" };
  var MOON = { title: "The Moon — NASA Scientific Visualization Studio (public domain)", src: "https://svs.gsfc.nasa.gov/5187" };

  var root = null, api = null, shown = false, clockTimer = 0, starsDrawn = "";
  var els = {};

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function brandName() {
    var b = window.LUNAR_BRAND;
    return (b && b.name) || "Selene";
  }

  function build(mount) {
    root = el("section", "nt");
    root.id = "newtab";
    root.setAttribute("aria-label", "New tab");
    root.hidden = true;

    var sky = el("div", "nt-sky");
    els.stars = el("canvas", "nt-stars");
    els.stars.setAttribute("aria-hidden", "true");
    els.twinkle = el("div", "nt-twinkle");
    els.twinkle.setAttribute("aria-hidden", "true");
    sky.appendChild(els.stars);
    sky.appendChild(els.twinkle);

    els.medallion = el("div", "nt-art nt-medallion");
    els.medallion.setAttribute("role", "img");
    els.frieze = el("div", "nt-art nt-frieze");
    els.frieze.setAttribute("role", "img");
    els.frieze.setAttribute("aria-label", FRIEZE.title);
    els.frieze.title = FRIEZE.title;

    var moonBox = el("div", "nt-moon");
    moonBox.setAttribute("role", "img");
    moonBox.title = MOON.title;
    els.moonBox = moonBox;
    var svgNS = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(svgNS, "svg");
    svg.setAttribute("viewBox", "0 0 200 200");
    svg.setAttribute("class", "nt-moon-shadow");
    svg.setAttribute("aria-hidden", "true");
    els.shadow = document.createElementNS(svgNS, "path");
    svg.appendChild(els.shadow);
    moonBox.appendChild(svg);

    var main = el("div", "nt-main");
    var mark = el("div", "nt-wordmark");
    mark.appendChild(el("span", "nt-wordmark-text", brandName()));
    mark.insertAdjacentHTML("beforeend", '<svg class="nt-crest" viewBox="0 0 140 18" aria-hidden="true" focusable="false"><path class="nt-crest-line" d="M4 9h52M84 9h52"/><path class="nt-crest-moon" d="M73 2a7 7 0 1 0 3 12a5.6 5.6 0 0 1-3-12z"/></svg>');

    els.clock = el("div", "nt-clock");
    els.date = el("div", "nt-date");

    var form = el("form", "nt-search");
    form.setAttribute("role", "search");
    form.setAttribute("autocomplete", "off");
    els.input = el("input");
    els.input.type = "text";
    els.input.spellcheck = false;
    els.input.setAttribute("autocapitalize", "off");
    els.input.setAttribute("aria-label", "Search or type a web address");
    els.input.placeholder = "Search or type a web address";
    var go = el("button", "nt-go");
    go.type = "submit";
    go.setAttribute("aria-label", "Go");
    go.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4.5 4.5"/></svg>';
    form.appendChild(els.input);
    form.appendChild(go);
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      var v = els.input.value.trim();
      if (v && api) api.open(v);
    });

    els.tiles = el("nav", "nt-tiles");
    els.tiles.setAttribute("aria-label", "Your sites");

    main.appendChild(mark);
    main.appendChild(els.clock);
    main.appendChild(els.date);
    main.appendChild(form);
    main.appendChild(els.tiles);

    // Art credits: each source opens inside Selene, like every other link.
    var credits = el("details", "nt-credits");
    credits.appendChild(el("summary", "", "About the art"));
    var list = el("ul");
    els.creditMedallion = el("li");
    list.appendChild(els.creditMedallion);
    [FRIEZE, MOON].forEach(function (c) { list.appendChild(creditItem(c)); });
    credits.appendChild(list);

    root.appendChild(sky);
    root.appendChild(els.frieze);
    root.appendChild(els.medallion);
    root.appendChild(moonBox);
    root.appendChild(main);
    root.appendChild(credits);
    mount.appendChild(root);

    window.addEventListener("resize", function () { if (shown) drawStars(); }, { passive: true });
  }

  function creditItem(c, li) {
    li = li || el("li");
    li.textContent = "";
    var b = el("button", "nt-credit-link", c.title);
    b.type = "button";
    b.addEventListener("click", function () { if (api) api.open(c.src); });
    li.appendChild(b);
    return li;
  }

  /* A still starfield, drawn once per size (no animation loop). */
  function drawStars() {
    var c = els.stars, w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    var key = w + "x" + h + "@" + dpr;
    if (key === starsDrawn) return;
    starsDrawn = key;
    c.width = Math.round(w * dpr);
    c.height = Math.round(h * dpr);
    var ctx = c.getContext("2d");
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    var n = Math.min(260, Math.round(w * h / 5200));
    var seed = 7;
    function rnd() { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; }
    for (var i = 0; i < n; i++) {
      var x = rnd() * w, y = rnd() * h, r = rnd() < 0.08 ? 1.3 + rnd() * 0.6 : 0.4 + rnd() * 0.7;
      ctx.globalAlpha = 0.35 + rnd() * 0.55;
      ctx.fillStyle = rnd() < 0.15 ? "#c7d2fe" : "#ffffff";
      ctx.beginPath();
      ctx.arc(x, y, r, 0, 6.2832);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function tick() {
    var d = new Date(), h = d.getHours();
    els.clock.textContent = (h % 12 || 12) + ":" + pad(d.getMinutes()) + " " + (h < 12 ? "AM" : "PM");
    var p = moonAge(d), lit = Math.round((1 - Math.cos(p * 2 * Math.PI)) / 2 * 100);
    var day = "";
    try { day = d.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" }); } catch (e) { day = d.toDateString(); }
    els.date.textContent = day + " · " + phaseName(p) + ", " + lit + "% lit";
    els.shadow.setAttribute("d", shadowPath(p, 100));
    els.moonBox.setAttribute("aria-label", "Tonight's moon: " + phaseName(p) + ", " + lit + "% lit");
  }

  function hostOf(u) { try { return new URL(u).hostname.replace(/^www\./, ""); } catch (e) { return ""; } }
  var tilesKey = null;
  function renderTiles() {
    var seen = {}, out = [];
    (api && api.links ? api.links() : []).forEach(function (it) {
      if (!it || !it.url || !/^https?:\/\//i.test(it.url) || out.length >= 8) return;
      var host = hostOf(it.url);
      if (!host || seen[host]) return;
      seen[host] = 1;
      out.push(it);
    });
    // Unchanged: leave the tiles (and keyboard focus on one) alone.
    var key = out.map(function (it) { return (it.bookmark ? "*" : "") + it.url + "\n" + (it.title || ""); }).join("\n");
    if (key === tilesKey) return;
    tilesKey = key;
    els.tiles.textContent = "";
    els.tiles.hidden = !out.length;
    out.forEach(function (it) {
      var host = hostOf(it.url);
      var a = el("button", "nt-tile");
      a.type = "button";
      a.title = (it.title || host) + "\n" + it.url;
      // The site's own name: "wikipedia" for en.wikipedia.org, "bbc" for bbc.co.uk.
      var parts = host.split("."), name = parts.length > 2 && /^(co|com|org|net|gov|ac|edu)$/.test(parts[parts.length - 2]) ? parts[parts.length - 3] : parts[Math.max(0, parts.length - 2)];
      // An address like 127.0.0.1 has no name: use the page title instead.
      if (/^[\d.:\[\]]+$/.test(host)) name = it.title || "";
      var badge = el("span", "nt-tile-badge", ((name || host).replace(/^\W+/, "").charAt(0) || "•").toUpperCase());
      // A steady colour per site, from the night palette.
      var hsh = 0;
      for (var i = 0; i < host.length; i++) hsh = (hsh * 31 + host.charCodeAt(i)) >>> 0;
      badge.style.setProperty("--tile-hue", String(200 + hsh % 100));
      a.appendChild(badge);
      a.appendChild(el("span", "nt-tile-label", (it.title || host).slice(0, 24)));
      if (it.bookmark) a.appendChild(el("span", "nt-tile-star", "★"));
      a.addEventListener("click", function () { if (api) api.open(it.url); });
      els.tiles.appendChild(a);
    });
  }

  function show() {
    var art = MEDALLIONS[Math.floor(Math.random() * MEDALLIONS.length)];
    els.medallion.className = "nt-art nt-medallion " + art.cls;
    els.medallion.title = art.title;
    els.medallion.setAttribute("aria-label", art.title);
    creditItem(art, els.creditMedallion);
    els.input.value = "";
    root.hidden = false;
    shown = true;
    drawStars();
    tick();
    tilesKey = null;
    renderTiles();
    clearInterval(clockTimer);
    clockTimer = setInterval(tick, 15000);
  }
  function hide() {
    root.hidden = true;
    shown = false;
    clearInterval(clockTimer);
    clockTimer = 0;
  }

  window.SeleneNewTab = {
    /* show: whether the active tab is a new (empty) one.
     * a: { mount: element, open(textOrUrl), links() → [{url, title, bookmark}] } */
    sync: function (show_, a) {
      api = a || api;
      if (!root) {
        if (!show_ || !api || !api.mount) return;
        build(api.mount);
      }
      if (show_ && !shown) show();
      else if (show_) renderTiles();
      else if (!show_ && shown) hide();
    },
    focus: function () { if (shown && els.input) els.input.focus(); },
    isShown: function () { return shown; },
    // For tests.
    _moonAge: moonAge,
    _phaseName: phaseName,
    _shadowPath: shadowPath
  };
})();
