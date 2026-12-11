/* Lunar — make outgoing proxied request headers safe to send.
 *
 * Header values may not contain control characters (NUL, CR, LF, …). A real
 * browser refuses them, but a proxy engine can still end up with one (e.g. a
 * cookie from its own cookie store: Ultraviolet, removed in Dec 2026, did
 * that), and the transport then fails with
 * "HTTP: http::Error(InvalidHeaderValue)".
 *
 * Cookies with a control character are dropped (as a browser would never have
 * stored them); in any other header the control characters are removed.
 * Loaded by the page; the Scramjet transport wrapper in proxy.js uses it.
 */
/* exported LunarSafeHeaders */
var LunarSafeHeaders = (function () {
  "use strict";
  // Tab is allowed; everything else below 0x20, and DEL, is not.
  var BAD = /[\u0000-\u0008\u000a-\u001f\u007f]/;
  var BAD_ALL = /[\u0000-\u0008\u000a-\u001f\u007f]/g;

  function cleanCookie(value) {
    return String(value).split(";").filter(function (pair) { return !BAD.test(pair); })
      .map(function (p) { return p.trim(); }).filter(Boolean).join("; ");
  }

  /* One header → its safe value, or null to leave the header out. */
  function cleanValue(name, value) {
    if (value == null) return null;
    var v = String(value);
    if (!BAD.test(v)) return v;
    if (String(name).toLowerCase() === "cookie") { v = cleanCookie(v); return v ? v : null; }
    return v.replace(BAD_ALL, "");
  }

  /* [[name, value], …] (the transports' RawHeaders) → a cleaned copy. */
  function cleanPairs(pairs) {
    if (!pairs || typeof pairs[Symbol.iterator] !== "function") return pairs;
    var out = [];
    for (var p of pairs) {
      var v = cleanValue(p[0], p[1]);
      if (v !== null) out.push([p[0], v]);
    }
    return out;
  }

  /* { name: value } → cleaned in place. */
  function cleanObject(obj) {
    if (!obj) return obj;
    Object.keys(obj).forEach(function (k) {
      var v = cleanValue(k, obj[k]);
      if (v === null) delete obj[k]; else obj[k] = v;
    });
    return obj;
  }

  return { cleanValue: cleanValue, cleanPairs: cleanPairs, cleanObject: cleanObject };
})();
if (typeof self !== "undefined") self.LunarSafeHeaders = LunarSafeHeaders;
