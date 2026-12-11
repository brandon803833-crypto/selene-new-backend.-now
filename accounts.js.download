/* Lunar — privacy-first Accounts UI (username + password, HttpOnly session cookie).
 * Unlocks DMs & Group Chats in Lunar Chat. Exposes window.LunarAuth. */
(function () {
  "use strict";

  var btn = document.getElementById("btn-account");
  var modal = document.getElementById("account-modal");
  if (!btn || !modal) return;

  var labelEl = btn.querySelector(".acct-label");
  var tabBtns = modal.querySelectorAll(".acct-tab");
  var form = document.getElementById("account-form");
  var signedBox = document.getElementById("account-signed");
  var userInput = document.getElementById("acct-user");
  var passInput = document.getElementById("acct-pass");
  var errEl = document.getElementById("acct-error");
  var submitBtn = document.getElementById("acct-submit");
  var signedName = document.getElementById("acct-signed-name");
  var logoutBtn = document.getElementById("acct-logout");

  var mode = "login"; // "login" | "register"
  var currentAccount = null;

  function showErr(msg) {
    if (!errEl) return;
    errEl.textContent = msg || "";
    errEl.hidden = !msg;
  }

  function setMode(next) {
    mode = next === "register" ? "register" : "login";
    tabBtns.forEach(function (b) {
      b.classList.toggle("active", b.getAttribute("data-mode") === mode);
    });
    if (submitBtn) submitBtn.textContent = mode === "register" ? "Create account" : "Sign in";
    if (passInput) {
      passInput.autocomplete = mode === "register" ? "new-password" : "current-password";
      passInput.placeholder = mode === "register" ? "At least 10 characters, not a common one" : "Your password";
    }
    showErr("");
  }

  function render() {
    var loggedIn = !!currentAccount;
    btn.classList.toggle("signed-in", loggedIn);
    if (labelEl) labelEl.textContent = loggedIn ? "@" + currentAccount.username : "Sign in";
    btn.title = loggedIn ? "Signed in as @" + currentAccount.username : "Sign in or create an account";
    if (form) form.hidden = loggedIn;
    if (signedBox) signedBox.hidden = !loggedIn;
    var tabsWrap = modal.querySelector(".acct-tabs");
    if (tabsWrap) tabsWrap.hidden = loggedIn;
    if (signedName && currentAccount) signedName.textContent = (currentAccount.displayName && currentAccount.displayName !== currentAccount.username ? currentAccount.displayName + " · " : "") + "@" + currentAccount.username;
    var weakEl = document.getElementById("acct-weak");
    var weak = !!(currentAccount && currentAccount.weakPassword);
    if (weakEl) weakEl.hidden = !weak;
    var pwBox = document.getElementById("acct-pw-box");
    if (pwBox && weak) pwBox.open = true;
    // Google-only accounts have no password to change or type.
    var gOnly = !!(currentAccount && currentAccount.googleOnly);
    if (pwBox) pwBox.hidden = gOnly;
    var delPass = document.getElementById("acct-del-pass-field");
    if (delPass) delPass.hidden = gOnly;
    btn.classList.toggle("needs-attention", weak);
  }

  function notifyAuth() {
    try {
      window.dispatchEvent(new CustomEvent("lunar:auth", { detail: { account: currentAccount } }));
    } catch (e) {}
  }

  var AUTH_TOK_KEY = "lunar:auth-token";
  function getAuthToken() {
    try { return localStorage.getItem(AUTH_TOK_KEY) || ""; } catch (e) { return ""; }
  }
  function setAuthToken(tok) {
    try {
      if (tok) localStorage.setItem(AUTH_TOK_KEY, tok);
      else localStorage.removeItem(AUTH_TOK_KEY);
    } catch (e) {}
  }
  var DEVICE_KEY = "lunar:device";
  function authHeaders(extra) {
    var h = Object.assign({}, extra || {});
    // Copy of the random device id (docs/signup-limits.md): restores the cookie if it was cleared.
    try { var dev = localStorage.getItem(DEVICE_KEY) || ""; if (/^[a-f0-9]{32}$/.test(dev)) h["X-Lunar-Device"] = dev; } catch (e) {}
    var tok = getAuthToken();
    if (tok && window.LunarBackend && window.LunarBackend.crossOrigin) {
      h.Authorization = "Bearer " + tok;
    }
    return h;
  }

  async function refresh() {
    try {
      var u = window.LunarBackend ? window.LunarBackend.http("/api/auth/me") : "/api/auth/me";
      var creds = window.LunarBackend ? window.LunarBackend.credentials() : "same-origin";
      var r = await fetch(u, { credentials: creds, headers: authHeaders() });
      if (r.ok) {
        var d = await r.json();
        currentAccount = d && d.account ? d.account : null;
        if (d && /^[a-f0-9]{32}$/.test(d.device || "")) { try { localStorage.setItem(DEVICE_KEY, d.device); } catch (e) {} }
        if (!currentAccount && getAuthToken()) setAuthToken("");
      }
    } catch (e) {}
    render();
    // Quiet "who's signed in" for page features (custom themes); lunar:auth is
    // only for real sign-in/out, since chat reconnects on it.
    try { window.dispatchEvent(new CustomEvent("lunar:account", { detail: { account: currentAccount } })); } catch (e) {}
    return currentAccount;
  }

  function open(initialMode) {
    if (initialMode) setMode(initialMode);
    render();
    showErr("");
    modal.hidden = false;
    if (!currentAccount && userInput) {
      setTimeout(function () { userInput.focus(); }, 60);
    }
  }

  btn.addEventListener("click", function () { open(); });

  tabBtns.forEach(function (b) {
    b.addEventListener("click", function () { setMode(b.getAttribute("data-mode")); });
  });

  if (form) {
    form.addEventListener("submit", async function (e) {
      e.preventDefault();
      showErr("");
      var username = (userInput.value || "").trim();
      var password = passInput.value || "";
      if (username.length < 3) return showErr("Enter a username (3–16 letters, numbers, _ or -).");
      if (mode === "register" && password.length < 10) return showErr("Use a password with at least 10 characters.");
      if (!password) return showErr("Enter your password.");

      submitBtn.disabled = true;
      var origLabel = submitBtn.textContent;
      submitBtn.textContent = mode === "register" ? "Creating account…" : "Signing in…";
      try {
        var endpoint = mode === "register" ? "/api/auth/register" : "/api/auth/login";
        var u = window.LunarBackend ? window.LunarBackend.http(endpoint) : endpoint;
        var creds = window.LunarBackend ? window.LunarBackend.credentials() : "same-origin";
        var r = await fetch(u, {
          method: "POST",
          credentials: creds,
          headers: authHeaders({ "Content-Type": "application/json" }),
          body: JSON.stringify({ username: username, password: password })
        });
        var d = await r.json().catch(function () { return {}; });
        if (!r.ok) {
          showErr(d.error || "Could not sign in — check your username and password and try again.");
          if (d.googleOnly && window.LunarGoogle) window.LunarGoogle.highlight();
          return;
        }
        if (d.authToken) setAuthToken(d.authToken);
        currentAccount = d.account || null;
        passInput.value = "";
        render();
        // An older, short or common password: keep the box open and ask to change it.
        if (currentAccount && currentAccount.weakPassword) open();
        else modal.hidden = true;
        notifyAuth();
      } catch (err) {
        showErr("Connection failed — check your internet and try again.");
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = origLabel;
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async function () {
      logoutBtn.disabled = true;
      try {
        var u = window.LunarBackend ? window.LunarBackend.http("/api/auth/logout") : "/api/auth/logout";
        var creds = window.LunarBackend ? window.LunarBackend.credentials() : "same-origin";
        await fetch(u, { method: "POST", credentials: creds, headers: authHeaders() });
      } catch (e) {}
      setAuthToken("");
      currentAccount = null;
      logoutBtn.disabled = false;
      render();
      modal.hidden = true;
      notifyAuth();
    });
  }

  async function post(endpoint, body) {
    var u = window.LunarBackend ? window.LunarBackend.http(endpoint) : endpoint;
    var creds = window.LunarBackend ? window.LunarBackend.credentials() : "same-origin";
    var r = await fetch(u, { method: "POST", credentials: creds, headers: authHeaders({ "Content-Type": "application/json" }), body: JSON.stringify(body) });
    var d = await r.json().catch(function () { return {}; });
    return { ok: r.ok, data: d };
  }
  function note(el, msg, good) {
    if (!el) return;
    el.textContent = msg || "";
    el.hidden = !msg;
    el.classList.toggle("ok", !!good);
  }

  var pwForm = document.getElementById("acct-pw-form");
  if (pwForm) {
    pwForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      var msg = document.getElementById("acct-pw-msg");
      var cur = document.getElementById("acct-pw-current");
      var next = document.getElementById("acct-pw-next");
      if (!cur.value) return note(msg, "Enter your current password.");
      if ((next.value || "").length < 10) return note(msg, "Use at least 10 characters for the new password.");
      var b = pwForm.querySelector("button");
      b.disabled = true;
      try {
        var res = await post("/api/auth/password", { current: cur.value, next: next.value });
        if (!res.ok) return note(msg, res.data.error || "Couldn't change it — try again.");
        cur.value = ""; next.value = "";
        currentAccount = res.data.account || currentAccount;
        note(msg, "Password changed ✓ You've been signed out everywhere else.", true);
        render();
      } catch (err) {
        note(msg, "Connection failed — try again.");
      } finally { b.disabled = false; }
    });
  }

  var delForm = document.getElementById("acct-del-form");
  if (delForm) {
    delForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      var msg = document.getElementById("acct-del-msg");
      var pass = document.getElementById("acct-del-pass");
      if (currentAccount && currentAccount.googleOnly) {
        // No password: confirm with Google instead (google-signin.js).
        if (!window.confirm("Delete @" + currentAccount.username + " for good? Your chat name, DMs, messages, settings and synced data (bookmarks, game saves) are deleted too. This can't be undone.")) return;
        if (window.LunarGoogle) window.LunarGoogle.confirmDelete(msg);
        return;
      }
      if (!pass.value) return note(msg, "Enter your password to confirm.");
      if (!window.confirm("Delete @" + (currentAccount ? currentAccount.username : "") + " for good? Your chat name, DMs, messages, settings and synced data (bookmarks, game saves) are deleted too. This can't be undone.")) return;
      var b = delForm.querySelector("button");
      b.disabled = true;
      try {
        var res = await post("/api/auth/delete", { password: pass.value });
        if (!res.ok) return note(msg, res.data.error || "Couldn't delete it — try again.");
        pass.value = "";
        setAuthToken("");
        try { localStorage.removeItem("lunar:chat"); } catch (err) {} // chat name + token
        currentAccount = null;
        render();
        modal.hidden = true;
        notifyAuth();
      } catch (err) {
        note(msg, "Connection failed — try again.");
      } finally { b.disabled = false; }
    });
  }

  /* google-signin.js hands a finished sign-in (or delete) back here. */
  function accept(d) {
    if (d && d.authToken) setAuthToken(d.authToken);
    currentAccount = d ? d.account || null : null;
    if (!currentAccount) { setAuthToken(""); try { localStorage.removeItem("lunar:chat"); } catch (e) {} }
    render();
    modal.hidden = true;
    notifyAuth();
  }
  function update(account) { if (account) { currentAccount = account; render(); } }

  window.LunarAuth = {
    open: open,
    refresh: refresh,
    getAccount: function () { return currentAccount; },
    post: post,
    accept: accept,
    update: update
  };

  refresh();
})();
