// Tarkov Bingo – Haupt-App (Lobby, Board, Einstellungen, Timer)
import * as FB from './fb.js?v=22c9bdfb';
import { TASKS, MAPS, OUTFITS_ALL, WEAPONS } from './tasks.js?v=22c9bdfb';
import * as E from './engine.js?v=22c9bdfb';
import { makeT, LANGS, COLOR_NAMES, detectLang } from './i18n.js?v=22c9bdfb';

const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const LS = {
  get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} },
};
const BOARD_KEYS = ['teamSize', 'amount', 'weaponsOff', 'weaponAny', 'range', 'dayNight', 'taskAmt', 'size', 'skill', 'maps', 'laby', 'hardcore', 'events', 'outfits', 'outfitList', 'duration', 'custom', 'customTasks'];
const DURATIONS = [15, 30, 60, 120, 180, 240];
const FS = { 3: '17px', 4: '15px', 5: '14px', 6: '12.5px', 7: '11.5px' };
const ICS = { 3: '30px', 4: '26px', 5: '22px', 6: '18px', 7: '15px' };

const S = {
  lang: detectLang(), t: null, uid: null, code: null, room: null, sel: null, unsub: null,
  joined: false, res: null, endedSeen: false, twistSeen: null, halfSeen: null, filter: '', modal: false, noteSel: -1,
  priv: LS.get('tb_private', false), reveal: false,
};
const MASK = '•••••';
const shownCode = () => (S.priv && !S.reveal ? MASK : S.code);
function syncUrl() {
  if (S.joined && S.code && !S.priv) history.replaceState(null, '', location.pathname + '?room=' + S.code);
  else history.replaceState(null, '', location.pathname);
  try { if (S.joined && S.code) sessionStorage.setItem('tb_room', S.code); else sessionStorage.removeItem('tb_room'); } catch (e) {}
}
S.t = makeT(S.lang);
let profile = LS.get('tb_profile', { name: '', color: 'green' });
document.documentElement.dataset.theme = LS.get('tb_theme', 'dark');

const t = (k, v) => S.t(k, v);
const isHost = () => !!(S.room && S.room.host === S.uid);
// ---------- Felder neu würfeln (Vote) ----------
// Jeder Spieler stimmt pro Feld ab (players/<uid>/rr/<feld> = Inhaltskennung). Mehrheit → der Host würfelt das Feld neu.
function rrVotes(i) {
  const sig = E.cellSig(S.room?.board?.cells?.[i]);
  return Object.entries(S.room?.players || {}).filter(([u, p]) => p && p.rr && p.rr[i] === sig).map(([u]) => u);
}
function rrNeed() { return Math.floor(Object.keys(S.room?.players || {}).length / 2) + 1; }
function rrBadge(i) {
  const n = rrVotes(i).length;
  return n ? `<span class="rr-badge" title="${t('rerollVotes')}">🎲 ${n}/${rrNeed()}</span>` : '';
}
function rerollButtons(i) {
  const votes = rrVotes(i), mine = votes.includes(S.uid);
  return `<div class="btn-row" style="margin-top:6px">
    <button class="btn btn-s" data-act="rr-vote">${mine ? t('rerollUnvote') : t('rerollVote')} (${votes.length}/${rrNeed()})</button>
    ${isHost() ? `<button class="btn btn-s" data-act="rr-force">${t('rerollNow')}</button>` : ''}</div>`;
}
async function rrToggle(i) {
  const sig = E.cellSig(S.room.board.cells[i]);
  const mine = (S.room.players[S.uid]?.rr || {})[i] === sig;
  try { await FB.set(rref(`players/${S.uid}/rr/${i}`), mine ? null : sig); } catch (e) { toast('Error: ' + e.message); }
}
async function rrDo(i) {
  if (!isHost() || S.rrBusy) return;
  const b = S.room.board; if (!b || !b.cells[i]) return;
  S.rrBusy = true;
  try {
    const salt = (b.rr || 0) + 1;
    const cell = E.rerollCell(settings(), b, i, salt);
    if (!cell) { toast(t('rerollNone')); return; }
    await FB.update(rref(), { [`board/cells/${i}`]: cell, 'board/rr': salt, [`checks/${i}`]: null });
    toast(t('rerolled'));
  } catch (e) { toast('Error: ' + e.message); } finally { S.rrBusy = false; }
}
// Host prüft bei jedem Update, ob ein Feld die Mehrheit hat
function rrProcess() {
  if (!isHost() || S.rrBusy || !S.room?.board?.cells) return;
  const need = rrNeed();
  for (let i = 0; i < S.room.board.cells.length; i++) if (rrVotes(i).length >= need) { rrDo(i); return; }
}
const settings = () => E.normalizeSettings(S.room && S.room.settings);
const roomPath = p => `rooms/${S.code}${p ? '/' + p : ''}`;
const rref = p => FB.ref(FB.db, roomPath(p));
const colorHex = c => E.COLORS[c] || c || '#888';

function toast(msg) {
  const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg;
  document.body.appendChild(el); setTimeout(() => el.remove(), 2600);
}
function tipPop(btn, text) {
  document.querySelectorAll('.tip-pop').forEach(x => x.remove());
  const el = document.createElement('div'); el.className = 'tip-pop'; el.textContent = text;
  document.body.appendChild(el);
  const r = btn.getBoundingClientRect();
  el.style.left = Math.min(window.innerWidth - el.offsetWidth - 8, r.left) + 'px';
  el.style.top = (r.bottom + 6) + 'px';
  setTimeout(() => document.addEventListener('click', () => el.remove(), { once: true }), 0);
}
// innerHTML nur setzen, wenn sich etwas geändert hat und der Nutzer nicht gerade in einem Feld tippt
function setHTML(el, html, key) {
  if (!el) return false;
  const k = key ?? html;
  if (el.dataset.k === k) return false;
  const a = document.activeElement;
  if (a && el.contains(a) && /INPUT|TEXTAREA|SELECT/.test(a.tagName) && a.type !== 'checkbox' && !(a.type === 'range' && !a.matches(':active'))) return false;
  el.innerHTML = html; el.dataset.k = k; return true;
}
document.addEventListener('focusout', () => setTimeout(() => S.room && render(), 0));

