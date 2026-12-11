/* Lunar — chat client.
 * The server is authoritative: it assigns identity, enforces rooms,
 * censors profanity per-recipient, and rate-limits. This file only
 * renders what the server sends and forwards user intent. */
(() => {
  "use strict";
  // The site's name in visible text (brand-config.js; src/brand.mjs).
  const brandText = self.lunarBrandText || ((s) => s);

  const LS_KEY = "lunar:chat";
  const LS_MUTE = "lunar:chat:muted";
  const MAX_TEXT = 500;
  const GROUP_WINDOW_MS = 5 * 60 * 1000;
  const TYPING_TTL_MS = 3000;
  const EMOJIS = ["😂", "🔥", "❤️", "👍", "😭", "😈", "🌙", "💀"];

  const fab = document.getElementById("chat-fab");
  const panel = document.getElementById("chat-panel");
  const unreadBadge = document.getElementById("chat-unread");
  const closeBtn = document.getElementById("chat-close");
  const roomList = document.getElementById("chat-room-list");
  const onlineList = document.getElementById("chat-online-list");
  const messagesEl = document.getElementById("chat-messages");
  const jumpBtn = document.getElementById("chat-jump");
  const typingEl = document.getElementById("chat-typing");
  const form = document.getElementById("chat-form");
  const input = document.getElementById("chat-input");
  const emojiBar = document.getElementById("chat-emoji-bar");
  const mentionMenu = document.getElementById("chat-mention-menu");
  const statusEl = document.getElementById("chat-status");
  const roomNameEl = document.getElementById("chat-room-name");
  const roomSubEl = document.getElementById("chat-room-sub");
  const handleEl = document.getElementById("chat-handle");
  const avatarEl = document.getElementById("chat-avatar");
  const copyBtn = document.getElementById("chat-copy-handle");
  const newGroupForm = document.getElementById("chat-newgroup-form");
  const newGroupName = document.getElementById("chat-newgroup-name");
  const dmBtn = document.getElementById("chat-dm-btn");
  const blockBtn = document.getElementById("chat-block-btn");
  const renameBtn = document.getElementById("chat-rename-btn");
  const addMemberBtn = document.getElementById("chat-addmember-btn");
  const leaveBtn = document.getElementById("chat-leave-btn");
  const muteBtn = document.getElementById("chat-mute-btn");
  const modqBtn = document.getElementById("chat-modq-btn");
  const modqCount = document.getElementById("chat-modq-count");
  const modqPanel = document.getElementById("chat-modq");
  const replyBar = document.getElementById("chat-reply-bar");
  const replyText = document.getElementById("chat-reply-text");
  const profanityToggle = document.getElementById("set-chat-profanity");
  const dmsToggle = document.getElementById("set-chat-dms");

  const state = {
    ws: null,
    handle: null,
    token: null,
    connected: false,
    rooms: [],
    users: [],
    dmsOpen: new Set(),     // lower-case handles of online people accepting DMs right now
    blocked: new Set(),
    activeRoom: "global",
    roomMeta: {},
    roomUnread: {},         // roomId -> count (non-active rooms)
    unread: 0,              // global badge total
    typing: {},             // roomId -> Map(from -> expiresAt)
    historyHasMore: {},     // roomId -> bool
    loadingOlder: false,
    oldestTs: {},           // roomId -> ts of oldest rendered message
    lastRendered: null,     // { from, ts } for grouping
    msgCache: {},           // roomId -> [msg] in render order
    muted: false,
    muteUntil: 0,           // chat auto-mute from the server (anti-spam): ends at this local time
    muteReason: "",
    mention: { open: false, query: "", index: 0 },
    stickToBottom: true,
    names: {},              // handleLower -> { n: display name, w: old name (7 days) }
    role: "",               // "owner" | "mod" | "": my moderation powers (the server checks every action)
    mods: new Set(),        // lower-case handles of moderators (MOD badge)
    modOpen: 0,             // reports waiting in my mod queue
    modQueue: [],
    muteIndefinite: false,
    replyTo: null,          // { id, from, text } while writing a reply
    newCount: {},           // roomId -> unread count when it was opened (for the "New" line)
    newLine: null,          // { roomId, id }: the "New" line sits above this message
  };

  try { state.muted = localStorage.getItem(LS_MUTE) === "1"; } catch {}

  /* ---------- helpers ---------- */
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.prototype.slice.call((r || document).querySelectorAll(s));

  function saveCreds() {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ handle: state.handle, token: state.token })); } catch {}
  }
  function loadCreds() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || "null"); } catch { return null; }
  }
  function clearCreds() {
    try { localStorage.removeItem(LS_KEY); } catch {}
  }
  function setStatus(msg, isErr) {
    statusEl.textContent = msg || "";
    statusEl.classList.toggle("err", !!isErr);
  }
  function escapeColor(s) {
    const hues = [265, 200, 330, 25, 150, 0, 55, 290];
    let h = 0;
    for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return hues[h % hues.length];
  }
  function avatarFor(name) {
    const d = document.createElement("span");
    d.className = "chat-avatar small";
    d.style.background = `hsl(${escapeColor(name)} 60% 45%)`;
    d.textContent = String(name).trim().charAt(0).toUpperCase() || "?";
    return d;
  }
  function fmtTime(ts) {
    const d = new Date(ts);
    return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  function dayLabel(ts) {
    const d = new Date(ts);
    const today = new Date();
    const y = new Date(today); y.setDate(today.getDate() - 1);
    const sameDay = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    if (sameDay(d, today)) return "Today";
    if (sameDay(d, y)) return "Yesterday";
    return d.toLocaleDateString([], { weekday: "short", month: "short", day: "numeric" });
  }
  function sameDayTs(a, b) {
    const x = new Date(a), y = new Date(b);
    return x.getFullYear() === y.getFullYear() && x.getMonth() === y.getMonth() && x.getDate() === y.getDate();
  }
  function activeMeta() {
    return state.roomMeta[state.activeRoom] || { id: state.activeRoom, type: "global", name: "General" };
  }
  // General and the topic rooms: open to everyone.
  const isPublic = (room) => Boolean(room) && (room.type === "global" || room.type === "topic");
  /* Display names (src/accounts.mjs): the handle stays the id for everything;
   * these only change what's shown, always via textContent. */
  function nameOf(handle) {
    const e = handle ? state.names[String(handle).toLowerCase()] : null;
    return (e && e.n) || handle || "";
  }
  function wasOf(handle) {
    const e = handle ? state.names[String(handle).toLowerCase()] : null;
    return (e && e.w) || "";
  }
  function mergeNames(map) {
    if (!map || typeof map !== "object") return;
    for (const k of Object.keys(map)) {
      const v = map[k];
      if (v && typeof v.n === "string") state.names[k.toLowerCase()] = { n: v.n.slice(0, 16), w: typeof v.w === "string" ? v.w.slice(0, 16) : "" };
    }
  }
  function otherDmMember(room) {
    if (!room || room.type !== "dm") return null;
    return (room.members || []).find((m) => m !== state.handle) || null;
  }
  function onlineCount() { return state.users.length; }
  function isModName(handle) { return state.mods.has(String(handle || "").toLowerCase()); }
  function modBadge() {
    const b = document.createElement("span");
    b.className = "chat-badge";
    b.textContent = "MOD";
    b.title = "Moderator";
    return b;
  }

  /* ---------- sound ---------- */
  let audioCtx = null;
  function chime() {
    if (state.muted) return;
    try {
      audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
      const t = audioCtx.currentTime;
      const notes = [880, 1174.66]; // A5 → D6, soft bell
      notes.forEach((freq, i) => {
        const o = audioCtx.createOscillator();
        const g = audioCtx.createGain();
        o.type = "sine";
        o.frequency.value = freq;
        g.gain.setValueAtTime(0, t + i * 0.12);
        g.gain.linearRampToValueAtTime(0.08, t + i * 0.12 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.12 + 0.6);
        o.connect(g).connect(audioCtx.destination);
        o.start(t + i * 0.12);
        o.stop(t + i * 0.12 + 0.65);
      });
    } catch { /* no audio available */ }
  }
  function syncMuteBtn() {
    if (muteBtn) {
      muteBtn.textContent = state.muted ? "🔇" : "🔊";
      muteBtn.title = state.muted ? "Unmute chime" : "Mute chime";
      muteBtn.classList.toggle("off", state.muted);
    }
  }

  /* ---------- rendering ---------- */
  function renderRooms() {
    roomList.textContent = "";
    const ordered = [...state.rooms].sort((a, b) => {
      if (a.type === "global") return -1;
      if (b.type === "global") return 1;
      if ((a.type === "topic") !== (b.type === "topic")) return a.type === "topic" ? -1 : 1;
      if (a.type === "topic") return (a.order || 0) - (b.order || 0);
      if (a.type !== b.type) return a.type === "dm" ? -1 : 1;
      const ta = a.lastTs || 0;
      const tb = b.lastTs || 0;
      if (tb !== ta) return tb - ta;
      const na = a.type === "dm" ? (otherDmMember(a) || a.name || "") : (a.name || "");
      const nb = b.type === "dm" ? (otherDmMember(b) || b.name || "") : (b.name || "");
      return String(na).localeCompare(String(nb), undefined, { sensitivity: "base" });
    });
    let section = "";
    for (const room of ordered) {
      state.roomMeta[room.id] = room;
      const sec = isPublic(room) ? "Rooms" : "Messages";
      if (sec !== section) {
        section = sec;
        const h = document.createElement("div");
        h.className = "chat-room-section";
        h.textContent = sec;
        roomList.appendChild(h);
      }
      const btn = document.createElement("button");
      btn.className = "chat-room" + (room.id === state.activeRoom ? " active" : "");
      btn.dataset.room = room.id;

      const icon = document.createElement("span");
      icon.className = "chat-room-ico";
      icon.textContent = isPublic(room) ? "#" : room.type === "dm" ? "@" : "👥";
      const label = document.createElement("span");
      label.className = "chat-room-name";
      label.textContent = room.type === "dm" ? (nameOf(otherDmMember(room)) || "dm") : (room.name || "room");
      btn.append(icon, label);

      const roomUnread = state.roomUnread[room.id] || 0;
      if (roomUnread > 0 && room.id !== state.activeRoom) {
        const dot = document.createElement("span");
        dot.className = "chat-room-dot";
        dot.textContent = String(Math.min(roomUnread, 99));
        btn.appendChild(dot);
      }

      if (room.type === "group" && room.creator === state.handle) {
        const del = document.createElement("span");
        del.className = "chat-room-x";
        del.textContent = "✕";
        del.title = "Delete group";
        del.setAttribute("role", "button");
        del.setAttribute("aria-label", `Delete ${label.textContent}`);
        del.addEventListener("click", (e) => {
          e.stopPropagation();
          sendMsg({ type: "deleteGroup", roomId: room.id });
        });
        btn.appendChild(del);
      }
      btn.addEventListener("click", () => switchRoom(room.id));
      roomList.appendChild(btn);
    }
  }

  function renderOnline() {
    onlineList.textContent = "";
    const others = state.users.filter((u) => u !== state.handle);
    if (!others.length) {
      const p = document.createElement("p");
      p.className = "chat-empty";
      p.textContent = state.connected ? "no one else online" : "connecting…";
      onlineList.appendChild(p);
      return;
    }
    for (const u of others) {
      const row = document.createElement("div");
      row.className = "chat-online-row";
      row.appendChild(avatarFor(u));
      const name = document.createElement("span");
      name.className = "chat-online-name";
      name.textContent = nameOf(u) + (wasOf(u) ? ` (was ${wasOf(u)})` : "");
      if (isModName(u)) name.appendChild(modBadge());
      const dm = document.createElement("button");
      dm.className = "chat-mini-btn";
      // The lock: you're a guest (sign in), or they don't accept DMs right now
      // (their live setting, from the server's dmsOpen list).
      const open = state.dmsOpen.has(u.toLowerCase());
      dm.textContent = state.hasAccount && open ? "DM" : "DM 🔒";
      dm.title = !state.hasAccount ? "Sign in to use DMs" : open ? `Message ${u}` : `${u} isn't accepting DMs`;
      dm.dataset.dmOpen = open ? "1" : "0";
      dm.addEventListener("click", () => {
        if (!state.hasAccount) askToSignIn();
        else if (!open) setStatus(`${u} isn't accepting DMs right now.`, false);
        else sendMsg({ type: "dm", to: u });
      });
      const block = document.createElement("button");
      const blocked = state.blocked.has(u.toLowerCase());
      block.className = "chat-mini-btn" + (blocked ? " warn" : "");
      block.textContent = blocked ? "Unblock" : "Block";
      block.title = blocked ? `Unblock ${u}` : `Block ${u}`;
      block.addEventListener("click", () => sendMsg(blocked ? { type: "unblock", handle: u } : { type: "block", handle: u }));
      const report = document.createElement("button");
      report.className = "chat-mini-btn";
      report.textContent = "Report";
      report.title = brandText(`Report ${u} to Lunar`);
      report.addEventListener("click", () => {
        const r = report.getBoundingClientRect();
        openReportMenu(r.left, r.bottom + 4, { user: u });
      });
      row.append(name, dm, block, report);
      // Owner moderation lives in the right-click menu (see openOwnerMenu).
      row.dataset.user = u;
      onlineList.appendChild(row);
    }
  }

  function clearMessages() {
    messagesEl.textContent = "";
    state.lastRendered = null;
    state.msgCache[state.activeRoom] = [];
    state.oldestTs[state.activeRoom] = undefined;
  }

  function fullTime(ts) {
    try { return new Date(ts).toLocaleString([], { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" }); } catch { return ""; }
  }
  // Someone @mentioned me or replied to me.
  function pingsMe(msg) {
    return msg.from !== state.handle && (mentionsMe(msg.text) || Boolean(msg.reply && !msg.reply.gone && msg.reply.from === state.handle));
  }
  function buildRow(msg, grouped) {
    const mine = msg.from === state.handle;
    const row = document.createElement("div");
    row.className = "chat-msg" + (mine ? " mine" : "") + (grouped ? " grouped" : "") + (pingsMe(msg) ? " mentioned" : "");
    if (msg.id) row.dataset.msgId = msg.id;
    row.dataset.from = msg.from;
    if (!grouped) {
      const meta = document.createElement("div");
      meta.className = "chat-msg-meta";
      const who = document.createElement("b");
      who.style.color = `hsl(${escapeColor(msg.from)} 75% 78%)`;
      who.textContent = mine ? "you" : nameOf(msg.from);
      const time = document.createElement("span");
      time.className = "chat-msg-ts";
      time.textContent = fmtTime(msg.ts);
      time.title = fullTime(msg.ts);
      meta.append(who);
      if (isModName(msg.from)) meta.append(modBadge());
      const was = mine ? "" : wasOf(msg.from);
      if (was) {
        const w = document.createElement("span");
        w.className = "chat-was";
        w.textContent = `(was ${was})`;
        meta.append(w);
      }
      meta.append(time);
      row.appendChild(meta);
    }
    if (grouped) {
      const t = document.createElement("span");
      t.className = "chat-msg-hover-time";
      t.textContent = fmtTime(msg.ts);
      t.title = fullTime(msg.ts);
      row.appendChild(t);
    }
    if (msg.reply) row.appendChild(buildReplyQuote(msg.reply));
    const body = document.createElement("div");
    body.className = "chat-msg-body";
    body.appendChild(bodyWithMentions(msg.text));
    row.appendChild(body);
    if (msg.reactions && msg.reactions.length) row.appendChild(buildReactions(msg));
    if (!msg.id) return row;
    // Hover (or tap, on touch) shows: react, reply, moderate, report.
    const bar = document.createElement("div");
    bar.className = "chat-msg-actions";
    bar.appendChild(actBtn("chat-msg-react-btn", "😊", "Add a reaction", (b) => openReactPicker(b, msg)));
    bar.appendChild(actBtn("chat-msg-reply", "↩", `Reply to ${mine ? "yourself" : nameOf(msg.from)}`, () => startReply(msg)));
    row.appendChild(bar);
    if (state.role && msg.id) {
      const shield = document.createElement("button");
      shield.type = "button";
      shield.className = "chat-msg-mod";
      shield.textContent = "🛡";
      shield.title = "Moderate";
      shield.setAttribute("aria-label", `Moderate this message from ${nameOf(msg.from)}`);
      shield.addEventListener("click", () => {
        const r = shield.getBoundingClientRect();
        openOwnerMenu(r.left, r.bottom + 4, { user: msg.from, msgId: msg.id });
      });
      bar.appendChild(shield);
    }
    if (!mine && msg.id) {
      const flag = document.createElement("button");
      flag.type = "button";
      flag.className = "chat-msg-report";
      flag.textContent = "⚑";
      flag.title = "Report this message";
      flag.setAttribute("aria-label", `Report this message from ${nameOf(msg.from)}`);
      flag.addEventListener("click", () => {
        const r = flag.getBoundingClientRect();
        openReportMenu(r.left, r.bottom + 4, { user: msg.from, msgId: msg.id });
      });
      bar.appendChild(flag);
    }
    return row;
  }

  function actBtn(cls, label, title, onClick) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = cls;
    b.textContent = label;
    b.title = title;
    b.setAttribute("aria-label", title);
    b.addEventListener("click", () => onClick(b));
    return b;
  }

  /* ---------- replies ---------- */
  function snip(text, n = 90) {
    const t = String(text || "");
    return t.length > n ? t.slice(0, n - 1) + "…" : t;
  }
  function buildReplyQuote(reply) {
    const q = document.createElement("button");
    q.type = "button";
    q.className = "chat-reply-quote" + (reply.gone ? " gone" : "");
    q.dataset.replyId = reply.id || "";
    const arrow = document.createElement("span");
    arrow.className = "chat-reply-arrow";
    arrow.textContent = "↪";
    q.appendChild(arrow);
    if (reply.from && !reply.hidden) {
      const b = document.createElement("b");
      b.textContent = reply.from === state.handle ? "you" : nameOf(reply.from);
      b.style.color = `hsl(${escapeColor(reply.from)} 75% 78%)`;
      q.appendChild(b);
    }
    const t = document.createElement("span");
    t.className = "chat-reply-text";
    t.textContent = reply.gone ? (reply.hidden ? "a message you can't see" : "deleted message") : reply.text || "";
    q.appendChild(t);
    if (reply.gone) { q.disabled = true; return q; }
    q.title = "Show the message this replies to";
    q.addEventListener("click", () => jumpToMessage(reply.id));
    return q;
  }
  function jumpToMessage(id) {
    const el = messagesEl.querySelector(`.chat-msg[data-msg-id="${CSS.escape(id)}"]`);
    if (!el) { setStatus("That message is further back in the chat.", false); return; }
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.remove("flash");
    void el.offsetWidth;
    el.classList.add("flash");
    setTimeout(() => el.classList.remove("flash"), 1600);
  }
  function startReply(msg) {
    state.replyTo = { id: msg.id, from: msg.from, text: msg.text };
    renderReplyBar();
    input.focus();
  }
  function cancelReply() {
    if (!state.replyTo) return;
    state.replyTo = null;
    renderReplyBar();
  }
  function renderReplyBar() {
    if (!replyBar) return;
    const r = state.replyTo;
    replyBar.hidden = !r;
    replyText.textContent = "";
    if (!r) return;
    const b = document.createElement("b");
    b.textContent = r.from === state.handle ? "yourself" : nameOf(r.from);
    replyText.append("Replying to ", b, " · " + snip(r.text, 60));
  }

  /* ---------- reactions ---------- */
  const REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥"];
  function react(msg, emoji) {
    sendMsg({ type: "react", roomId: state.activeRoom, id: msg.id, emoji });
  }
  function buildReactions(msg) {
    const wrap = document.createElement("div");
    wrap.className = "chat-reacts";
    for (const r of msg.reactions || []) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chat-react" + (r.me ? " on" : "");
      b.textContent = `${r.e} ${r.n}`;
      b.setAttribute("aria-pressed", r.me ? "true" : "false");
      b.title = r.me ? "Take your reaction back" : "React too";
      b.addEventListener("click", () => react(msg, r.e));
      wrap.appendChild(b);
    }
    return wrap;
  }
  function openReactPicker(anchor, msg) {
    closeOwnerMenu();
    const menu = document.createElement("div");
    menu.className = "chat-ctx chat-react-pick";
    menu.setAttribute("role", "menu");
    menu.setAttribute("aria-label", "React to this message");
    for (const e of REACTIONS) {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "chat-react-opt";
      b.setAttribute("role", "menuitem");
      b.textContent = e;
      b.setAttribute("aria-label", "React " + e);
      b.addEventListener("click", () => { closeOwnerMenu(); react(msg, e); });
      menu.appendChild(b);
    }
    document.body.appendChild(menu);
    const r = anchor.getBoundingClientRect();
    const mr = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(r.right - mr.width, innerWidth - mr.width - 8)) + "px";
    menu.style.top = (r.top - mr.height - 6 >= 8 ? r.top - mr.height - 6 : Math.min(r.bottom + 6, innerHeight - mr.height - 8)) + "px";
    ownerMenu = menu;
    menu.querySelector("button").focus();
  }

  /* ---------- the "New" line above the first unread message ---------- */
  function buildNewLine() {
    const div = document.createElement("div");
    div.className = "chat-new-line";
    div.setAttribute("role", "separator");
    div.textContent = "New";
    return div;
  }

  /* ---------- Report (everyone) ----------
   * The ⚑ on a message, "Report" in the online list, or right-click. Pick a
   * reason; it goes to the owner's queue on /owner/stats (src/chat/reports.mjs). */
  const REPORT_REASONS = [
    ["bullying", "Bullying or harassment"],
    ["sexual", "Sexual content"],
    ["hate", "Hate or slurs"],
    ["selfharm", "Self-harm or suicide"],
    ["personal", "Sharing personal info"],
    ["scam", "Scam or spam"],
    ["other", "Something else"],
  ];
  function openReportMenu(x, y, { user, msgId }) {
    closeOwnerMenu();
    const menu = document.createElement("div");
    menu.className = "chat-ctx";
    menu.setAttribute("role", "menu");
    const head = document.createElement("div");
    head.className = "chat-ctx-head";
    head.textContent = msgId ? `Report this message from ${user}` : `Report ${user}`;
    menu.appendChild(head);
    for (const [reason, label] of REPORT_REASONS) {
      menu.appendChild(menuItem(label, () => {
        state.lastReported = user;
        sendMsg({ type: "report", reason, roomId: state.activeRoom, ...(msgId ? { msgId } : { handle: user }) });
      }));
    }
    document.body.appendChild(menu);
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + "px";
    menu.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + "px";
    ownerMenu = menu;
    const first = menu.querySelector(".chat-ctx-item");
    if (first) first.focus();
  }

  /* ---------- owner right-click menu ----------
   * Owner-only. Right-click (or long-press on touch) a message or a name in the
   * online list. Everyone else gets the normal browser menu. The server still
   * checks owner status on every action, so this is only the UI. */
  const BAN_TIMES = [["1h", "1 hour"], ["1d", "1 day"], ["7d", "7 days"], ["", "Permanently"]];
  let ownerMenu = null;

  function closeOwnerMenu() {
    if (ownerMenu) { ownerMenu.remove(); ownerMenu = null; }
  }

  function menuItem(label, onClick, warn) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chat-ctx-item" + (warn ? " warn" : "");
    b.setAttribute("role", "menuitem");
    b.textContent = label;
    b.addEventListener("click", () => { closeOwnerMenu(); onClick(); });
    return b;
  }

  // "45m", "3h", "2d", "1w", "90s" — the same units the server accepts.
  const UNIT_WORDS = { s: "second", m: "minute", h: "hour", d: "day", w: "week" };
  function parseBanLength(raw) {
    const m = /^\s*(\d{1,4})\s*(s|sec|secs|seconds?|m|min|mins|minutes?|h|hr|hrs|hours?|d|days?|w|wk|wks|weeks?)\s*$/i.exec(String(raw || ""));
    if (!m || Number(m[1]) <= 0) return null;
    const n = Number(m[1]);
    const unit = m[2][0].toLowerCase();
    return { ttl: n + unit, label: `${n} ${UNIT_WORDS[unit]}${n === 1 ? "" : "s"}` };
  }
  function askBanLength(user) {
    let hint = "";
    for (;;) {
      const raw = prompt(`${hint}Ban ${user} for how long?
Examples: 30m · 3h · 2d · 1w`, "1h");
      if (raw === null) return null;
      const parsed = parseBanLength(raw);
      if (parsed) return parsed;
      hint = brandText(`"${raw}" isn't a length Lunar understands.

`);
    }
  }

  function banUser(user, ttl, label) {
    const reason = prompt(`Ban ${user} from chat for ${label.toLowerCase()}?\nThis also bans their IP, which can include everyone on the same school network.\n\nOptional reason (Cancel to abort):`, "");
    if (reason === null) return;
    sendMsg({ type: "ban", target: user, reason: reason.trim(), ...(ttl ? { ttl } : {}) });
  }

  /* Timeouts, mutes and mod bans (owner and mods): the server checks the role,
   * the length and who may be acted on. */
  const TIMEOUTS = [["5m", "5 minutes"], ["1h", "1 hour"], ["24h", "24 hours"]];
  const MOD_BAN_TIMES = [["1h", "1 hour"], ["1d", "1 day"], ["7d", "7 days"]];
  function modAction(obj) { return sendMsg({ type: "modAction", ...obj }); }
  function modBan(user, ttl, label, extra) {
    const reason = prompt(`Ban ${user} from chat for ${label}?\nOnly their chat name is banned.\n\nOptional reason (Cancel to stop):`, "");
    if (reason === null) return;
    modAction({ action: "ban", target: user, duration: ttl, reason: reason.trim(), ...(extra || {}) });
  }
  function sep() { return Object.assign(document.createElement("div"), { className: "chat-ctx-sep" }); }
  function canModerate(user) {
    if (!state.role || !user || user === state.handle) return false;
    return state.role === "owner" || !isModName(user);
  }

  function openOwnerMenu(x, y, { user, msgId }) {
    closeOwnerMenu();
    const owner = state.role === "owner";
    const menu = document.createElement("div");
    menu.className = "chat-ctx";
    menu.setAttribute("role", "menu");
    const head = document.createElement("div");
    head.className = "chat-ctx-head";
    head.textContent = user;
    menu.appendChild(head);
    if (msgId) {
      menu.appendChild(menuItem("Delete message", () => modAction({ action: "delete", roomId: state.activeRoom, msgId })));
      if (owner) {
        menu.appendChild(menuItem(`Delete all from ${user} here`, () => {
          if (confirm(`Delete every message from ${user} in this room?`)) {
            sendMsg({ type: "message", roomId: state.activeRoom, text: `/purge ${user}` });
          }
        }));
      }
    }
    if (canModerate(user)) {
      if (msgId) menu.appendChild(sep());
      for (const [ttl, label] of TIMEOUTS) {
        menu.appendChild(menuItem(`Timeout · ${label}`, () => modAction({ action: "timeout", target: user, duration: ttl })));
      }
      menu.appendChild(menuItem("Mute until lifted", () => {
        if (confirm(`Mute ${user}? They can read chat but can't send anything until you or another mod unmutes them.`)) modAction({ action: "mute", target: user });
      }));
      menu.appendChild(menuItem("Unmute", () => modAction({ action: "unmute", target: user })));
      menu.appendChild(sep());
      if (owner) {
        for (const [ttl, label] of BAN_TIMES) {
          menu.appendChild(menuItem(`Ban · ${label}`, () => banUser(user, ttl, label), true));
        }
        menu.appendChild(menuItem("Ban · Custom time…", () => {
          const custom = askBanLength(user);
          if (custom) banUser(user, custom.ttl, custom.label);
        }, true));
      } else {
        for (const [ttl, label] of MOD_BAN_TIMES) {
          menu.appendChild(menuItem(`Ban · ${label}`, () => modBan(user, ttl, label), true));
        }
      }
    }
    document.body.appendChild(menu);
    // Keep the menu on screen.
    const r = menu.getBoundingClientRect();
    menu.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + "px";
    menu.style.top = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + "px";
    ownerMenu = menu;
    const first = menu.querySelector(".chat-ctx-item");
    if (first) first.focus();
  }

  function onOwnerContextMenu(e) {
    const msgRow = e.target.closest(".chat-msg");
    const userRow = e.target.closest(".chat-online-row");
    const user = msgRow ? msgRow.dataset.from : userRow ? userRow.dataset.user : null;
    if (!user) return;
    const msgId = msgRow ? msgRow.dataset.msgId : null;
    if (!state.role) {
      // Everyone else: right-click someone else's message or name to report it.
      if (user === state.handle || (msgRow && !msgId)) return;
      e.preventDefault();
      openReportMenu(e.clientX, e.clientY, { user, msgId });
      return;
    }
    e.preventDefault();
    openOwnerMenu(e.clientX, e.clientY, { user, msgId });
  }
  messagesEl.addEventListener("contextmenu", onOwnerContextMenu);
  onlineList.addEventListener("contextmenu", onOwnerContextMenu);
  document.addEventListener("pointerdown", (e) => { if (ownerMenu && !ownerMenu.contains(e.target)) closeOwnerMenu(); }, true);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && ownerMenu) { e.stopPropagation(); closeOwnerMenu(); } }, true);
  window.addEventListener("blur", closeOwnerMenu);
  // The reader scrolling closes a menu; a new message scrolling the list doesn't.
  messagesEl.addEventListener("wheel", closeOwnerMenu, { passive: true });
  messagesEl.addEventListener("touchmove", closeOwnerMenu, { passive: true });

  function buildDivider(ts) {
    const div = document.createElement("div");
    div.className = "chat-day";
    div.textContent = dayLabel(ts);
    return div;
  }

  // Render the full cache for the active room. keepScroll=true preserves the
  // viewport anchor when prepending older messages.
  function renderMessages(keepScroll) {
    const roomId = state.activeRoom;
    const msgs = state.msgCache[roomId] || [];
    const prevHeight = messagesEl.scrollHeight;
    const prevTop = messagesEl.scrollTop;
    messagesEl.textContent = "";
    state.lastRendered = null;

    const nl = state.newLine && state.newLine.roomId === roomId ? state.newLine.id : null;
    for (const msg of msgs) {
      if (!state.lastRendered || !sameDayTs(state.lastRendered.ts, msg.ts)) {
        messagesEl.appendChild(buildDivider(msg.ts));
        state.lastRendered = null;
      }
      if (nl && msg.id === nl) {
        messagesEl.appendChild(buildNewLine());
        state.lastRendered = null;
      }
      const grouped =
        state.lastRendered &&
        state.lastRendered.from === msg.from &&
        sameDayTs(state.lastRendered.ts, msg.ts) &&
        msg.ts - state.lastRendered.ts < GROUP_WINDOW_MS;
      messagesEl.appendChild(buildRow(msg, grouped));
      state.lastRendered = { from: msg.from, ts: msg.ts };
    }

    if (!msgs.length) {
      showEmptyState();
    } else if (keepScroll) {
      messagesEl.scrollTop = messagesEl.scrollHeight - prevHeight + prevTop;
    } else {
      scrollToBottom();
    }
  }

  function showEmptyState() {
    const div = document.createElement("div");
    div.className = "chat-empty-state";
    const moon = document.createElement("div");
    moon.className = "chat-empty-moon";
    moon.textContent = "🌙";
    const p = document.createElement("p");
    p.textContent = "No messages yet — be the first to say hi.";
    div.append(moon, p);
    messagesEl.appendChild(div);
  }

  function mentionsMe(text) {
    const my = String(state.handle || "").toLowerCase();
    if (!my) return false;
    return (String(text || "").match(/@[a-zA-Z0-9_-]{3,16}/g) || []).some((t) => t.slice(1).toLowerCase() === my);
  }
  function bodyWithMentions(text) {
    const frag = document.createDocumentFragment();
    const my = (state.handle || "").toLowerCase();
    const parts = String(text).split(/(@[a-zA-Z0-9_-]{3,16})/g);
    for (const part of parts) {
      if (!part) continue;
      if (/^@[a-zA-Z0-9_-]{3,16}$/.test(part) && part.slice(1).toLowerCase() === my) {
        const mark = document.createElement("mark");
        mark.className = "chat-mention";
        mark.textContent = part;
        frag.appendChild(mark);
      } else {
        frag.appendChild(document.createTextNode(part));
      }
    }
    return frag;
  }

  function isNearBottom() {
    return messagesEl.scrollHeight - messagesEl.scrollTop - messagesEl.clientHeight < 60;
  }
  function scrollToBottom() {
    messagesEl.scrollTop = messagesEl.scrollHeight;
    state.stickToBottom = true;
    jumpBtn.hidden = true;
    jumpBtn.textContent = "↓ new messages";
  }
  function refreshJumpBtn() {
    const near = isNearBottom();
    state.stickToBottom = near;
    jumpBtn.hidden = near;
  }

  // Append a live message to the active room (new or own).
  function appendMessage(msg) {
    const cache = (state.msgCache[state.activeRoom] = state.msgCache[state.activeRoom] || []);
    cache.push(msg);
    if (!state.oldestTs[state.activeRoom] || msg.ts < state.oldestTs[state.activeRoom]) {
      state.oldestTs[state.activeRoom] = msg.ts;
    }
    messagesEl.querySelector(".chat-empty-state")?.remove();
    if (!state.lastRendered || !sameDayTs(state.lastRendered.ts, msg.ts)) {
      messagesEl.appendChild(buildDivider(msg.ts));
      state.lastRendered = null;
    }
    const mine = msg.from === state.handle;
    if (mine) {
      // Writing means you've caught up.
      if (state.newLine && state.newLine.roomId === state.activeRoom) { state.newLine = null; messagesEl.querySelector(".chat-new-line")?.remove(); }
    } else if (msg.id && !(state.newLine && state.newLine.roomId === state.activeRoom) && (panel.hidden || document.hidden || !state.stickToBottom)) {
      state.newLine = { roomId: state.activeRoom, id: msg.id };
      messagesEl.appendChild(buildNewLine());
      state.lastRendered = null;
    }
    const grouped =
      state.lastRendered &&
      state.lastRendered.from === msg.from &&
      sameDayTs(state.lastRendered.ts, msg.ts) &&
      msg.ts - state.lastRendered.ts < GROUP_WINDOW_MS;
    messagesEl.appendChild(buildRow(msg, grouped));
    state.lastRendered = { from: msg.from, ts: msg.ts };
    if (state.stickToBottom) scrollToBottom();
    else refreshJumpBtn();
  }

  function renderHeader() {
    const meta = activeMeta();
    if (meta.type === "dm") {
      const other = otherDmMember(meta);
      roomNameEl.textContent = other ? `@${nameOf(other)}` : "Direct message";
      roomSubEl.textContent = "private — just the two of you";
      dmBtn.hidden = true;
      blockBtn.hidden = false;
      addMemberBtn.hidden = true;
      leaveBtn.hidden = true;
      renameBtn.hidden = true;
      const blocked = other && state.blocked.has(other.toLowerCase());
      blockBtn.textContent = blocked ? "Unblock" : "Block";
    } else if (meta.type === "group") {
      roomNameEl.textContent = `#${meta.name || "group"}`;
      roomSubEl.textContent = `${(meta.members || []).length} member${(meta.members || []).length === 1 ? "" : "s"} · you can add anyone by handle`;
      dmBtn.hidden = true;
      blockBtn.hidden = true;
      addMemberBtn.hidden = false;
      leaveBtn.hidden = meta.creator === state.handle;
      renameBtn.hidden = meta.creator !== state.handle;
    } else {
      roomNameEl.textContent = `# ${meta.type === "topic" ? meta.name : "General"}`;
      roomSubEl.textContent = meta.type === "topic"
        ? `open to everyone · ${onlineCount()} online`
        : brandText(`everyone on Lunar · ${onlineCount()} online`);
      dmBtn.hidden = true;
      blockBtn.hidden = true;
      addMemberBtn.hidden = true;
      leaveBtn.hidden = true;
      renameBtn.hidden = true;
    }
  }

  function renderTyping() {
    const roomMap = state.typing[state.activeRoom];
    const now = Date.now();
    if (roomMap) for (const [k, exp] of roomMap) if (exp < now) roomMap.delete(k);
    const names = roomMap ? [...roomMap.keys()] : [];
    if (!names.length) { typingEl.textContent = ""; typingEl.classList.remove("on"); return; }
    const who = names.length === 1 ? names[0] : names.length === 2 ? `${names[0]} and ${names[1]}` : `${names[0]} and ${names.length - 1} others`;
    typingEl.textContent = `${who} ${names.length > 1 ? "are" : "is"} typing…`;
    typingEl.classList.add("on");
  }

  function renderAll() {
    renderRooms();
    renderOnline();
    renderHeader();
    renderTyping();
    renderGroupForm();
  }

  /* DMs and groups are for signed-in accounts (opt-in). Guests get a clear way
   * to sign in instead of a disabled-looking control. */
  const SIGN_IN_MSG = "Sign in to use DMs and groups. They're for Lunar accounts, so people know who they're talking to.";
  function askToSignIn() {
    setStatus(brandText(SIGN_IN_MSG), false);
    try { if (window.LunarAuth && window.LunarAuth.open) window.LunarAuth.open("login"); } catch {}
  }
  function renderGroupForm() {
    if (!newGroupName) return;
    const btn = newGroupForm.querySelector("button");
    if (state.hasAccount) {
      newGroupName.readOnly = false;
      newGroupName.placeholder = "New group name";
      newGroupName.setAttribute("aria-label", "New group name");
      if (btn) { btn.textContent = "+"; btn.title = "Create group"; }
    } else {
      newGroupName.readOnly = true;
      newGroupName.value = "";
      newGroupName.placeholder = "Sign in to create groups";
      newGroupName.setAttribute("aria-label", "Sign in to create groups");
      if (btn) { btn.textContent = "Sign in"; btn.title = "Sign in to use DMs and groups"; }
    }
  }

  function bumpUnread() {
    state.unread += 1;
    if (!panel.hidden) { resetUnread(); return; }
    unreadBadge.hidden = false;
    unreadBadge.textContent = String(Math.min(state.unread, 99));
  }
  function bumpRoomUnread(roomId) {
    if (roomId === state.activeRoom) return;
    state.roomUnread[roomId] = (state.roomUnread[roomId] || 0) + 1;
  }
  function resetRoomUnread(roomId) {
    state.roomUnread[roomId] = 0;
  }
  function resetUnread() {
    state.unread = 0;
    unreadBadge.hidden = true;
  }

  /* ---------- auto-mute countdown ---------- */
  const inputPlaceholder = input ? input.placeholder : "";
  let muteTimer = null;
  function muteLeftText() {
    const s = Math.max(1, Math.ceil((state.muteUntil - Date.now()) / 1000));
    const m = Math.floor(s / 60);
    return m ? `${m}:${String(s % 60).padStart(2, "0")}` : `${s}s`;
  }
  function tickMute() {
    if (!state.muteUntil || state.muteUntil <= Date.now()) { endMute(); return; }
    const text = state.muteIndefinite
      ? "Muted by a moderator" + (state.muteReason && state.muteReason !== "muted by a moderator" ? ` (${state.muteReason})` : "")
      : `Muted for ${muteLeftText()} more` + (state.muteReason ? ` (${state.muteReason})` : "");
    setStatus(text, true);
    if (input) input.placeholder = text;
    clearTimeout(muteTimer);
    muteTimer = setTimeout(tickMute, 1000);
  }
  function endMute() {
    const was = state.muteUntil;
    state.muteUntil = 0;
    clearTimeout(muteTimer);
    if (input) input.placeholder = inputPlaceholder;
    if (was) setStatus("You can chat again.", false);
  }

  /* ---------- networking ---------- */
  function sendMsg(obj) {
    if (state.ws && state.ws.readyState === WebSocket.OPEN) {
      if (!state.welcomed && obj && obj.type !== "hello") return false;
      state.ws.send(JSON.stringify(obj));
      return true;
    }
    setStatus("not connected — retrying…", true);
    return false;
  }

  function sendHello(ws, useCreds) {
    const creds = useCreds ? loadCreds() : null;
    let authToken = "";
    try { authToken = localStorage.getItem("lunar:auth-token") || ""; } catch {}
    const hello = { type: "hello" };
    if (creds && creds.handle && creds.token) {
      hello.handle = creds.handle;
      hello.token = creds.token;
    }
    if (authToken) hello.authToken = authToken;
    ws.send(JSON.stringify(hello));
  }

  function connect() {
    if (state.ws && (state.ws.readyState === WebSocket.OPEN || state.ws.readyState === WebSocket.CONNECTING)) return;
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const wsUrl = (window.LunarBackend && window.LunarBackend.ws)
      ? window.LunarBackend.ws("/chat")
      : `${proto}://${location.host}/chat`;
    const ws = new WebSocket(wsUrl);
    state.ws = ws;
    state.welcomed = false;

    ws.addEventListener("open", () => {
      state.connected = true;
      state.welcomed = false;
      state.retryDelay = 1500;
      setStatus("joining…");
      sendHello(ws, true);
    });

    ws.addEventListener("message", (ev) => {
      let m;
      try { m = JSON.parse(ev.data); } catch { return; }
      onMessage(m);
    });

    ws.addEventListener("close", (ev) => {
      if (state.ws !== ws) return;
      state.connected = false;
      state.welcomed = false;
      if (ev && ev.code === 1012) {
        // Server is handing chat to its sibling during an update: hop over
        // quickly (jittered so everyone doesn't reconnect in the same ms).
        setStatus("switching servers…");
        state.retryDelay = 1500;
        setTimeout(connect, 250 + Math.random() * 750);
        return;
      }
      renderOnline();
      if (state.banMessage) {
        // Banned: keep the reason and time left on screen, and only check back
        // once a minute (the ban may expire or be lifted) instead of hammering.
        setStatus(state.banMessage, true);
        setTimeout(connect, 60000);
        return;
      }
      setStatus("disconnected — reconnecting…", true);
      setTimeout(connect, state.retryDelay);
      state.retryDelay = Math.min(state.retryDelay * 1.5, 15000);
    });
    ws.addEventListener("error", () => { /* close handler retries */ });
  }

  // Background tabs get their timers slowed down by the browser, so a pending
  // reconnect can take a while. Reconnect right away when the tab is looked at
  // again or the network comes back.
  function reconnectNow() {
    if (state.banMessage) return;
    if (state.ws && (state.ws.readyState === WebSocket.OPEN || state.ws.readyState === WebSocket.CONNECTING)) return;
    state.retryDelay = 1500;
    connect();
  }
  document.addEventListener("visibilitychange", () => { if (!document.hidden) reconnectNow(); });
  window.addEventListener("online", reconnectNow);
  window.addEventListener("pageshow", reconnectNow);

  function onMessage(m) {
    switch (m.type) {
      case "welcome": {
        state.welcomed = true;
        state.banMessage = null; // ban expired or was lifted
        state.handle = m.handle;
        state.token = m.token;
        mergeNames(m.names);
        state.isOwner = !!m.isOwner;
        state.role = m.role || (m.isOwner ? "owner" : "");
        state.mods = new Set((Array.isArray(m.mods) ? m.mods : []).map((h) => String(h).toLowerCase()));
        state.hasAccount = !!m.hasAccount;
        saveCreds();
        state.rooms = Array.isArray(m.rooms) ? m.rooms : [];
        state.dmsOpen = new Set((Array.isArray(m.dmsOpen) ? m.dmsOpen : []).map((h) => String(h).toLowerCase()));
        state.users = Array.isArray(m.users) ? m.users : [];
        state.blocked = new Set((m.blocked || []).map((b) => String(b).toLowerCase()));
        handleEl.textContent = nameOf(m.handle);
        avatarEl.textContent = String(m.handle).charAt(0).toUpperCase();
        if (profanityToggle) profanityToggle.checked = m.settings?.profanityFilter !== false;
        if (dmsToggle) dmsToggle.checked = m.settings?.allowDMs !== false;
        setStatus(state.isOwner ? "connected · owner" : state.role === "mod" ? "connected · moderator" : "connected");
        renderModButton();
        if (!state.rooms.some((r) => r.id === state.activeRoom)) state.activeRoom = "global";
        clearMessages();
        sendMsg({ type: "history", roomId: state.activeRoom });
        renderAll();
        break;
      }
      case "rooms":
        mergeNames(m.names);
        state.rooms = Array.isArray(m.rooms) ? m.rooms : [];
        if (!state.rooms.some((r) => r.id === state.activeRoom)) {
          state.activeRoom = "global";
          clearMessages();
          sendMsg({ type: "history", roomId: state.activeRoom });
        }
        state.roomMeta = {};
        for (const r of state.rooms) state.roomMeta[r.id] = r;
        renderAll();
        break;
      case "names":
        mergeNames(m.names);
        if (state.handle) handleEl.textContent = nameOf(state.handle);
        renderMessages(true);
        renderAll();
        break;
      case "users":
        mergeNames(m.names);
        state.users = Array.isArray(m.users) ? m.users : [];
        state.dmsOpen = new Set((Array.isArray(m.dmsOpen) ? m.dmsOpen : []).map((h) => String(h).toLowerCase()));
        renderOnline();
        renderHeader(); // online count in Global subtitle
        break;
      case "history": {
        const roomId = m.roomId;
        if (roomId !== state.activeRoom) break;
        state.historyHasMore[roomId] = !!m.hasMore;
        mergeNames(m.names);
        const incoming = (m.messages || []).map((msg) => ({ id: msg.id, from: msg.from, text: msg.text, ts: msg.ts, reply: msg.reply, reactions: msg.reactions }));
        if (m.before) {
          const cache = (state.msgCache[roomId] = state.msgCache[roomId] || []);
          state.msgCache[roomId] = incoming.concat(cache);
          state.oldestTs[roomId] = incoming.length ? incoming[0].ts : state.oldestTs[roomId];
          renderMessages(true);
          state.loadingOlder = false;
        } else {
          state.msgCache[roomId] = incoming;
          state.oldestTs[roomId] = incoming.length ? incoming[0].ts : undefined;
          const unseen = state.newCount[roomId] || 0;
          delete state.newCount[roomId];
          if (unseen > 0) {
            const others = incoming.filter((x) => x.from !== state.handle && x.id);
            const first = others[Math.max(0, others.length - unseen)];
            if (first) state.newLine = { roomId, id: first.id };
          }
          renderMessages(false);
          // Start at the first unread message if it's off screen.
          const line = unseen > 0 && messagesEl.querySelector(".chat-new-line");
          if (line && line.offsetTop < messagesEl.scrollTop) {
            messagesEl.scrollTop = Math.max(0, line.offsetTop - 8);
            refreshJumpBtn();
          }
        }
        break;
      }
      case "message": {
        const mine = m.from === state.handle;
        const targetRoom = state.rooms.find((r) => r.id === m.roomId);
        let orderChanged = false;
        if (targetRoom) {
          const prevTs = targetRoom.lastTs || 0;
          const nextTs = Math.max(prevTs, Number(m.ts) || Date.now());
          if (nextTs !== prevTs) {
            targetRoom.lastTs = nextTs;
            if (targetRoom.type !== "global") {
              const firstSameType = roomList.querySelector(`.chat-room[data-room]`);
              // Only re-render sidebar if another room of the same type had a higher/equal timestamp
              orderChanged = state.rooms.some((r) => r.id !== targetRoom.id && r.type === targetRoom.type && (r.lastTs || 0) >= prevTs);
              if (!firstSameType) orderChanged = true;
            }
          }
        }
        if (m.roomId === state.activeRoom) {
          appendMessage(m);
          // Chat closed: a DM, a group, or anything that @mentions or replies to you lights the button.
          if (!mine && panel.hidden && (!isPublic(targetRoom) || pingsMe(m))) {
            bumpUnread();
            chime();
          }
          if (orderChanged) renderRooms();
        } else if (!mine) {
          bumpRoomUnread(m.roomId);
          // Another public room: just its count in the list. A DM, a group, or
          // anything that @mentions you: the badge and the chime too.
          if (!isPublic(targetRoom) || pingsMe(m)) {
            bumpUnread();
            chime();
          }
          renderRooms();
        } else if (orderChanged) {
          renderRooms();
        }
        break;
      }
      case "deleteMessage": {
        const cache = state.msgCache[m.roomId];
        if (Array.isArray(cache)) {
          state.msgCache[m.roomId] = cache.filter((x) => x.id !== m.id);
          for (const x of state.msgCache[m.roomId]) if (x.reply && x.reply.id === m.id) x.reply = { id: m.id, from: x.reply.from, gone: true };
        }
        if (state.replyTo && state.replyTo.id === m.id) cancelReply();
        if (m.roomId === state.activeRoom && m.id) {
          const row = messagesEl.querySelector(`.chat-msg[data-msg-id="${CSS.escape(m.id)}"]`);
          if (row) row.remove();
          for (const q of messagesEl.querySelectorAll(`.chat-reply-quote[data-reply-id="${CSS.escape(m.id)}"]`)) {
            const owner = (state.msgCache[m.roomId] || []).find((x) => x.reply && x.reply.id === m.id && q.closest(`.chat-msg[data-msg-id="${CSS.escape(x.id)}"]`));
            q.replaceWith(buildReplyQuote(owner ? owner.reply : { id: m.id, gone: true }));
          }
        }
        break;
      }
      case "reactions": {
        const msg = (state.msgCache[m.roomId] || []).find((x) => x.id === m.id);
        if (msg) msg.reactions = m.reactions || [];
        if (m.roomId !== state.activeRoom || !msg) break;
        const row = messagesEl.querySelector(`.chat-msg[data-msg-id="${CSS.escape(m.id)}"]`);
        if (!row) break;
        row.querySelector(".chat-reacts")?.remove();
        if (msg.reactions.length) row.insertBefore(buildReactions(msg), row.querySelector(".chat-msg-actions"));
        break;
      }
      case "muted": {
        // The server decides; this only shows the time left and keeps the draft.
        if (!m.seconds || m.seconds <= 0) { endMute(); break; }
        state.muteUntil = Date.now() + m.seconds * 1000;
        state.muteReason = m.reason || "";
        state.muteIndefinite = !!m.indefinite;
        tickMute();
        break;
      }
      case "notice": {
        if (m.message) setStatus(m.message, false);
        break;
      }
      case "reported": {
        const who = state.lastReported;
        const canBlock = who && !state.blocked.has(String(who).toLowerCase());
        setStatus(m.already ? "You already reported that. Thanks." : brandText("Thanks. Your report went to Lunar's owner.") + (canBlock ? ` You can also block ${who}.` : ""), false);
        break;
      }
      case "typing": {
        const roomMap = (state.typing[m.roomId] = state.typing[m.roomId] || new Map());
        roomMap.set(m.from, Date.now() + TYPING_TTL_MS);
        renderTyping();
        break;
      }
      case "dm":
        state.activeRoom = m.roomId;
        resetRoomUnread(m.roomId);
        clearMessages();
        sendMsg({ type: "history", roomId: m.roomId });
        panel.hidden = false;
        resetUnread();
        renderAll();
        break;
      case "settings": {
        const nextProfanity = m.settings?.profanityFilter !== false;
        if (profanityToggle) profanityToggle.checked = nextProfanity;
        if (dmsToggle) dmsToggle.checked = m.settings?.allowDMs !== false;
        if (state.activeRoom) sendMsg({ type: "history", roomId: state.activeRoom });
        break;
      }
      case "blocked":
        state.blocked = new Set((m.blocked || []).map((b) => String(b).toLowerCase()));
        renderOnline();
        renderHeader();
        break;
      case "error": {
        setStatus(m.message || "error", true);
        if (m.message && /banned from chat/i.test(m.message)) state.banMessage = m.message;
        if (m.message && /invalid session|vps owner key|reserved|handle is taken|sign in to your account to use/i.test(m.message)) {
          clearCreds();
          if (!state.welcomed && state.ws && state.ws.readyState === WebSocket.OPEN) {
            sendHello(state.ws, false);
          }
        }
        break;
      }
      case "mods": {
        state.mods = new Set((Array.isArray(m.mods) ? m.mods : []).map((h) => String(h).toLowerCase()));
        state.role = m.role || (state.isOwner ? "owner" : "");
        if (!state.role) closeModQueue();
        renderModButton();
        renderOnline();
        renderMessages(true);
        break;
      }
      case "modCount":
        state.modOpen = Number(m.open) || 0;
        renderModButton();
        break;
      case "modQueue":
        mergeNames(m.names);
        state.modQueue = Array.isArray(m.reports) ? m.reports : [];
        state.modOpen = state.modQueue.length;
        renderModButton();
        renderModQueue();
        break;
      case "modDone":
        setStatus(m.message || "Done.", false);
        if (modqPanel && !modqPanel.hidden) sendMsg({ type: "modQueue" });
        break;
      case "pong":
        break;
    }
  }

  /* ---------- mod queue (owner + mods) ----------
   * Open reports with a little context; each can be dealt with right here.
   * Mods see public rooms only and not who reported (the server decides). */
  function renderModButton() {
    if (!modqBtn) return;
    modqBtn.hidden = !state.role;
    modqCount.textContent = state.modOpen > 0 ? String(Math.min(state.modOpen, 99)) : "";
    modqCount.hidden = !(state.modOpen > 0);
    modqBtn.title = state.modOpen ? `Mod queue: ${state.modOpen} report${state.modOpen === 1 ? "" : "s"} waiting` : "Mod queue";
  }
  function openModQueue() {
    if (!modqPanel || !state.role) return;
    modqPanel.hidden = false;
    modqBtn.setAttribute("aria-expanded", "true");
    modqPanel.textContent = "";
    const p = document.createElement("p");
    p.className = "chat-modq-empty";
    p.textContent = "Loading reports…";
    modqPanel.appendChild(p);
    sendMsg({ type: "modQueue" });
  }
  function closeModQueue() {
    if (!modqPanel) return;
    modqPanel.hidden = true;
    if (modqBtn) modqBtn.setAttribute("aria-expanded", "false");
  }
  function ago(ts) {
    const s = Math.max(0, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return "just now";
    if (s < 3600) return `${Math.floor(s / 60)} min ago`;
    if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
    return `${Math.floor(s / 86400)} d ago`;
  }
  function qBtn(label, onClick, cls) {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "chat-mini-btn" + (cls ? " " + cls : "");
    b.textContent = label;
    b.addEventListener("click", () => {
      for (const other of b.parentNode.querySelectorAll("button")) other.disabled = true;
      onClick();
    });
    return b;
  }
  function renderModQueue() {
    if (!modqPanel || modqPanel.hidden) return;
    modqPanel.textContent = "";
    const head = document.createElement("div");
    head.className = "chat-modq-head";
    const title = document.createElement("b");
    title.textContent = `Mod queue · ${state.modQueue.length} open`;
    const close = document.createElement("button");
    close.type = "button";
    close.className = "chat-icon-btn";
    close.textContent = "✕";
    close.setAttribute("aria-label", "Close the mod queue");
    close.addEventListener("click", closeModQueue);
    head.append(title, close);
    modqPanel.appendChild(head);
    if (!state.modQueue.length) {
      const p = document.createElement("p");
      p.className = "chat-modq-empty";
      p.textContent = "Nothing to review. Nice and quiet.";
      modqPanel.appendChild(p);
      return;
    }
    const owner = state.role === "owner";
    for (const r of state.modQueue) {
      const card = document.createElement("div");
      card.className = "chat-modq-item";
      card.dataset.report = r.id;
      const top = document.createElement("div");
      top.className = "chat-modq-top";
      const who = document.createElement("b");
      who.textContent = nameOf(r.reported) + (nameOf(r.reported) !== r.reported ? ` (@${r.reported})` : "");
      const why = document.createElement("span");
      why.className = "chat-modq-reason";
      why.textContent = r.reasonText || r.reason;
      top.append(who, why);
      const where = r.roomType === "dm" ? "a DM" : r.roomType === "group" ? "a group" : r.roomName ? (r.roomType === "global" ? r.roomName : "#" + r.roomName) : "chat";
      const meta = document.createElement("div");
      meta.className = "chat-modq-meta";
      meta.textContent = [where, ago(r.at), owner && r.reporter ? `reported by ${r.reporter}` : "", r.banned ? "banned now" : "", r.muted ? (r.muted.indefinite ? "muted now" : "timed out now") : ""].filter(Boolean).join(" · ");
      card.append(top, meta);
      if (r.note) {
        const note = document.createElement("div");
        note.className = "chat-modq-note";
        note.textContent = `“${r.note}”`;
        card.appendChild(note);
      }
      if (r.context && r.context.length) {
        const ctx = document.createElement("div");
        ctx.className = "chat-modq-ctx";
        for (const c of r.context) {
          const line = document.createElement("div");
          if (c.reported) line.className = "hit";
          const n = document.createElement("b");
          n.textContent = nameOf(c.from) + ": ";
          line.append(n, document.createTextNode(c.text));
          ctx.appendChild(line);
        }
        if (r.msgGone) {
          const gone = document.createElement("div");
          gone.className = "chat-modq-gone";
          gone.textContent = "That message is already deleted.";
          ctx.appendChild(gone);
        }
        card.appendChild(ctx);
      }
      const acts = document.createElement("div");
      acts.className = "chat-modq-actions";
      const act = (action, extra) => modAction({ action, reportId: r.id, target: r.reported, ...(extra || {}) });
      if (r.msgId && !r.msgGone) acts.appendChild(qBtn("Delete message", () => act("delete", { roomId: r.roomId, msgId: r.msgId })));
      for (const [ttl, label] of TIMEOUTS) acts.appendChild(qBtn(`Timeout ${ttl}`, () => act("timeout", { duration: ttl }), "")).title = `Timeout for ${label}`;
      acts.appendChild(qBtn("Mute", () => act("mute")));
      acts.appendChild(qBtn("Ban 1 day", () => act("ban", { duration: "1d" }), "warn"));
      acts.appendChild(qBtn("Ban 7 days", () => act("ban", { duration: "7d" }), "warn"));
      if (owner) acts.appendChild(qBtn("Ban forever", () => { if (confirm(`Ban ${r.reported} from chat for good?`)) act("ban", { duration: "permanent" }); else renderModQueue(); }, "warn"));
      acts.appendChild(qBtn("Dismiss", () => act("dismiss"), "ghost"));
      card.appendChild(acts);
      modqPanel.appendChild(card);
    }
  }
  if (modqBtn) {
    modqBtn.addEventListener("click", () => { if (modqPanel.hidden) openModQueue(); else closeModQueue(); });
  }

  function switchRoom(id) {
    if (state.activeRoom === id) return;
    state.activeRoom = id;
    state.newCount[id] = state.roomUnread[id] || 0;
    state.newLine = null;
    cancelReply();
    resetRoomUnread(id);
    clearMessages();
    sendMsg({ type: "history", roomId: id });
    resetUnread();
    renderAll();
  }

  /* ---------- events ---------- */
  function openChat(full) {
    var isFull = !!full;
    panel.classList.toggle("chat-full", isFull);
    document.body.classList.toggle("chat-full-open", isFull);
    panel.hidden = false;
    resetUnread();
    input.focus();
    // Always open at the newest message (the observer below also keeps it there
    // while the panel lays out).
    scrollToBottom();
    requestAnimationFrame(scrollToBottom);
  }
  function closeChat() {
    panel.hidden = true;
    panel.classList.remove("chat-full");
    document.body.classList.remove("chat-full-open");
    if (typeof closeMentionMenu === "function") closeMentionMenu();
    try { input.blur(); } catch {}
    try { fab.blur(); } catch {}
    if (document.activeElement && (panel.contains(document.activeElement) || document.activeElement === fab)) {
      try { document.activeElement.blur(); } catch {}
    }
  }
  window.LunarChat = {
    open: openChat,
    close: closeChat,
    isOpen: () => !panel.hidden,
    isFull: () => !panel.hidden && panel.classList.contains("chat-full")
  };

  fab.addEventListener("click", () => {
    fab.blur();
    // Corner button always uses compact popup mode
    if (panel.hidden || panel.classList.contains("chat-full")) {
      openChat(false);
    } else {
      closeChat();
    }
  });
  closeBtn.addEventListener("click", () => {
    if (panel.classList.contains("side-open")) {
      panel.classList.remove("side-open");
      return;
    }
    closeChat();
  });
  const menuBtn = document.getElementById("chat-menu-btn");
  const closeMainBtn = document.getElementById("chat-close-main");
  if (menuBtn) {
    menuBtn.addEventListener("click", () => panel.classList.toggle("side-open"));
  }
  if (closeMainBtn) {
    closeMainBtn.addEventListener("click", () => {
      panel.classList.remove("side-open");
      closeChat();
    });
  }
  const chatMainEl = panel.querySelector(".chat-main");
  if (chatMainEl) {
    chatMainEl.addEventListener("click", (e) => {
      if (panel.classList.contains("side-open") && !e.target.closest("#chat-menu-btn")) {
        panel.classList.remove("side-open");
      }
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panel.hidden && panel.classList.contains("chat-full")) {
      closeChat();
    }
  });

  function maybeLoadOlder() {
    const oldest = state.oldestTs[state.activeRoom];
    if (messagesEl.scrollTop < 48 && state.historyHasMore[state.activeRoom] && !state.loadingOlder && oldest) {
      state.loadingOlder = true;
      sendMsg({ type: "history", roomId: state.activeRoom, before: oldest });
    }
  }
  // Pinned to the newest message unless the reader scrolled up. While the
  // panel is hidden the list has no size (its scroll position is lost), so
  // scroll events then mean nothing; when it's shown again, or the list
  // grows, a pinned list goes back to the bottom.
  let restoringBottom = false;
  if (typeof ResizeObserver === "function") {
    new ResizeObserver(() => {
      if (!messagesEl.clientHeight || !state.stickToBottom) return;
      restoringBottom = true;
      scrollToBottom();
      requestAnimationFrame(() => { restoringBottom = false; });
    }).observe(messagesEl);
  }
  messagesEl.addEventListener("scroll", () => {
    if (restoringBottom || !messagesEl.clientHeight) return;
    refreshJumpBtn();
    maybeLoadOlder();
  });
  messagesEl.addEventListener("wheel", (e) => {
    if (e.deltaY < 0) maybeLoadOlder();
  }, { passive: true });
  jumpBtn.addEventListener("click", scrollToBottom);
  document.getElementById("chat-reply-cancel")?.addEventListener("click", () => { cancelReply(); input.focus(); });
  // Touch screens have no hover: a tap on a message shows its buttons.
  messagesEl.addEventListener("click", (e) => {
    if (!matchMedia("(hover: none)").matches || e.target.closest("button, a")) return;
    const row = e.target.closest(".chat-msg");
    for (const r of messagesEl.querySelectorAll(".chat-msg.show-actions")) if (r !== row) r.classList.remove("show-actions");
    if (row) row.classList.toggle("show-actions");
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;
    if (text.length > MAX_TEXT) { setStatus(`max ${MAX_TEXT} chars`, true); return; }
    if (state.muteUntil > Date.now() && !state.isOwner) { tickMute(); return; } // keep the draft
    if (sendMsg({ type: "message", roomId: state.activeRoom, text, ...(state.replyTo ? { replyTo: state.replyTo.id } : {}) })) {
      input.value = "";
      cancelReply();
      closeMentionMenu();
      setStatus(state.connected ? "connected" : "not connected");
    }
  });

  // typing relay (throttled by the server too)
  let localTypingThrottle = 0;
  input.addEventListener("input", () => {
    const now = Date.now();
    if (now - localTypingThrottle > 1200) {
      localTypingThrottle = now;
      sendMsg({ type: "typing", roomId: state.activeRoom });
    }
    updateMentionMenu();
  });

  emojiBar.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-emoji]");
    if (!btn) return;
    const start = input.selectionStart, end = input.selectionEnd;
    const val = input.value;
    input.value = val.slice(0, start) + btn.dataset.emoji + val.slice(end);
    const pos = start + btn.dataset.emoji.length;
    input.setSelectionRange(pos, pos);
    input.focus();
  });

  /* ---------- @mention autocomplete ---------- */
  function mentionCandidates() {
    const q = state.mention.query.toLowerCase();
    return state.users.filter((u) => u !== state.handle && u.toLowerCase().includes(q)).slice(0, 6);
  }
  function updateMentionMenu() {
    const caret = input.selectionStart;
    const before = input.value.slice(0, caret);
    const match = /(?:^|\s)@([a-zA-Z0-9_-]{0,16})$/.exec(before);
    if (!match) return closeMentionMenu();
    state.mention.open = true;
    state.mention.query = match[1];
    state.mention.index = 0;
    renderMentionMenu();
  }
  function renderMentionMenu() {
    const list = mentionCandidates();
    mentionMenu.textContent = "";
    if (!list.length) { mentionMenu.hidden = true; return; }
    list.forEach((u, i) => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "chat-mention-item" + (i === state.mention.index ? " active" : "");
      item.setAttribute("role", "option");
      item.appendChild(avatarFor(u));
      const name = document.createElement("span");
      name.textContent = u;
      item.appendChild(name);
      item.addEventListener("click", () => applyMention(u));
      mentionMenu.appendChild(item);
    });
    mentionMenu.hidden = false;
  }
  function applyMention(u) {
    const caret = input.selectionStart;
    const before = input.value.slice(0, caret);
    const after = input.value.slice(caret);
    const replaced = before.replace(/(?:^|\s)@([a-zA-Z0-9_-]{0,16})$/, (m) => (m.startsWith(" ") ? " " : "") + "@" + u + " ");
    input.value = replaced + after;
    const pos = replaced.length;
    input.setSelectionRange(pos, pos);
    input.focus();
    closeMentionMenu();
  }
  function closeMentionMenu() {
    state.mention.open = false;
    state.mention.query = "";
    mentionMenu.hidden = true;
  }
  input.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !state.mention.open && state.replyTo) { e.preventDefault(); e.stopPropagation(); cancelReply(); return; }
    if (!state.mention.open) return;
    const list = mentionCandidates();
    if (e.key === "ArrowDown") { e.preventDefault(); state.mention.index = (state.mention.index + 1) % list.length; renderMentionMenu(); }
    else if (e.key === "ArrowUp") { e.preventDefault(); state.mention.index = (state.mention.index - 1 + list.length) % list.length; renderMentionMenu(); }
    else if (e.key === "Enter" || e.key === "Tab") { if (list[state.mention.index]) { e.preventDefault(); applyMention(list[state.mention.index]); } }
    else if (e.key === "Escape") { e.preventDefault(); closeMentionMenu(); }
  });
  document.addEventListener("click", (e) => {
    if (!mentionMenu.hidden && !mentionMenu.contains(e.target) && e.target !== input) closeMentionMenu();
  });

  newGroupName.addEventListener("click", () => { if (!state.hasAccount) askToSignIn(); });
  newGroupForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!state.hasAccount) { askToSignIn(); return; }
    const name = newGroupName.value.trim();
    if (!name) return;
    if (sendMsg({ type: "createGroup", name })) newGroupName.value = "";
  });

  copyBtn.addEventListener("click", async () => {
    if (!state.handle) return;
    try {
      await navigator.clipboard.writeText(state.handle);
      copyBtn.textContent = "copied!";
      setTimeout(() => { copyBtn.textContent = "copy handle"; }, 1500);
    } catch {
      setStatus("couldn't copy", true);
    }
  });

  blockBtn.addEventListener("click", () => {
    const meta = activeMeta();
    const other = otherDmMember(meta);
    if (!other) return;
    const blocked = state.blocked.has(other.toLowerCase());
    sendMsg(blocked ? { type: "unblock", handle: other } : { type: "block", handle: other });
  });

  dmBtn.addEventListener("click", () => {
    const meta = activeMeta();
    const other = otherDmMember(meta);
    if (other) sendMsg({ type: "dm", to: other });
  });

  renameBtn.addEventListener("click", () => {
    const meta = activeMeta();
    if (meta.type !== "group") return;
    const name = window.prompt("Rename group:", meta.name || "");
    if (name && name.trim()) sendMsg({ type: "renameGroup", roomId: meta.id, name: name.trim() });
  });

  addMemberBtn.addEventListener("click", () => {
    const meta = activeMeta();
    if (meta.type !== "group") return;
    const handle = window.prompt("Add user by handle:");
    if (handle && handle.trim()) sendMsg({ type: "addToGroup", roomId: meta.id, handle: handle.trim() });
  });

  leaveBtn.addEventListener("click", () => {
    const meta = activeMeta();
    if (meta.type !== "group") return;
    sendMsg({ type: "leaveGroup", roomId: meta.id });
  });

  muteBtn.addEventListener("click", () => {
    state.muted = !state.muted;
    try { localStorage.setItem(LS_MUTE, state.muted ? "1" : "0"); } catch {}
    syncMuteBtn();
  });
  syncMuteBtn();

  if (profanityToggle) {
    profanityToggle.addEventListener("change", () => {
      sendMsg({ type: "settings", profanityFilter: profanityToggle.checked });
    });
  }
  if (dmsToggle) {
    dmsToggle.addEventListener("change", () => {
      sendMsg({ type: "settings", allowDMs: dmsToggle.checked });
    });
  }

  // typing indicator fade-out tick
  setInterval(renderTyping, 1000);
  // Keep the socket warm-ish and notice dead connections.
  setInterval(() => { if (state.connected) sendMsg({ type: "ping" }); }, 30000);

  // Reconnect chat cleanly when the user signs in or out of a Lunar account.
  window.addEventListener("lunar:auth", () => {
    clearCreds();
    const old = state.ws;
    state.ws = null;
    state.connected = false;
    state.handle = null;
    state.token = null;
    state.retryDelay = 1500;
    if (old) {
      try { old.close(); } catch {}
    }
    connect();
  });

  connect();
})();
