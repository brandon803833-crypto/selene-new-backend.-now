/* Selene — AdinPlay display ads (ADS_PROVIDER=adinplay, src/ads-provider.mjs).
 *
 * ads.js calls LunarAdinPlay.boot(conf, api) when /api/ads-config says so; with
 * the setting off this file does nothing.
 *
 * AdinPlay's tag NEVER runs on this page (security finding AD1). Each ad is a
 * sandboxed <iframe> from the separate ads origin (ADS_ORIGIN, e.g.
 * https://ads.selene.lat, served by src/ads-origin.mjs + ads-frame/). That
 * origin can't read this page, its cookies or storage, and Selene's API,
 * relays and chat refuse it. This page tells the frame only the placement and
 * the slot size, over postMessage; replies are taken only from that frame's
 * window on that origin. No ads origin, or one equal to this page's: no ads.
 *
 * Where ads go (and only there):
 *   - home:  the leaderboard under the home page (#ad-slot-home-bottom)
 *   - games: the banner under the Games page grid (#ad-slot-games-bottom)
 *   - interstitial (optional): one video ad in the game viewer BEFORE a game
 *     loads, at most once every N minutes, never on the first game of a visit,
 *     never before licensed games (they show their publisher's own ads).
 * Never inside the proxy frame, over a running game, in chat, or on the panic
 * cover: a panic cover going up ends the video ad at once.
 *
 * The child-safe, non-personalised request flags are set inside the frame,
 * before the tag loads (ads-frame/frame.js).
 */
