/* Lunar — earns the relay pass in the background (docs/pow-check.md).
 *
 * After the page has loaded and gone idle, it asks for a small puzzle
 * (/api/pow/challenge), solves it in a Web Worker (pow-worker.js, about a
 * second at most on a slow Chromebook) and sends the answer back; the server
 * sets the lunar_pass cookie for 30 minutes. It renews it before it runs out
 * while the tab is open, and retries quietly on failure. No UI.
 *
 *   window.LunarPass.ready(ms)  → Promise<boolean>: a pass is in place
 *                                 (proxy.js waits for it when the server requires one)
 *   window.LunarPass.required   → the server wants pages to wait for it
 *   window.LunarPass.known      → the server has said whether it wants a pass
 *   window.LunarPass.needed()   → Promise<boolean>: wait for a pass before using
 *                                 Lunar's own relay (true until the server says
 *                                 it doesn't need one, then resolves at once)
 *   window.LunarPass.token      → the pass itself ("" if none), for Lunar's relay nodes
 */
(function () {
  "use strict";
  if (window.LunarPass) return;
  var have = false, required = false, known = false, exp = 0, token = "", running = null, waiters = [], timer = null;

  function settle(ok) { var w = waiters; waiters = []; w.forEach(function (f) { f(ok); }); }

  function solve(ch) {
    return new Promise(function (resolve, reject) {
      var w;
      try { w = new Worker("/assets/js/pow-worker.js?v=1"); } catch (e) { reject(e); return; }
      var t = setTimeout(function () { w.terminate(); reject(new Error("timeout")); }, 30000);
      w.onmessage = function (m) { clearTimeout(t); w.terminate(); m.data && m.data.error ? reject(new Error(m.data.error)) : resolve(m.data); };
      w.onerror = function (e) { clearTimeout(t); w.terminate(); reject(new Error(e.message || "worker error")); };
      w.postMessage({ challenge: ch.challenge, salt: ch.salt, maxnumber: ch.maxnumber });
    });
  }

  function earn(attempt) {
    if (running) return running;
    running = (async function () {
      var ch = await (await fetch("/api/pow/challenge", { cache: "no-store", credentials: "same-origin" })).json();
      required = !!ch.required;
      known = true;
      // No pass needed: nobody has to wait for the puzzle to be solved.
      if (!required) settle(false);
      var r = await solve(ch);
      var payload = { algorithm: ch.algorithm, challenge: ch.challenge, number: r.number, salt: ch.salt, signature: ch.signature };
      var v = await fetch("/api/pow/verify", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ payload: payload, ms: r.ms }) });
      if (!v.ok) throw new Error("verify " + v.status);
      var d = await v.json();
      have = true; exp = (d.exp || 0) * 1000; token = typeof d.pass === "string" ? d.pass : "";
      settle(true);
      schedule(Math.max(60000, exp - Date.now() - 5 * 60000)); // renew 5 min early
    })().catch(function () {
      settle(have && exp > Date.now());
      schedule(Math.min(5 * 60000, 15000 * Math.pow(2, attempt || 0)), (attempt || 0) + 1);
    }).finally(function () { running = null; });
    return running;
  }

  function schedule(ms, attempt) {
    clearTimeout(timer);
    timer = setTimeout(function () { earn(attempt || 0); }, ms);
  }

  window.LunarPass = {
    get required() { return required; },
    get known() { return known; },
    get valid() { return have && exp > Date.now(); },
    // The signed pass, for Lunar's relay nodes on other domains (proxy.js adds it to their URL).
    get token() { return have && exp > Date.now() ? token : ""; },
    ready: function (ms) {
      if (have && exp > Date.now()) return Promise.resolve(true);
      earn(0);
      return new Promise(function (resolve) {
        waiters.push(resolve);
        setTimeout(function () { resolve(have && exp > Date.now()); }, ms || 5000);
      });
    },
  };

  /* Before Lunar's own relay is used: a click can come before the background
   * check has even asked the server whether a pass is needed (required is
   * still false then). Until it knows, it waits as if one is. Without this a
   * quick click opened /wisp/ with no cookie (401) and fell back to Bare,
   * which needs the pass too. */
  window.LunarPass.needed = function (ms) {
    if (window.LunarPass.valid || (known && !required)) return Promise.resolve(window.LunarPass.valid);
    return window.LunarPass.ready(ms);
  };

  // Start once the page is idle, so it never competes with the first paint.
  function start() { (window.requestIdleCallback || function (f) { setTimeout(f, 1500); })(function () { earn(0); }, { timeout: 4000 }); }
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);
})();
