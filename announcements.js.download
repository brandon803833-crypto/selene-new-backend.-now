/* Lunar — Live Global Announcement Banner
 * Polls /api/announcement every 10s and displays a sleek glass banner
 * at the top of the page whenever an active announcement is broadcasted.
 * Supports live per-second countdown timers (e.g. 2-minute restart heads-up). */
(function () {
  "use strict";

  var DISMISS_KEY = "lunar:dismissed-announcement";
  var POLL_MS = 10000;
  var bar = null;
  var activeId = null;
  var countdownTimer = null;
  var clockOffsetMs = 0;

  function dismissedId() {
    try { return localStorage.getItem(DISMISS_KEY) || ""; }
    catch (e) { return ""; }
  }

  function setDismissed(id) {
    try { localStorage.setItem(DISMISS_KEY, String(id || "")); }
    catch (e) {}
  }

  function clearCountdown() {
    if (countdownTimer) {
      clearInterval(countdownTimer);
      countdownTimer = null;
    }
  }

  function removeBar() {
    clearCountdown();
    if (bar && bar.parentNode) bar.parentNode.removeChild(bar);
    bar = null;
    activeId = null;
  }

  function formatRemaining(ms) {
    if (ms <= 0) return "0:00";
    var totalSec = Math.ceil(ms / 1000);
    var m = Math.floor(totalSec / 60);
    var s = totalSec % 60;
    return m + ":" + (s < 10 ? "0" : "") + s;
  }

  function renderAnnouncement(ann) {
    if (!ann || !ann.id || !ann.text) {
      removeBar();
      return;
    }
    if (ann.rename ? renameDismissed() : dismissedId() === ann.id) {
      removeBar();
      return;
    }
    if (activeId === ann.id && bar && bar.isConnected) return;

    removeBar();
    activeId = ann.id;

    var baseLevel = ann.level || "info";
    var el = document.createElement("div");
    el.id = "lunar-announcement";
    el.className = "lunar-announce lunar-announce-" + baseLevel;
    el.setAttribute("role", "status");
    el.setAttribute("aria-live", "polite");

    var dot = document.createElement("span");
    dot.className = "la-dot";
    dot.setAttribute("aria-hidden", "true");

    var tag = document.createElement("span");
    tag.className = "la-tag";
    tag.textContent = ann.tag || (ann.countdownTo ? "Restarting" : "Announcement");

    var msg = document.createElement("span");
    msg.className = "la-text";
    msg.textContent = ann.text;

    var close = document.createElement("button");
    close.type = "button";
    close.className = "la-close";
    close.setAttribute("aria-label", "Dismiss announcement");
    close.textContent = "×";
    close.addEventListener("click", function () {
      if (ann.rename) setRenameDismissed(); else setDismissed(ann.id);
      removeBar();
    });

    if (ann.countdownTo && Number(ann.countdownTo) > 0) {
      var targetMs = Number(ann.countdownTo);
      var badge = document.createElement("span");
      badge.className = "la-countdown";

      function tickCountdown() {
        var now = Date.now() + clockOffsetMs;
        var rem = targetMs - now;
        if (rem <= 0) {
          badge.textContent = "restarting…";
          el.className = "lunar-announce lunar-announce-alert";
          clearCountdown();
          return;
        }
        badge.textContent = formatRemaining(rem);
        if (rem <= 30000) {
          el.className = "lunar-announce lunar-announce-alert";
        }
      }

      tickCountdown();
      countdownTimer = setInterval(tickCountdown, 1000);
      el.append(dot, tag, badge, msg, close);
    } else {
      el.append(dot, tag, msg, close);
    }

    document.body.appendChild(el);
    bar = el;
    translateBar(ann, msg, tag);
  }

  /* Visitors who use Lunar in another language get the announcement machine-
   * translated (the same /api/translate the chat uses). Clicking the text
   * switches between the translation and the original. */
  function translateBar(ann, msg, tag) {
    var i18n = window.LunarI18n;
    if (!i18n || typeof i18n.translateText !== "function" || typeof i18n.current !== "function") return;
    if (/^en\b/i.test(String(i18n.current() || "en"))) return;
    var id = ann.id;
    var tagText = tag.textContent;
    Promise.all([i18n.translateText(ann.text), i18n.translateText(tagText)]).then(function (out) {
      if (activeId !== id || !msg.isConnected) return; // replaced meanwhile
      var t = out[0], g = out[1];
      if (g && g.translated && g.text) tag.textContent = g.text;
      if (!t || !t.translated || !t.text) return;
      var showing = "translated";
      msg.textContent = t.text;
      msg.classList.add("la-translated");
      msg.title = "Translated automatically. Click to see the original.";
      msg.addEventListener("click", function () {
        showing = showing === "translated" ? "original" : "translated";
        msg.textContent = showing === "translated" ? t.text : ann.text;
        msg.title = showing === "translated" ? "Translated automatically. Click to see the original." : "Original text. Click to see the translation.";
      });
    }).catch(function () {});
  }

  // Language changed in Settings: show the bar again in the new language.
  var lastAnn = null;
  window.addEventListener("lunar:lang", function () {
    if (!lastAnn) return;
    activeId = null;
    renderAnnouncement(lastAnn);
  });

  async function poll() {
    if (document.visibilityState === "hidden") return;
    try {
      var annUrl = window.LunarBackend ? window.LunarBackend.http("/api/announcement") : "/api/announcement";
      var r = await fetch(annUrl, { cache: "no-store" });
      if (!r.ok) return;
      var data = await r.json();
      if (data && typeof data.serverNow === "number") {
        clockOffsetMs = data.serverNow - Date.now();
      }
      lastAnn = data && data.announcement ? data.announcement : renameNotice();
      renderAnnouncement(lastAnn);
    } catch (e) {}
  }

  /* "Lunar is now Selene": off unless BRAND_ANNOUNCE=1 with BRAND_RENAMED_FROM
   * set (src/brand.mjs). Shown while no live announcement is up; dismissed for
   * good, with its own key so a later announcement can't bring it back. */
  var RENAME_KEY = "lunar:rename-notice-dismissed";
  function renameNotice() {
    var b = window.LUNAR_BRAND;
    if (!b || !b.announce || !b.renamedFrom || b.renamedFrom === b.name) return null;
    return {
      id: "rename:" + b.name, rename: true, level: "info", tag: "New name",
      text: b.renamedFrom + " is now " + b.name + ". Same site, same games, and your settings are still here.",
    };
  }
  function renameDismissed() {
    try { return localStorage.getItem(RENAME_KEY) === String((window.LUNAR_BRAND || {}).name || ""); } catch (e) { return false; }
  }
  function setRenameDismissed() {
    try { localStorage.setItem(RENAME_KEY, String((window.LUNAR_BRAND || {}).name || "")); } catch (e) {}
  }

  // Shown at once (the first poll can take a moment on a slow network).
  if (renameNotice()) renderAnnouncement(lastAnn = renameNotice());
  poll();
  setInterval(poll, POLL_MS);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") poll();
  });
})();
