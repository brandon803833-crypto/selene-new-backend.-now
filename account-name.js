/* Lunar — change your display name (docs/accounts.md).
 * The username stays the sign-in name; the display name is what chat shows.
 * Once every 7 days; the next allowed date is shown. Names are only ever put
 * on the page with textContent. */
(function () {
  "use strict";
  var form = document.getElementById("acct-name-form");
  if (!form) return;
  var input = document.getElementById("acct-name-input");
  var msg = document.getElementById("acct-name-msg");
  var nextEl = document.getElementById("acct-name-next");
  var userEl = document.getElementById("acct-name-user");
  var btn = form.querySelector("button");
  var NAME_RE = /^[a-zA-Z0-9_-]{3,16}$/;

  function note(text, good) {
    msg.textContent = text || "";
    msg.hidden = !text;
    msg.classList.toggle("ok", !!good);
  }
  function fmtDate(ms) {
    try { return new Date(ms).toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" }); } catch (e) { return new Date(ms).toDateString(); }
  }
  function account() { return window.LunarAuth && window.LunarAuth.getAccount ? window.LunarAuth.getAccount() : null; }

  function render() {
    var acc = account();
    if (!acc) return;
    userEl.textContent = "@" + acc.username;
    if (!input.value) input.placeholder = acc.displayName || acc.username;
    var wait = acc.nextNameChange && acc.nextNameChange > Date.now();
    nextEl.hidden = !wait;
    nextEl.textContent = wait ? "You can change it again on " + fmtDate(acc.nextNameChange) + "." : "";
    input.disabled = !!wait;
    btn.disabled = !!wait;
  }

  form.addEventListener("submit", async function (e) {
    e.preventDefault();
    var name = (input.value || "").trim();
    if (!NAME_RE.test(name)) return note("Names are 3–16 characters: letters, numbers, _ or -.");
    var acc = account();
    if (acc && name === (acc.displayName || acc.username)) return note("That's already your name.");
    btn.disabled = true;
    try {
      var u = window.LunarBackend ? window.LunarBackend.http("/api/auth/name") : "/api/auth/name";
      var creds = window.LunarBackend ? window.LunarBackend.credentials() : "same-origin";
      var headers = { "Content-Type": "application/json" };
      var tok = ""; try { tok = localStorage.getItem("lunar:auth-token") || ""; } catch (err) {}
      if (tok && window.LunarBackend && window.LunarBackend.crossOrigin) headers.Authorization = "Bearer " + tok;
      var r = await fetch(u, { method: "POST", credentials: creds, headers: headers, body: JSON.stringify({ name: name }) });
      var d = await r.json().catch(function () { return {}; });
      if (!r.ok) { note(d.error || "Couldn't change it — try again."); return; }
      input.value = "";
      note("Done ✓ You're now " + name + " in chat.", true);
      if (window.LunarAuth && window.LunarAuth.refresh) await window.LunarAuth.refresh();
    } catch (err) {
      note("Connection failed — try again.");
    } finally {
      render();
      if (!nextEl.hidden) btn.disabled = true; else btn.disabled = false;
    }
  });

  window.addEventListener("lunar:auth", render);
  var box = document.getElementById("acct-name-box");
  if (box) box.addEventListener("toggle", function () { if (box.open) render(); });
  render();
})();
