/* Lunar — backend URL helper.
 * When window.LUNAR_BACKEND is "" (same-origin on VPS), resolves to relative
 * paths and current host. When set (e.g. "https://larp.asia" on a static
 * Cloudflare Workers or S3+CloudFront frontend), routes API, Chat, Wisp, and
 * Bare calls to that VPS backend. */
(function () {
  "use strict";

  var raw = typeof window.LUNAR_BACKEND === "string" ? window.LUNAR_BACKEND.trim() : "";
  var origin = "";
  var host = "";
  var isHttps = location.protocol === "https:";

  if (raw) {
    try {
      var u = new URL(raw);
      if (u.protocol === "https:" || u.protocol === "http:") {
        origin = u.origin;
        host = u.host;
        isHttps = u.protocol === "https:";
      }
    } catch (e) {}
  }

  var crossOrigin = !!(origin && origin !== location.origin);

  window.LunarBackend = {
    origin: origin || location.origin,
    crossOrigin: crossOrigin,
    http: function (path) {
      return crossOrigin ? origin + path : path;
    },
    ws: function (path) {
      var proto = isHttps ? "wss://" : "ws://";
      return proto + (crossOrigin ? host : location.host) + path;
    },
    credentials: function () {
      return crossOrigin ? "include" : "same-origin";
    }
  };
})();
