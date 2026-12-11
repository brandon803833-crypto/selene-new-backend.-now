/* Lunar — built-in stats beacon (first-party, no third-party scripts).
 *
 * Tells our own server "this tab is open" once a minute (live user count) and
 * sends two events: proxy launched, game opened. On a tab's first ping it also
 * sends where the visit came from; the server keeps only a bucket name
 * (tiktok / youtube / discord / search / direct / other), never the URL.
 *
 *   window.LunarStats.event("proxy")
 *   window.LunarStats.event("game", "some-game-id")
 *   window.LunarStats.event("proxy_fail", null, { relay, cat, site })  (proxy.js)
 *   window.LunarStats.problem(site, reason)  "Something wrong?" button (app.js)
 */
(function () {
  "use strict";
  if (window.LunarStats) return;

  function url(p) {
    return window.LunarBackend ? window.LunarBackend.http(p) : p;
  }
  function creds() {
    return window.LunarBackend ? window.LunarBackend.credentials() : "same-origin";
  }
  function post(p, body) {
    try {
      return fetch(url(p), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body || {}),
        credentials: creds(),
        keepalive: true,
        cache: "no-store",
      }).catch(function () {});
    } catch (e) {}
  }

  var landed = false;
  try { landed = sessionStorage.getItem("lunar_landed") === "1"; } catch (e) {}

  function ping() {
    var body = {};
    if (!landed) {
      landed = true;
      try { sessionStorage.setItem("lunar_landed", "1"); } catch (e) {}
      var utm = "";
      try { utm = new URLSearchParams(location.search).get("utm_source") || ""; } catch (e) {}
      var ref = document.referrer || "";
      // Moving between our own pages isn't a new visit source.
      try { if (ref && new URL(ref).host === location.host) ref = ""; } catch (e) {}
      body = { land: true, ref: ref, utm: utm };
    }
    post("/api/stats/ping", body);
  }

  ping();
  setInterval(ping, 60000);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "visible") ping();
  });

  /* Rough device type only (no model, no version): lets the owner see whether
   * e.g. Chromebooks load pages slower. "-slow" = 4 CPU cores or fewer. */
  function device() {
    var ua = navigator.userAgent || "";
    var d = /CrOS/.test(ua) ? "chromebook" : /Android/.test(ua) ? "android" : /iPhone|iPad|iPod/.test(ua) ? "ios"
      : /Windows/.test(ua) ? "windows" : /Macintosh|Mac OS X/.test(ua) ? "mac" : /Linux/.test(ua) ? "linux" : "other";
    var cores = navigator.hardwareConcurrency || 0;
    return d + (cores && cores <= 4 ? "-slow" : "");
  }

  /* Never send which site was visited: drop URLs, host names and IPs. */
  function scrub(s) {
    return String(s || "")
      .replace(/\b[a-z][a-z0-9+.-]*:\/\/[^\s'"<>)\]]+/gi, "<url>")
      .replace(/\b\d{1,3}(\.\d{1,3}){3}(:\d+)?\b/g, "<ip>")
      .replace(/\b(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+(:\d+)?\b/gi, function (m, port) {
        return /\.(m?js|ts|wasm|html?|json|css|map)$/i.test(port ? m.slice(0, -port.length) : m) ? m : "<host>";
      })
      .replace(/\s+/g, " ").trim().slice(0, 200);
  }

  var sentErrors = {};
  var reportCount = 0;
  var lastErr = null; // { msg, at }: the last proxy error, scrubbed (for "Something wrong?")
  function setup() {
    var p = window.LunarProxy || {};
    // The patched Epoxy (staging, docs/epoxy-patched.md) counts as its own transport.
    var transport = p.transport === "epoxy" && p.epoxyBuild === "patched" ? "epoxy-patched" : p.transport;
    return { engine: p.engine, transport: transport, relay: p.relayKind || "none", device: device() };
  }
  /* Proxy errors and page load times, with the setup that produced them
   * (engine, transport, relay kind, device type). See src/reports.mjs. */
  function report(kind, data) {
    try {
      data = data || {};
      if (kind === "error" && data.msg) lastErr = { msg: scrub(data.msg), at: Date.now() };
      if (reportCount >= 60) return;
      var su = setup();
      var body = { kind: kind, engine: su.engine, transport: su.transport, relay: su.relay, device: su.device };
      if (kind === "error") {
        body.where = data.where || "page";
        body.msg = scrub(data.msg);
        if (!body.msg) return;
        var k = body.where + "|" + body.msg;
        if (sentErrors[k] && Date.now() - sentErrors[k] < 60000) return; // same error: once a minute per tab
        sentErrors[k] = Date.now();
      } else if (kind === "load") {
        body.ms = Math.round(Number(data.ms) || 0);
      } else if (kind === "start") {
        // Starting the proxy: total ms, the step it ended at ("ok" or where it
        // failed) and each step's ms (proxy.js startDone). No URL.
        body.ms = Math.round(Number(data.ms) || 0);
        body.step = String(data.step || "");
        body.steps = {};
        for (var s in (data.steps || {})) body.steps[s] = Math.round(Number(data.steps[s]) || 0);
      } else return;
      reportCount++;
      post("/api/stats/report", body);
    } catch (e) {}
  }

  /* "Something wrong?" (proxy toolbar, app.js). Sends only: the site's
   * registrable domain (e.g. "youtube.com", never the address), a reason from
   * a fixed list, device type, engine / transport / relay kind, and the last
   * proxy error of the past 10 minutes, scrubbed. No text box, nothing typed.
   * One per site per 10 minutes per tab session (the server limits it too).
   * Resolves "sent", "already" (sent for this site lately) or "failed". */
  var PROBLEM_KEY = "lunar:problem-sent";
  function problem(site, reason) {
    site = String(site || "").slice(0, 80);
    if (!site) return Promise.resolve("failed");
    var sent = {};
    try { sent = JSON.parse(sessionStorage.getItem(PROBLEM_KEY) || "{}") || {}; } catch (e) {}
    var now = Date.now();
    for (var k in sent) if (now - sent[k] >= 600000) delete sent[k];
    if (sent[site]) return Promise.resolve("already");
    var su = setup();
    var body = { site: site, reason: String(reason || "none"), engine: su.engine, transport: su.transport, relay: su.relay, device: su.device };
    if (lastErr && now - lastErr.at < 600000) body.err = lastErr.msg;
    var remember = function () {
      sent[site] = now;
      try { sessionStorage.setItem(PROBLEM_KEY, JSON.stringify(sent)); } catch (e) {}
    };
    try {
      return fetch(url("/api/stats/problem"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        credentials: creds(),
        keepalive: true,
        cache: "no-store",
      }).then(function (r) {
        if (r.status === 429) { remember(); return "already"; }
        if (!r.ok) return "failed";
        remember();
        return "sent";
      }, function () { return "failed"; });
    } catch (e) { return Promise.resolve("failed"); }
  }

  window.LunarStats = {
    /* extra (proxy reliability, proxy.js): relay kind, error category, the
     * failing site's registrable domain, and for a relay switch to / ok. */
    event: function (type, id, extra) {
      var body = { type: String(type || ""), id: id == null ? undefined : String(id).slice(0, 48) };
      if (extra) {
        if (extra.relay) body.relay = String(extra.relay).slice(0, 32);
        if (extra.cat) body.cat = String(extra.cat).slice(0, 16);
        if (extra.site) body.site = String(extra.site).slice(0, 80);
        if (extra.to) body.to = String(extra.to).slice(0, 32);
        if (typeof extra.ok === "boolean") body.ok = extra.ok;
      }
      post("/api/stats/event", body);
    },
    report: report,
    problem: problem,
  };
})();
