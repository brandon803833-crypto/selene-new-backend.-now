/* Lunar — lightweight internationalization (i18n).
 * Auto-detects navigator.language on first visit and lets users override
 * their preferred language in Settings. Supports LTR and RTL (Arabic). */
(function () {
  "use strict";
  // The site's name in visible text (brand-config.js; src/brand.mjs).
  var brandText = self.lunarBrandText || function (s) { return s; };

  var LS_KEY = "lunar:lang";

  var DICT = {
    en: {
      searchPlaceholder: "search the web or enter a url…",
      launch: "Launch",
      apps: "Apps",
      appsSub: "YouTube · Discord · more",
      games: "Games",
      chat: "Chat",
      chatSub: "global · dms · groups",
      proxy: "Proxy",
      proxySub: "browse any site",
      signIn: "Sign in",
      settings: "Settings",
      language: "Language",
      theme: "Theme",
      searchEngine: "Search engine",
      transport: "Transport",
      accountTitle: "Lunar Account",
      createAccount: "Create account",
      signOut: "Sign out",
      username: "Username",
      password: "Password"
    },
    es: {
      searchPlaceholder: "busca en la web o ingresa una url…",
      launch: "Abrir",
      apps: "Apps",
      appsSub: "YouTube · Discord · más",
      games: "Juegos",
      chat: "Chat",
      chatSub: "global · mensajes · grupos",
      proxy: "Proxy",
      proxySub: "navega cualquier sitio",
      signIn: "Iniciar sesión",
      settings: "Ajustes",
      language: "Idioma",
      theme: "Tema",
      searchEngine: "Buscador",
      transport: "Transporte",
      accountTitle: "Cuenta de Lunar",
      createAccount: "Crear cuenta",
      signOut: "Cerrar sesión",
      username: "Usuario",
      password: "Contraseña"
    },
    fr: {
      searchPlaceholder: "rechercher sur le web ou entrer une url…",
      launch: "Lancer",
      apps: "Apps",
      appsSub: "YouTube · Discord · plus",
      games: "Jeux",
      chat: "Chat",
      chatSub: "global · messages · groupes",
      proxy: "Proxy",
      proxySub: "naviguer partout",
      signIn: "Connexion",
      settings: "Paramètres",
      language: "Langue",
      theme: "Thème",
      searchEngine: "Moteur de recherche",
      transport: "Transport",
      accountTitle: "Compte Lunar",
      createAccount: "Créer un compte",
      signOut: "Déconnexion",
      username: "Nom d'utilisateur",
      password: "Mot de passe"
    },
    pt: {
      searchPlaceholder: "pesquise na web ou digite uma url…",
      launch: "Abrir",
      apps: "Apps",
      appsSub: "YouTube · Discord · mais",
      games: "Jogos",
      chat: "Chat",
      chatSub: "global · dms · grupos",
      proxy: "Proxy",
      proxySub: "navegue qualquer site",
      signIn: "Entrar",
      settings: "Configurações",
      language: "Idioma",
      theme: "Tema",
      searchEngine: "Mecanismo de busca",
      transport: "Transporte",
      accountTitle: "Conta Lunar",
      createAccount: "Criar conta",
      signOut: "Sair",
      username: "Usuário",
      password: "Senha"
    },
    de: {
      searchPlaceholder: "im web suchen oder url eingeben…",
      launch: "Starten",
      apps: "Apps",
      appsSub: "YouTube · Discord · mehr",
      games: "Spiele",
      chat: "Chat",
      chatSub: "global · dms · gruppen",
      proxy: "Proxy",
      proxySub: "jede seite öffnen",
      signIn: "Anmelden",
      settings: "Einstellungen",
      language: "Sprache",
      theme: "Design",
      searchEngine: "Suchmaschine",
      transport: "Transport",
      accountTitle: "Lunar-Konto",
      createAccount: "Konto erstellen",
      signOut: "Abmelden",
      username: "Benutzername",
      password: "Passwort"
    },
    ja: {
      searchPlaceholder: "ウェブ検索またはURLを入力…",
      launch: "開く",
      apps: "アプリ",
      appsSub: "YouTube · Discord · その他",
      games: "ゲーム",
      chat: "チャット",
      chatSub: "全体 · DM · グループ",
      proxy: "プロキシ",
      proxySub: "あらゆるサイトを閲覧",
      signIn: "ログイン",
      settings: "設定",
      language: "言語",
      theme: "テーマ",
      searchEngine: "検索エンジン",
      transport: "トランスポート",
      accountTitle: "Lunar アカウント",
      createAccount: "アカウント作成",
      signOut: "ログアウト",
      username: "ユーザー名",
      password: "パスワード"
    },
    ko: {
      searchPlaceholder: "웹 검색 또는 URL 입력…",
      launch: "열기",
      apps: "앱",
      appsSub: "YouTube · Discord · 더보기",
      games: "게임",
      chat: "채팅",
      chatSub: "전체 · DM · 그룹",
      proxy: "프록시",
      proxySub: "모든 사이트 탐색",
      signIn: "로그인",
      settings: "설정",
      language: "언어",
      theme: "테마",
      searchEngine: "검색 엔진",
      transport: "전송 방식",
      accountTitle: "Lunar 계정",
      createAccount: "계정 만들기",
      signOut: "로그아웃",
      username: "사용자 이름",
      password: "비밀번호"
    },
    zh: {
      searchPlaceholder: "搜索网页或输入网址…",
      launch: "打开",
      apps: "应用",
      appsSub: "YouTube · Discord · 更多",
      games: "游戏",
      chat: "聊天",
      chatSub: "全局 · 私信 · 群组",
      proxy: "代理",
      proxySub: "浏览任意网站",
      signIn: "登录",
      settings: "设置",
      language: "语言",
      theme: "主题",
      searchEngine: "搜索引擎",
      transport: "传输方式",
      accountTitle: "Lunar 账号",
      createAccount: "创建账号",
      signOut: "退出登录",
      username: "用户名",
      password: "密码"
    },
    ar: {
      searchPlaceholder: "ابحث في الويب أو أدخل رابطاً…",
      launch: "فتح",
      apps: "التطبيقات",
      appsSub: "YouTube · Discord · المزيد",
      games: "الألعاب",
      chat: "الدردشة",
      chatSub: "عام · خاص · مجموعات",
      proxy: "البروكسي",
      proxySub: "تصفح أي موقع",
      signIn: "تسجيل الدخول",
      settings: "الإعدادات",
      language: "اللغة",
      theme: "المظهر",
      searchEngine: "محرك البحث",
      transport: "النقل",
      accountTitle: "حساب Lunar",
      createAccount: "إنشاء حساب",
      signOut: "تسجيل الخروج",
      username: "اسم المستخدم",
      password: "كلمة المرور"
    }
  };

  function normalizeLang(raw) {
    var s = String(raw || "").trim().toLowerCase();
    if (!s || s === "auto") return "";
    // Preserve Chinese script tags (zh-cn / zh-tw); otherwise use primary 2-3 letter subtag.
    if (/^zh-(tw|hk|hant)/i.test(s)) return "zh-tw";
    if (/^zh/i.test(s)) return "zh";
    var base = s.split(/[-_]/)[0];
    return /^[a-z]{2,3}$/.test(base) ? base : "";
  }

  function detectLang() {
    var list = (navigator.languages && navigator.languages.length) ? navigator.languages : [navigator.language || "en"];
    for (var i = 0; i < list.length; i++) {
      var code = normalizeLang(list[i]);
      if (code) return code;
    }
    return "en";
  }

  function savedPref() {
    try { return localStorage.getItem(LS_KEY) || "auto"; } catch (e) { return "auto"; }
  }

  function resolveLang(pref) {
    if (!pref || pref === "auto") return detectLang();
    return normalizeLang(pref) || "en";
  }

  function setText(sel, val) {
    var el = document.querySelector(sel);
    if (el && val) el.textContent = brandText(val);
  }

  function apply(pref) {
    var lang = resolveLang(pref);
    // Other scripts (the announcement bar) follow language changes.
    setTimeout(function () { try { window.dispatchEvent(new CustomEvent("lunar:lang", { detail: { lang: lang } })); } catch (e) {} }, 0);
    var uiKey = lang.split("-")[0];
    var t = DICT[uiKey] || DICT.en;
    document.documentElement.lang = lang;
    document.documentElement.dir = (uiKey === "ar" || uiKey === "he" || uiKey === "fa" || uiKey === "ur") ? "rtl" : "ltr";

    var q = document.getElementById("q");
    if (q) q.placeholder = t.searchPlaceholder;
    setText(".launch-btn span", t.launch);

    setText('.section-btn[data-section="apps"] .sec-title', t.apps);
    setText('.section-btn[data-section="apps"] .sec-sub', t.appsSub);
    setText('.section-btn[data-section="games"] .sec-title', t.games);
    setText('.section-btn[data-section="chat"] .sec-title', t.chat);
    setText('.section-btn[data-section="chat"] .sec-sub', t.chatSub);
    setText('.section-btn[data-section="proxy"] .sec-title', t.proxy);
    setText('.section-btn[data-section="proxy"] .sec-sub', t.proxySub);

    var acctBtn = document.getElementById("btn-account");
    if (acctBtn && !acctBtn.classList.contains("signed-in")) {
      setText("#btn-account .acct-label", t.signIn);
    }
    setText("#settings-modal .modal-head h2", t.settings);
    setText("#account-modal .modal-head h2", t.accountTitle);
    setText('#account-modal .acct-tab[data-mode="login"]', t.signIn);
    setText('#account-modal .acct-tab[data-mode="register"]', t.createAccount);
    setText("#acct-logout", t.signOut);
  }

  var AUTO_KEY = "lunar:auto-translate";
  var trCache = Object.create(null);

  function autoTranslateEnabled() {
    try {
      var v = localStorage.getItem(AUTO_KEY);
      if (v === "1") return true;
      if (v === "0") return false;
    } catch (e) {}
    // On by default for everyone (English included); a saved choice wins.
    return true;
  }

  /* Translating INTO English: a message that's plainly English already isn't
   * sent to the translator (saves requests; a whole school shares one IP and
   * its rate limit). Plain ASCII and mostly common English words. */
  var EN_COMMON = {};
  ("the a an and or but is are was were be been am i you he she it we they me my your our their this that these those " +
    "what who how why when where which do does did not no yes to of in on at for with from by as so if then than just " +
    "have has had can could will would should get got go going know like lol ok okay im dont cant its thats u ur").split(" ")
    .forEach(function (w) { EN_COMMON[w] = 1; });
  function looksEnglish(text) {
    if (/[^\x00-\x7f]/.test(text)) return false;
    var words = String(text).toLowerCase().match(/[a-z']+/g) || [];
    if (words.length < 2) return true; // "ok", "hi": nothing to translate
    var hits = 0;
    for (var i = 0; i < words.length; i++) if (EN_COMMON[words[i].replace(/'/g, "")]) hits++;
    return hits / words.length >= 0.3;
  }

  function shouldSkipText(s) {
    if (!s || s.length < 2) return true;
    if (/^https?:\/\/\S+$/i.test(s)) return true;
    // Skip strings with no letters (only emojis, digits, spaces, punctuation)
    try { if (!/\p{L}/u.test(s)) return true; } catch (e) {}
    return false;
  }

  async function translateText(text) {
    var clean = String(text || "").trim();
    var target = resolveLang(savedPref());
    if (shouldSkipText(clean)) return { text: clean, translated: false, ok: true };
    var key = target + ":" + clean;
    if (trCache[key]) return trCache[key];
    try {
      var trUrl = window.LunarBackend ? window.LunarBackend.http("/api/translate") : "/api/translate";
      var r = await fetch(trUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: clean, target: target })
      });
      if (!r.ok) return { text: clean, translated: false, ok: false };
      var d = await r.json();
      var outText = (d && typeof d.text === "string" && d.text.trim()) ? d.text.trim() : clean;
      var ok = d && d.ok !== false;
      var changed = ok && outText.toLowerCase() !== clean.toLowerCase();
      var res = { text: outText, translated: changed, detected: (d && d.detected) || target, ok: ok };
      if (ok) trCache[key] = res;
      return res;
    } catch (e) {
      return { text: clean, translated: false, ok: false };
    }
  }

  async function translateBatch(texts, target) {
    try {
      var trUrl = window.LunarBackend ? window.LunarBackend.http("/api/translate") : "/api/translate";
      var r = await fetch(trUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ texts: texts, target: target })
      });
      if (!r.ok) return null;
      var d = await r.json();
      return Array.isArray(d && d.items) ? d.items : null;
    } catch (e) {
      return null;
    }
  }

  var scanTimer = null;
  var scanInFlight = false;
  var scanQueued = false;
  var dirtyNodes = new Set();
  var fullScanNeeded = false;

  function collectMsgNodes(root) {
    if (!root || root.nodeType !== 1) return [];
    if (root.matches && root.matches(".chat-msg-body, .chat-msg-text, .chat-text")) return [root];
    return root.querySelectorAll ? Array.prototype.slice.call(root.querySelectorAll(".chat-msg-body, .chat-msg-text, .chat-text")) : [];
  }

  function applyDomWrites(writes) {
    if (!writes.length) return;
    var applyNow = function () {
      for (var i = 0; i < writes.length; i++) {
        var w = writes[i];
        if (!w.el || !w.el.isConnected) continue;
        w.el.dataset.lunarTrLang = w.lang;
        if (w.el.textContent !== w.text) w.el.textContent = w.text;
        if (w.title) w.el.title = w.title;
        else w.el.removeAttribute("title");
      }
    };
    if (typeof requestAnimationFrame === "function") requestAnimationFrame(applyNow);
    else applyNow();
  }

  async function runChatScan() {
    var box = document.getElementById("chat-messages");
    if (!box) return;
    var enabled = autoTranslateEnabled();
    var target = resolveLang(savedPref());

    if (!enabled) {
      dirtyNodes.clear();
      fullScanNeeded = false;
      var allNodes = collectMsgNodes(box);
      var restores = [];
      for (var r = 0; r < allNodes.length; r++) {
        var rel = allNodes[r];
        if (rel.dataset.lunarOrig) {
          restores.push({ el: rel, text: rel.dataset.lunarOrig, title: "", lang: "" });
          delete rel.dataset.lunarTrLang;
        }
      }
      applyDomWrites(restores);
      return;
    }

    if (scanInFlight) {
      scanQueued = true;
      return;
    }

    var nodes;
    if (fullScanNeeded || !dirtyNodes.size) {
      fullScanNeeded = false;
      dirtyNodes.clear();
      nodes = collectMsgNodes(box);
    } else {
      nodes = Array.from(dirtyNodes);
      dirtyNodes.clear();
    }

    var pending = [];
    var cacheWrites = [];
    for (var n = 0; n < nodes.length; n++) {
      var el = nodes[n];
      if (!el || !el.isConnected) continue;
      if (el.dataset.lunarTrLang === target || el.dataset.lunarTrLang === target + ":err") continue;
      // Never waste CPU/network translating the user's own sent messages
      if (el.closest && el.closest(".chat-row.mine, .chat-msg.mine")) {
        el.dataset.lunarTrLang = target;
        continue;
      }
      var orig = el.dataset.lunarOrig || el.textContent || "";
      var clean = orig.trim();
      if (shouldSkipText(clean) || (/^en\b/i.test(target) && looksEnglish(clean))) {
        el.dataset.lunarTrLang = target;
        continue;
      }
      el.dataset.lunarOrig = orig;
      var hit = trCache[target + ":" + clean];
      if (hit) {
        cacheWrites.push({
          el: el,
          lang: target,
          text: (hit.translated && hit.text) ? hit.text : orig,
          title: (hit.translated && hit.text) ? ("Original: " + orig) : ""
        });
        continue;
      }
      pending.push({ el: el, orig: orig, clean: clean });
    }

    if (cacheWrites.length) applyDomWrites(cacheWrites);
    if (!pending.length) return;
    // Newest messages (bottom of the chat, what people are reading) first.
    pending.reverse();

    scanInFlight = true;
    try {
      for (var i = 0; i < pending.length; i += 20) {
        if (!autoTranslateEnabled() || resolveLang(savedPref()) !== target) break;
        var chunk = pending.slice(i, i + 20);
        var items = await translateBatch(chunk.map(function (c) { return c.clean; }), target);
        if (!items) {
          // Mark failed batch so we don't loop-retry on every message
          for (var f = 0; f < chunk.length; f++) chunk[f].el.dataset.lunarTrLang = target + ":err";
          break;
        }
        var batchWrites = [];
        for (var j = 0; j < chunk.length; j++) {
          var item = items[j];
          var c = chunk[j];
          if (!item || item.ok === false) {
            c.el.dataset.lunarTrLang = target + ":err";
            continue;
          }
          var outText = (typeof item.text === "string" && item.text.trim()) ? item.text.trim() : c.clean;
          var changed = outText.toLowerCase() !== c.clean.toLowerCase();
          var entry = { text: outText, translated: changed, detected: item.detected || target, ok: true };
          trCache[target + ":" + c.clean] = entry;
          batchWrites.push({
            el: c.el,
            lang: target,
            text: changed ? outText : c.orig,
            title: changed ? ("Original: " + c.orig) : ""
          });
        }
        applyDomWrites(batchWrites);
      }
    } finally {
      scanInFlight = false;
      if (scanQueued || dirtyNodes.size || fullScanNeeded) {
        scanQueued = false;
        scanChatMessages();
      }
    }
  }

  function scanChatMessages(full) {
    if (full) fullScanNeeded = true;
    clearTimeout(scanTimer);
    scanTimer = setTimeout(runChatScan, 180);
  }

  var chatBox = document.getElementById("chat-messages");
  if (chatBox && typeof MutationObserver === "function") {
    var mo = new MutationObserver(function (records) {
      if (!autoTranslateEnabled()) return;
      var addedAny = false;
      for (var r = 0; r < records.length; r++) {
        var added = records[r].addedNodes;
        for (var a = 0; a < added.length; a++) {
          var node = added[a];
          if (!node || node.nodeType !== 1) continue;
          if (node.classList && node.classList.contains("mine")) continue;
          var found = collectMsgNodes(node);
          for (var k = 0; k < found.length; k++) {
            dirtyNodes.add(found[k]);
            addedAny = true;
          }
        }
      }
      if (addedAny) scanChatMessages(false);
    });
    // Observe direct child rows only (chat.js appends .chat-row directly to #chat-messages).
    // Never observe subtree:true — editing textContent inside a bubble must never re-trigger mo.
    mo.observe(chatBox, { childList: true, subtree: false });
  }

  var autoToggle = document.getElementById("set-auto-translate");
  if (autoToggle) {
    autoToggle.checked = autoTranslateEnabled();
    autoToggle.addEventListener("change", function () {
      try { localStorage.setItem(AUTO_KEY, autoToggle.checked ? "1" : "0"); } catch (e) {}
      fullScanNeeded = true;
      runChatScan();
    });
  }

  var sel = document.getElementById("set-lang");
  var pref = savedPref();
  if (sel) {
    sel.value = pref;
    sel.addEventListener("change", function () {
      var v = sel.value || "auto";
      try { localStorage.setItem(LS_KEY, v); } catch (e) {}
      apply(v);
      if (autoToggle) autoToggle.checked = autoTranslateEnabled();
      fullScanNeeded = true;
      runChatScan();
    });
  }

  window.LunarI18n = {
    apply: apply,
    translateText: translateText,
    current: function () { return resolveLang(savedPref()); }
  };

  apply(pref);
})();