// ---------------- Header ----------------
const LOGO = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/><path d="M5 5l2 2M17 11l2 2M11 17l2 2" stroke-width="2.4"/></svg>`;
function renderHeader() {
  const inRoom = !!S.code && S.joined;
  $('#hdr').innerHTML = `<div class="top-row">
    <div class="brand">${LOGO}<span>Tarkov Bingo</span></div>
    <div class="hdr-r">
      ${inRoom ? `<span class="muted small">${t('lobby')}</span><button class="code-chip" data-act="reveal" title="${S.priv ? t('revealCode') : ''}">${esc(shownCode())}</button>
        <button class="btn btn-s" data-act="invite">${t('invite')}</button>
        <button class="btn btn-s" data-act="tasks">${t('taskList')}</button>` : ''}
      <select id="lang-sel" aria-label="${t('language')}">${LANGS.map(l => `<option value="${l.id}" ${l.id === S.lang ? 'selected' : ''}>${l.label}</option>`).join('')}</select>
      <button class="btn btn-s ${S.priv ? 'btn-p' : ''}" data-act="private" title="${t('streamerHelp')}">${t('streamer')}: ${S.priv ? t('on') : t('off')}</button>
      <button class="btn btn-s" data-act="theme">${t('theme')}</button>
      ${inRoom ? `<button class="btn btn-s btn-d" data-act="leave">${t('leave')}</button>` : ''}
    </div></div>`;
}
document.addEventListener('change', e => {
  if (e.target.id === 'lang-sel') {
    S.lang = e.target.value; LS.set('tb_lang', S.lang); S.t = makeT(S.lang);
    document.documentElement.lang = S.lang;
    document.querySelectorAll('[data-k]').forEach(el => delete el.dataset.k);
    if ($('#modal-root')) $('#modal-root').innerHTML = '';
    renderHeader(); S.joined ? render() : renderLanding();
  }
});

// ---------------- Landing ----------------
function renderLanding(err = '') {
  S.joined = false; renderHeader();
  const params = new URLSearchParams(location.search);
  let pre = (params.get('room') || '').toUpperCase();
  if (!pre) { try { pre = sessionStorage.getItem('tb_room') || ''; } catch (e) {} }
  $('#app').innerHTML = `<div class="landing"><div class="panel">
    <h1>Tarkov Bingo</h1><p class="muted" style="margin-top:2px">${t('tagline')}</p>
    <div class="form-row"><label for="nm">${t('yourName')}</label><input type="text" id="nm" maxlength="20" value="${esc(profile.name)}"></div>
    <div class="form-row"><label>${t('yourColor')}</label><div class="swatches" id="sws">${swatches(profile.color)}</div></div>
    <div class="err" id="err">${esc(err)}</div>
    <button class="btn btn-p" style="width:100%" data-act="create">${t('createLobby')}</button>
    <div class="divider">${t('joinLobby')}</div>
    <div class="join-row"> <input type="${S.priv ? 'password' : 'text'}" id="jc" maxlength="5" autocomplete="off" placeholder="${t('roomCode')}" value="${esc(pre)}"><button class="btn" data-act="join">${t('join')}</button></div>
  </div></div>`;
}
function swatches(cur) {
  const names = COLOR_NAMES[S.lang] || COLOR_NAMES.en;
  return E.COLOR_IDS.map(c => `<button class="sw ${c === cur ? 'on' : ''}" data-color="${c}" title="${names[c]}" aria-label="${names[c]}" style="background:${E.COLORS[c]}"></button>`).join('');
}
function readProfile() {
  const name = ($('#nm')?.value || '').trim();
  if (!name) { $('#err').textContent = t('nameRequired'); return false; }
  profile.name = name; LS.set('tb_profile', profile); return true;
}

// ---------------- Lobby erstellen / beitreten ----------------
function boardData(s, seed, layout) {
  const b = E.generateBoard(s, seed, layout);
  return { seed: b.seed, layout: b.layout || '', size: b.size, cells: b.cells, code: b.code, warnings: b.warnings || [], pool: b.pool };
}
function autoTeam(players, s) {
  if (!s.teams) return 1;
  const cnt = Array(s.teams + 1).fill(0);
  Object.values(players || {}).forEach(p => cnt[E.teamOf(p, s.teams)]++);
  let best = 1; for (let k = 2; k <= s.teams; k++) if (cnt[k] < cnt[best]) best = k;
  return best;
}
async function createRoom() {
  if (!readProfile()) return;
  if (!S.uid) { $('#err').textContent = t('connecting'); return; }
  $('#err').textContent = t('connecting');
  try {
    let code = E.randomCode(5);
    for (let i = 0; i < 6; i++) { if (!(await FB.get(FB.ref(FB.db, 'rooms/' + code))).exists()) break; code = E.randomCode(5); }
    const s = { ...E.DEFAULT_SETTINGS };
    const p = `rooms/${code}/`;
    await FB.update(FB.ref(FB.db), {
      [p + 'host']: S.uid,
      [p + 'created']: FB.serverTimestamp(),
      [p + 'settings']: s,
      [p + 'board']: boardData(s, E.randomCode(5), ''),
      [p + 'timer']: { dur: s.duration * 60000, acc: 0 },
      [p + 'players/' + S.uid]: { name: profile.name, color: profile.color, team: 1, online: true, joined: FB.serverTimestamp() },
    });
    await enterRoom(code);
  } catch (e) { console.error(e); $('#err').textContent = 'Error: ' + e.message; }
}
async function joinRoom(code) {
  code = (code || '').trim().toUpperCase();
  if (!code) return;
  if (!readProfile()) return;
  if (!S.uid) { $('#err').textContent = t('connecting'); return; }
  $('#err').textContent = t('connecting');
  try {
    const snap = await FB.get(FB.ref(FB.db, 'rooms/' + code));
    if (!snap.exists()) { $('#err').textContent = t('roomNotFound'); return; }
    const room = snap.val(); const players = room.players || {};
    if (!players[S.uid] && Object.keys(players).length >= E.MAX_PLAYERS) { $('#err').textContent = t('lobbyFull'); return; }
    const s = E.normalizeSettings(room.settings);
    const me = players[S.uid];
    await FB.update(FB.ref(FB.db, `rooms/${code}/players/${S.uid}`), {
      name: profile.name, color: profile.color, online: true,
      team: me ? (me.team || 1) : autoTeam(players, s),
      joined: me && me.joined ? me.joined : FB.serverTimestamp(),
    });
    await enterRoom(code);
  } catch (e) { console.error(e); $('#err').textContent = 'Error: ' + e.message; }
}
async function enterRoom(code) {
  S.code = code; S.joined = true; S.sel = null; S.noteSel = -1;
  syncUrl();
  FB.onDisconnect(rref(`players/${S.uid}/online`)).set(false);
  $('#app').innerHTML = gameShell();
  renderHeader();
  if (S.unsub) S.unsub();
  S.unsub = FB.onValue(rref(), snap => {
    const room = snap.val();
    if (!room) { leaveLocal(t('roomNotFound')); return; }
    if (!room.players || !room.players[S.uid]) { leaveLocal(t('kicked')); return; }
    S.room = room; render();
  });
}
function leaveLocal(msg) {
  if (S.unsub) S.unsub(); S.unsub = null; S.room = null; S.code = null; S.joined = false;
  syncUrl();
  renderLanding(msg || '');
}
async function leaveRoom() {
  const code = S.code;
  if (S.unsub) S.unsub(); S.unsub = null;
  try { await FB.remove(FB.ref(FB.db, `rooms/${code}/players/${S.uid}`)); } catch (e) { console.warn(e); }
  leaveLocal('');
}
FB.onValue(FB.ref(FB.db, '.info/connected'), snap => {
  if (snap.val() === true && S.joined && S.code && S.uid) {
    FB.onDisconnect(rref(`players/${S.uid}/online`)).set(false);
    FB.set(rref(`players/${S.uid}/online`), true).catch(() => {});
  }
});

// ---------------- Spiel-Ansicht ----------------
function gameShell() {
  return `<div id="hcb"></div><div class="layout">
    <aside class="side-l"><div class="panel" id="p-set"></div></aside>
    <main><div id="winbox"></div><div class="timer-bar" id="tbar"></div>
      <div class="board-wrap" id="bwrap"></div><div class="hint" id="hint"></div></main>
    <aside class="side-r">
      <div class="panel detail" id="p-det"><div id="d-top"></div>
        <div id="d-notes-wrap" class="hidden"><div class="set-row" style="margin:10px 0 0"><div class="lbl" id="d-notes-l"></div>
        <textarea id="d-notes" maxlength="500"></textarea></div></div><div id="d-edit"></div></div>
      <div class="panel" id="p-score"></div>
      <div class="panel" id="p-pl"></div>
      <div class="panel" id="p-obs"></div>
    </aside></div><div id="modal-root"></div><div id="wmodal-root"></div>`;
}

function privKey() { return `tb_priv_${S.code}_${S.room?.board?.code || ''}`; }
function priv() { return LS.get(privKey(), { m: {}, n: {} }); }
function setPriv(p) { LS.set(privKey(), p); }
// Notizen/Markierungen hängen am Feldinhalt: nach dem Neu-Würfeln ist das Feld wieder leer
function pk(i) { const c = S.room?.board?.cells?.[i]; return i + '|' + E.cellSig(c); }

function syncTeamSize() {
  if (!isHost() || S.syncing) return;
  const s = settings(), ts = E.teamSizeFor(S.room.players, s);
  if (ts === s.teamSize || hasChecks() || !timerIdle()) return;
  S.syncing = true;
  saveSettings({ teamSize: ts }).finally(() => { S.syncing = false; });
}
function render() {
  if (!S.room) return;
  syncTeamSize();
  rrProcess();
  const now = FB.serverNow();
  S.res = E.computeResults(S.room, now);
  renderHC(); renderSettings(); renderTimer(); renderBoard(); renderWinner(); renderDetail(); renderScore(); renderPlayers(); renderObs();
  $('#hint').textContent = t('hint');
  if (S.modal) renderTaskModal();
  renderEditor();
}

function renderHC() {
  const s = settings();
  setHTML($('#hcb'), s.hardcore ? `<div class="hc-banner">${t(s.hardcore === 2 ? 'hcBanner2' : 'hcBanner1')}</div>` : '');
}

function seg(name, opts, cur, dis) {
  return `<div class="seg">${opts.map(([v, label]) => `<button class="seg-b ${String(v) === String(cur) ? 'on' : ''}" data-set="${name}" data-val="${esc(v)}" ${dis ? 'disabled' : ''}>${esc(label)}</button>`).join('')}</div>`;
}
// Erweitert: Distanz-Regler + Regler pro Aufgabe (0 % = Aufgabe aus)
function advancedPanel(s, dis) {
  const sv = s;
  const rows = TASKS.filter(x => (x.rate || (x.v && x.v.n)) && !x.noScale)
    .map(x => ({ x, txt: E.cellText({ id: x.id, v: E.taskValues(x, { ...sv, taskAmt: {} }, () => 0) }, S.lang) }))
    .sort((a, b) => a.txt.localeCompare(b.txt, S.lang));
  return `<details class="adv" ${S.advOpen ? 'open' : ''}><summary>${t('advanced')}</summary>
    <div class="set-row"><div class="lbl">${t('range')} <span class="muted" id="range-v">${s.range} m</span></div>
      <input type="range" id="range" min="25" max="500" step="5" value="${s.range}" ${dis ? 'disabled' : ''}>
      <div class="help">${t('rangeHelp')}</div></div>
    <div class="help" style="margin-bottom:8px">${t('taskAmtHelp')}</div>
    ${rows.map(r => { const v = s.taskAmt[r.x.id] ?? 100; return `<div class="adv-row ${v === 0 ? 'off' : ''}">
      <div class="small">${iconHtml(E.iconFor({ id: r.x.id }), 'ic-tl')}${esc(r.txt)} <b id="ta-${r.x.id}">${v === 0 ? t('hc0') : v + ' %'}</b></div>
      <input type="range" min="0" max="300" step="5" value="${v}" data-ta="${r.x.id}" ${dis ? 'disabled' : ''}></div>`; }).join('')}
    ${!dis && Object.keys(s.taskAmt).length ? `<button class="btn btn-s" data-act="ta-reset">${t('reset')}</button>` : ''}
  </details>`;
}
function renderSettings() {
  const s = settings(), host = isHost(), dis = !host;
  const b = S.room.board || {};
  const key = JSON.stringify([s, host, S.lang, b.code, b.warnings, b.pool, E.teamSizeFor(S.room.players, s), !!(b.edited || b.rr), S.advOpen]);
  const names = COLOR_NAMES[S.lang] || COLOR_NAMES.en;
  const modeHelp = { normal: 'modeHelpNormal', coop: 'modeHelpCoop', lockout: 'modeHelpLockout' }[s.mode];
  const N = s.size * s.size;
  const durCustom = !DURATIONS.includes(s.duration);
  const teamRows = s.teams ? [...Array(s.teams).keys()].map(i => {
    const k = i + 1;
    return `<div style="display:flex;gap:6px;margin-top:6px;align-items:center"><span class="dot" style="background:${colorHex(s.teamColors[k])}"></span>
      <input type="text" data-team-name="${k}" placeholder="${t('team')} ${k}" value="${esc(s.teamNames[k] || '')}" ${dis ? 'disabled' : ''} style="flex:1;min-width:0">
      <select data-team-color="${k}" ${dis ? 'disabled' : ''}>${E.COLOR_IDS.map(c => `<option value="${c}" ${c === s.teamColors[k] ? 'selected' : ''}>${names[c]}</option>`).join('')}</select></div>`;
  }).join('') : '';
  const warns = (b.warnings || []).map(w => `<div class="warn">${esc(t('warn_' + w.key, w))}</div>`).join('');
  setHTML($('#p-set'), `
    <div class="panel-h"><h2>${t('settings')}</h2>${host ? `<span class="badge">${t('host')}</span>` : ''}</div>
    ${host ? '' : `<div class="host-note">${t('hostOnly')}</div>`}
    <div class="set-row"><div class="lbl">${t('mode')}</div>
      ${seg('mode', [['normal', t('modeNormal')], ['coop', t('modeCoop')], ['lockout', t('modeLockout')]], s.mode, dis)}
      <div class="help">${t(modeHelp)}</div></div>
    <div class="set-row"><div class="lbl">${t('win')}</div>
      ${s.mode === 'lockout' ? `<div class="help">${t('majorityInfo', { n: Math.floor(N / 2) + 1 })}</div>`
        : seg('win', [['line', t('winLine')], ['blackout', t('winBlackout')], ['most', t('winMost')]], s.win, dis) + `<div class="help">${t('winHelp')}</div>`}</div>
    <div class="set-row"><div class="lbl">${t('size')}</div>${seg('size', E.SIZES.map(n => [n, n + '×' + n]), s.size, dis)}</div>
    <div class="set-row"><div class="lbl">${t('skill')}</div>${seg('skill', E.LEVELS.map(l => [l, t('skill_' + l)]), s.skill, dis)}</div>
    <div class="set-row"><div class="lbl">${t('amount')} <span class="muted" id="amount-v">${s.amount} %</span></div>
      <input type="range" id="amount" min="25" max="300" step="5" value="${s.amount}" ${dis ? 'disabled' : ''} style="width:100%;accent-color:var(--accent)">
      <div class="help">${t('amountHelp')}</div></div>
    <div class="set-row"><div class="lbl">${t('duration')}</div>
      ${seg('duration', DURATIONS.map(m => [m, m < 60 ? m + ' ' + t('minutes') : (m / 60) + ' h']), s.duration, dis)}
      <div style="display:flex;gap:6px;align-items:center;margin-top:6px"><span class="small muted">${t('custom')}:</span>
        <input type="number" id="dur-custom" min="5" max="720" step="5" value="${durCustom ? s.duration : ''}" placeholder="${s.duration}" style="width:90px" ${dis ? 'disabled' : ''}><span class="small muted">${t('minutes')}</span></div></div>
    <div class="set-row"><div class="lbl">${t('overtime')}</div>
      ${seg('overtime', [0, 5, 10, 15].map(m => [m, m ? m + ' ' + t('minutes') : t('hc0')]), s.overtime, dis)}
      <div class="help">${t('overtimeHelp')}</div></div>
    <div class="set-row"><label class="tog"><input type="checkbox" data-set-bool="dayNight" ${s.dayNight ? 'checked' : ''} ${dis ? 'disabled' : ''}> ${t('dayNight')}</label>
      <div class="help">${t('dayNightHelp')}</div></div>
    <div class="set-row"><div class="lbl">${t('maps')}
        ${host ? `<button class="btn btn-s" data-act="maps-all" style="margin-left:auto">${t('all')}</button>` : ''}</div>
      <div class="chips">${MAPS.map(m => `<button class="chip ${s.maps.includes(m.id) ? 'on' : ''}" data-map="${m.id}" ${dis ? 'disabled' : ''}>${esc(m.name)}</button>`).join('')}</div>
      <label class="tog" style="margin-top:8px" title="${t('labyHelp')}"><input type="checkbox" data-set-bool="laby" ${s.laby ? 'checked' : ''} ${dis || !s.maps.includes('shoreline') ? 'disabled' : ''}> ${t('laby')}</label>
      ${s.maps.includes('shoreline') ? '' : `<div class="help">${t('labyHelp')}</div>`}</div>
    <div class="set-row"><div class="lbl">${t('hardcore')} <button class="info" data-act="hc-info" aria-label="Info">i</button></div>
      ${seg('hardcore', [[0, t('hc0')], [1, t('hc1')], [2, t('hc2')]], s.hardcore, dis)}</div>
    <div class="set-row"><label class="tog"><input type="checkbox" data-set-bool="events" ${s.events ? 'checked' : ''} ${dis ? 'disabled' : ''}> ${t('events')}</label></div>
    <div class="set-row"><div class="lbl">${t('outfits')}</div>
      ${seg('outfits', [['classic', t('outfitsClassic')], ['all', t('outfitsAll')]], s.outfits, dis)}
      ${s.outfits === 'all' ? `<div class="help">${t('outfitList')}</div><textarea id="outfit-list" rows="5" ${dis ? 'disabled' : ''}>${esc(s.outfitList.join('\n'))}</textarea>` : ''}</div>
    <div class="set-row"><div class="lbl">${t('weapons')}</div>
      <label class="tog"><input type="checkbox" data-set-bool="weaponAny" ${s.weaponAny ? 'checked' : ''} ${dis ? 'disabled' : ''}> ${t('weaponAny')}</label>
      <div style="margin-top:6px"><button class="btn btn-s" data-act="weapons">${t('weaponsEdit')}</button>
      ${s.weaponsOff.length ? `<span class="small muted"> ${t('weaponsOffN', { n: s.weaponsOff.length })}</span>` : ''}</div></div>
    <div class="set-row"><div class="lbl">${t('teams')}</div>
      ${seg('teams', [[0, t('teamsOff')], [2, '2'], [3, '3'], [4, '4']], s.teams, dis)}${teamRows}
      ${s.teamSize > 1 ? `<div class="help">${t('teamScale', { n: s.teamSize, f: E.teamFactor(s.teamSize).toFixed(2).replace(/0$/, '') })}</div>` : ''}
      ${E.teamSizeFor(S.room.players, s) !== s.teamSize ? `<div class="warn">${t('teamScaleStale')}</div>` : ''}</div>
    <div class="set-row"><div class="lbl">${t('boardCode')}</div>
      <div class="code-row"><input type="text" id="code-in" value="${esc(b.code || '')}" ${dis ? 'disabled' : ''}>
        ${host ? `<button class="btn btn-s" data-act="load-code">${t('loadCode')}</button>` : `<button class="btn btn-s" data-act="copy-code">${t('copy')}</button>`}</div>
      <div class="help">${t('poolInfo', { n: b.pool ?? '–' })}</div>${warns}${b.edited || b.rr ? `<div class="warn">${t('boardEdited')}</div>` : ''}</div>
    ${advancedPanel(s, dis)}
    ${host ? `<div class="btn-row"><button class="btn" data-act="new-board">${t('newBoard')}</button>
      <button class="btn" data-act="shuffle">${t('shuffle')}</button>
      <button class="btn btn-p" data-act="new-game">${t('newGame')}</button></div>` : ''}
  `, key);
}

function fmtTime(ms) {
  if (ms == null) return '--:--:--';
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`;
}
function timerState() {
  const tm = S.room.timer || {};
  const now = FB.serverNow();
  const rem = E.timerRemaining(tm, now);
  const ended = !!tm.endedAt || (tm.start != null && rem <= 0);
  const running = tm.start != null && !ended;
  const started = running || (tm.acc || 0) > 0 || ended;
  const ot = ended ? E.overtimeLeft(S.room, now) : null;
  const over = ended && E.gameEndAt(S.room, now) != null; // Nachspielzeit vorbei → Spiel zu
  const inOT = ended && !over;
  return { tm, rem, ended, running, started, ot, over, inOT };
}
function paintTimer(st) {
  const tt = $('#tt'); if (!tt) return;
  tt.textContent = st.inOT ? '+' + fmtTime(st.ot) : fmtTime(st.rem);
  tt.classList.toggle('low', !st.inOT && st.rem != null && st.rem < 5 * 60000 && st.started);
  tt.classList.toggle('ot', !!st.inOT);
}
function renderTimer() {
  const st = timerState(), host = isHost(), s = settings();
  const label = st.over ? t('timeUp') : st.inOT ? t('overtime') : st.running ? '' : st.started ? t('paused') : t('notStarted');
  const modeName = t({ normal: 'modeNormal', coop: 'modeCoop', lockout: 'modeLockout' }[s.mode]);
  const key = JSON.stringify([label, host, st.running, st.ended, st.started, st.over, S.lang, modeName, s.size, s.skill]);
  setHTML($('#tbar'), `<span class="timer" id="tt">${fmtTime(st.rem)}</span>
    <span class="timer-state" id="tst">${esc(label)}</span><span class="twist-tag" id="twt"></span>
    <span class="mode-tag">${esc(modeName)} · ${s.size}×${s.size} · ${t('skill_' + s.skill)}</span>
    ${host ? `<div class="timer-ctrl">
      ${st.ended ? '' : st.running ? `<button class="btn" data-act="t-pause">${t('pause')}</button>`
        : `<button class="btn btn-p" data-act="t-start">${st.started ? t('resume') : t('start')}</button>`}
      <button class="btn" data-act="t-reset">${t('reset')}</button></div>` : ''}`, key);
  paintTimer(st);
  updateTwistTag();
}
function updateTwistTag() {
  const el = $('#twt'); if (!el || !S.room) return;
  const ts = E.twistState(S.room, FB.serverNow()), st = timerState();
  el.classList.toggle('on', ts.active);
  el.textContent = !ts.count || st.ended ? '' : ts.active ? t('twistActive')
    : st.started ? t('twistIn', { t: fmtTime(ts.inMs) }) : t('twistLast', { p: Math.round(ts.frac * 100) });
}

