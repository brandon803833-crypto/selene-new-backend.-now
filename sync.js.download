/* Selene — cloud sync for signed-in accounts (docs/cloud-sync.md).
 *
 * What follows the account: settings (lunar:settings, minus the per-device
 * performance level), bookmarks, recent sites (only if turned on) and game
 * saves (each game's localStorage keys and IndexedDB databases, and emulator
 * save states). Signed out, everything stays on this device as before.
 *
 * Sync model: each thing has the server's `at` from the last sync and a hash
 * of what this device had then (lunar:sync:state). Changed only in the cloud:
 * take the cloud copy. Changed only here: upload. Changed in both: settings
 * go by the newest edit, bookmarks and recent sites are merged, and a game
 * asks "this device or cloud?".
 *
 * Game saves: proxied games (catalog, licensed GamePix/GameDistribution and
 * your own) run through Scramjet, which keeps their storage in this site's own
 * localStorage ("host@key") and IndexedDB ("https://host@name"), so it can be
 * read here even though the games come from other sites. Which keys belong to
 * a game is learned by noting what changes while it's open (lunar:sync:assoc).
 * Tracker and ad keys are never taken.
 *
 * Everything shown on the page goes in with textContent.
 * Exposes window.LunarSync.
 */
(function () {
  "use strict";

  var STATE_KEY = "lunar:sync:state";
  var ASSOC_KEY = "lunar:sync:assoc";
  var SETTINGS_KEY = "lunar:settings";
  var BM_KEY = "lunar:bookmarks";
  var HIST_KEY = "lunar:history";
  var EMU_PREFIX = "lunar:emu:state:";
  var LOCAL_ONLY = { perfLevel: 1, perfOpts: 1, perfAuto: 1, perfChosen: 1, perfMode: 1 };
  var GAME_MAX = 2 * 1024 * 1024;
  var TOTAL_MAX = 20 * 1024 * 1024;
  var BM_MAX = 200, HIST_MAX = 50;
  // Keys from ads, analytics and consent tools: never part of a game save.
  var TRACKER_RE = /^(_ga|_gid|_gcl|_gat|__gads|__gpi|__eoi|_fbp|_fbc|_hj|_clck|_clsk|_uet|_pk_|_tt_|amplitude|amp_|mp_|mixpanel|ajs_|optimizely|euconsent|usprivacy|_cmp|__cmp|cmp_|tcf|gdpr|consent|cookieconsent|googlefc|goog_|google_|adsbygoogle|gd_|gdsdk|gamedistribution|gpx_?sdk|pubads|prebid|pbjs|criteo|_lr_|intercom|sentry|datadog|fs_uid|fingerprint|visitor_?id|device_?id|client_?id|session_?id|user_?uuid|uuid$|install_?id)/i;
  var PROXIED_KEY_RE = /^([a-z0-9.-]+(?::\d+)?)@/i;
  // Selene's own IndexedDB databases (never a game's).
  var OWN_DB_RE = /^(\$|scramjet|bare|epoxy|lunar|selene|workbox|__)/i;
  // Minecraft (hosted here, /games/minecraft/) keeps every world as files in
  // one database ("minecraft_web263", store "files", keys "/saves/<world>/…"),
  // and its settings as "minecraft_web:…" keys. Both catalog entries (Tiny and
  // Offline) use the same database, so they are one cloud save. The
  // "minecraft-assets"-style databases are download caches, never saved.
  var MC_SAVE_ID = "g:minecraft";
  var MC_DB_RE = /^minecraft_web\d*$/;
  var MC_LS_RE = /^minecraft_web:/;
  var MC_ANY_DB_RE = /^minecraft[_-]/i;
  var MC_ANY_LS_RE = /^minecraft[_.:]/i;
  var MC_OLD_ID_RE = /^g:minecraft-26-3-/;

  var account = null;      // the signed-in account, or null
  var cloud = null;        // the last GET /api/sync answer
  var cloudFetchedAt = 0;
  var busy = null;         // the running syncAll()
  var pushTimer = 0;
  var openUnit = null;     // the game open in the viewer
  var openTimer = 0;
  var pre = null;          // what the game's storage looked like when it opened
  var openToken = null;    // the open game's reconcile (cancelled once the game starts)

  /* ---------------- small helpers ---------------- */
  function readJSON(key, fallback) {
    try { var v = JSON.parse(localStorage.getItem(key) || "null"); return v == null ? fallback : v; } catch (e) { return fallback; }
  }
  function writeJSON(key, v) { try { localStorage.setItem(key, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function toast(msg, ms) { try { if (window.LunarToast) window.LunarToast(msg, ms); } catch (e) {} }
  // Two FNV-1a passes: a cheap 64-bit fingerprint for "did this change?".
  function hash(str) {
    var h1 = 0x811c9dc5, h2 = 0x01000193 ^ 0x5bd1e995;
    for (var i = 0; i < str.length; i++) {
      var c = str.charCodeAt(i);
      h1 ^= c; h1 = Math.imul(h1, 0x01000193);
      h2 ^= c; h2 = Math.imul(h2, 0x5bd1e995); h2 ^= h2 >>> 15;
    }
    return (h1 >>> 0).toString(16) + (h2 >>> 0).toString(16) + ":" + str.length;
  }
  function stable(v) {
    if (v === null || typeof v !== "object") return JSON.stringify(v);
    if (Array.isArray(v)) return "[" + v.map(stable).join(",") + "]";
    return "{" + Object.keys(v).sort().map(function (k) { return JSON.stringify(k) + ":" + stable(v[k]); }).join(",") + "}";
  }
  function bytes(s) { try { return new Blob([s]).size; } catch (e) { return String(s).length; } }
  function fmtSize(n) {
    if (n < 1024) return n + " B";
    if (n < 1024 * 1024) return Math.round(n / 1024) + " KB";
    return (n / 1024 / 1024).toFixed(1) + " MB";
  }
  function fmtWhen(ts) {
    if (!ts) return "unknown time";
    try { return new Date(ts).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); } catch (e) { return new Date(ts).toISOString(); }
  }
  function withTimeout(p, ms) {
    return Promise.race([p, new Promise(function (_, rej) { setTimeout(function () { rej(new Error("timeout")); }, ms); })]);
  }

  function getState() {
    var s = readJSON(STATE_KEY, {});
    if (!s || typeof s !== "object") s = {};
    if (!s.games || typeof s.games !== "object") s.games = {};
    return s;
  }
  function setState(s) { writeJSON(STATE_KEY, s); }
  function getAssoc() { var a = readJSON(ASSOC_KEY, {}); return a && typeof a === "object" ? a : {}; }
  function setAssoc(a) { writeJSON(ASSOC_KEY, a); }

  /* Signed in, and this device takes part. */
  function active() {
    if (!account) return false;
    var s = getState();
    return s.user === account.id && s.device === "on";
  }

  /* ---------------- talking to the server ---------------- */
  function api(method, path, body, rawBody) {
    var B = window.LunarBackend;
    var url = B ? B.http("/api/sync" + path) : "/api/sync" + path;
    var headers = {};
    var tok = "";
    try { tok = localStorage.getItem("lunar:auth-token") || ""; } catch (e) {}
    if (tok && B && B.crossOrigin) headers.Authorization = "Bearer " + tok;
    var init = { method: method, credentials: B ? B.credentials() : "same-origin", headers: headers, cache: "no-store" };
    if (rawBody != null) { headers["Content-Type"] = "application/json"; init.body = rawBody; }
    else if (body !== undefined) { headers["Content-Type"] = "application/json"; init.body = JSON.stringify(body); }
    return fetch(url, init).then(function (r) {
      return r.text().then(function (t) {
        var d = null;
        try { d = t ? JSON.parse(t) : null; } catch (e) {}
        return { ok: r.ok, status: r.status, data: d, text: t };
      });
    });
  }
  function fetchCloud(maxAgeMs) {
    if (cloud && Date.now() - cloudFetchedAt < (maxAgeMs || 0)) return Promise.resolve(cloud);
    return withTimeout(api("GET", ""), 6000).then(function (r) {
      if (!r.ok || !r.data) throw new Error("sync " + r.status);
      cloud = r.data; cloudFetchedAt = Date.now();
      return cloud;
    });
  }

  /* ---------------- settings, bookmarks, recent sites ---------------- */
  /* Only what the server accepts (src/sync.mjs), so one odd value never
   * stops the rest from syncing. */
  var KEY_RE = /^[A-Za-z][A-Za-z0-9_]{0,40}$/;
  function okValue(v) {
    if (v === null || typeof v === "boolean") return true;
    if (typeof v === "number") return isFinite(v);
    return typeof v === "string" && v.length <= 2000 && !/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(v);
  }
  function localSettings() {
    var s = readJSON(SETTINGS_KEY, null);
    if (!s || typeof s !== "object") return null;
    var out = {}, n = 0;
    Object.keys(s).forEach(function (k) {
      if (LOCAL_ONLY[k] || !KEY_RE.test(k) || n >= 80) return;
      var v = s[k];
      if (v && typeof v === "object" && !Array.isArray(v)) {
        var inner = {}, ok = Object.keys(v).length <= 40;
        Object.keys(v).forEach(function (ik) { if (KEY_RE.test(ik) && okValue(v[ik])) inner[ik] = v[ik]; else ok = false; });
        if (ok) { out[k] = inner; n++; }
      } else if (okValue(v)) { out[k] = v; n++; }
    });
    return out;
  }
  function cleanTitle(t) {
    var s = String(t || "").replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ")
      .replace(/[\ud800-\udbff](?![\udc00-\udfff])|(^|[^\ud800-\udbff])[\udc00-\udfff]/g, "$1");
    return Array.from(s).slice(0, 120).join("");
  }
  function okUrl(u) {
    if (typeof u !== "string" || u.length > 2048) return false;
    try { var p = new URL(u); return (p.protocol === "http:" || p.protocol === "https:") && !p.username && !p.password; } catch (e) { return false; }
  }
  function cleanList(key, max) {
    var a = readJSON(key, []);
    return (Array.isArray(a) ? a : []).filter(function (b) { return b && okUrl(b.url); }).slice(0, max)
      .map(function (b) { return { url: b.url, title: cleanTitle(b.title), ts: Math.max(0, Math.floor(Number(b.ts) || 0)) }; });
  }
  function localBookmarks() { return cleanList(BM_KEY, BM_MAX); }
  function localHistory() { return cleanList(HIST_KEY, HIST_MAX); }

  var BUCKETS = {
    settings: {
      local: localSettings,
      body: function (v) { return { data: v }; },
      cloudValue: function (c) { return c && c.data; },
      empty: function (v) { return !v || !Object.keys(v).length; },
      apply: function (v) {
        var cur = readJSON(SETTINGS_KEY, {}) || {};
        var next = {};
        Object.keys(cur).forEach(function (k) { if (LOCAL_ONLY[k]) next[k] = cur[k]; });
        Object.keys(v || {}).forEach(function (k) { if (!LOCAL_ONLY[k]) next[k] = v[k]; });
        if (stable(next) === stable(cur)) return false;
        writeJSON(SETTINGS_KEY, next);
        return true;
      },
      merge: function (local, remote, localEditedAt, remoteEditedAt) {
        // The newest edit wins (settings are one choice each).
        return (localEditedAt || 0) > (remoteEditedAt || 0) ? local : remote;
      }
    },
    bookmarks: {
      local: localBookmarks,
      body: function (v) { return { items: v }; },
      cloudValue: function (c) { return c && c.items; },
      empty: function (v) { return !v || !v.length; },
      apply: function (v) {
        writeJSON(BM_KEY, (v || []).map(function (b) { return { url: b.url, title: b.title, ts: b.ts || Date.now() }; }));
        if (window.LunarLibrary) window.LunarLibrary.reload();
        return false;
      },
      merge: function (local, remote) {
        // Both: the account's order first, then this device's new ones.
        var seen = {}, out = [];
        (remote || []).concat(local || []).forEach(function (b) { if (!seen[b.url]) { seen[b.url] = 1; out.push(b); } });
        return out.slice(0, BM_MAX);
      }
    },
    history: {
      local: localHistory,
      body: function (v) { return { enabled: true, items: v }; },
      cloudValue: function (c) { return c && c.enabled ? c.items : null; },
      empty: function (v) { return !v || !v.length; },
      apply: function (v) {
        // The account's recent sites, plus older ones only this device has.
        var mine = readJSON(HIST_KEY, []);
        var seen = {}, out = [];
        (v || []).concat(Array.isArray(mine) ? mine : []).forEach(function (h) {
          if (!h || !h.url) return;
          var k = h.url + "|" + (h.ts || 0);
          if (!seen[k]) { seen[k] = 1; out.push(h); }
        });
        out.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
        writeJSON(HIST_KEY, out.slice(0, 100));
        if (window.LunarLibrary) window.LunarLibrary.reload();
        return false;
      },
      merge: function (local, remote) {
        var seen = {}, out = [];
        (local || []).concat(remote || []).forEach(function (h) { var k = h.url + "|" + h.ts; if (!seen[k]) { seen[k] = 1; out.push(h); } });
        out.sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
        return out.slice(0, HIST_MAX);
      }
    }
  };

  /* Bring one small bucket in line with the cloud. Returns true if settings
   * changed here (the page reloads to show them). */
  function syncBucket(name, opts) {
    var B = BUCKETS[name];
    var st = getState();
    var mine = st[name] || {};
    var c = cloud && cloud[name];
    if (name === "history" && !(c && c.enabled)) {
      if (mine.at || mine.hash) { st.history = {}; setState(st); }
      return Promise.resolve(false);
    }
    var local = B.local();
    var lh = hash(stable(local));
    var remote = B.cloudValue(c);
    var cloudAt = c ? c.at : 0;
    var localDirty = mine.hash ? mine.hash !== lh : !B.empty(local);
    var cloudChanged = !!c && cloudAt !== mine.at;
    var merging = opts && opts.merge;

    function done(at) {
      var s = getState();
      s[name] = { at: at, hash: hash(stable(B.local())), editedAt: (s[name] && s[name].editedAt) || 0 };
      setState(s);
    }
    function upload(value, base) {
      return api("POST", "/" + name, Object.assign(B.body(value), { base: base, editedAt: mine.editedAt || Date.now() })).then(function (r) {
        if (r.status === 409 && !(opts && opts.retried)) {
          cloud = null;
          return fetchCloud(0).then(function () { return syncBucket(name, Object.assign({}, opts, { retried: true })); });
        }
        if (!r.ok) throw new Error((r.data && r.data.error) || "sync failed");
        if (cloud) cloud[name] = Object.assign({}, cloud[name] || {}, B.body(value), { at: r.data.at });
        done(r.data.at);
        renderBox();
        return false;
      });
    }

    if (!localDirty && !cloudChanged) return Promise.resolve(false);
    if (cloudChanged && (!localDirty || B.empty(local))) {
      var changed = B.apply(remote);
      done(cloudAt);
      return Promise.resolve(changed);
    }
    if (localDirty && !c) return upload(local, null);
    if (localDirty && !cloudChanged) return upload(local, cloudAt);
    // Changed here and in the cloud.
    var merged = merging && name === "settings" ? Object.assign({}, local, remote) : B.merge(local, remote, mine.editedAt, c.editedAt);
    var changedHere = B.apply(merged);
    if (stable(merged) === stable(remote)) { done(cloudAt); return Promise.resolve(changedHere); }
    return upload(merged, cloudAt).then(function () { return changedHere; });
  }

  /* ---------------- game saves ---------------- */
  function hostOf(url) { try { return new URL(url, location.href).host; } catch (e) { return ""; } }
  function originOf(url) { try { return new URL(url, location.href).origin; } catch (e) { return ""; } }
  function cleanId(s) { return String(s || "").replace(/[^A-Za-z0-9._-]/g, "-").replace(/-+/g, "-").slice(0, 80) || "game"; }

  /* What a game save is made of. null for things that don't sync (Linux). */
  function unitFor(g) {
    if (!g || !g.url) return null;
    var url = String(g.url);
    if (url.indexOf("/emulator") === 0) return { emulator: true, id: "emu", name: "Emulator" };
    if (url.charAt(0) === "/" && url.indexOf("/games/") !== 0) return null; // Linux and other apps
    if (url.indexOf("/games/minecraft/") === 0) return mcUnit();
    var local = url.charAt(0) === "/";
    return {
      id: "g:" + cleanId(g.id),
      name: String(g.title || g.id || "Game").slice(0, 80),
      local: local,
      // A catalog game's own site: its keys are the game's. Licensed games share
      // their publisher's site with other games, so only what changes counts.
      host: !local && !g.licensed ? hostOf(url) : "",
      origin: !local && !g.licensed ? originOf(url) : ""
    };
  }
  /* Minecraft's save: restored as an exact copy (deletes included), never
   * merged, because its worlds are files in a database of its own. */
  function mcUnit() { return { id: MC_SAVE_ID, name: "Minecraft", local: true, mirror: true }; }
  function emuUnit(key) {
    return { id: "emu:" + key, name: "Emulator: " + key.replace(/^hb-/, "").replace(/^file-/, "your ROM ").slice(0, 60), emuKey: key };
  }
  function localEmuKeys() {
    var out = [];
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && k.indexOf(EMU_PREFIX) === 0 && !/:at$/.test(k)) {
          var key = k.slice(EMU_PREFIX.length);
          if (/^[A-Za-z0-9._-]{1,76}$/.test(key)) out.push(key);
        }
      }
    } catch (e) {}
    return out;
  }

  function isGameKey(unit, k) {
    if (!k || k.indexOf("lunar:") === 0 || k.indexOf("lunar_") === 0) return false;
    if (unit.mirror) return MC_LS_RE.test(k);
    var m = PROXIED_KEY_RE.exec(k);
    if (unit.local) return !m && !/^(__|i18n|selene)/i.test(k) && !MC_ANY_LS_RE.test(k) && !TRACKER_RE.test(k);
    return !!m && !TRACKER_RE.test(k.slice(m[0].length));
  }
  function isGameDb(unit, name) {
    if (!name || OWN_DB_RE.test(name)) return false;
    if (unit.mirror) return MC_DB_RE.test(name);
    var at = name.indexOf("@");
    if (unit.local) return !MC_ANY_DB_RE.test(name) && (at < 0 || !/^https?:\/\//.test(name.slice(0, at)));
    return /^https?:\/\/[^@]+@/.test(name) && !TRACKER_RE.test(name.slice(at + 1));
  }
  function listDbs() {
    if (!window.indexedDB || !indexedDB.databases) return Promise.resolve([]);
    return withTimeout(indexedDB.databases(), 3000).then(function (l) { return (l || []).map(function (d) { return d.name; }).filter(Boolean); }, function () { return []; });
  }
  /* Which keys and databases belong to this game. */
  function partsOf(unit) {
    if (unit.emuKey) return Promise.resolve({ ls: [EMU_PREFIX + unit.emuKey, EMU_PREFIX + unit.emuKey + ":at"], idb: [] });
    if (unit.mirror) {
      var mls = [];
      try { for (var j = 0; j < localStorage.length; j++) { var mk = localStorage.key(j); if (mk && MC_LS_RE.test(mk)) mls.push(mk); } } catch (e) {}
      return listDbs().then(function (names) { return { ls: mls, idb: names.filter(function (n) { return MC_DB_RE.test(n); }) }; });
    }
    var a = getAssoc()[unit.id] || {};
    var ls = {}, idb = {};
    (a.ls || []).forEach(function (k) { ls[k] = 1; });
    (a.idb || []).forEach(function (n) { idb[n] = 1; });
    if (unit.host) {
      try {
        for (var i = 0; i < localStorage.length; i++) {
          var k = localStorage.key(i);
          if (k && k.indexOf(unit.host + "@") === 0 && isGameKey(unit, k)) ls[k] = 1;
        }
      } catch (e) {}
    }
    return listDbs().then(function (names) {
      names.forEach(function (n) { if (unit.origin && n.indexOf(unit.origin + "@") === 0 && isGameDb(unit, n)) idb[n] = 1; });
      return { ls: Object.keys(ls), idb: Object.keys(idb).filter(function (n) { return names.indexOf(n) >= 0; }) };
    });
  }

  /* Note what the game's storage looks like as it opens… */
  function snapshot(unit) {
    var ls = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (isGameKey(unit, k)) ls[k] = hash(localStorage.getItem(k) || "");
      }
    } catch (e) {}
    return listDbs().then(function (names) { return { unit: unit, ls: ls, idb: names }; });
  }
  /* …and afterwards, remember what changed as this game's. */
  function learn(before) {
    if (!before || before.unit.emulator) return Promise.resolve();
    var unit = before.unit;
    if (unit.mirror) {
      // Its parts are fixed (partsOf); just remember that this device has it.
      var am = getAssoc();
      if (!am[unit.id]) { am[unit.id] = { ls: [], idb: [], name: unit.name }; setAssoc(am); }
      return Promise.resolve();
    }
    return snapshot(unit).then(function (after) {
      var a = getAssoc();
      var cur = a[unit.id] || { ls: [], idb: [] };
      var ls = {}, idb = {};
      cur.ls.forEach(function (k) { ls[k] = 1; });
      cur.idb.forEach(function (n) { idb[n] = 1; });
      Object.keys(after.ls).forEach(function (k) { if (before.ls[k] !== after.ls[k]) ls[k] = 1; });
      after.idb.forEach(function (n) { if (before.idb.indexOf(n) < 0 && isGameDb(unit, n)) idb[n] = 1; });
      // Minecraft and other games hosted here: their databases are their own.
      if (unit.local) {
        var taken = {};
        Object.keys(a).forEach(function (id) { if (id !== unit.id) (a[id].idb || []).forEach(function (n) { taken[n] = 1; }); });
        after.idb.forEach(function (n) { if (!taken[n] && isGameDb(unit, n)) idb[n] = 1; });
      }
      var next = { ls: Object.keys(ls).slice(0, 500), idb: Object.keys(idb).slice(0, 20), name: unit.name };
      if (next.ls.length || next.idb.length) { a[unit.id] = next; setAssoc(a); }
    });
  }

  /* IndexedDB values are encoded to JSON: binary as base64, with a "$t" tag. */
  function b64(u8) {
    var s = "", chunk = 0x8000;
    for (var i = 0; i < u8.length; i += chunk) s += String.fromCharCode.apply(null, u8.subarray(i, i + chunk));
    return btoa(s);
  }
  function unb64(s) { var b = atob(s), u8 = new Uint8Array(b.length); for (var i = 0; i < b.length; i++) u8[i] = b.charCodeAt(i); return u8; }
  var TYPED = { Int8Array: Int8Array, Uint8Array: Uint8Array, Uint8ClampedArray: Uint8ClampedArray, Int16Array: Int16Array, Uint16Array: Uint16Array, Int32Array: Int32Array, Uint32Array: Uint32Array, Float32Array: Float32Array, Float64Array: Float64Array };
  function enc(v, blobs) {
    if (v === undefined) return { $t: "u" };
    if (typeof v === "number" && !isFinite(v)) return { $t: "n", d: String(v) };
    if (typeof v === "bigint") return { $t: "bi", d: String(v) };
    if (v === null || typeof v !== "object") return v;
    if (Array.isArray(v)) return v.map(function (x) { return enc(x, blobs); });
    if (v instanceof Date) return { $t: "date", d: v.getTime() };
    if (v instanceof ArrayBuffer) return { $t: "ab", d: b64(new Uint8Array(v)) };
    if (ArrayBuffer.isView(v)) return { $t: "ta", k: v.constructor && TYPED[v.constructor.name] ? v.constructor.name : "Uint8Array", d: b64(new Uint8Array(v.buffer, v.byteOffset, v.byteLength)) };
    if (typeof Blob !== "undefined" && v instanceof Blob) {
      var o = { $t: "blob", type: v.type || "", d: "" };
      if (typeof File !== "undefined" && v instanceof File) o.name = v.name;
      blobs.push(v.arrayBuffer().then(function (buf) { o.d = b64(new Uint8Array(buf)); }));
      return o;
    }
    if (v instanceof Map) { var m = []; v.forEach(function (val, key) { m.push([enc(key, blobs), enc(val, blobs)]); }); return { $t: "map", d: m }; }
    if (v instanceof Set) { var st = []; v.forEach(function (val) { st.push(enc(val, blobs)); }); return { $t: "set", d: st }; }
    var out = {};
    Object.keys(v).forEach(function (k) { out[k] = enc(v[k], blobs); });
    return Object.prototype.hasOwnProperty.call(v, "$t") ? { $t: "obj", d: out } : out;
  }
  function dec(v) {
    if (v === null || typeof v !== "object") return v;
    if (Array.isArray(v)) return v.map(dec);
    switch (v.$t) {
      case "u": return undefined;
      case "n": return Number(v.d);
      case "bi": try { return BigInt(v.d); } catch (e) { return 0; }
      case "date": return new Date(v.d);
      case "ab": return unb64(v.d).buffer;
      case "ta": { var u8 = unb64(v.d); var T = TYPED[v.k] || Uint8Array; return new T(u8.buffer, 0, u8.byteLength / (T.BYTES_PER_ELEMENT || 1)); }
      case "blob": { var b = unb64(v.d); return v.name && typeof File !== "undefined" ? new File([b], v.name, { type: v.type }) : new Blob([b], { type: v.type }); }
      case "map": return new Map(v.d.map(function (p) { return [dec(p[0]), dec(p[1])]; }));
      case "set": return new Set(v.d.map(dec));
      case "obj": { var o = {}; Object.keys(v.d).forEach(function (k) { o[k] = dec(v.d[k]); }); return o; }
    }
    var out = {};
    Object.keys(v).forEach(function (k) { out[k] = dec(v[k]); });
    return out;
  }

  /* One database, read with a cursor so a huge one stops early (tooBig). */
  function dumpDb(name, budget) {
    return new Promise(function (resolve) {
      var req;
      try { req = indexedDB.open(name); } catch (e) { return resolve(null); }
      var fresh = false;
      req.onupgradeneeded = function () { fresh = true; try { req.transaction.abort(); } catch (e) {} };
      req.onerror = function () { resolve(null); };
      req.onblocked = function () { resolve(null); };
      req.onsuccess = function () {
        var db = req.result;
        if (fresh) { db.close(); return resolve(null); }
        var names = Array.prototype.slice.call(db.objectStoreNames);
        if (!names.length) { db.close(); return resolve(null); }
        var out = { name: name, version: db.version, stores: [] };
        var blobs = [], size = 0, tooBig = false;
        var tx;
        try { tx = db.transaction(names, "readonly"); } catch (e) { db.close(); return resolve(null); }
        names.forEach(function (sn) {
          var os = tx.objectStore(sn);
          var s = { name: sn, keyPath: os.keyPath, autoIncrement: os.autoIncrement, indexes: [], records: [] };
          Array.prototype.forEach.call(os.indexNames, function (iname) {
            var ix = os.index(iname);
            s.indexes.push({ name: iname, keyPath: ix.keyPath, unique: ix.unique, multiEntry: ix.multiEntry });
          });
          out.stores.push(s);
          var cur = os.openCursor();
          cur.onsuccess = function () {
            var c = cur.result;
            if (!c || tooBig) return;
            var rec = [os.keyPath == null ? enc(c.primaryKey, blobs) : null, enc(c.value, blobs)];
            var b = c.value && typeof Blob !== "undefined" && c.value instanceof Blob ? c.value.size * 1.37 : 0;
            size += JSON.stringify(rec).length + b;
            if (size > budget) { tooBig = true; try { tx.abort(); } catch (e) {} return; }
            s.records.push(rec);
            c.continue();
          };
        });
        function finish() {
          db.close();
          if (tooBig) return resolve({ tooBig: true });
          Promise.all(blobs).then(function () { resolve(out); }, function () { resolve(null); });
        }
        tx.oncomplete = finish;
        tx.onabort = finish;
        tx.onerror = function () {};
      };
    });
  }
  /* Write a saved database back. Records are put over what's there, never
   * wiped first: a publisher's database can hold other games' saves too. */
  function makeStores(db, d) {
    d.stores.forEach(function (s) {
      if (db.objectStoreNames.contains(s.name)) return;
      var opts = {};
      if (s.keyPath != null) opts.keyPath = s.keyPath;
      if (s.autoIncrement) opts.autoIncrement = true;
      var os = db.createObjectStore(s.name, opts);
      (s.indexes || []).forEach(function (ix) { try { os.createIndex(ix.name, ix.keyPath, { unique: !!ix.unique, multiEntry: !!ix.multiEntry }); } catch (e) {} });
    });
  }
  function openForRestore(d) {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(d.name);
      req.onupgradeneeded = function () { makeStores(req.result, d); }; // new here: created at version 1
      req.onerror = function () { reject(new Error("open failed")); };
      req.onblocked = function () { reject(new Error("blocked")); };
      req.onsuccess = function () {
        var db = req.result;
        var missing = d.stores.some(function (s) { return !db.objectStoreNames.contains(s.name); });
        var want = Math.max(d.version, missing ? db.version + 1 : db.version);
        if (want === db.version) return resolve(db);
        db.close();
        var up = indexedDB.open(d.name, want);
        up.onupgradeneeded = function () { makeStores(up.result, d); };
        up.onerror = function () { reject(new Error("upgrade failed")); };
        up.onblocked = function () { reject(new Error("blocked")); };
        up.onsuccess = function () { resolve(up.result); };
      };
    });
  }
  /* mirror: the database ends up exactly as saved (every store is emptied
   * first, in the same transaction, so it's all or nothing). Only for a
   * database that is one game's alone (Minecraft's). */
  function restoreDb(d, mirror) {
    return withTimeout(openForRestore(d), 5000).then(function (db) {
      return new Promise(function (resolve, reject) {
        var names = mirror ? Array.prototype.slice.call(db.objectStoreNames)
          : d.stores.map(function (s) { return s.name; }).filter(function (n) { return db.objectStoreNames.contains(n); });
        if (!names.length) { db.close(); return resolve(); }
        var tx = db.transaction(names, "readwrite");
        if (mirror) names.forEach(function (n) { tx.objectStore(n).clear(); });
        d.stores.forEach(function (s) {
          if (names.indexOf(s.name) < 0) return;
          var os = tx.objectStore(s.name);
          s.records.forEach(function (r) {
            try { if (os.keyPath != null) os.put(dec(r[1])); else os.put(dec(r[1]), dec(r[0])); } catch (e) {}
          });
        });
        tx.oncomplete = function () { db.close(); resolve(); };
        tx.onerror = tx.onabort = function () { db.close(); reject(new Error("write failed")); };
      });
    });
  }

  /* The save as it is on this device now: { text, hash, empty, tooBig }. */
  function collect(unit) {
    return partsOf(unit).then(function (parts) {
      var ls = {};
      parts.ls.slice().sort().forEach(function (k) {
        try { var v = localStorage.getItem(k); if (v !== null) ls[k] = v; } catch (e) {}
      });
      var budget = GAME_MAX;
      Object.keys(ls).forEach(function (k) { budget -= k.length + ls[k].length + 6; });
      if (budget < 0) return { empty: false, tooBig: true };
      var idb = [];
      var chain = Promise.resolve(false);
      parts.idb.sort().forEach(function (n) {
        chain = chain.then(function (big) {
          if (big) return true;
          return dumpDb(n, budget).then(function (d) {
            if (d && d.tooBig) return true;
            if (d) { idb.push(d); budget -= JSON.stringify(d).length; }
            return budget < 0;
          });
        });
      });
      return chain.then(function (big) {
        if (big) return { empty: false, tooBig: true };
        var empty = !Object.keys(ls).length && !idb.length;
        var text = JSON.stringify({ v: 1, ls: ls, idb: idb });
        return { text: text, hash: hash(text), empty: empty, tooBig: bytes(text) > GAME_MAX };
      });
    });
  }
  /* Put a save on this device. Most games: the saved records go over what's
   * there (a publisher's database can hold other games' saves too). Minecraft
   * (unit.mirror): the device ends up exactly like the save, so worlds deleted
   * since don't come back and an old copy can't sit half over a new world. */
  function applySave(unit, text) {
    var d = JSON.parse(text);
    if (!d || d.v !== 1) throw new Error("bad save");
    if (unit.mirror) {
      return partsOf(unit).then(function (parts) {
        parts.ls.forEach(function (k) { if (!Object.prototype.hasOwnProperty.call(d.ls || {}, k)) { try { localStorage.removeItem(k); } catch (e) {} } });
        Object.keys(d.ls || {}).forEach(function (k) { if (MC_LS_RE.test(k)) localStorage.setItem(k, d.ls[k]); });
        var dbs = (d.idb || []).filter(function (db) { return MC_DB_RE.test(db.name); });
        var saved = dbs.map(function (db) { return db.name; });
        var chain = Promise.resolve();
        // A Minecraft database the save doesn't have is emptied (not deleted:
        // the game opens it at its own version).
        parts.idb.forEach(function (n) {
          if (saved.indexOf(n) < 0) chain = chain.then(function () { return clearDb(n); });
        });
        dbs.forEach(function (db) { chain = chain.then(function () { return restoreDb(db, true); }); });
        return chain.then(function () { var a = getAssoc(); if (!a[unit.id]) { a[unit.id] = { ls: [], idb: [], name: unit.name }; setAssoc(a); } });
      });
    }
    var a = getAssoc();
    var cur = unit.emuKey ? null : (a[unit.id] || { ls: [], idb: [], name: unit.name });
    Object.keys(d.ls || {}).forEach(function (k) {
      localStorage.setItem(k, d.ls[k]);
      if (cur && cur.ls.indexOf(k) < 0) cur.ls.push(k);
    });
    var chain = Promise.resolve();
    (d.idb || []).forEach(function (db) {
      if (cur && cur.idb.indexOf(db.name) < 0) cur.idb.push(db.name);
      chain = chain.then(function () { return restoreDb(db); });
    });
    if (cur) { a[unit.id] = cur; setAssoc(a); }
    return chain;
  }
  function clearDb(name) {
    return new Promise(function (resolve) {
      var req;
      try { req = indexedDB.open(name); } catch (e) { return resolve(); }
      req.onupgradeneeded = function () { try { req.transaction.abort(); } catch (e) {} };
      req.onerror = req.onblocked = function () { resolve(); };
      req.onsuccess = function () {
        var db = req.result, names = Array.prototype.slice.call(db.objectStoreNames);
        if (!names.length) { db.close(); return resolve(); }
        var tx = db.transaction(names, "readwrite");
        names.forEach(function (n) { tx.objectStore(n).clear(); });
        tx.oncomplete = tx.onerror = tx.onabort = function () { db.close(); resolve(); };
      };
    });
  }
  /* opts.token: the game's open; a save that arrives after the game has started
   * (token.cancelled) is not written under it. opts.version: a previous copy. */
  function download(unit, opts) {
    opts = opts || {};
    var path = "/game/" + encodeURIComponent(opts.from || unit.id) + (opts.version ? "?version=" + encodeURIComponent(opts.version) : "");
    return withTimeout(api("GET", path), 15000).then(function (r) {
      if (!r.ok) throw new Error("download " + r.status);
      if (opts.token && opts.token.cancelled) throw new Error("the game already started");
      return applySave(unit, r.text).then(function () { return collect(unit); }).then(function (now) {
        var st = getState();
        st.games[unit.id] = { at: cloud && cloud.games[unit.id] ? cloud.games[unit.id].at : 0, hash: now.hash };
        setState(st);
      });
    });
  }
  /* Before this device's progress is replaced: file it on the account as a
   * previous version (so "Restore previous version" can undo it), or, if the
   * account has no save for this game yet, upload it. false = couldn't. */
  function keepLocal(unit, local) {
    if (!local || local.empty) return Promise.resolve(true);
    if (local.tooBig || !local.text) return Promise.resolve(false);
    var has = cloud && cloud.games && cloud.games[unit.id];
    var req = has
      ? api("POST", "/game/" + encodeURIComponent(unit.id) + "/keep?editedAt=" + Date.now() + "&h=" + encodeURIComponent(local.hash), undefined, local.text)
      : api("POST", "/game/" + encodeURIComponent(unit.id) + "?name=" + encodeURIComponent(unit.name.slice(0, 80)) + "&editedAt=" + Date.now() + "&h=" + encodeURIComponent(local.hash), undefined, local.text);
    return req.then(function (r) {
      if (r.ok && !has && cloud) cloud.games[unit.id] = { at: r.data.at, editedAt: Date.now(), size: bytes(local.text), name: unit.name, versions: [] };
      return !!r.ok;
    }, function () { return false; });
  }
  /* The player picked the cloud save over this device's. */
  function takeCloud(unit, local, token) {
    return keepLocal(unit, local).then(function (ok) {
      if (!ok) { toast("Couldn't keep a copy of this device's " + unit.name + " save on your account first, so nothing was changed. Try again in a moment.", 6000); return; }
      if (token && token.cancelled) return;
      return download(unit, { token: token });
    });
  }
  function upload(unit, local, base) {
    var q = "?name=" + encodeURIComponent(unit.name.replace(/[\u0000-\u001f\u007f-\u009f]/g, " ").slice(0, 80)) + "&editedAt=" + Date.now() + "&h=" + encodeURIComponent(local.hash) + (base != null ? "&base=" + base : "");
    // Noted first: if the reply never comes (a worker restarting, the page
    // reloading for an update), the next sync still knows the cloud copy is
    // this device's own (ownCopy).
    var pre0 = getState();
    pre0.games[unit.id] = Object.assign({}, pre0.games[unit.id] || {}, { pending: local.hash });
    setState(pre0);
    return api("POST", "/game/" + encodeURIComponent(unit.id) + q, undefined, local.text).then(function (r) {
      var st = getState();
      if (r.ok) {
        st.games[unit.id] = { at: r.data.at, hash: local.hash };
        setState(st);
        if (cloud) { cloud.games[unit.id] = { at: r.data.at, editedAt: Date.now(), size: bytes(local.text), name: unit.name }; cloud.usage = r.data.usage; }
        renderBox();
        return "ok";
      }
      if (r.status === 409) return { conflict: r.data && r.data.current };
      if (r.status === 413) {
        st.games[unit.id] = Object.assign({}, st.games[unit.id] || {}, { tooBig: true });
        setState(st);
        toast((r.data && r.data.error) || "This save is too big to sync.", 5000);
        return "full";
      }
      throw new Error("upload " + r.status);
    });
  }

  /* "This device vs cloud": the player picks. null = no answer (no question
   * box on this page): then nothing is changed on either side. */
  function askWhich(unit, localWhen, cloudWhen, token) {
    if (token) token.asking = true;
    var text = unit.mirror
      ? "Minecraft has worlds on this device, and your account has a different copy (from another device, or from before). Cloud save: this device gets exactly the account's worlds. This device: the account gets this device's worlds. Either way the copy that's replaced is kept, so you can undo it in Account → Synced on this account."
      : "This game has progress on this device and a different save on your account from another device. Pick the one to keep; the other is replaced (and kept as a previous version in Account → Synced on this account).";
    return ask("Which save of " + unit.name + "?", text,
      [{ label: "Cloud save (" + fmtWhen(cloudWhen) + ")", value: "cloud", primary: true },
       { label: "This device" + (localWhen ? " (" + fmtWhen(localWhen) + ")" : ""), value: "device" }], null)
      .then(function (pick) { if (token) { token.asking = false; token.answeredAt = Date.now(); } return pick; });
  }

  /* Open: bring the cloud save in, without ever silently rolling this device
   * back.
   *   - In step with the cloud: nothing to do.
   *   - Nothing here: the cloud save comes in.
   *   - Too big to sync: this device's stays, untouched.
   *   - Most games, unchanged here since the last sync: the cloud save comes in.
   *   - Minecraft with worlds here, or any game changed here: the player picks.
   *     "Cloud save" files this device's copy on the account first (an undo). */
  function reconcile(unit, token) {
    var c = cloud && cloud.games[unit.id];
    return collect(unit).then(function (local) {
      if (token && token.cancelled) return;
      var mine = ownCopy(unit, local);
      var localChanged = mine && mine.hash ? local.hash !== mine.hash : !local.empty;
      if (!c) return;
      if (mine && mine.at === c.at) return;
      if (local.tooBig) return; // stays on this device
      if (local.empty) return download(unit, { token: token });
      if (!localChanged && !unit.mirror) return download(unit, { token: token });
      return askWhich(unit, 0, c.editedAt || c.at, token).then(function (pick) {
        if (token && token.cancelled) return;
        if (pick === "cloud") return takeCloud(unit, local, token);
        if (pick === "device") return upload(unit, local, c.at);
      });
    });
  }
  /* Is the cloud copy one this device made (or the same as what's here)? Then
   * it's not news from another device: take its `at` as synced, and what's
   * here (newer or the same) stays and goes up as usual. This is what an
   * update used to break: a save the server stored but whose reply was lost
   * (a worker restarting, the page reloading) left this device a step behind
   * its own copy, which then came back over newer progress. */
  function ownCopy(unit, local) {
    var st = getState();
    var mine = st.games[unit.id];
    var c = cloud && cloud.games[unit.id];
    if (!c || !c.h || (mine && mine.at === c.at)) return mine;
    var same = local && !local.empty && !local.tooBig && local.hash === c.h;
    var ours = mine && (c.h === mine.pending || c.h === mine.hash);
    if (!same && !ours) return mine;
    st.games[unit.id] = { at: c.at, hash: c.h };
    setState(st);
    return st.games[unit.id];
  }
  /* Close (or every few minutes): upload if it changed. */
  function pushGame(unit, quiet) {
    if (!active()) return Promise.resolve();
    return collect(unit).then(function (local) {
      if (local.empty) return;
      var mine = ownCopy(unit, local);
      var st = getState();
      if (local.tooBig) {
        if (!(mine && mine.tooBig)) { st.games[unit.id] = Object.assign({}, mine || {}, { tooBig: true }); setState(st); if (!quiet) toast(unit.name + ": the save is over 2 MB, so it stays on this device.", 5000); }
        return;
      }
      if (mine && mine.hash === local.hash) return;
      var c = cloud && cloud.games[unit.id];
      var base = mine && mine.at ? mine.at : (c ? 0 : null);
      return upload(unit, local, base).then(function (r) {
        if (!r || !r.conflict || quiet) return;
        return askWhich(unit, Date.now(), r.conflict.editedAt || r.conflict.at).then(function (pick) {
          if (cloud) cloud.games[unit.id] = Object.assign({}, cloud.games[unit.id] || {}, r.conflict);
          if (pick === "cloud") return takeCloud(unit, local);
          if (pick === "device") return upload(unit, local, r.conflict.at);
        });
      });
    });
  }
  function unitsFor(unit) {
    if (!unit.emulator) return [unit];
    var keys = {};
    localEmuKeys().forEach(function (k) { keys[k] = 1; });
    Object.keys((cloud && cloud.games) || {}).forEach(function (id) { if (id.indexOf("emu:") === 0) keys[id.slice(4)] = 1; });
    return Object.keys(keys).map(emuUnit);
  }
  function each(list, fn) {
    return list.reduce(function (p, u) { return p.then(function () { return Promise.resolve(fn(u)).catch(function (e) { console.warn("[selene sync]", u.id, e && e.message); }); }); }, Promise.resolve());
  }

  var WAIT_MS = 6000;
  function beforeGame(g) {
    var unit = unitFor(g);
    clearInterval(openTimer);
    if (openToken) openToken.cancelled = true;
    openUnit = unit;
    pre = null;
    if (!unit) return Promise.resolve();
    // Learn the game's keys even signed out, so they can be added on sign-in.
    var snap = snapshot(unit).then(function (s) { pre = s; });
    if (!active()) return snap;
    var token = openToken = { cancelled: false, asking: false, answeredAt: 0 };
    var work = snap.then(function () { return fetchCloud(0); }).then(function () { return each(unitsFor(unit), function (u) { return reconcile(u, token); }); });
    openTimer = setInterval(function () {
      if (document.hidden || !openUnit) return;
      each(unitsFor(openUnit), function (u) { return pushGame(u, true); });
    }, 3 * 60 * 1000);
    // The player waits a few seconds at most, unless a question is up (then
    // the game waits for the answer, and for the save it picked). Once the
    // game starts, a save still on its way is dropped, never written under it.
    var started = Date.now();
    return new Promise(function (resolve) {
      var done = false;
      function finish() { if (!done) { done = true; resolve(); } }
      work.then(finish, finish);
      (function wait() {
        setTimeout(function () {
          if (done) return;
          if (token.asking || (token.answeredAt && Date.now() - token.answeredAt < 30000)) return wait();
          token.cancelled = true;
          finish();
        }, token.answeredAt ? 1000 : Math.max(250, WAIT_MS - (Date.now() - started)));
      })();
    });
  }
  function afterGame(g) {
    var unit = unitFor(g);
    clearInterval(openTimer);
    var before = pre;
    pre = null;
    openUnit = null;
    if (!unit) return Promise.resolve();
    // Give the game a moment to write its save as it unloads.
    return new Promise(function (r) { setTimeout(r, 700); })
      .then(function () { return before && before.unit.id === unit.id ? learn(before) : null; })
      .then(function () { if (active()) return each(unitsFor(unit), function (u) { return pushGame(u, false); }); })
      .catch(function (e) { console.warn("[selene sync] save upload failed:", e && e.message); });
  }

  /* Every game save this device has (for sign-in and the sync on load). */
  /* Before Minecraft was one save, each catalog entry learned its database
   * (and the download caches) as its own. Take those off them, once. */
  function migrateAssoc() {
    var a = getAssoc(), changed = false;
    Object.keys(a).forEach(function (id) {
      if (id === MC_SAVE_ID || !a[id]) return;
      var e = a[id], ls = (e.ls || []).filter(function (k) { return !MC_ANY_LS_RE.test(k); }), idb = (e.idb || []).filter(function (n) { return !MC_ANY_DB_RE.test(n); });
      var hadMc = ls.length !== (e.ls || []).length || idb.length !== (e.idb || []).length;
      if (hadMc || MC_OLD_ID_RE.test(id)) {
        changed = true;
        if (MC_OLD_ID_RE.test(id) || (!ls.length && !idb.length)) delete a[id];
        else a[id] = Object.assign({}, e, { ls: ls, idb: idb });
        if (hadMc && !a[MC_SAVE_ID]) a[MC_SAVE_ID] = { ls: [], idb: [], name: "Minecraft" };
      }
    });
    if (changed) setAssoc(a);
  }
  function localGameUnits() {
    var a = getAssoc();
    var list = Object.keys(a).filter(function (id) { return /^g:/.test(id); }).map(function (id) {
      if (id === MC_SAVE_ID) return mcUnit();
      return { id: id, name: (a[id] && a[id].name) || id.slice(2), local: !(a[id].ls || []).concat(a[id].idb || []).some(function (k) { return PROXIED_KEY_RE.test(k) || /^https?:\/\//.test(k); }) };
    });
    return list.concat(localEmuKeys().map(emuUnit));
  }

  /* ---------------- the whole sync ---------------- */
  function syncAll(opts) {
    if (!active()) return Promise.resolve();
    if (busy) return busy;
    busy = fetchCloud(opts && opts.quick ? 60000 : 0).then(function () {
      var reload = false;
      return ["settings", "bookmarks", "history"].reduce(function (p, name) {
        return p.then(function () { return syncBucket(name, opts).then(function (ch) { if (ch) reload = true; }, function (e) { console.warn("[selene sync]", name, e && e.message); }); });
      }, Promise.resolve()).then(function () {
        // Saves of games that aren't open right now.
        return each(localGameUnits().filter(function (u) { return !openUnit || (openUnit.id !== u.id && !(openUnit.emulator && u.emuKey)); }), function (u) {
          var c = cloud.games[u.id], mine = ownCopy(u, null);
          if (c && (!mine || mine.at !== c.at)) return; // the cloud has news: settled when the game opens
          return pushGame(u, true);
        });
      }).then(function () {
        renderBox();
        if (reload) settingsArrived();
      });
    }).catch(function (e) { console.warn("[selene sync] failed:", e && e.message); })
      .then(function () { busy = null; });
    return busy;
  }
  function settingsArrived() {
    var viewing = document.body.classList.contains("viewing");
    var did = false;
    try { did = sessionStorage.getItem("lunar:sync:reloaded") === "1"; } catch (e) {}
    if (viewing || did) { toast("Your synced settings apply the next time Selene loads.", 4500); return; }
    try { sessionStorage.setItem("lunar:sync:reloaded", "1"); } catch (e) {}
    toast("Bringing in your synced settings…", 1500);
    setTimeout(function () { location.reload(); }, 900);
  }
  function schedulePush() {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () { if (active()) syncAll({ quick: true }); }, 8000);
  }

  /* ---------------- sign-in ---------------- */
  function hasLocalStuff() {
    return localBookmarks().length > 0 || !!localStorage.getItem(SETTINGS_KEY) || localGameUnits().length > 0 || localHistory().length > 0;
  }
  var asking = false;
  function onAccount(acc, signedInNow) {
    account = acc && acc.id ? acc : null;
    cloud = null;
    renderBox();
    if (!account) return;
    var st = getState();
    if (st.user === account.id) { if (st.device === "on") syncAll(); return; }
    if (asking) return;
    // A new account on this device: start clean, then offer to add what's here.
    var fresh = { user: account.id, games: {} };
    if (!hasLocalStuff()) { fresh.device = "on"; setState(fresh); syncAll(); return; }
    setState(Object.assign(fresh, { device: "ask" }));
    asking = true;
    var n = localBookmarks().length, gs = localGameUnits().length;
    var what = [];
    if (n) what.push(n + " bookmark" + (n === 1 ? "" : "s"));
    what.push("your settings");
    if (gs) what.push(gs + " game save" + (gs === 1 ? "" : "s"));
    ask("Sync this device with @" + account.username + "?",
      "Add " + what.join(", ").replace(/, ([^,]*)$/, " and $1") + " from this device to your account, so they follow you to any Chromebook you sign in on. Your account's own saves are kept too.",
      [{ label: "Add them to my account", value: "merge", primary: true }, { label: "Not on this device", value: "off" }]
    ).then(function (pick) {
      asking = false;
      var s = getState();
      if (s.user !== account.id) return;
      s.device = pick === "merge" ? "on" : "off";
      setState(s);
      renderBox();
      if (pick === "merge") syncAll({ merge: true }).then(function () { toast("Synced with your account ✓"); });
      else toast("This device won't sync. You can turn it on in the account box.", 5000);
    });
    void signedInNow;
  }

  /* ---------------- the question box ---------------- */
  var askQueue = Promise.resolve();
  /* fallback: the answer when this page has no question box (a "which save?"
   * question gets null: change nothing). */
  function ask(title, text, buttons, fallback) {
    var noBox = arguments.length > 3 ? fallback : buttons[0].value;
    var run = function () {
      return new Promise(function (resolve) {
        var box = document.getElementById("sync-ask");
        if (!box) return resolve(noBox);
        // A game in fullscreen hides everything outside it: show the question there.
        var host = document.fullscreenElement || document.webkitFullscreenElement || document.body;
        if (box.parentNode !== host) host.appendChild(box);
        document.getElementById("sync-ask-title").textContent = title;
        document.getElementById("sync-ask-text").textContent = text;
        var wrap = document.getElementById("sync-ask-buttons");
        wrap.textContent = "";
        buttons.forEach(function (b) {
          var el = document.createElement("button");
          el.type = "button";
          el.className = b.primary ? "primary-btn" : "ghost-btn";
          el.textContent = b.label;
          el.setAttribute("data-value", b.value);
          el.addEventListener("click", function () { box.hidden = true; resolve(b.value); });
          wrap.appendChild(el);
        });
        box.hidden = false;
        var first = wrap.querySelector("button");
        if (first) setTimeout(function () { try { first.focus(); } catch (e) {} }, 30);
      });
    };
    var p = askQueue.then(run);
    askQueue = p.catch(function () {});
    return p;
  }

  /* ---------------- the account box section ---------------- */
  function $(id) { return document.getElementById(id); }
  function msg(text, good) {
    var el = $("sync-msg");
    if (!el) return;
    el.textContent = text || "";
    el.hidden = !text;
    el.classList.toggle("ok", !!good);
  }
  function row(list, label, detail, extra) {
    var li = document.createElement("li");
    var a = document.createElement("span"); a.className = "acct-sync-label"; a.textContent = label;
    var b = document.createElement("span"); b.className = "acct-sync-size"; b.textContent = detail;
    li.append(a, b);
    if (extra) li.appendChild(extra);
    list.appendChild(li);
  }
  function smallBtn(text, label, fn) {
    var x = document.createElement("button");
    x.type = "button"; x.className = "lib-row-del"; x.textContent = text;
    x.setAttribute("aria-label", label); x.title = label;
    x.addEventListener("click", fn);
    return x;
  }
  function renderBox() {
    var list = $("sync-list");
    if (!list) return;
    var on = active();
    var dev = $("sync-device"), hist = $("sync-history");
    if (dev) dev.checked = on;
    var c = cloud;
    var h = c && c.history;
    if (hist) { hist.checked = !!(h && h.enabled); hist.disabled = !on; }
    list.textContent = "";
    var tot = $("sync-total");
    if (!account) return;
    if (!c) {
      row(list, on ? "Loading…" : "This device isn't syncing.", "");
      if (tot) tot.textContent = "";
      return;
    }
    var u = c.usage || {};
    row(list, "Settings and theme", c.settings ? fmtSize(u.settings || 0) : "not synced yet");
    var bm = (c.bookmarks && c.bookmarks.items) || [];
    row(list, "Bookmarks", bm.length + " · " + fmtSize(u.bookmarks || 0));
    if (h && h.enabled) {
      row(list, "Recent sites", (h.items || []).length + " · " + fmtSize(u.history || 0), smallBtn("Clear", "Clear recent sites", function () { clearHistory(); }));
    }
    var games = c.games || {};
    var ids = Object.keys(games);
    row(list, "Game saves", ids.length + " · " + fmtSize(u.games || 0));
    var st = getState();
    ids.sort(function (a, b) { return (games[b].at || 0) - (games[a].at || 0); }).forEach(function (id) {
      var g = games[id];
      var li = document.createElement("li");
      li.className = "acct-sync-game";
      var a = document.createElement("span"); a.className = "acct-sync-label"; a.textContent = g.name || id.replace(/^g:/, "");
      var b = document.createElement("span"); b.className = "acct-sync-size"; b.textContent = fmtSize(g.size || 0) + " · " + fmtWhen(g.editedAt || g.at);
      li.append(a, b, smallBtn("×", "Delete this cloud save", function () { deleteGame(id, g.name || id); }));
      list.appendChild(li);
      // Saves from before Minecraft was one save: can be loaded into it.
      if (MC_OLD_ID_RE.test(id)) {
        var ol = document.createElement("li");
        ol.className = "acct-sync-versions";
        var olb = smallBtn("Load into Minecraft", "Put this copy's worlds into Minecraft on this device", function () { restoreInto(MC_SAVE_ID, { from: id, name: g.name || id }); });
        olb.setAttribute("data-from", id);
        ol.appendChild(olb);
        list.appendChild(ol);
      }
      // Previous versions: an undo for a wrong pick or an old device.
      var vs = Array.isArray(g.versions) ? g.versions : [];
      if (vs.length) {
        var vl = document.createElement("li");
        vl.className = "acct-sync-versions";
        var lab = document.createElement("span"); lab.className = "acct-sync-size"; lab.textContent = "Restore previous version:";
        vl.appendChild(lab);
        vs.forEach(function (v) {
          var t = fmtWhen(v.editedAt || v.at) + (v.from === "device" ? " (a device's copy)" : "");
          var vb = smallBtn(t, "Restore the " + (g.name || id) + " save from " + t, function () { restoreInto(id, { version: v.at, name: g.name || id, when: t }); });
          vb.setAttribute("data-version", String(v.at));
          vl.appendChild(vb);
        });
        list.appendChild(vl);
      }
    });
    Object.keys(st.games).forEach(function (id) {
      if (st.games[id] && st.games[id].tooBig && !games[id]) {
        var name = (getAssoc()[id] && getAssoc()[id].name) || id.replace(/^(g|emu):/, "");
        row(list, name, "over 2 MB, stays on this device");
      }
    });
    if (tot) tot.textContent = "Using " + fmtSize(u.total || 0) + " of " + fmtSize(TOTAL_MAX) + ". Each game save can be up to 2 MB.";
  }
  /* A unit for a cloud save id, for putting it on this device. */
  function unitForId(id) {
    if (id === MC_SAVE_ID) return mcUnit();
    if (id.indexOf("emu:") === 0) return emuUnit(id.slice(4));
    var a = getAssoc()[id];
    return { id: id, name: (a && a.name) || id.replace(/^g:/, ""), local: !!a && !(a.ls || []).concat(a.idb || []).some(function (k) { return PROXIED_KEY_RE.test(k) || /^https?:\/\//.test(k); }) };
  }
  /* "Restore previous version" (opts.version) or "Load into Minecraft"
   * (opts.from: an old Minecraft save): this device's own copy is kept on the
   * account first, then the chosen copy becomes the cloud save and comes in. */
  function restoreInto(id, opts) {
    if (!account) return;
    var unit = unitForId(id);
    if (openUnit && (openUnit.id === unit.id || (openUnit.emulator && unit.emuKey))) { msg("Close " + unit.name + " first, then try again."); return; }
    var what = opts.from ? "the worlds in " + opts.name : "the " + opts.name + " save from " + opts.when;
    ask("Restore " + unit.name + "?", "Put " + what + " on this device? What's on this device now is kept on your account as a previous version, so you can switch back.",
      [{ label: "Restore", value: "yes", primary: true }, { label: "Cancel", value: "no" }], "no").then(function (pick) {
      if (pick === "yes") runRestore(unit, id, opts);
    });
  }
  function runRestore(unit, id, opts) {
    msg("Restoring…", true);
    fetchCloud(0).then(function () {
      return collect(unit);
    }).then(function (local) {
      if (local.tooBig) throw new Error("This device's save is over 2 MB, so it can't be kept on your account first. Nothing was changed.");
      return keepLocal(unit, local).then(function (ok) {
        if (!ok) throw new Error("Couldn't keep this device's copy on your account first, so nothing was changed. Try again.");
        if (opts.from) return download(unit, { from: opts.from }).then(function () { return pushGame(unit, true); });
        var c = cloud.games[id];
        return api("POST", "/game/" + encodeURIComponent(id) + "/restore?version=" + encodeURIComponent(opts.version) + "&base=" + (c ? c.at : ""), {}).then(function (r) {
          if (!r.ok) throw new Error((r.data && r.data.error) || "Couldn't restore it. Try again.");
          if (cloud.games[id]) cloud.games[id].at = r.data.at;
          return download(unit);
        });
      });
    }).then(function () {
      cloud = null;
      return fetchCloud(0).then(renderBox, renderBox);
    }).then(function () {
      msg(opts.from ? "Done: " + opts.name + " is on this device now. Open Minecraft to see the worlds." : "Restored. " + opts.name + " is back to " + opts.when + " here and on your account.", true);
    }, function (e) { msg((e && e.message) || "Couldn't restore it. Try again."); renderBox(); });
  }

  /* "Find lost Minecraft worlds": Minecraft lists a world only if its folder
   * has a level.dat. This puts back a missing level.dat from the game's own
   * backup (level.dat_old), and copies worlds found only in an older
   * Minecraft database into the current one (as "<name> (found)" if the name
   * is taken). Nothing is deleted. Runs on this device only. */
  function readFiles(name) {
    return new Promise(function (resolve) {
      var req;
      try { req = indexedDB.open(name); } catch (e) { return resolve(null); }
      req.onupgradeneeded = function () { try { req.transaction.abort(); } catch (e) {} };
      req.onerror = req.onblocked = function () { resolve(null); };
      req.onsuccess = function () {
        var db = req.result;
        if (!db.objectStoreNames.contains("files")) { db.close(); return resolve(null); }
        var out = {};
        var cur = db.transaction("files").objectStore("files").openCursor();
        cur.onsuccess = function () { var c = cur.result; if (!c) { db.close(); return resolve(out); } if (typeof c.key === "string") out[c.key] = c.value; c.continue(); };
        cur.onerror = function () { db.close(); resolve(out); };
      };
    });
  }
  function putFiles(name, files) {
    return new Promise(function (resolve, reject) {
      var req = indexedDB.open(name);
      req.onerror = req.onblocked = function () { reject(new Error("Minecraft's storage is busy. Close Minecraft and try again.")); };
      req.onsuccess = function () {
        var db = req.result;
        var tx = db.transaction("files", "readwrite"), os = tx.objectStore("files");
        Object.keys(files).forEach(function (k) { os.put(files[k], k); });
        tx.oncomplete = function () { db.close(); resolve(); };
        tx.onerror = tx.onabort = function () { db.close(); reject(new Error("Couldn't write the world back.")); };
      };
    });
  }
  function worldsIn(files) {
    var w = {};
    Object.keys(files || {}).forEach(function (k) {
      var m = /^\/saves\/([^/]+)\/(.*)$/.exec(k);
      if (!m) return;
      var e = w[m[1]] || (w[m[1]] = { files: 0, level: false, levelOld: false });
      e.files++;
      if (m[2] === "level.dat") e.level = true;
      if (m[2] === "level.dat_old") e.levelOld = true;
    });
    return w;
  }
  function findLostWorlds() {
    if (openUnit && openUnit.mirror) return Promise.resolve({ error: "Close Minecraft first, then try again." });
    return listDbs().then(function (names) {
      var dbs = names.filter(function (n) { return MC_DB_RE.test(n); }).sort(function (a, b) { return (parseInt(b.replace(/\D/g, ""), 10) || 0) - (parseInt(a.replace(/\D/g, ""), 10) || 0); });
      if (!dbs.length) return { worlds: [], fixed: [], copied: [] };
      var main = dbs.indexOf("minecraft_web263") >= 0 ? "minecraft_web263" : dbs[0];
      return readFiles(main).then(function (files) {
        files = files || {};
        var w = worldsIn(files), fixed = [], copied = [], put = {};
        Object.keys(w).forEach(function (n) {
          if (!w[n].level && w[n].levelOld) { put["/saves/" + n + "/level.dat"] = files["/saves/" + n + "/level.dat_old"]; fixed.push(n); }
        });
        var chain = Promise.resolve();
        dbs.forEach(function (other) {
          if (other === main) return;
          chain = chain.then(function () { return readFiles(other); }).then(function (of) {
            var ow = worldsIn(of);
            Object.keys(ow).forEach(function (n) {
              if (!ow[n].level && !ow[n].levelOld) return;
              if (w[n] && w[n].level) return; // already listed
              var to = w[n] ? n + " (found)" : n;
              Object.keys(of).forEach(function (k) { if (k.indexOf("/saves/" + n + "/") === 0) put["/saves/" + to + "/" + k.slice(n.length + 8)] = of[k]; });
              if (!ow[n].level) put["/saves/" + to + "/level.dat"] = of["/saves/" + n + "/level.dat_old"];
              w[to] = { level: true };
              copied.push(to);
            });
          });
        });
        return chain.then(function () {
          return Object.keys(put).length ? putFiles(main, put) : null;
        }).then(function () {
          var all = Object.keys(w).filter(function (n) { return w[n].level || fixed.indexOf(n) >= 0 || copied.indexOf(n) >= 0; }).sort();
          return { worlds: all, fixed: fixed, copied: copied };
        });
      });
    }).catch(function (e) { return { error: (e && e.message) || "Couldn't look through Minecraft's storage." }; });
  }
  function deleteGame(id, name) {
    if (!window.confirm("Delete the cloud save of " + name + "? The save on this device stays.")) return;
    api("POST", "/game/" + encodeURIComponent(id) + "/delete", {}).then(function (r) {
      if (!r.ok) return msg((r.data && r.data.error) || "Couldn't delete it — try again.");
      if (cloud) { delete cloud.games[id]; cloud.usage = r.data.usage; }
      // Don't upload it straight back: this device's copy counts as synced.
      var st = getState();
      if (st.games[id]) { st.games[id].at = -1; setState(st); }
      renderBox();
    });
  }
  function clearHistory() {
    try { localStorage.setItem(HIST_KEY, "[]"); } catch (e) {}
    // Files kept from those sites (/assets/js/sw-asset-cache.js) go too.
    try { if (window.caches) caches.delete("selene-game-assets").catch(function () {}); } catch (e) {}
    if (window.LunarLibrary) window.LunarLibrary.reload();
    api("POST", "/history", { enabled: true, items: [], base: null, editedAt: Date.now() }).then(function (r) {
      if (r.ok && cloud) { cloud.history = { enabled: true, items: [], at: r.data.at }; cloud.usage = r.data.usage; }
      var st = getState(); st.history = { at: r.ok ? r.data.at : 0, hash: hash(stable([])) }; setState(st);
      renderBox();
      msg(r.ok ? "Recent sites cleared here and on your account." : "Couldn't clear them — try again.", r.ok);
    });
  }
  function setHistory(on) {
    var body = on ? { enabled: true, items: localHistory(), editedAt: Date.now() } : { enabled: false, editedAt: Date.now() };
    return api("POST", "/history", body).then(function (r) {
      if (!r.ok) { msg((r.data && r.data.error) || "Couldn't change it — try again."); renderBox(); return; }
      var st = getState();
      st.history = on ? { at: r.data.at, hash: hash(stable(localHistory())) } : {};
      setState(st);
      if (cloud) { cloud.history = on ? { enabled: true, items: body.items, at: r.data.at } : { enabled: false, items: [], at: r.data.at }; cloud.usage = r.data.usage; }
      msg(on ? "Your recent sites now sync. Only you can see them." : "Recent sites are off and deleted from your account.", true);
      renderBox();
    });
  }
  function wireBox() {
    var dev = $("sync-device");
    if (dev) dev.addEventListener("change", function () {
      if (!account) return;
      var st = getState();
      if (st.user !== account.id) st = { user: account.id, games: {} };
      st.device = dev.checked ? "on" : "off";
      setState(st);
      msg(dev.checked ? "This device syncs with your account." : "This device stopped syncing. What's already on your account stays.", true);
      if (dev.checked) syncAll({ merge: true }); else renderBox();
    });
    var hist = $("sync-history");
    if (hist) hist.addEventListener("change", function () { if (active()) setHistory(hist.checked); });
    var mcf = $("sync-mc-find");
    if (mcf) mcf.addEventListener("click", function () {
      mcf.disabled = true;
      msg("Looking through Minecraft's storage on this device…", true);
      findLostWorlds().then(function (r) {
        mcf.disabled = false;
        if (r.error) return msg(r.error);
        if (!r.worlds.length) return msg("No Minecraft worlds on this device.");
        var back = r.fixed.concat(r.copied);
        msg((back.length ? "Found and re-listed: " + back.join(", ") + ". " : "No missing worlds found. ") + "Worlds on this device: " + r.worlds.join(", ") + ".", true);
      });
    });
    var dl = $("sync-download");
    if (dl) dl.addEventListener("click", function () {
      dl.disabled = true;
      api("GET", "/export").then(function (r) {
        if (!r.ok) return msg((r.data && r.data.error) || "Couldn't download it — try again.");
        var a = document.createElement("a");
        a.href = URL.createObjectURL(new Blob([r.text], { type: "application/json" }));
        a.download = "selene-synced-data.json";
        document.body.appendChild(a); a.click(); a.remove();
        setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
      }).catch(function () { msg("Connection failed — try again."); }).then(function () { dl.disabled = false; });
    });
    var del = $("sync-delete");
    if (del) del.addEventListener("click", function () {
      if (!account) return;
      if (!window.confirm("Delete everything synced on @" + account.username + "? Settings, bookmarks, recent sites and game saves are removed from your account. What's on this device stays, and this device stops syncing. This can't be undone.")) return;
      del.disabled = true;
      api("POST", "/delete-all", {}).then(function (r) {
        if (!r.ok) return msg((r.data && r.data.error) || "Couldn't delete it — try again.");
        setState({ user: account.id, device: "off", games: {} });
        cloud = { settings: null, bookmarks: null, history: { enabled: false, items: [] }, games: {}, usage: r.data.usage };
        msg("Your synced data is deleted. This device stopped syncing.", true);
        renderBox();
      }).catch(function () { msg("Connection failed — try again."); }).then(function () { del.disabled = false; });
    });
    var box = $("acct-sync-box");
    if (box) box.addEventListener("toggle", function () { if (box.open && active()) fetchCloud(0).then(renderBox, renderBox); });
  }

  /* ---------------- start ---------------- */
  try { migrateAssoc(); } catch (e) {}
  window.addEventListener("lunar:account", function (e) { onAccount(e.detail && e.detail.account, false); });
  window.addEventListener("lunar:auth", function (e) { onAccount(e.detail && e.detail.account, true); });
  window.addEventListener("lunar:local-change", function (e) {
    if (!active()) return;
    var what = e.detail && e.detail.what;
    // Recent sites only matter when they sync.
    if (what === "history" && !(cloud && cloud.history && cloud.history.enabled)) return;
    if (BUCKETS[what]) { var st = getState(); st[what] = Object.assign({}, st[what] || {}, { editedAt: Date.now() }); setState(st); }
    schedulePush();
  });
  // Settings written straight to storage (weather, panic) are caught here.
  setInterval(function () { if (active() && !document.hidden) syncAll({ quick: true }); }, 5 * 60 * 1000);
  document.addEventListener("visibilitychange", function () { if (document.hidden && active()) schedulePush(); });
  wireBox();
  if (window.LunarAuth && window.LunarAuth.getAccount && window.LunarAuth.getAccount()) onAccount(window.LunarAuth.getAccount(), false);

  window.LunarSync = {
    beforeGame: beforeGame,
    afterGame: afterGame,
    syncNow: function () { return syncAll(); },
    findLostWorlds: findLostWorlds,
    historyOn: function () { return !!(active() && cloud && cloud.history && cloud.history.enabled); },
    active: active,
    // For tests: the encoder round trip and the game-key rules.
    _test: { enc: enc, dec: dec, isGameKey: isGameKey, isGameDb: isGameDb, unitFor: unitFor, collect: collect, applySave: applySave, hash: hash }
  };
})();
