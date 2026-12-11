/* Lunar — tactile motion design engine.
 * Implements origin-aware entrances, staggered reveals, pointer specular depth
 * (solid drawing), interruptible squash/stretch feedback, and rubber-band overscroll,
 * while respecting prefers-reduced-motion and Performance Mode. */
(function () {
  "use strict";

  var reduced = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function motionOff() {
    return reduced || document.body.classList.contains("perf-mode") || document.documentElement.getAttribute("data-perf-anim") === "off";
  }

  /* 1. Track last pointer coordinates for origin-aware modals, views & chat */
  var lastPtr = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
  document.addEventListener("pointerdown", function (e) {
    lastPtr.x = e.clientX;
    lastPtr.y = e.clientY;
  }, { capture: true, passive: true });

  function applyOrigin(el, fallbackOrigin) {
    if (!el || motionOff()) return;
    var rect = el.getBoundingClientRect();
    if (!rect.width || !rect.height) {
      if (fallbackOrigin) el.style.transformOrigin = fallbackOrigin;
      return;
    }
    var ox = Math.max(0, Math.min(rect.width, lastPtr.x - rect.left));
    var oy = Math.max(0, Math.min(rect.height, lastPtr.y - rect.top));
    el.style.transformOrigin = Math.round(ox) + "px " + Math.round(oy) + "px";
  }

  /* 2. Origin-aware entrance + staggered children when modals, views, or chat open */
  /* Entrance stagger: each tile starts a step after the previous one, the step
   * shrinking with the count so a whole batch takes at most STAGGER_MAX_MS,
   * however many tiles (apps can be added freely). */
  var STAGGER_STEP_MS = 18, STAGGER_MAX_MS = 450;
  function staggerStep(count) {
    return count > 1 ? Math.min(STAGGER_STEP_MS, STAGGER_MAX_MS / (count - 1)) : 0;
  }
  function playStagger(el, delayMs) {
    el.style.setProperty("--stagger-delay", Math.round(delayMs) + "ms");
    el.classList.remove("motion-stagger");
    void el.offsetWidth;
    el.classList.add("motion-stagger");
  }

  function watchHidden(el, onOpen) {
    if (!el || typeof MutationObserver !== "function") return;
    var wasHidden = el.hidden;
    var obs = new MutationObserver(function () {
      var nowHidden = el.hidden;
      if (wasHidden && !nowHidden) onOpen(el);
      wasHidden = nowHidden;
    });
    obs.observe(el, { attributes: true, attributeFilter: ["hidden"] });
  }

  document.querySelectorAll(".modal").forEach(function (modal) {
    watchHidden(modal, function () {
      var card = modal.querySelector(".modal-card");
      if (!card) return;
      requestAnimationFrame(function () {
        applyOrigin(card, "50% 45%");
        card.classList.remove("motion-origin-pop");
        void card.offsetWidth;
        card.classList.add("motion-origin-pop");
      });
    });
  });

  var chatPanel = document.getElementById("chat-panel");
  if (chatPanel) {
    watchHidden(chatPanel, function () {
      requestAnimationFrame(function () {
        var isFull = chatPanel.classList.contains("chat-full");
        applyOrigin(chatPanel, isFull ? "50% 60%" : "92% 96%");
        chatPanel.classList.remove("motion-origin-pop");
        void chatPanel.offsetWidth;
        chatPanel.classList.add("motion-origin-pop");
      });
    });
  }

  /* 2b. Tiles (Apps, Games) play their entrance as they come on screen:
   * every time the view opens (from the top), and when scrolling or a search
   * / sort / category redraw brings new ones in. Tiles wait invisible
   * (.motion-pending) until they're on screen; the ones that appear together
   * are staggered by their order, with staggerStep() keeping the total short.
   * Returns { rearm } to replay the entrance (used when the view opens). */
  function revealTiles(container, tileSel) {
    if (!container || typeof IntersectionObserver !== "function" || typeof MutationObserver !== "function") return null;
    var io = new IntersectionObserver(function (entries) {
      var shown = entries.filter(function (en) { return en.isIntersecting; }).map(function (en) { return en.target; });
      shown.sort(function (x, y) { return x.compareDocumentPosition(y) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1; });
      var step = staggerStep(shown.length);
      shown.forEach(function (el, i) {
        io.unobserve(el);
        el.classList.remove("motion-pending");
        if (!motionOff()) playStagger(el, i * step);
      });
    }, { rootMargin: "300px 0px 300px 0px", threshold: 0.01 }); // start just before a tile scrolls in
    function track(el) {
      if (el.nodeType !== 1) return;
      var tiles = el.matches(tileSel) ? [el] : el.querySelectorAll(tileSel);
      Array.prototype.forEach.call(tiles, function (t) {
        if (!motionOff()) t.classList.add("motion-pending");
        io.observe(t);
      });
    }
    track(container);
    new MutationObserver(function (muts) {
      muts.forEach(function (m) { Array.prototype.forEach.call(m.addedNodes, track); });
    }).observe(container, { childList: true, subtree: true });
    return {
      rearm: function () {
        if (motionOff()) return;
        Array.prototype.forEach.call(container.querySelectorAll(tileSel), function (t) {
          io.unobserve(t);
          t.classList.add("motion-pending");
          io.observe(t);
        });
      },
    };
  }

  /* Views keep their scroll position; opened from the top, the entrance replays. */
  function preserveScroll(viewEl, reveal) {
    if (!viewEl || typeof MutationObserver !== "function") return;
    var body = viewEl.querySelector(".page-view-body");
    var savedScroll = 0;
    var wasHidden = viewEl.hidden;
    if (body) {
      body.addEventListener("scroll", function () {
        if (!viewEl.hidden) savedScroll = body.scrollTop;
      }, { passive: true });
    }
    var obs = new MutationObserver(function () {
      var nowHidden = viewEl.hidden;
      if (wasHidden && !nowHidden) {
        if (reveal && savedScroll === 0) reveal.rearm();
        requestAnimationFrame(function () {
          if (body && savedScroll > 0) body.scrollTop = savedScroll;
        });
      }
      wasHidden = nowHidden;
    });
    obs.observe(viewEl, { attributes: true, attributeFilter: ["hidden"] });
  }

  var appsView = document.getElementById("apps-view"), gamesView = document.getElementById("games-view");
  preserveScroll(appsView, revealTiles(appsView, ".app-tile"));
  preserveScroll(gamesView, revealTiles(gamesView, ".game-tile"));

  /* 3. Solid drawing — pointer-tracked specular highlight on cards & buttons */
  var GLOW_SEL = ".section-btn, .home-game-card, .game-tile, .game-card, .tile, .launch-btn, .primary-btn";
  document.addEventListener("pointermove", function (e) {
    if (motionOff() || e.pointerType === "touch") return;
    var target = e.target && e.target.closest ? e.target.closest(GLOW_SEL) : null;
    if (!target) return;
    var rect = target.getBoundingClientRect();
    target.style.setProperty("--mx", Math.round(e.clientX - rect.left) + "px");
    target.style.setProperty("--my", Math.round(e.clientY - rect.top) + "px");
  }, { passive: true });

  /* 4. Origin-aware tap burst (secondary action + exaggeration) */
  document.addEventListener("pointerdown", function (e) {
    if (motionOff() || e.button > 0) return;
    var el = e.target && e.target.closest ? e.target.closest(".section-btn, .launch-btn, .primary-btn, .chat-fab") : null;
    if (!el) return;
    var rect = el.getBoundingClientRect();
    var x = e.clientX - rect.left;
    var y = e.clientY - rect.top;
    var ripple = document.createElement("span");
    ripple.className = "motion-ripple";
    ripple.style.left = x + "px";
    ripple.style.top = y + "px";
    el.appendChild(ripple);
    setTimeout(function () { ripple.remove(); }, 320);
  }, { passive: true });

  /* 5. Rubber-band overscroll on scrollable panels (Games/Apps body + Chat messages) */
  function attachRubberBand(el) {
    if (!el) return;
    var offset = 0;
    var snapTimer = null;

    function applyStretch(val) {
      offset = Math.max(-44, Math.min(44, val));
      el.style.transition = "none";
      el.style.transform = "translate3d(0," + offset.toFixed(1) + "px,0)";
      clearTimeout(snapTimer);
      snapTimer = setTimeout(springBack, 85);
    }

    function springBack() {
      offset = 0;
      el.style.transition = "transform 280ms cubic-bezier(0.34, 1.56, 0.64, 1)";
      el.style.transform = "";
    }

    el.addEventListener("wheel", function (e) {
      if (motionOff() || Math.abs(e.deltaY) < 4) return;
      var atTop = el.scrollTop <= 0 && e.deltaY < 0;
      var atBot = el.scrollTop + el.clientHeight >= el.scrollHeight - 1 && e.deltaY > 0;
      if (!atTop && !atBot) return;
      var resist = 1 / (1 + Math.abs(offset) * 0.06);
      applyStretch(offset - e.deltaY * 0.16 * resist);
    }, { passive: true });
  }

  document.querySelectorAll(".page-view-body, #chat-messages").forEach(attachRubberBand);
})();