// Feld gilt für mich als erledigt: Lockout/Koop → irgendwer hat es, sonst mein Team/ich
function cellDoneForMe(i) {
  const holders = S.res?.cells[i]?.holders || [];
  const mode = settings().mode;
  if (mode === 'lockout' || mode === 'coop') return holders.length > 0;
  return holders.includes(E.entityOf(S.room, S.uid));
}
function iconHtml(name, extra = '') { return E.iconMarkup(name, extra); }
const nightBadge = (c, tw) => !tw && E.isNight(c) ? '<i class="ic ic-night nb" aria-hidden="true"></i>' : '';
function cellFill(holders, entsById) {
  if (!holders.length) return '';
  const cols = holders.map(h => colorHex(entsById[h]?.color));
  if (cols.length === 1) return `background:${cols[0]}`;
  const step = 100 / cols.length;
  return `background:linear-gradient(135deg,${cols.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`).join(',')})`;
}
function renderBoard() {
  const b = S.room.board;
  const wrap = $('#bwrap');
  if (!b || !b.cells) { setHTML(wrap, `<div class="empty">${t('noBoard')}</div>`); return; }
  const res = S.res, myEnt = E.entityOf(S.room, S.uid);
  const entsById = Object.fromEntries(res.entities.map(e => [e.id, e]));
  const pv = priv(), me = S.room.players[S.uid] || {};
  const myColor = colorHex(me.color);
  const twOn = E.twistState(S.room, FB.serverNow()).active;
  const halfOn = E.halveState(S.room, FB.serverNow()).active;
  const html = `<div class="board" style="grid-template-columns:repeat(${b.size},1fr);--fs:${FS[b.size]};--ics:${ICS[b.size]};max-width:min(100%, calc(100vh - 150px));margin:0 auto">
    ${b.cells.map((c, i) => {
      const holders = res.cells[i]?.holders || [];
      const mine = !!(S.room.checks && S.room.checks[i] && S.room.checks[i][S.uid]);
      const tw = twOn && c.v && c.v.tw;
      const half = halfOn && E.isHalvable(c) && !cellDoneForMe(i);
      const cls = ['cell', c.free ? 'free' : '', holders.length ? 'has' : '', mine ? 'mine' : '', S.sel === i ? 'sel' : '', pv.m[pk(i)] ? 'mark' : '', tw ? 'twist' : '', half ? 'halved' : ''].join(' ');
      const txt = E.cellText(c, S.lang, tw, half);
      return `<div class="${cls}" data-cell="${i}" style="--mc:${myColor}" title="${esc(txt)}">
        ${holders.length ? `<span class="fill" style="${cellFill(holders, entsById)}"></span>` : ''}
        ${nightBadge(c, tw)}${iconHtml(E.iconFor(c, tw))}<span class="tx">${esc(txt)}</span>${tw ? `<span class="orig">${t('insteadOf')}: ${esc(E.cellText(c, S.lang))}</span>` : ''}${half ? `<span class="half-note">${t('halvedNote', { n: c.v.n })}</span>` : ''}${pv.n[pk(i)] ? `<span class="note">✎ ${esc(pv.n[pk(i)])}</span>` : ''}${rrBadge(i)}</div>`;
    }).join('')}</div>`;
  setHTML(wrap, html);
}

function entName(e) {
  if (!e) return '?';
  if (e.kind === 'all') return t('everyone');
  if (e.kind === 'team') return e.name || `${t('team')} ${e.team}`;
  return e.name || '?';
}
function renderWinner() {
  const w = S.res.winner, s = settings();
  let html = '';
  if (w) {
    const e = S.res.entities.find(x => x.id === w.id);
    let txt;
    if (w.reason === 'draw') txt = t('draw');
    else if (w.reason === 'coopFail') txt = t('coopFail');
    else if (s.mode === 'coop') txt = t('coopWin');
    else txt = t('winnerIs', { name: entName(e) });
    html = `<div class="winner">${e ? `<span class="dot" style="width:18px;height:18px;background:${colorHex(e.color)}"></span>` : ''}
      <b>${esc(txt)}</b>${w.reason && !['draw', 'coopFail'].includes(w.reason) ? `<span class="muted">· ${t('reason_' + w.reason)}</span>` : ''}</div>`;
  }
  setHTML($('#winbox'), html);
}

function fmtClock(ts) { try { return new Date(ts).toLocaleTimeString(S.lang, { hour: '2-digit', minute: '2-digit', second: '2-digit' }); } catch (e) { return ''; } }
function renderDetail() {
  const i = S.sel, b = S.room.board;
  const wrap = $('#d-notes-wrap');
  if (i == null || !b || !b.cells[i]) {
    setHTML($('#d-top'), `<h3>${t('hint')}</h3>`); wrap.classList.add('hidden'); S.noteSel = -1; return;
  }
  const c = b.cells[i], task = E.TASK_BY_ID[c.id];
  const pv = priv();
  const checkedRaw = !!(S.room.checks && S.room.checks[i] && S.room.checks[i][S.uid]);
  const list = S.res.cells[i]?.checks || [];
  const s = settings();
  const firstEnt = list[0]?.ent;
  const mapsTxt = task ? (task.maps ? task.maps.map(m => MAPS.find(x => x.id === m)?.name).join(', ') : t('anyMap')) : '';
  const rawTs = (S.room.checks && S.room.checks[i]) || {};
  const late = Object.entries(rawTs).filter(([u, ts]) => !list.some(x => x.uid === u)).map(([u]) => u);
  const who = list.map(x => {
    const p = S.room.players[x.uid];
    const lockedOut = s.mode === 'lockout' && x.ent !== firstEnt;
    return `<span><i class="dot" style="background:${colorHex(p?.color)}"></i>${esc(p?.name || '?')} · ${fmtClock(x.ts)}${lockedOut ? ` <em>(${t('tooLate')})</em>` : ''}</span>`;
  }).concat(late.map(u => `<span><i class="dot" style="background:${colorHex(S.room.players[u]?.color)}"></i>${esc(S.room.players[u]?.name || '?')} <em>(${t('tooLate')})</em></span>`)).join('');
  const twd = E.twistState(S.room, FB.serverNow()).active && c.v && c.v.tw;
  const hd = !twd && E.halveState(S.room, FB.serverNow()).active && E.isHalvable(c) && !cellDoneForMe(i);
  setHTML($('#d-top'), `${twd ? `<div class="badge" style="border-color:var(--bad);color:var(--bad);margin-bottom:6px;display:inline-block">${t('twistActive')}</div>` : ''}
    ${hd ? `<div class="badge" style="margin-bottom:6px;display:inline-block">${t('halvedNote', { n: c.v.n })}</div>` : ''}
    <div class="dt" style="display:flex;gap:10px;align-items:flex-start">${iconHtml(E.iconFor(c, twd), 'ic-dt')}<span>${esc(E.cellText(c, S.lang, twd, hd))}</span></div>${twd ? `<div class="small muted" style="text-decoration:line-through;margin:-4px 0 6px">${esc(E.cellText(c, S.lang))}</div>` : ''}
    ${task ? `<div class="small muted">${esc(mapsTxt)} · <span class="lvl-tag">${t('skill_' + (task.lvl || 'n'))}</span></div>` : ''}
    ${c.v && c.v.ab && c.v.ab.length > 3 ? `<div class="small" style="margin-top:6px"><b>${t('armbandsAllowed')}:</b> ${esc(c.v.ab.join(', '))}</div>` : ''}
    <div class="btn-row" style="margin-top:10px">
      <button class="btn ${checkedRaw ? '' : 'btn-p'}" data-act="toggle" ${c.free ? 'disabled' : ''}>${checkedRaw ? t('uncheck') : t('check')}</button>
      <button class="btn" data-act="mark">${pv.m[pk(i)] ? t('unmark') : t('markWorking')}</button></div>
    ${c.free ? '' : rerollButtons(i)}
    ${isHost() ? `<div class="btn-row" style="margin-top:6px"><button class="btn btn-s" data-act="ed-open">${t('editCell')}</button></div>` : ''}
    ${who ? `<div class="who"><b>${s.mode === 'lockout' ? t('lockedBy') : t('checkedBy')}</b>${who}</div>` : ''}`);
  wrap.classList.remove('hidden');
  $('#d-notes-l').textContent = t('notes');
  const ta = $('#d-notes'); ta.placeholder = t('notesPh');
  const key = pk(i);
  if (S.noteSel !== key) { ta.value = pv.n[key] || ''; S.noteSel = key; }
}

// ---------- Host: einzelnes Feld bearbeiten ----------
function numKeys(c) { return ['n', 'm', 'tn'].filter(k => c && c.v && typeof c.v[k] === 'number'); }
function renderEditor() {
  const box = $('#d-edit'); if (!box) return;
  if (!S.edit || S.edit.i !== S.sel || !isHost()) { if (box.innerHTML) { box.innerHTML = ''; delete box.dataset.rev; } if (S.edit && S.edit.i !== S.sel) S.edit = null; return; }
  if (box.dataset.rev === String(S.edit.rev)) return;
  const d = S.edit.draft, task = d.id && E.TASK_BY_ID[d.id];
  const sv = settings();
  const opts = TASKS.map(x => ({ id: x.id, txt: E.cellText({ id: x.id, v: E.taskValues(x, sv, () => 0) }, S.lang) }))
    .sort((a, b) => a.txt.localeCompare(b.txt, S.lang));
  const nameOf = { n: t('edNum'), m: t('edNum2'), tn: t('edTwistNum') };
  box.innerHTML = `<div class="edit-box"><h3 style="margin-bottom:8px">${t('editCell')}</h3>
    <div class="set-row"><div class="lbl">${t('edTask')}</div>
      <select id="ed-task" style="width:100%"><option value="__custom" ${d.c != null ? 'selected' : ''}>${t('edCustom')}</option>
      ${opts.map(o => `<option value="${o.id}" ${o.id === d.id ? 'selected' : ''}>${esc(o.txt.length > 70 ? o.txt.slice(0, 68) + '…' : o.txt)}</option>`).join('')}</select></div>
    ${d.c != null ? `<div class="set-row"><div class="lbl">${t('edText')}</div><input type="text" id="ed-text" maxlength="120" value="${esc(d.c)}" style="width:100%"></div>` : ''}
    ${task ? `<div class="set-row"><div class="lbl">Map</div><select id="ed-map" style="width:100%"><option value="">${t('edNoMap')}</option>
      ${MAPS.map(m => `<option value="${m.id}" ${d.v && d.v.mp === m.id ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></div>` : ''}
    ${numKeys(d).map(k => `<div class="set-row"><div class="lbl">${nameOf[k]}</div><input type="number" min="1" max="9999" data-ed-num="${k}" value="${d.v[k]}" style="width:120px"></div>`).join('')}
    ${task && task.weapon ? `<div class="set-row"><div class="lbl">${t('edWeapon')}</div><select id="ed-weapon" style="width:100%">
      <option value="*" ${d.v.w === '*' ? 'selected' : ''}>${t('edAnyWeapon')}</option>
      ${(WEAPONS[task.weapon] || []).map(w => `<option ${w === d.v.w ? 'selected' : ''}>${esc(w)}</option>`).join('')}</select></div>` : ''}
    ${task && task.outfit ? `<div class="set-row"><div class="lbl">${t('outfits')}</div><input type="text" id="ed-outfit" value="${esc(d.v.o || '')}" style="width:100%"></div>` : ''}
    <div class="help" style="margin-bottom:8px">${t('edPreview')}: <b>${esc(E.cellText(d, S.lang))}</b></div>
    <div class="btn-row"><button class="btn btn-p btn-s" data-act="ed-save">${t('edSave')}</button><button class="btn btn-s" data-act="ed-cancel">${t('edCancel')}</button></div></div>`;
  box.dataset.rev = String(S.edit.rev);
}
function edBump() { S.edit.rev++; renderEditor(); }
async function edSave() {
  const i = S.edit.i, d = S.edit.draft, old = S.room.board.cells[i];
  if (d.c != null && !d.c.trim()) { toast(t('edText')); return; }
  if (d.c != null) d.c = d.c.trim();
  const changedTask = (old.id || 'c:' + old.c) !== (d.id || 'c:' + d.c);
  const up = { [`board/cells/${i}`]: d, 'board/edited': true };
  if (changedTask) up[`checks/${i}`] = null;
  try { await FB.update(rref(), up); S.edit = null; renderEditor(); toast(t('edSaved')); } catch (e) { toast('Error: ' + e.message); }
}
// ---------- Waffen ausschließen (Modal) ----------
const CAT_ORDER = ['pistol', 'smg', 'shotgun', 'ar', 'carbine', 'dmr', 'sniper', 'mg'];
function renderWeaponsModal() {
  const root = $('#wmodal-root'); if (!root) return;
  if (!S.wmodal) { root.innerHTML = ''; return; }
  const sv = settings(), host = isHost(), off = new Set(S.wDraft || sv.weaponsOff);
  root.innerHTML = `<div class="modal" data-act="wmodal-bg"><div class="modal-in" role="dialog" aria-modal="true">
    <div class="modal-h"><h2>${t('weaponsEdit')}</h2><span class="small muted" style="flex:1">${t('weaponsHelp')}</span>
    ${host ? `<button class="btn btn-p" data-act="w-save">${t('edSave')}</button>` : ''}<button class="btn" data-act="w-close">${t('close')}</button></div>
    <div class="modal-b">${CAT_ORDER.map(cat => `<div class="set-row"><div class="lbl"><i class="ic ic-${cat}" style="--ics:22px"></i> ${t('wcat_' + cat)}
      ${host ? `<button class="btn btn-s" data-act="w-all" data-cat="${cat}">${t('all')}</button><button class="btn btn-s" data-act="w-none" data-cat="${cat}">${t('none')}</button>` : ''}</div>
      <div class="chips">${(WEAPONS[cat] || []).map(w => `<button class="chip ${off.has(w) ? '' : 'on'}" data-wpn="${esc(w)}" ${host ? '' : 'disabled'}>${esc(w)}</button>`).join('')}</div></div>`).join('')}</div></div></div>`;
}
function renderScore() {
  const res = S.res, s = settings(), N = (S.room.board?.size || s.size) ** 2;
  const ents = res.entities.slice().sort((a, b) => b.count - a.count);
  const key = JSON.stringify([ents.map(e => [e.id, e.count, e.lines, e.color, e.name]), S.lang, s.mode, N]);
  setHTML($('#p-score'), `<div class="panel-h"><h2>${t('fields')}</h2>${s.mode === 'lockout' ? `<span class="small muted">${t('majorityInfo', { n: res.majority })}</span>` : ''}</div>
    <div class="score">${ents.map(e => `<div class="srow"><i class="dot" style="background:${colorHex(e.color)}"></i>
      <div><div class="small">${esc(entName(e))} <span class="muted">· ${t('lines')}: ${e.lines}</span></div>
      <div class="sbar"><i style="width:${(e.count / N) * 100}%;background:${colorHex(e.color)}"></i></div></div>
      <span class="snum">${e.count}/${N}</span></div>`).join('')}</div>`, key);
}

function renderPlayers() {
  const s = settings(), host = isHost();
  const players = Object.entries(S.room.players || {}).sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0));
  const names = COLOR_NAMES[S.lang] || COLOR_NAMES.en;
  const key = JSON.stringify([players, S.room.host, s.teams, s.teamNames, S.lang, host]);
  setHTML($('#p-pl'), `<div class="panel-h"><h2>${t('players')}</h2><span class="small muted">${players.length}/${E.MAX_PLAYERS}</span></div>
    <div class="plist">${players.map(([uid, p]) => {
      const self = uid === S.uid, canEdit = self || host;
      return `<div class="prow ${p.online === false ? 'off' : ''}"><i class="dot" style="background:${colorHex(p.color)}"></i>
        <span class="nm">${esc(p.name)}</span>${self ? `<span class="muted small">(${t('you')})</span>` : ''}
        ${S.room.host === uid ? `<span class="badge">${t('host')}</span>` : ''}${p.online === false ? `<span class="muted small">${t('offline')}</span>` : ''}
        <span class="meta">
          ${self ? `<select data-pl-color="${uid}" title="${t('yourColor')}">${E.COLOR_IDS.map(c => `<option value="${c}" ${c === p.color ? 'selected' : ''}>${names[c]}</option>`).join('')}</select>` : ''}
          ${s.teams ? `<select data-pl-team="${uid}" ${canEdit ? '' : 'disabled'}>${[...Array(s.teams).keys()].map(k => `<option value="${k + 1}" ${E.teamOf(p, s.teams) === k + 1 ? 'selected' : ''}>${esc(s.teamNames[k + 1] || t('team') + ' ' + (k + 1))}</option>`).join('')}</select>` : ''}
          ${host && !self ? `<button class="btn btn-s" data-act="make-host" data-uid="${uid}">${t('makeHost')}</button><button class="btn btn-s btn-d" data-act="kick" data-uid="${uid}">✕</button>` : ''}
        </span></div>`;
    }).join('')}</div>`, key);
}

