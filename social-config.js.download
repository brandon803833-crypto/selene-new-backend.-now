/* Lunar — community links. Change the URLs here; nothing else needs editing.
 *
 * Any element on a Lunar page with data-social="discord" | "youtube" | "tiktok"
 * becomes a link to that address, opening inside Lunar's proxy viewer (never
 * a new tab; window.LunarOpen in app.js). Elements whose link
 * is empty stay hidden. Icons come from icons.js (simple-icons). These live
 * in Lunar's own pages only — never in proxied sites or the game viewer.
 */
window.LUNAR_SOCIAL = {
  discord: "https://discord.gg/bPKDHVujCv",
  youtube: "https://www.youtube.com/@TheLarpLegend",
  tiktok: "https://www.tiktok.com/@thelarpinglegend"
};

(function () {
  "use strict";
  var links = window.LUNAR_SOCIAL || {};
  function fill() {
    var els = document.querySelectorAll("[data-social]");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      var url = String(links[el.getAttribute("data-social")] || "");
      if (!/^https:\/\//.test(url)) { el.hidden = true; continue; }
      el.setAttribute("href", url);
      el.removeAttribute("target");
      el.setAttribute("rel", "noopener noreferrer");
      if (!el.dataset.socialBound) {
        el.dataset.socialBound = "1";
        el.addEventListener("click", function (e) {
          var href = this.getAttribute("href");
          e.preventDefault();
          if (window.LunarOpen) window.LunarOpen(href);
          else location.href = "/#open=" + encodeURIComponent(href);
        });
      }
      var ico = el.querySelector("[data-social-icon]");
      if (ico && !ico.firstChild && window.LUNAR_ICONS) ico.innerHTML = window.LUNAR_ICONS[el.getAttribute("data-social")] || "";
      el.hidden = false;
    }
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", fill);
  else fill();
})();
