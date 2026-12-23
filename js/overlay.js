// OBS-Overlay: nur lesen. URL-Parameter: room, view=board|compact, lang=de|en|fr
import * as FB from './fb.js?v=22c9bdfb';
import * as E from './engine.js?v=22c9bdfb';
import { makeT } from './i18n.js?v=22c9bdfb';

const P = new URLSearchParams(location.search);
const code = (P.get('room') || '').toUpperCase();
const view = P.get('view') === 'compact' ? 'compact' : 'board';
const full = P.get('text') === 'full';
const lang = ['de', 'en', 'fr'].includes(P.get('lang')) ? P.get('lang') : 'de';
const t = makeT(lang);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const hex = c => E.COLORS[c] || c || '#888';
// Grundgrößen (px) bei 100 %; Regler in der Lobby (players/<uid>/ov) oder URL &icon=150&font=130 skalieren sie
const FS = { 3: 26, 4: 22, 5: 19, 6: 16.5, 7: 14.5 };
const ICS = { 3: 50, 4: 42, 5: 35, 6: 29, 7: 24 };
const pid = P.get('p') || '';
const root = document.getElementById('ov');
let room = null, lastKey = '';

function fmt(ms) {
  if (ms == null) return '--:--:--';
  const s = Math.ceil(ms / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, x = s % 60;
  return `${h}:${String(m).padStart(2, '0')}:${String(x).padStart(2, '0')}`;
}
function name(e) {
  if (e.kind === 'all') return t('everyone');
  if (e.kind === 'team') return e.name || `${t('team')} ${e.team}`;
  return e.name || '?';
}
function render() {
  if (!room) return;
  const now = FB.serverNow();
  const res = E.computeResults(room, now);
  const s = E.normalizeSettings(room.settings);
  const b = room.board;
  const ents = res.entities;
  const byId = Object.fromEntries(ents.map(e => [e.id, e]));
  const N = b ? b.size * b.size : 0;
  let win = '';
  if (res.winner) {
    const w = res.winner, e = byId[w.id];
    win = w.reason === 'draw' ? t('draw') : w.reason === 'coopFail' ? t('coopFail') : s.mode === 'coop' ? t('coopWin') : t('winnerIs', { name: e ? name(e) : '?' });
  }
  const mode = t({ normal: 'modeNormal', coop: 'modeCoop', lockout: 'modeLockout' }[s.mode]);
  const pov = (pid && room.players && room.players[pid] && room.players[pid].ov) || {};
  const sc = { icon: (+P.get('icon') || pov.icon || 100) / 100, font: (+P.get('font') || pov.font || 100) / 100 };
  document.documentElement.style.setProperty('--ov-font', sc.font);
  const score = ents.slice().sort((a, b2) => b2.count - a.count);
  let html;
  if (view === 'compact') {
    html = `<div class="ov-compact">${win ? `<div class="ov-win">${esc(win)}</div>` : ''}
      <div style="display:flex;align-items:baseline;gap:12px"><span class="timer" id="tt"></span><span class="mode-tag">${esc(mode)} · ${s.size}×${s.size}</span></div>
      ${score.map(e => `<div class="srow"><i class="dot" style="width:14px;height:14px;background:${hex(e.color)}"></i>
        <div><div>${esc(name(e))} <span style="opacity:.6;font-size:14px">· ${t('lines')}: ${e.lines}</span></div>
        <div class="sbar"><i style="width:${N ? e.count / N * 100 : 0}%;background:${hex(e.color)}"></i></div></div>
        <span class="snum">${e.count}/${N}</span></div>`).join('')}</div>`;
  } else {
    const twOn = E.twistState(room, now).active;
    const halfOn = E.halveState(room, now).active;
    const cells = b ? b.cells.map((c, i) => {
      const hs = res.cells[i]?.holders || [];
      let fill = '';
      if (hs.length) {
        const cols = hs.map(h => hex(byId[h]?.color));
        const st = 100 / cols.length;
        fill = `<span class="fill" style="background:${cols.length === 1 ? cols[0] : `linear-gradient(135deg,${cols.map((x, k) => `${x} ${k * st}% ${(k + 1) * st}%`).join(',')})`}"></span>`;
      }
      const tw = twOn && c.v && c.v.tw;
      const half = halfOn && E.isHalvable(c) && hs.length < ents.length && !(s.mode === 'lockout' && hs.length);
      if (!full) {
        const k = E.compactCell(c, tw, half);
        return `<div class="cell cc ${c.free ? 'free' : ''} ${tw ? 'twist' : ''} ${half ? 'halved' : ''}">${fill}
          ${!tw && E.isNight(c) ? '<i class="ic ic-night nb" aria-hidden="true"></i>' : ''}${E.iconMarkup(k.icon)}
          ${k.num ? `<span class="cc-num">${esc(k.num)}</span>` : ''}<span class="cc-lbl">${esc(k.label)}</span>
          ${k.map ? `<span class="cc-map">${esc(k.map)}</span>` : ''}</div>`;
      }
      return `<div class="cell ${c.free ? 'free' : ''} ${tw ? 'twist' : ''} ${half ? 'halved' : ''}">${fill}${!tw && E.isNight(c) ? '<i class="ic ic-night nb" aria-hidden="true"></i>' : ''}${E.iconMarkup(E.iconFor(c, tw))}<span class="tx">${esc(E.cellText(c, lang, tw, half))}</span>${half ? `<span class="half-note">${esc(t('halvedNote', { n: c.v.n }))}</span>` : ''}${tw ? `<span class="orig">${esc(E.cellText(c, lang))}</span>` : ''}</div>`;
    }).join('') : '';
    html = `${win ? `<div class="ov-win">${esc(win)}</div>` : ''}
      <div class="ov-head"><span class="timer" id="tt"></span><span class="mode-tag">${esc(mode)}</span>
      <div class="ov-score">${score.map(e => `<span><i class="dot" style="width:13px;height:13px;background:${hex(e.color)}"></i>${esc(name(e))} ${e.count}</span>`).join('')}</div></div>
      ${b ? `<div class="board" style="grid-template-columns:repeat(${b.size},1fr);--fs:${(FS[b.size] * sc.font).toFixed(1)}px;--ics:${(ICS[b.size] * sc.icon).toFixed(1)}px">${cells}</div>` : ''}`;
  }
  const key = html + lang;
  if (key !== lastKey) { root.innerHTML = html; lastKey = key; }
  tick();
}
function tick() {
  const el = document.getElementById('tt'); if (!el || !room) return;
  const now = FB.serverNow(), rem = E.timerRemaining(room.timer || {}, now);
  const end = E.timerEndAt(room.timer, now), over = E.gameEndAt(room, now) != null;
  if (end != null && !over) { el.textContent = '+' + fmt(E.overtimeLeft(room, now)); el.classList.add('ot'); }
  else { el.textContent = fmt(rem); el.classList.remove('ot'); }
}
let endedSeen = null, twistSeen = null, halfSeen = null;
setInterval(() => {
  tick();
  if (room) {
    const ended = E.timerEndAt(room.timer, FB.serverNow()) != null; if (ended !== endedSeen) { endedSeen = ended; render(); }
    const tw = E.twistState(room, FB.serverNow()).active; if (tw !== twistSeen) { twistSeen = tw; render(); }
    const hv = E.halveState(room, FB.serverNow()).active; if (hv !== halfSeen) { halfSeen = hv; render(); }
  }
}, 250);

(async () => {
  if (!code) { root.innerHTML = '<div class="ov-head">?room=CODE</div>'; return; }
  try { await FB.signIn(); } catch (e) { root.innerHTML = `<div class="ov-head">${esc(t('authError'))}</div>`; return; }
  FB.onValue(FB.ref(FB.db, 'rooms/' + code), snap => { room = snap.val(); if (!room) root.innerHTML = `<div class="ov-head">${esc(t('roomNotFound'))}</div>`; else render(); });
})();