function obsUrl(view) {
  const base = location.origin + location.pathname.replace(/index\.html$/, '').replace(/\/?$/, '/');
  return `${base}overlay.html?room=${S.code}&view=${view}&lang=${S.lang}&p=${S.uid}`;
}
function ovSizes() { const o = S.room?.players?.[S.uid]?.ov || {}; return { icon: o.icon || 100, font: o.font || 100 }; }
function renderObs() {
  setHTML($('#p-obs'), `<div class="panel-h"><h2>${t('obs')}</h2></div>
    ${['board', 'compact'].map(v => `<div class="obs-row"><span class="small muted">${t(v === 'board' ? 'obsBoard' : 'obsCompact')}</span>
      <div class="code-row"><input type="text" readonly value="${esc(S.priv ? obsUrl(v).replace(S.code, MASK) : obsUrl(v))}"><button class="btn btn-s" data-act="copy-obs" data-view="${v}">${t('copy')}</button></div></div>`).join('')}
    ${['icon', 'font'].map(k => `<div class="set-row" style="margin:8px 0 4px"><div class="lbl">${t(k === 'icon' ? 'ovIcon' : 'ovFont')} <span class="muted" id="ov-${k}-v">${ovSizes()[k]} %</span></div>
      <input type="range" min="50" max="300" step="5" value="${ovSizes()[k]}" data-ov="${k}" style="width:100%;accent-color:var(--accent)"></div>`).join('')}
    <div class="help">${t('ovSizeHelp')}</div>
    <div class="help">${t('obsHelp')}</div>`, S.code + S.lang + S.priv + JSON.stringify(ovSizes()));
}

