/* Lunar — "is this address Lunar itself?" Shared by the page (app.js) and both
 * proxy service workers (uv/sw.js, scram-sw.js), so Lunar never opens inside
 * its own proxy (which nests the whole site in the viewer).
 *
 * Lunar's own addresses are:
 *   - the host the page is on, and every subdomain of its site (creator links
 *     like bob-k3x9.larp.asia) — unless that host is on a shared hosting
 *     domain (workers.dev, github.io, …), where only the exact host counts
 *   - the backend host (a static copy talks to the VPS)
 *   - the S3 static copies of the site, in any S3 address form
 *   - the mirrors on shared domains (exact hosts only)
 *
 * The bucket and those mirror hosts are kept as hashes, not names: this file
 * is sent to every visitor, and a readable list here would show a school every
 * mirror from any one of them. test/own-hosts-mirrors.mjs checks the hashes
 * against S3_BUCKET and MIRRORS in src/config.mjs.
 *
 *   LunarOwnHosts.isOwnUrl("https://larp.asia/", ["larp.asia"])  → true
 */
(function (g) {
  "use strict";
  // Domains shared by many unrelated sites: never widen these to "every subdomain".
  var SHARED = ["workers.dev", "pages.dev", "github.io", "sslip.io", "nip.io", "amazonaws.com", "cloudfront.net",
    "onrender.com", "fly.dev", "vercel.app", "netlify.app", "herokuapp.com", "glitch.me", "repl.co", "replit.dev",
    "trycloudflare.com", "ngrok.io", "ngrok-free.app"];
  // Hashes (hash() below) of Lunar's S3 bucket(s) holding the static copy.
  var S3_BUCKETS = ["gh7ed11ve0"];
  // Lunar's own domains (and every subdomain: www, staging, creator links).
  var OWN_SITES = ["larp.asia", "selene.lat"];
  // Hashes of Lunar's mirrors on shared domains: these exact hosts only, never
  // their neighbours (see MIRRORS in src/config.mjs).
  var OWN_EXACT = ["29ow8tbxwhd", "1i883oelrd9", "2b0zmihrfbb", "10di7gwslke", "jw0nge6hvd"];

  // A 53-bit string hash (two multiply-xor lanes, mixed at the end). Not
  // secret-grade: it only keeps the names out of the page source.
  function hash(s) {
    s = "lunar-own:" + String(s).toLowerCase();
    var a = 0x9e3779b9, b = 0x85ebca6b;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i);
      a = Math.imul(a ^ c, 2654435761);
      b = Math.imul(b ^ c, 1597334677);
    }
    a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
    b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
    return (4294967296 * (2097151 & b) + (a >>> 0)).toString(36);
  }

  function norm(h) { return String(h || "").toLowerCase().replace(/^\[|\]$/g, "").replace(/\.$/, ""); }
  function isIp(h) { return /^\d{1,3}(\.\d{1,3}){3}$/.test(h) || h.indexOf(":") >= 0; }
  // The part of a Lunar host that its subdomains share ("larp.asia" for "bob-k3x9.larp.asia").
  function siteOf(h) {
    h = norm(h);
    if (!h || isIp(h) || h === "localhost" || h.indexOf(".") < 0) return h;
    // A mirror on a domain that hosts other people's sites too: its exact host only.
    if (OWN_EXACT.indexOf(hash(h)) >= 0) return h;
    for (var i = 0; i < SHARED.length; i++) {
      if (h === SHARED[i] || h.slice(-(SHARED[i].length + 1)) === "." + SHARED[i]) return h;
    }
    return h.split(".").slice(-2).join(".");
  }
  function isS3Copy(host, path) {
    if (!/\.amazonaws\.com$/.test(host)) return false;
    var bucket = "";
    // path-style: s3[.<region>].amazonaws.com/<bucket>/…
    if (/^s3([.-][a-z0-9-]+)*\.amazonaws\.com$/.test(host)) bucket = String(path || "").split("/")[1] || "";
    else {
      // virtual-hosted: <bucket>.s3.amazonaws.com, <bucket>.s3.<region>.amazonaws.com, <bucket>.s3.dualstack…, <bucket>.s3-website…
      var m = /^(.+?)\.s3[.-]/.exec(host);
      if (m) bucket = m[1];
    }
    return !!bucket && S3_BUCKETS.indexOf(hash(bucket)) >= 0;
  }
  function isOwnHost(host, lunarHosts, path) {
    host = norm(host);
    if (!host) return false;
    if (isS3Copy(host, path)) return true;
    // Lunar's own domains, whichever one the page is on (selene.lat is the
    // name for the v4 launch; docs/rename-selene.md).
    for (var k = 0; k < OWN_SITES.length; k++) {
      if (host === OWN_SITES[k] || host.slice(-(OWN_SITES[k].length + 1)) === "." + OWN_SITES[k]) return true;
    }
    if (OWN_EXACT.indexOf(hash(host)) >= 0) return true;
    for (var i = 0; i < (lunarHosts || []).length; i++) {
      var own = norm(lunarHosts[i]);
      if (!own) continue;
      if (host === own) return true;
      var site = siteOf(own);
      if (site && (host === site || host.slice(-(site.length + 1)) === "." + site)) return true;
    }
    return false;
  }
  function isOwnUrl(url, lunarHosts) {
    try {
      var u = new URL(String(url));
      return isOwnHost(u.hostname, lunarHosts, u.pathname);
    } catch (e) { return false; }
  }
  g.LunarOwnHosts = { isOwnHost: isOwnHost, isOwnUrl: isOwnUrl, siteOf: siteOf, hash: hash };
})(typeof self !== "undefined" ? self : window);
