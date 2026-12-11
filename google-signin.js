/* Lunar — "Sign in with Google" (docs/google-signin.md).
 * Once the page has loaded, asks the server whether Google is on
 * (/api/auth/config). Only then loads its stylesheet and Google's script and
 * shows the button: while it is off, the first load pays nothing for it.
 * (Changing google-signin.css? Bump its ?v= below.) Google gives us an ID token; the
 * server checks it and keeps only Google's account number.
 * One callback: signed out → sign in / sign up; signed in → link, or confirm
 * deleting a Google-only account.
 */
(function () {
  "use strict";
  var box = document.getElementById("acct-google");
  if (!box) return;
  var msgEl = document.getElementById("acct-google-msg");
  var nameForm = document.getElementById("acct-google-name");
  var nameInput = document.getElementById("acct-google-user");
  var linkBox = document.getElementById("acct-google-box");
  var linkMsg = document.getElementById("acct-google-link-msg");
  var unlinkBtn = document.getElementById("acct-google-unlink");
  var stateEl = document.getElementById("acct-google-state");
  var pendingCredential = null; // kept while a new Google user picks a username
  var pendingDelete = null;     // the delete form's message element
  var ready = false;

  function http(p) { return window.LunarBackend ? window.LunarBackend.http(p) : p; }
  function creds() { return window.LunarBackend ? window.LunarBackend.credentials() : "same-origin"; }
  function auth() { return window.LunarAuth; }
  function account() { return auth() && auth().getAccount ? auth().getAccount() : null; }
  function say(el, text, good) {
    if (!el) return;
    el.textContent = text || "";
    el.hidden = !text;
    el.classList.toggle("ok", !!good);
  }

  function renderLinkBox() {
    var acc = account();
    if (!linkBox || !ready) return;
    linkBox.hidden = !acc;
    if (!acc) return;
    stateEl.textContent = acc.googleOnly ? "This account signs in with Google." : acc.google ? "Google is linked: you can sign in with it too." : "Link a Google account to sign in with it too.";
    unlinkBtn.hidden = !acc.google || !!acc.googleOnly;
    document.getElementById("acct-google-link-btn").hidden = !!acc.google && !pendingDelete;
  }

  async function onCredential(resp) {
    var credential = resp && resp.credential;
    if (!credential) return;
    var a = auth();
    if (!a) return;
    try {
      if (pendingDelete) {
        var del = await a.post("/api/auth/delete", { credential: credential });
        var dm = pendingDelete; pendingDelete = null;
        if (!del.ok) { say(dm, del.data.error || "Couldn't delete it — try again."); renderLinkBox(); return; }
        a.accept(null);
        return;
      }
      if (account()) {
        var l = await a.post("/api/auth/google/link", { credential: credential });
        if (!l.ok) return say(linkMsg, l.data.error || "Couldn't link it — try again.");
        a.update(l.data.account);
        say(linkMsg, "Google linked ✓", true);
        renderLinkBox();
        return;
      }
      await signIn(credential, "");
    } catch (e) {
      say(account() ? linkMsg : msgEl, "Connection failed — try again.");
    }
  }

  async function signIn(credential, username) {
    var r = await auth().post("/api/auth/google", username ? { credential: credential, username: username } : { credential: credential });
    if (r.ok) {
      pendingCredential = null;
      nameForm.hidden = true;
      say(msgEl, "");
      auth().accept(r.data);
      return;
    }
    if (r.data.needUsername) {
      pendingCredential = credential;
      nameForm.hidden = false;
      say(msgEl, username ? r.data.error : "New here: pick a username for your account.", !username);
      setTimeout(function () { nameInput.focus(); }, 30);
      return;
    }
    say(msgEl, r.data.error || "Google sign-in didn't work — try again.");
  }

  nameForm.addEventListener("submit", function (e) {
    e.preventDefault();
    var u = (nameInput.value || "").trim();
    if (u.length < 3) return say(msgEl, "Enter a username (3–16 letters, numbers, _ or -).");
    if (!pendingCredential) return say(msgEl, "Press the Google button again.");
    signIn(pendingCredential, u).catch(function () { say(msgEl, "Connection failed — try again."); });
  });

  unlinkBtn.addEventListener("click", async function () {
    var r = await auth().post("/api/auth/google/unlink", {});
    if (!r.ok) return say(linkMsg, r.data.error || "Couldn't unlink it — try again.");
    auth().update(r.data.account);
    say(linkMsg, "Google unlinked.", true);
    renderLinkBox();
  });

  function blocked() {
    // Google's script can't load (blocked network): say so instead of a dead button.
    document.getElementById("acct-google-btn").hidden = true;
    say(msgEl, "Google sign-in is blocked on this network. Use a username and password instead.");
    if (linkBox) linkBox.hidden = true;
  }

  function start(clientId) {
    var s = document.createElement("script");
    s.src = "https://accounts.google.com/gsi/client";
    s.async = true;
    s.onerror = blocked;
    s.onload = function () {
      var g = window.google && window.google.accounts && window.google.accounts.id;
      if (!g) return blocked();
      g.initialize({ client_id: clientId, callback: onCredential, ux_mode: "popup", auto_select: false, cancel_on_tap_outside: true });
      var opts = { theme: "filled_black", size: "large", shape: "pill", text: "continue_with", width: 280 };
      g.renderButton(document.getElementById("acct-google-btn"), opts);
      g.renderButton(document.getElementById("acct-google-link-btn"), Object.assign({}, opts, { text: "signin_with" }));
      ready = true;
      renderLinkBox();
    };
    document.head.appendChild(s);
    var css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "/assets/css/google-signin.css?v=1";
    document.head.appendChild(css);
    box.hidden = false;
  }

  window.addEventListener("lunar:auth", renderLinkBox);
  window.addEventListener("lunar:account", renderLinkBox);

  window.LunarGoogle = {
    highlight: function () {
      if (box.hidden) return;
      box.classList.add("acct-google-hl");
      setTimeout(function () { box.classList.remove("acct-google-hl"); }, 2400);
    },
    confirmDelete: function (msg) {
      if (!ready) return say(msg, "Google sign-in isn't available right now, so this account can't be deleted here. Ask the owner.");
      pendingDelete = msg;
      if (linkBox) { linkBox.hidden = false; linkBox.open = true; }
      document.getElementById("acct-google-link-btn").hidden = false;
      say(msg, "Press the Google button above to confirm it's you.", true);
    },
  };

  function check() {
    fetch(http("/api/auth/config"), { credentials: creds() })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { if (d && d.google && d.google.clientId) start(d.google.clientId); })
      .catch(function () {});
  }
  if (document.readyState === "complete") check();
  else window.addEventListener("load", check, { once: true });
})();