// ---------------- Aufgabenliste (Modal) ----------------
function renderTaskModal() {
  const root = $('#modal-root'); if (!root) return;
  if (!S.modal) { root.innerHTML = ''; return; }
  const s = settings(), host = isHost();
  const f = S.filter.toLowerCase();
  const rows = TASKS.map(task => {
    const v = E.taskValues(task, s, () => 0);
    const txt = E.cellText({ id: task.id, v }, S.lang);
    const fv = x => Array.isArray(x) ? (x[0] === x[1] ? x[0] : `${x[0]}–${x[1]}`) : x;
    let vals = task.rate ? `${task.rate.n}/${task.rate.g}/${task.rate.e} ${t('per15')}`
      : task.v ? Object.entries(task.v).map(([k, o]) => `${k}: ${fv(o.n)}/${fv(o.g)}/${fv(o.e)}`).join(' · ') : '';
    if (task.noScale) vals += ' · fix';
    if (s.taskAmt[task.id] != null) vals += ` · ${s.taskAmt[task.id]} %`;
    if (task.scav) vals += ' · ×Map';
    if (task.raidKills) vals += ' · ×0.75*';
    const on = E.isEligible(task, s);
    const maps = task.maps ? task.maps.map(m => MAPS.find(x => x.id === m)?.name).join(', ') : t('anyMap');
    return { on, txt, html: `<tr class="${on ? '' : 'off'}"><td>${iconHtml(E.iconFor({ id: task.id }), 'ic-tl')}${esc(txt)}${task.event ? ' <span class="badge">Event</span>' : ''}${task.flea ? ' <span class="badge">Flea</span>' : ''}${task.laby ? ' <span class="badge">Labyrinth</span>' : ''}</td>
      <td class="small">${esc(maps)}</td><td><span class="lvl-tag">${t('skill_' + task.lvl)}</span></td><td class="small muted">${esc(vals)}${task.total ? ' ⏱' : ''}</td></tr>` };
  }).filter(r => !f || r.txt.toLowerCase().includes(f));
  const custom = s.customTasks || [];
  const body = `<h3 style="margin:4px 0 8px">${t('customTasks')}</h3>
    <label class="tog"><input type="checkbox" data-set-bool="custom" ${s.custom ? 'checked' : ''} ${host ? '' : 'disabled'}> ${t('includeCustom')}</label>
    <div class="custom-list">${custom.map((c, i) => `<div><span>${esc(c.text)}</span>${host ? `<button class="btn btn-s btn-d" data-act="custom-del" data-i="${i}">${t('remove')}</button>` : ''}</div>`).join('')}</div>
    ${host ? `<div class="code-row" style="margin-bottom:6px"><input type="text" id="custom-in" maxlength="120" placeholder="${t('customPh')}"><button class="btn btn-s" data-act="custom-add">${t('addCustom')}</button></div>` : ''}
    <div class="btn-row" style="margin-bottom:16px"><button class="btn btn-s" data-act="custom-export">${t('exportJson')}</button>
      ${host ? `<label class="btn btn-s">${t('importJson')}<input type="file" id="custom-import" accept=".json,application/json" hidden></label>` : ''}</div>
    <div class="help" style="margin-bottom:4px">${t('tlLegend')}</div><div class="help" style="margin-bottom:4px">${t('twistLegend')}</div><div class="help" style="margin-bottom:8px">${t('halvedLegend')}</div>
    <table class="tl"><thead><tr><th>${t('taskList')} (${rows.filter(r => r.on).length}/${TASKS.length})</th><th>${t('maps')}</th><th>${t('level')}</th><th>${t('values')}</th></tr></thead>
    <tbody>${rows.map(r => r.html).join('')}</tbody></table>`;
  if (!root.firstChild) {
    root.innerHTML = `<div class="modal" data-act="modal-bg"><div class="modal-in" role="dialog" aria-modal="true">
      <div class="modal-h"><h2>${t('taskList')}</h2><input type="text" id="task-filter" placeholder="${t('filter')}" style="flex:1;min-width:140px">
      <button class="btn" data-act="modal-close">${t('close')}</button></div><div class="modal-b" id="modal-b"></div></div></div>`;
    $('#task-filter').value = S.filter;
  }
  setHTML($('#modal-b'), body);
}