(function () {
  "use strict";

  var SLOT_IDS = { home: "ad-slot-home-bottom", games: "ad-slot-games-bottom" };
  var LAST_KEY = "lunar:adInterstitialAt";
  // The fewest sandbox flags AdinPlay needs to show ads and open a click in a
  // new tab. allow-same-origin only gives the frame its OWN (ads) origin back.
  // No allow-top-navigation (an ad can't take over Selene), no allow-forms,
  // no allow-modals, no allow-downloads.
  var SANDBOX = "allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox";
  var booted = false;
  var frameOrigin = "";

  function pageOrigin() {
    // self.origin is right in Selene's about:blank launcher tab too.
    return (typeof self.origin === "string" && self.origin !== "null") ? self.origin : location.origin;
  }

  function hidden(el) {
    for (var cur = el; cur && cur !== document.body; cur = cur.parentElement) {
      if (cur !== el && cur.hidden) return true;
    }
    return false;
  }

  function coverUp() {
    try { return !!(window.top.document.querySelector("[data-selene-cover]") || document.querySelector("[data-selene-cover]")); } catch (e) {
      return !!document.querySelector("[data-selene-cover]");
    }
  }

  /* A sandboxed frame on the ads origin, talking only about place + size. */
  function adFrame(place, width, height, onMessage, allow) {
    var f = document.createElement("iframe");
    f.className = "ad-frame";
    f.title = "Advertisement";
    f.setAttribute("sandbox", SANDBOX);
    f.setAttribute("referrerpolicy", "no-referrer");
    f.setAttribute("allow", allow || "");
    f.setAttribute("scrolling", "no");
    f.setAttribute("data-ad-place", place);
    f.style.cssText = "border:0;display:block;max-width:100%;background:transparent";
    f.width = String(width);
    f.height = String(height);
    f.src = frameOrigin + "/frame?parent=" + encodeURIComponent(pageOrigin());
    function listener(e) {
      if (e.origin !== frameOrigin || e.source !== f.contentWindow) return;
      var d = e.data;
      if (!d || typeof d !== "object" || d.selene !== "ad") return;
      if (d.type === "ready") {
        f.contentWindow.postMessage({ selene: "ad", type: "show", place: place, width: width, height: height }, frameOrigin);
        return;
      }
      onMessage(d);
    }
    window.addEventListener("message", listener);
    f._seleneStop = function () {
      window.removeEventListener("message", listener);
      try { f.contentWindow.postMessage({ selene: "ad", type: "stop" }, frameOrigin); } catch (e) {}
    };
    return f;
  }

  /* ---------------- banner slots ---------------- */
  function mount(place) {
    var slot = document.getElementById(SLOT_IDS[place]);
    if (!slot || slot.dataset.adMounted === "1" || hidden(slot)) return;
    slot.dataset.adMounted = "1";
    slot.dataset.adProvider = "adinplay";
    slot.innerHTML = "";
    var width = Math.max(300, Math.min(970, slot.clientWidth || 728));
    var settled = false;
    var folded = false;
    var f = adFrame(place, width, 90, function (d) {
      if (folded) return; // a late ad after the slot was folded away: leave the page as it is
      if (d.type === "filled") {
        settled = true;
        var h = Math.max(50, Math.min(300, Math.floor(Number(d.height) || 90)));
        f.height = String(h);
        slot.classList.add("ad-ready");
      } else if (d.type === "empty") {
        settled = true;
        fold();
      }
    });
    function fold() { folded = true; slot.hidden = true; slot.classList.remove("ad-ready"); }
    var wrap = document.createElement("div");
    wrap.style.cssText = "display:flex;justify-content:center;min-height:50px";
    wrap.appendChild(f);
    slot.appendChild(wrap);
    slot.hidden = false;
    slot.classList.add("ad-ready");
    // Nothing came back (no fill, blocked, ads origin down): fold the slot away.
    setTimeout(function () { if (!settled) fold(); }, 12000);
  }

  function scanSlots(places) {
    places.forEach(function (place) { if (SLOT_IDS[place]) mount(place); });
  }

  /* ---------------- optional pre-game video ---------------- */
  function readLast() {
    try { return Number(sessionStorage.getItem(LAST_KEY) || 0) || 0; } catch (e) { return 0; }
  }
  function writeLast(t) {
    try { sessionStorage.setItem(LAST_KEY, String(t)); } catch (e) {}
  }

  function makeBeforeGame(minutes) {
    var gapMs = minutes * 60 * 1000;
    return function beforeGame(viewer, game) {
      if (!minutes || (game && game.licensed)) return Promise.resolve();
      var now = Date.now();
      var last = readLast();
      // First game of the visit: no ad, just start the clock.
      if (!last) { writeLast(now); return Promise.resolve(); }
      if (now - last < gapMs || coverUp()) return Promise.resolve();
      var wrap = viewer && viewer.querySelector(".game-viewer-frame-wrap");
      if (!wrap) return Promise.resolve();
      writeLast(now);

      return new Promise(function (resolve) {
        var done = false;
        var box = document.createElement("div");
        box.id = "lunar-preroll";
        box.setAttribute("aria-label", "Advertisement");
        box.style.cssText = "position:absolute;inset:0;z-index:5;background:#000";
        wrap.style.position = wrap.style.position || "relative";
        var f = adFrame("preroll", wrap.clientWidth || 960, wrap.clientHeight || 540, function (d) {
          if (d.type === "done") finish();
        }, "autoplay");
        f.style.cssText = "border:0;display:block;width:100%;height:100%;background:#000";
        box.appendChild(f);
        wrap.appendChild(box);

        var watch = setInterval(function () {
          if (coverUp() || viewer.hidden) finish();
        }, 300);
        var cap = setTimeout(finish, 45000);
        // The frame never answered (ads origin down, blocked): carry on quickly.
        var startCheck = setTimeout(finish, 8000);

        function finish() {
          if (done) return;
          done = true;
          clearInterval(watch); clearTimeout(cap); clearTimeout(startCheck);
          if (f._seleneStop) f._seleneStop();
          if (box.parentNode) box.parentNode.removeChild(box);
          resolve();
        }
        // Once the frame is up, the 8 s start check gives way to the 45 s cap.
        window.addEventListener("message", function onReady(e) {
          if (e.origin !== frameOrigin || e.source !== f.contentWindow) return;
          if (e.data && e.data.selene === "ad" && e.data.type === "ready") {
            clearTimeout(startCheck);
            startCheck = setTimeout(function () { if (!done) finish(); }, 45000);
            window.removeEventListener("message", onReady);
          }
        });
      });
    };
  }

  function usableOrigin(o) {
    try {
      var u = new URL(String(o || ""));
      if (u.origin !== String(o)) return "";
      if (u.protocol !== "https:" && !(u.protocol === "http:" && /^(localhost|127\.0\.0\.1|\[::1\])$/.test(u.hostname))) return "";
      // Never on this page's own origin: that is exactly what AD1 forbids.
      if (u.origin === pageOrigin()) return "";
      return u.origin;
    } catch (e) { return ""; }
  }

  window.LunarAdinPlay = {
    boot: function (conf, api) {
      if (booted || !conf) return;
      frameOrigin = usableOrigin(conf.frameOrigin);
      if (!frameOrigin) {
        try { console.warn("[selene ads] no separate ads origin: ads stay off"); } catch (e) {}
        return;
      }
      booted = true;
      var places = Array.isArray(conf.places) ? conf.places.filter(function (p) { return SLOT_IDS[p]; }) : [];
      scanSlots(places);
      // The Games page (and home, after it) show later: mount their slot then.
      if (window.MutationObserver) {
        ["home", "games-view"].forEach(function (id) {
          var v = document.getElementById(id);
          if (v) new MutationObserver(function () { if (!v.hidden) scanSlots(places); }).observe(v, { attributes: true, attributeFilter: ["hidden"] });
        });
      }
      if (api) {
        api.isActive = function () { return true; };
        api.beforeGame = makeBeforeGame(Number(conf.interstitialMinutes) || 0);
      }
    },
  };
})();