// ---------------- Host-Aktionen ----------------
function hasChecks() { return !!(S.room.checks && Object.keys(S.room.checks).length); }
function timerIdle() { const tm = S.room.timer || {}; return tm.start == null && !(tm.acc > 0) && !tm.endedAt; }
async function saveSettings(patch) {
  if (!isHost()) { toast(t('hostOnly')); return; }
  const cur = settings(), next = { ...cur, ...patch };
  next.teamSize = E.teamSizeFor(S.room.players, next);
  const up = { settings: next };
  const regen = Object.keys(patch).some(k => BOARD_KEYS.includes(k)) || next.teamSize !== cur.teamSize;
  if (regen) {
    if (hasChecks() && !confirm(t('regenConfirm'))) { delete $('#p-set').dataset.k; render(); return; }
    const b = S.room.board || {};
    up.board = boardData(next, b.seed || E.randomCode(5), b.layout || '');
    up.checks = null;
  }
  if ('duration' in patch && timerIdle()) up['timer/dur'] = next.duration * 60000;
  try { await FB.update(rref(), up); } catch (e) { console.error(e); toast('Error: ' + e.message); }
}
async function replaceBoard(next, seed, layout, extra = {}) {
  next = { ...next, teamSize: E.teamSizeFor(S.room.players, next) };
  const up = { settings: next, board: boardData(next, seed, layout), checks: null, ...extra };
  try { await FB.update(rref(), up); S.sel = null; } catch (e) { console.error(e); toast('Error: ' + e.message); }
}
async function timerAction(act) {
  const tm = S.room.timer || {}, now = FB.serverNow();
  let up = {};
  if (act === 't-start') up = { 'timer/start': FB.serverTimestamp() };
  if (act === 't-pause' && tm.start != null) up = { 'timer/acc': (tm.acc || 0) + Math.max(0, now - tm.start), 'timer/start': null };
  if (act === 't-reset') up = { 'timer/acc': 0, 'timer/start': null, 'timer/endedAt': null, 'timer/dur': settings().duration * 60000 };
  try { await FB.update(rref(), up); } catch (e) { toast('Error: ' + e.message); }
}

// ---------------- Spieler-Aktionen ----------------
async function toggleCheck(i) {
  const b = S.room.board; if (!b || !b.cells[i] || b.cells[i].free) return;
  const mine = S.room.checks && S.room.checks[i] && S.room.checks[i][S.uid];
  const r = rref(`checks/${i}/${S.uid}`);
  try {
    if (mine) { await FB.remove(r); return; }
    if (timerState().over) { toast(t('timeUp')); return; }
    const holders = S.res.cells[i]?.holders || [];
    if (settings().mode === 'lockout' && holders.length && holders[0] !== E.entityOf(S.room, S.uid)) { toast(t('lockedMsg')); return; }
    await FB.set(r, FB.serverTimestamp());
  } catch (e) { console.error(e); toast('Error: ' + e.message); }
}
function toggleMark(i) {
  const p = priv(), k = pk(i); if (p.m[k]) delete p.m[k]; else p.m[k] = 1; setPriv(p); render();
}

// ---------------- Events ----------------
document.addEventListener('click', async e => {
  const sw = e.target.closest('[data-color]');
  if (sw && $('#sws')) { profile.color = sw.dataset.color; LS.set('tb_profile', profile); $('#sws').innerHTML = swatches(profile.color); return; }
  const cell = e.target.closest('[data-cell]');
  if (cell) { S.sel = +cell.dataset.cell; render(); return; }
  const segb = e.target.closest('[data-set]');
  if (segb && !segb.disabled) {
    const k = segb.dataset.set; let v = segb.dataset.val;
    if (['size', 'duration', 'hardcore', 'teams', 'overtime'].includes(k)) v = +v;
    if (String(settings()[k]) !== String(v)) saveSettings({ [k]: v });
    return;
  }
  const wb = e.target.closest('[data-wpn]');
  if (wb && !wb.disabled) { const w = wb.dataset.wpn; S.wDraft = S.wDraft.includes(w) ? S.wDraft.filter(x => x !== w) : S.wDraft.concat(w); return renderWeaponsModal(); }
  const mapb = e.target.closest('[data-map]');
  if (mapb && !mapb.disabled) {
    const s = settings(); const id = mapb.dataset.map;
    let maps = s.maps.includes(id) ? s.maps.filter(m => m !== id) : s.maps.concat(id);
    if (!maps.length) return;
    const patch = { maps };
    if (!maps.includes('shoreline') && s.laby) patch.laby = false;
    saveSettings(patch); return;
  }
  const a = e.target.closest('[data-act]'); if (!a) return;
  const act = a.dataset.act;
  if (act === 'modal-bg' && e.target !== a) return;
  switch (act) {
    case 'create': return createRoom();
    case 'join': return joinRoom($('#jc').value);
    case 'theme': { const th = document.documentElement.dataset.theme === 'light' ? 'dark' : 'light'; document.documentElement.dataset.theme = th; LS.set('tb_theme', th); return; }
    case 'leave': return leaveRoom();
    case 'private': {
      S.priv = !S.priv; S.reveal = false; LS.set('tb_private', S.priv); syncUrl(); renderHeader();
      if (S.joined) render(); else { const j = $('#jc'); if (j) j.type = S.priv ? 'password' : 'text'; }
      return;
    }
    case 'reveal': {
      if (!S.priv) return;
      S.reveal = true; renderHeader(); clearTimeout(S.revealT);
      S.revealT = setTimeout(() => { S.reveal = false; renderHeader(); }, 3000); return;
    }
    case 'invite': { await copy(location.origin + location.pathname + '?room=' + S.code); return; }
    case 'copy-code': return copy(S.room.board?.code || '');
    case 'copy-obs': return copy(obsUrl(a.dataset.view));
    case 'tasks': S.modal = true; return renderTaskModal();
    case 'modal-bg': if (e.target !== a) return; S.modal = false; return renderTaskModal();
    case 'modal-close': S.modal = false; return renderTaskModal();
    case 'hc-info': e.stopPropagation(); return tipPop(a, t('hcInfo'));
    case 'maps-all': return saveSettings({ maps: MAPS.map(m => m.id) });
    case 'toggle': return S.sel != null && toggleCheck(S.sel);
    case 'mark': return S.sel != null && toggleMark(S.sel);
    case 'ta-reset': return saveSettings({ taskAmt: {} });
    case 'ed-open': if (S.sel == null) return; S.edit = { i: S.sel, draft: JSON.parse(JSON.stringify(S.room.board.cells[S.sel])), rev: 1 }; return renderEditor();
    case 'ed-cancel': S.edit = null; return renderEditor();
    case 'ed-save': return S.edit && edSave();
    case 'weapons': S.wmodal = true; S.wDraft = settings().weaponsOff.slice(); return renderWeaponsModal();
    case 'wmodal-bg': if (e.target !== a) return; S.wmodal = false; return renderWeaponsModal();
    case 'w-close': S.wmodal = false; return renderWeaponsModal();
    case 'w-all': S.wDraft = S.wDraft.filter(w => !(WEAPONS[a.dataset.cat] || []).includes(w)); return renderWeaponsModal();
    case 'w-none': S.wDraft = [...new Set(S.wDraft.concat(WEAPONS[a.dataset.cat] || []))]; return renderWeaponsModal();
    case 'w-save': S.wmodal = false; renderWeaponsModal(); return saveSettings({ weaponsOff: S.wDraft.slice() });
    case 'rr-vote': return S.sel != null && rrToggle(S.sel);
    case 'rr-force': return S.sel != null && confirm(t('rerollConfirm')) && rrDo(S.sel);
    case 't-start': case 't-pause': case 't-reset': return isHost() && timerAction(act);
    case 'new-board': {
      if (hasChecks() && !confirm(t('regenConfirm'))) return;
      const s = settings(); return replaceBoard(s, E.randomCode(5), '');
    }
    case 'shuffle': {
      if (hasChecks() && !confirm(t('regenConfirm'))) return;
      const b = S.room.board || {}; return replaceBoard(settings(), b.seed || E.randomCode(5), E.randomCode(3));
    }
    case 'new-game': {
      if (!confirm(t('newGameConfirm'))) return;
      const s = settings();
      return replaceBoard(s, E.randomCode(5), '', { timer: { dur: s.duration * 60000, acc: 0, start: null, endedAt: null } });
    }
    case 'load-code': {
      const dec = E.decodeCode($('#code-in').value);
      if (!dec) return toast(t('invalidCode'));
      if (hasChecks() && !confirm(t('regenConfirm'))) return;
      const next = { ...settings(), ...dec.settings };
      return replaceBoard(next, dec.seed, dec.layout, timerIdle() ? { 'timer/dur': next.duration * 60000 } : {});
    }
    case 'make-host': if (confirm(t('makeHost') + '?')) await FB.set(rref('host'), a.dataset.uid).catch(err => toast(err.message)); return;
    case 'kick': if (confirm(t('kick') + '?')) await FB.remove(rref('players/' + a.dataset.uid)).catch(err => toast(err.message)); return;
    case 'custom-add': {
      const v = ($('#custom-in').value || '').trim(); if (!v) return;
      const list = settings().customTasks.concat({ text: v });
      await saveSettingsCustom(list); return;
    }
    case 'custom-del': { const list = settings().customTasks.filter((_, i) => i !== +a.dataset.i); await saveSettingsCustom(list); return; }
    case 'custom-export': {
      const blob = new Blob([JSON.stringify(settings().customTasks, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob); const l = document.createElement('a'); l.href = url; l.download = 'tarkov-bingo-tasks.json'; l.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); return;
    }
  }
});
async function saveSettingsCustom(list) {
  const s = settings();
  if (s.custom) return saveSettings({ customTasks: list });
  try { await FB.update(rref(), { 'settings/customTasks': list }); } catch (e) { toast(e.message); }
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast(t('copied')); } catch (e) { prompt('', text); }
}
document.addEventListener('toggle', e => { if (e.target.classList && e.target.classList.contains('adv')) S.advOpen = e.target.open; }, true);
document.addEventListener('dblclick', e => {
  const cell = e.target.closest('[data-cell]'); if (!cell) return;
  S.sel = +cell.dataset.cell; toggleCheck(S.sel);
});
document.addEventListener('contextmenu', e => {
  const cell = e.target.closest('[data-cell]'); if (!cell) return;
  e.preventDefault(); S.sel = +cell.dataset.cell; toggleMark(S.sel);
});
document.addEventListener('change', async e => {
  const el = e.target;
  if (el.dataset.setBool) return saveSettings({ [el.dataset.setBool]: el.checked });
  if (S.edit && el.closest && el.closest('#d-edit')) {
    const d = S.edit.draft;
    if (el.id === 'ed-task') {
      S.edit.draft = el.value === '__custom' ? { c: d.c || '' } : E.buildCell(settings(), S.room.board, S.edit.i, el.value, d.v && d.v.mp);
      return edBump();
    }
    if (el.id === 'ed-map') {
      const nd = E.buildCell(settings(), S.room.board, S.edit.i, d.id, el.value || undefined);
      if (!el.value && nd.v) delete nd.v.mp;
      if (nd.v && d.v && d.v.w && E.TASK_BY_ID[d.id].weapon) nd.v.w = d.v.w;
      S.edit.draft = nd; return edBump();
    }
    if (el.dataset.edNum) { const v = Math.max(1, Math.round(+el.value || 1)); d.v[el.dataset.edNum] = v; return edBump(); }
    if (el.id === 'ed-weapon') { d.v.w = el.value; return edBump(); }
    if (el.id === 'ed-outfit') { d.v.o = el.value.trim(); return edBump(); }
    if (el.id === 'ed-text') { d.c = el.value; return edBump(); }
    return;
  }
  if (el.id === 'range') { const v = +el.value; if (v !== settings().range) saveSettings({ range: v }); return; }
  if (el.dataset && el.dataset.ta) {
    const id = el.dataset.ta, v = +el.value, cur = { ...settings().taskAmt };
    if (v === 100) delete cur[id]; else cur[id] = v;
    return saveSettings({ taskAmt: cur });
  }
  if (el.id === 'amount') { const v = +el.value; if (v !== settings().amount) saveSettings({ amount: v }); return; }
  if (el.id === 'dur-custom') { const v = Math.round(+el.value); if (v >= 5 && v <= 720) saveSettings({ duration: v }); return; }
  if (el.id === 'outfit-list') { const list = el.value.split('\n').map(x => x.trim()).filter(Boolean); if (list.length) saveSettings({ outfitList: list }); return; }
  if (el.dataset.teamName) { const names = { ...settings().teamNames, [el.dataset.teamName]: el.value.trim().slice(0, 20) }; return saveSettings({ teamNames: names }); }
  if (el.dataset.teamColor) { const cols = { ...settings().teamColors, [el.dataset.teamColor]: el.value }; return saveSettings({ teamColors: cols }); }
  if (el.dataset.plTeam) return FB.set(rref(`players/${el.dataset.plTeam}/team`), +el.value).catch(err => toast(err.message));
  if (el.dataset.plColor) { profile.color = el.value; LS.set('tb_profile', profile); return FB.set(rref(`players/${S.uid}/color`), el.value).catch(err => toast(err.message)); }
  if (el.id === 'custom-import') {
    const f = el.files[0]; if (!f) return;
    try {
      const arr = JSON.parse(await f.text());
      const list = (Array.isArray(arr) ? arr : []).map(x => ({ text: String(typeof x === 'string' ? x : x.text || '').slice(0, 120) })).filter(x => x.text);
      await saveSettingsCustom(settings().customTasks.concat(list));
    } catch (err) { toast('JSON: ' + err.message); }
  }
});
const ovT = {};
document.addEventListener('input', e => {
  if (e.target.id === 'amount') { const l = $('#amount-v'); if (l) l.textContent = e.target.value + ' %'; return; }
  if (e.target.id === 'range') { const l = $('#range-v'); if (l) l.textContent = e.target.value + ' m'; return; }
  if (e.target.dataset && e.target.dataset.ta) { const l = $('#ta-' + e.target.dataset.ta); if (l) l.textContent = +e.target.value === 0 ? t('hc0') : e.target.value + ' %'; return; }
  if (e.target.dataset && e.target.dataset.ov) {
    const k = e.target.dataset.ov, v = +e.target.value;
    const lab = $('#ov-' + k + '-v'); if (lab) lab.textContent = v + ' %';
    clearTimeout(ovT[k]); ovT[k] = setTimeout(() => FB.set(rref(`players/${S.uid}/ov/${k}`), v).catch(err => toast(err.message)), 120);
    return;
  }
  if (e.target.id === 'd-notes' && S.sel != null) {
    const p = priv(); const v = e.target.value;
    const k = pk(S.sel);
    if (v) p.n[k] = v; else delete p.n[k];
    setPriv(p);
    clearTimeout(S.noteT); S.noteT = setTimeout(renderBoard, 150);
  }
  if (e.target.id === 'task-filter') { S.filter = e.target.value; renderTaskModal(); }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'jc') joinRoom(e.target.value);
  if (e.key === 'Enter' && e.target.id === 'custom-in') document.querySelector('[data-act="custom-add"]')?.click();
  if (e.key === 'Escape' && S.modal) { S.modal = false; renderTaskModal(); }
});

// Timer-Tick: Anzeige aktualisieren, Host beendet bei 0
setInterval(() => {
  if (!S.room || !S.joined) return;
  const st = timerState();
  paintTimer(st);
  if (isHost() && st.tm.start != null && st.rem <= 0 && !st.tm.endedAt) {
    const tm = st.tm;
    FB.update(rref(), { 'timer/endedAt': tm.start + (tm.dur || 0) - (tm.acc || 0), 'timer/acc': tm.dur || 0, 'timer/start': null }).catch(() => {});
  }
  const endKey = st.ended + '|' + st.over;
  if (endKey !== S.endedSeen) { S.endedSeen = endKey; render(); }
  const hv = E.halveState(S.room, FB.serverNow()).active;
  if (hv !== S.halfSeen) {
    const any = (S.room.board?.cells || []).some(E.isHalvable);
    if (hv && S.halfSeen === false && any) toast(t('halvedToast'));
    S.halfSeen = hv; render();
  }
  const tw = E.twistState(S.room, FB.serverNow()).active;
  if (tw !== S.twistSeen) {
    if (tw && S.twistSeen === false) toast(t('twistToast'));
    S.twistSeen = tw; render();
  }
  updateTwistTag();
}, 250);

// ---------------- Start ----------------
(async function boot() {
  document.documentElement.lang = S.lang;
  renderLanding('');
  try {
    const u = await FB.signIn(); S.uid = u.uid;
  } catch (e) { console.error(e); renderLanding(t('authError') + ' (' + (e.code || e.message) + ')'); return; }
  let code = (new URLSearchParams(location.search).get('room') || '').toUpperCase();
  if (!code) { try { code = sessionStorage.getItem('tb_room') || ''; } catch (e) {} }
  if (code && profile.name) joinRoom(code);
})();
