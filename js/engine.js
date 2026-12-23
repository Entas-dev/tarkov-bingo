// Tarkov Bingo – reine Logik (kein DOM, kein Firebase) → in Node testbar
import { TASKS, MAPS, MAP_FACTOR, OUTFITS_CLASSIC, OUTFITS_ALL, WEAPONS, BOSS_MAPS, TWISTS, ARMBANDS } from './tasks.js?v=22c9bdfb';

export const LEVELS = ['n', 'g', 'e'];
export const TASK_BY_ID = Object.fromEntries(TASKS.map(t => [t.id, t]));
export const COLORS = {
  green: '#4caf50', blue: '#2f80ed', red: '#e53935', purple: '#8e44ad', pink: '#ec407a',
  orange: '#fb8c00', yellow: '#fdd835', cyan: '#26c6da', white: '#f2f2f2', grey: '#9e9e9e',
};
export const COLOR_IDS = Object.keys(COLORS);
export const MAX_PLAYERS = 8;
export const SIZES = [3, 4, 5, 6, 7];

export const DEFAULT_SETTINGS = {
  mode: 'normal', win: 'line', size: 5, skill: 'n', duration: 120,
  maps: MAPS.map(m => m.id), laby: false, hardcore: 0, events: false,
  outfits: 'all', outfitList: OUTFITS_ALL.slice(), teams: 0,
  teamColors: { 1: 'green', 2: 'red', 3: 'blue', 4: 'yellow' }, teamNames: {},
  custom: false, customTasks: [], teamSize: 1, amount: 100, weaponsOff: [], weaponAny: true,
  overtime: 10, range: 150, dayNight: true, taskAmt: {},
};

// ---------- Zufall ----------
export function hashStr(str) {
  let h1 = 0xdeadbeef ^ 0, h2 = 0x41c6ce57 ^ 0;
  for (let i = 0; i < str.length; i++) {
    const ch = str.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761); h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (h2 >>> 0) * 4294967296 + (h1 >>> 0);
}
export function rng(seedStr) {
  let a = hashStr(String(seedStr)) >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const ALPH = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export function randomCode(len = 5, rand = Math.random) {
  let s = ''; for (let i = 0; i < len; i++) s += ALPH[Math.floor(rand() * ALPH.length)]; return s;
}
function shuffle(arr, rand) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// ---------- Aufgaben-Auswahl ----------
export function normalizeSettings(s) {
  const o = { ...DEFAULT_SETTINGS, ...(s || {}) };
  o.size = Math.min(7, Math.max(3, +o.size || 5));
  if (!LEVELS.includes(o.skill)) o.skill = 'n';
  o.duration = Math.max(5, +o.duration || 120);
  o.maps = Array.isArray(o.maps) ? o.maps.filter(m => MAPS.some(x => x.id === m)) : [];
  o.hardcore = +o.hardcore || 0;
  o.teams = [0, 2, 3, 4].includes(+o.teams) ? +o.teams : 0;
  o.customTasks = Array.isArray(o.customTasks) ? o.customTasks : [];
  o.outfitList = Array.isArray(o.outfitList) && o.outfitList.length ? o.outfitList : OUTFITS_ALL.slice();
  o.teamColors = { ...DEFAULT_SETTINGS.teamColors, ...(o.teamColors || {}) };
  o.teamNames = o.teamNames || {};
  o.teamSize = Math.max(1, Math.round((+o.teamSize || 1) * 10) / 10);
  o.weaponsOff = Array.isArray(o.weaponsOff) ? o.weaponsOff : [];
  o.overtime = Math.max(0, Math.min(60, +o.overtime || 0));
  o.range = Math.min(500, Math.max(25, Math.round((+o.range || 150) / 5) * 5));
  o.dayNight = o.dayNight !== false;
  o.taskAmt = o.taskAmt && typeof o.taskAmt === 'object' ? o.taskAmt : {};
  o.weaponAny = !!o.weaponAny;
  o.amount = Math.min(300, Math.max(25, Math.round((+o.amount || 100) / 5) * 5));
  return o;
}

export function isEligible(t, s) {
  if (LEVELS.indexOf(t.lvl || 'n') > LEVELS.indexOf(s.skill)) return false;
  if (t.maps && !t.maps.some(m => s.maps.includes(m))) return false;
  if (t.laby && !(s.laby && s.maps.includes('shoreline'))) return false;
  if (t.event && !s.events) return false;
  if (t.flea && s.hardcore > 0) return false;
  if (t.minTime && s.duration < t.minTime) return false;
  if (t.minMaps && s.maps.length < t.minMaps) return false;
  if (s.taskAmt && s.taskAmt[t.id] === 0) return false; // im Erweitert-Panel auf 0 % = aus
  return true;
}
export function eligibleTasks(settings) {
  const s = normalizeSettings(settings);
  return TASKS.filter(t => isEligible(t, s));
}

function roundNice(x) {
  if (x >= 40) return Math.round(x / 5) * 5;
  return Math.max(1, Math.round(x));
}
// Maps, auf denen eine Aufgabe mit den aktuellen Einstellungen gespielt werden kann
export function candMaps(t, s) {
  return s.maps.filter(m => !t.maps || t.maps.includes(m));
}
// Scav-Faktor: feste Map → deren Faktor, sonst Durchschnitt der gewählten Maps
export function mapFactorFor(t, s, mapId) {
  if (!t.scav) return 1;
  if (mapId) return MAP_FACTOR[mapId] ?? 1;
  const ms = candMaps(t, s);
  if (!ms.length) return 1;
  return ms.reduce((a, m) => a + (MAP_FACTOR[m] ?? 1), 0) / ms.length;
}
// Spieler pro Team: Koop = alle zusammen, Teams = Durchschnitt pro Team, sonst 1
export function teamSizeFor(players, settings) {
  const s = normalizeSettings(settings);
  const n = Object.keys(players || {}).length;
  if (s.mode === 'coop') return Math.max(1, n);
  if (s.teams > 0) return Math.max(1, Math.round(n / s.teams * 10) / 10);
  return 1;
}
// Jede weitere Person im Team bringt 0.9× dazu: 2 Spieler = ×1.9, 3 Spieler = ×2.8.
// "Kills in einem Raid" nur +0.6 pro Person, auf Factory nur +0.25.
export function teamStep(t, mapId) { return t && t.raidKills ? (mapId === 'factory' ? 0.25 : 0.6) : 0.9; }
export function teamFactor(size, step = 0.9) { return size > 1 ? 1 + step * (size - 1) : 1; }
// opts.boost: diese Aufgabe skaliert um 0.2 mehr als sonst (1/10-Chance je Board-Feld)
export function taskValues(t, s, rand, mapId, opts = {}) {
  const v = {};
  const f = mapFactorFor(t, s, mapId) + (opts.boost ? 0.2 : 0);
  const tf = teamFactor(s.teamSize, teamStep(t, mapId || (s.maps.length === 1 ? s.maps[0] : undefined)));
  // Mengen-Regler (alle Zielzahlen) × Regler dieser Aufgabe im Erweitert-Panel; noScale = Werte fest
  const am = t.noScale ? 1 : (s.amount / 100) * ((s.taskAmt[t.id] ?? 100) / 100);
  if (t.rate) v.n = roundNice((t.rate[s.skill] ?? t.rate.n) * (s.duration / 15) * f * tf * am);
  const keys = t.scaleKeys || ['n'];
  if (t.v) for (const [k, byLvl] of Object.entries(t.v)) {
    let val = byLvl[s.skill] ?? byLvl.n;
    if (Array.isArray(val)) val = val[0] + Math.floor(rand() * (val[1] - val[0] + 1)); // Bereich [von, bis]
    const sk = keys.includes(k) && !t.noScale;
    const scaled = t.total || (sk && (f !== 1 || tf !== 1 || am !== 1));
    if (t.total) val = val * s.duration / 120;
    if (sk) val = val * f * tf * am;
    v[k] = scaled ? roundNice(val) : val;
  }
  if (t.distance) { v.d = s.range; v.d2 = Math.max(10, Math.round(s.range * 2 / 3 / 10) * 10); }
  if (t.armband && s.skill !== 'n') {
    // Gut: 70 % der Armbinden, Extrem: 3 bestimmte
    const k = s.skill === 'e' ? 3 : Math.round(ARMBANDS.length * 0.7);
    v.ab = shuffle(ARMBANDS, rand).slice(0, k).sort();
  }
  if (t.weapon) {
    // '*' = beliebige Waffe der Kategorie; ausgeschlossene Waffen kommen nie vor
    const list = (WEAPONS[t.weapon] || []).filter(w => !s.weaponsOff.includes(w));
    v.w = s.weaponAny || !list.length ? '*' : list[Math.floor(rand() * list.length)];
  }
  if (t.outfit) {
    const list = s.outfits === 'all' ? s.outfitList : OUTFITS_CLASSIC;
    v.o = list[Math.floor(rand() * list.length)] || OUTFITS_CLASSIC[0];
  }
  return v;
}

// Board erzeugen. Reihenfolge hängt NICHT von der Größe ab → ein größeres Board
// enthält alle Aufgaben des kleineren (Skalieren behält Aufgaben).
// Es kommen nur Aufgaben bis zum gewählten Skill-Level vor (niedrigere ja, höhere nie).
const byKey = (a, b) => a.key < b.key ? -1 : a.key > b.key ? 1 : 0;
function buildPool(s, seed) {
  const pool = [];
  for (const t of eligibleTasks(s)) {
    if (t.perMap) {
      const c = candMaps(t, s);
      pool.push({ kind: 'task', t, map: c[Math.floor(rng(seed + '|map|' + t.id)() * c.length)], key: t.id });
    } else pool.push({ kind: 'task', t, key: t.id });
  }
  if (s.custom) s.customTasks.forEach(c => c && c.text && pool.push({ kind: 'custom', c, key: 'custom:' + c.text }));
  return pool.sort(byKey);
}
function extraMapEntries(pool, s) {
  const extra = [];
  for (const p of pool) if (p.kind === 'task' && p.t.perMap)
    for (const m of candMaps(p.t, s)) if (m !== p.map) extra.push({ kind: 'task', t: p.t, map: m, key: p.t.id + '@' + m });
  return extra.sort(byKey);
}
function makeCell(p, s, vseed, cut) {
  if (p.kind === 'custom') return { c: p.c.text };
  const multi = s.maps.length > 1;
  const hasN = !!(p.t.rate || (p.t.v && p.t.v.n));
  const boost = hasN && rng(vseed + '|boost|' + p.key)() < 0.1;
  const v = taskValues(p.t, s, rng(vseed + '|v|' + p.t.id), p.map, { boost });
  if (cut && p.t.raidKills && typeof v.n === 'number') v.n = Math.max(1, Math.round(v.n * 0.75));
  if (p.t.bosses) {
    // Boss-Änderung: welcher Boss die Ersatz-Aufgabe am Ende vorgibt
    const all = p.t.bosses === 'any' ? Object.keys(BOSS_MAPS) : p.t.bosses;
    const here = all.filter(b => (BOSS_MAPS[b] || []).some(m => s.maps.includes(m)));
    const cand = here.length ? here : all;
    v.tw = cand[Math.floor(rng(vseed + '|tw|' + p.key)() * cand.length)];
    v.tn = roundNice(5 * teamFactor(s.teamSize, 0.9) * s.amount / 100);
  }
  if (p.map && (multi || p.t.showMap)) v.mp = p.map;
  return Object.keys(v).length ? { id: p.t.id, v } : { id: p.t.id };
}
// Tag/Nacht: 10 % der Felder (Raid-Aufgaben) bekommen "im Tag-Raid" oder "im Nacht-Raid"
function dnEligible(c) {
  const t = c && c.id && TASK_BY_ID[c.id];
  if (!t || t.laby || t.id === 'factory_night' || t.id === 'labs_survive') return false;
  if (c.v && (c.v.mp === 'labs')) return false;
  return !!(t.perMap || t.cat === 'extract' || t.id === 'longshot');
}
function assignDayNight(cells, s, seed) {
  const N = cells.length, k = Math.round(N * 0.1);
  if (!k) return;
  const idx = shuffle(cells.map((c, i) => i).filter(i => dnEligible(cells[i])), rng(seed + '|dn'));
  idx.slice(0, k).forEach(i => {
    const c = cells[i];
    const dn = rng(seed + '|dn|' + i)() < 0.5 ? 'day' : 'night';
    c.v = { ...(c.v || {}), dn };
  });
}
// Eindeutige Kennung des Feldinhalts (für Votes und private Notizen)
export function cellSig(cell) {
  if (!cell) return '';
  if (cell.free) return 'free';
  if (cell.c) return 'c:' + hashStr(cell.c).toString(36);
  return cell.id + ':' + hashStr(JSON.stringify(cell.v || {})).toString(36);
}
// Ein einzelnes Feld neu würfeln: neue Aufgabe, die noch nicht auf dem Board ist
export function rerollCell(settings, board, index, salt) {
  const s = normalizeSettings(settings);
  const multi = s.maps.length > 1;
  const cells = board.cells || [];
  const ids = new Set(), idMaps = new Set(), customs = new Set();
  cells.forEach((c, i) => {
    if (!c) return;
    if (c.c) customs.add(c.c);
    else if (c.id) { ids.add(c.id); if (c.v && c.v.mp) idMaps.add(c.id + '@' + c.v.mp); }
  });
  const pool = buildPool(s, board.seed);
  const all = pool.concat(multi ? extraMapEntries(pool, s) : []);
  const free = all.filter(p => p.kind === 'custom' ? !customs.has(p.c.text)
    : (multi && p.t.perMap ? !idMaps.has(p.t.id + '@' + p.map) && !(ids.has(p.t.id) && !cells.some(c => c && c.id === p.t.id && c.v && c.v.mp)) : !ids.has(p.t.id)));
  if (!free.length) return null;
  const r = rng(board.seed + '|rr|' + salt);
  const p = free[Math.floor(r() * free.length)];
  const others = cells.filter((c, i) => i !== index && c && c.id && TASK_BY_ID[c.id] && TASK_BY_ID[c.id].raidKills).length;
  const cut = multi && (others + (p.kind === 'task' && p.t.raidKills ? 1 : 0)) >= 2;
  return makeCell(p, s, board.seed + '|rr|' + salt, cut);
}
// Host-Editor: Feld mit einer bestimmten Aufgabe (und optional Map) neu aufbauen, mit Standardwerten
export function buildCell(settings, board, index, taskId, map) {
  const s = normalizeSettings(settings);
  const t = TASK_BY_ID[taskId];
  if (!t) return null;
  const cells = board.cells || [];
  const multi = s.maps.length > 1;
  const cands = candMaps(t, s);
  const m = t.perMap ? (map || cands[0] || s.maps[0]) : undefined;
  const others = cells.filter((c, i) => i !== index && c && c.id && TASK_BY_ID[c.id] && TASK_BY_ID[c.id].raidKills).length;
  const cut = multi && (others + (t.raidKills ? 1 : 0)) >= 2;
  const cell = makeCell({ kind: 'task', t, map: m, key: t.id }, s, board.seed + '|edit|' + index, cut);
  if (map) cell.v = { ...(cell.v || {}), mp: map };
  return cell;
}
export function generateBoard(settings, seed, layout = '') {
  const s = normalizeSettings(settings);
  const N = s.size * s.size;
  const multi = s.maps.length > 1;
  const pool = buildPool(s, seed);
  const orderSeed = [seed, s.skill, s.maps.join(','), s.laby, s.events, s.hardcore, s.duration, s.custom].join('|');
  let order = shuffle(pool, rng(orderSeed));
  // Seltenere Aufgaben (weight < 1) rutschen mit passender Wahrscheinlichkeit ans Ende
  const low = order.filter(p => p.kind === 'task' && p.t.weight != null && rng(seed + '|w|' + p.key)() > p.t.weight);
  if (low.length) order = order.filter(p => !low.includes(p)).concat(low);
  const warnings = [];
  if (order.length < N && multi) {
    // Zu wenige Aufgaben → "in einem Raid"-Aufgaben zusätzlich auf anderen Maps
    order = order.concat(shuffle(extraMapEntries(pool, s), rng(orderSeed + '|extra')));
  }
  const picked = order.slice(0, N);
  if (picked.length < N) warnings.push({ key: 'notEnough', n: picked.length, need: N });
  // Mehrere Maps + mehrere "Kills in einem Raid"-Felder → Ziele ×0.75 (sonst zu viel Zeitaufwand)
  const cut = multi && picked.filter(p => p.kind === 'task' && p.t.raidKills).length >= 2;
  const cells = picked.map(p => makeCell(p, s, seed, cut));
  if (s.dayNight) assignDayNight(cells, s, seed);
  while (cells.length < N) cells.push({ free: true });
  const pos = shuffle([...Array(N).keys()], rng(seed + '|layout|' + layout + '|' + N));
  const placed = pos.map(i => cells[i]);
  return { seed, layout, size: s.size, cells: placed, code: encodeCode(s, seed, layout), warnings, pool: pool.length };
}

// ---------- Board-Code ----------
export function encodeCode(settings, seed, layout = '') {
  const s = normalizeSettings(settings);
  const mask = MAPS.reduce((acc, m, i) => s.maps.includes(m.id) ? acc | (1 << i) : acc, 0);
  const flags = (s.laby ? 1 : 0) | (s.events ? 2 : 0) | (s.hardcore === 1 ? 4 : 0) | (s.hardcore === 2 ? 8 : 0) | (s.outfits === 'all' ? 16 : 0) | (s.custom ? 32 : 0) | (s.dayNight ? 64 : 0) | (s.weaponAny ? 128 : 0);
  return `${s.size}${s.skill.toUpperCase()}-${mask.toString(36).toUpperCase()}-${flags.toString(36).toUpperCase()}-${s.duration}-${seed}${layout ? '.' + layout : ''}${s.teamSize > 1 ? '-T' + Math.round(s.teamSize * 10) : ''}${s.amount !== 100 ? '-A' + s.amount : ''}${s.range !== 150 ? '-R' + s.range : ''}`;
}
export function decodeCode(code) {
  const m = String(code || '').trim().toUpperCase().match(/^([3-7])([NGE])-([0-9A-Z]+)-([0-9A-Z]+)-(\d+)-([A-Z0-9]+)(?:\.([A-Z0-9]+))?(?:-T(\d+))?(?:-A(\d+))?(?:-R(\d+))?$/);
  if (!m) return null;
  const mask = parseInt(m[3], 36), flags = parseInt(m[4], 36);
  return {
    settings: {
      size: +m[1], skill: m[2].toLowerCase(),
      maps: MAPS.filter((_, i) => mask & (1 << i)).map(x => x.id),
      laby: !!(flags & 1), events: !!(flags & 2), hardcore: flags & 8 ? 2 : flags & 4 ? 1 : 0,
      outfits: flags & 16 ? 'all' : 'classic', custom: !!(flags & 32), duration: +m[5], teamSize: m[8] ? +m[8] / 10 : 1, amount: m[9] ? +m[9] : 100, range: m[10] ? +m[10] : 150, dayNight: !!(flags & 64), weaponAny: !!(flags & 128),
    },
    seed: m[6], layout: m[7] || '',
  };
}

// ---------- Icons ----------
// Kategorie-Icons (Kills, Items, Extracts, Spezial) und Waffen-/Nahkampf-/Granaten-Icons für bestimmte Aufgaben
export const ICONS = ['kill', 'item', 'extract', 'special', 'pistol', 'smg', 'shotgun', 'dmr', 'ar', 'carbine', 'sniper', 'mg', 'melee', 'grenade',
  'b-killa', 'b-tagilla', 'b-reshala', 'b-shturman', 'b-glukhar', 'b-sanitar', 'b-partisan', 'b-goons', 'b-kaban', 'b-kollontay', 'b-cultist',
  'b-raiders', 'b-rogues', 'scav', 'l-ledx', 'l-gpu', 'l-roler', 'l-tetriz', 'l-kappa', 'night'];
// Boss-Icons (aus den offiziellen Item-Bildern); Black Division folgt noch
const BOSS_ICON = { killa: 'b-killa', tagilla: 'b-tagilla', reshala: 'b-reshala', shturman: 'b-shturman', glukhar: 'b-glukhar', sanitar: 'b-sanitar',
  partisan: 'b-partisan', goons: 'b-goons', kaban: 'b-kaban', kollontay: 'b-kollontay', cultist: 'b-cultist' };
// Breite Icons (Waffen, Gruppen) bekommen mehr Platz, goldene werden gold eingefärbt
export const ICON_WIDE = new Set(['b-glukhar', 'b-kaban', 'b-cultist', 'b-goons', 'b-partisan', 'b-sanitar', 'l-gpu']);
export const ICON_GOLD = new Set(['b-reshala', 'l-roler']);
const ICON_BY_ID = {
  pistol: 'pistol', pistol_raid: 'pistol', weapon_pistol: 'pistol',
  shotgun: 'shotgun', toz: 'shotgun', weapon_shotgun: 'shotgun',
  bolt_action: 'sniper', sbih: 'sniper', weapon_sniper: 'sniper',
  weapon_ar: 'ar', weapon_carbine: 'carbine', weapon_smg: 'smg', weapon_dmr: 'dmr', weapon_mg: 'mg', rounds1000: 'mg',
  melee_pmc: 'melee', melee_raid: 'melee', knife_finish: 'melee',
  grenade_kill: 'grenade', grenade_death: 'grenade',
  get_kill_4maps: 'kill',
  rogues: 'b-rogues', raiders: 'b-raiders', kills_total: 'scav', scav_raid: 'scav', scav_heads: 'scav',
  ledx: 'l-ledx', gpu: 'l-gpu', roler: 'l-roler+l-tetriz', collector: 'l-kappa',
};
const ICON_BY_CAT = { kill: 'kill', boss: 'kill', weapon: 'kill', loot: 'item', extract: 'extract', fun: 'special', laby: 'special' };
export function iconFor(cell, twist = false) {
  if (!cell || cell.free) return null;
  if (cell.c) return 'special';
  if (twist && cell.v && cell.v.tw) return BOSS_ICON[cell.v.tw] || 'kill';
  const t = TASK_BY_ID[cell.id];
  if (!t) return null;
  if (ICON_BY_ID[t.id]) return ICON_BY_ID[t.id];
  if (Array.isArray(t.bosses)) return t.bosses.map(b => BOSS_ICON[b]).filter(Boolean).join('+') || 'kill';
  return ICON_BY_CAT[t.cat] || 'special';
}
// HTML für ein oder zwei Icons ("a+b" = zwei nebeneinander)
export function iconMarkup(name, extra = '') {
  if (!name) return '';
  const one = n => `<i class="ic ic-${n}${ICON_WIDE.has(n) ? ' ic-w' : ''}${ICON_GOLD.has(n) ? ' ic-gold' : ''} ${extra}" aria-hidden="true"></i>`;
  const parts = name.split('+');
  return parts.length > 1 ? `<span class="ic-pair ${extra}">${parts.map(one).join('')}</span>` : one(name);
}
// Nacht-Aufgaben bekommen ein Mond-Abzeichen
export function isNight(cell) {
  if (!cell || cell.free || cell.c) return false;
  return cell.id === 'night_kill' || cell.id === 'factory_night' || !!(cell.v && cell.v.dn === 'night');
}

// ---------- Kurzform fürs OBS-Overlay: Symbol + Zahl + Kurztext + Map ----------
const SHORT = {
  hipfire: 'Hipfire PMC', armband: 'Armband (any)', pmc_raid: 'PMCs / raid', jumpshot: 'Jump shot', pmc_total: 'PMCs total', kills_total: 'Scavs total',
  melee_pmc: 'Melee PMC', melee_raid: 'Melee / raid', grenade_kill: 'Grenade kill', gunsmith: 'Gunsmith PMC', toz: 'TOZ / double barrel',
  flashlights: '4 flashlights PMC', ubgl: 'UBGL PMC', rounds1000: '200 rds RPD/PKP', ags: 'AGS kill', participant: 'Lobby player',
  outfit: 'Outfit · {o}', sbih: 'Old SBIH', pistol: 'Pistol PMC', shotgun: 'Shotgun PMC', longshot: '150 m+ PMC', naked_kill: 'No armor PMC',
  fir_weapon: 'FIR weapon PMC', cheap_weapon: '<50k weapon PMC', headshots3: 'PMC HS / raid', early_kill: 'PMC first {m} min',
  scav_kills_pmc: 'PMC as Scav', night_kill: 'Night PMC', one_mag: '2 PMCs 1 mag', scav_raid: 'Scavs / raid', scav_heads: 'Scav HS',
  bolt_action: 'Bolt-action PMC', spray: 'Spray 30+ rds', fracture_kill: 'Fracture PMC', knife_finish: 'Knife finish',
  any_boss: 'Any boss', guards: 'Boss guards', goon_partisan: 'Goon / Partisan', rogues: 'Rogues', raiders: 'Raiders', cultist: 'Cultist',
  killa_tagilla: 'Killa / Tagilla', sanitar: 'Sanitar', reshala: 'Reshala', glukhar: 'Glukhar', shturman: 'Shturman',
  kaban_kollontay: 'Kaban / Kollontay', ks23_flash: 'KS-23 flash boss', boss5_event: '5+ bosses / raid',
  ledx: 'LEDX', keycard: 'Keycard', bitcoin: 'Bitcoin', gpu: 'GPU', roler: 'Roler / Tetriz', collector: 'Collector / raid',
  marked_room: 'Marked room', value500: '250k+ item', pmc_gear: 'PMC gun + bag', ms2000: 'MS2000', craft_6b47: 'Craft 6B47',
  coop_extract: 'Co-op extract', car_extract: 'Car extract', flare2: '2 flare extracts', transit: 'Transit', cond_extract: 'Cond. extract',
  survive3: '3 survives in a row', late_extract: 'Extract last 5 min', factory_night: 'Night Factory', labs_survive: 'Survive Labs',
  get_kill_4maps: 'PMC on 4 maps', blacked: 'Blacked limbs', chicken_nugget: 'Chicken Nugget', pistol_raid: 'Pistol-only raid',
  armorless_raid: 'No-armor raid', moonshine: 'Moonshine', fall_death: 'Fall death', grenade_death: 'Grenade death',
  die_600h: 'Die to <600h', armpit_death: 'Neck death', laby_extract: 'Labyrinth extract', laby_kills: 'Labyrinth kills',
};
const SHORT_TWIST = { killa: 'Scavs · Maska', tagilla: 'Scavs · Tagilla mask', sanitar: 'Scavs · 2+ stims', reshala: 'Scavs · gold TT + glasses',
  glukhar: 'Scavs · M1A', shturman: 'Scavs · SVD', goons: 'Scavs · Birdeye bag + MCX', partisan: 'Scavs · UBGL', kaban: 'Scavs · PKM/PKP',
  kollontay: 'Scavs · riot + RPD', cultist: 'Knife → marked room', blackdiv: 'Scavs · all black' };
const MAP_SHORT = { gz: 'Ground Zero', factory: 'Factory', customs: 'Customs', woods: 'Woods', shoreline: 'Shoreline', interchange: 'Interchange',
  reserve: 'Reserve', lighthouse: 'Lighthouse', streets: 'Streets', labs: 'Labs' };
export function compactCell(cell, twist = false, half = false) {
  if (!cell || cell.free) return { icon: null, num: '', label: '', map: '' };
  if (cell.c) return { icon: 'special', num: '', label: cell.c, map: '' };
  const icon = iconFor(cell, twist);
  const v = cell.v || {};
  if (twist && v.tw) return { icon, num: v.tw === 'cultist' ? '' : String(v.tn ?? ''), label: SHORT_TWIST[v.tw] || v.tw, map: '' };
  const t = TASK_BY_ID[cell.id];
  if (!t) return { icon, num: '', label: '?', map: '' };
  let n = v.n;
  if (half && isHalvable(cell)) n = halfValue(n);
  const num = t.weapon ? `${n} / ${v.m}` : (typeof n === 'number' && !(n === 1 && !t.v?.n?.g && !t.rate) ? String(n) : '');
  const label = (SHORT[t.id] || t.id).replace('{o}', v.o || '').replace('{m}', v.m ?? '') + (t.weapon ? ` · ${v.w}` : '');
  const mp = v.mp || (t.maps && t.maps.length === 1 ? t.maps[0] : '');
  let lbl = t.weapon ? `PMC / Scav · ${v.w === '*' ? 'any ' + (WEAPON_CAT_EN[t.weapon] || '') : v.w}` : label;
  if (t.armband && v.ab) lbl = v.ab.length <= 3 ? 'Armband · ' + v.ab.join(' / ') : `Armband (${v.ab.length})`;
  if (t.distance) lbl = `PMC ${v.d} m+`;
  if (v.dn) lbl += v.dn === 'day' ? ' · day' : ' · night';
  return { icon, num, label: lbl, map: mp ? (MAP_SHORT[mp] || mp) : '' };
}

// ---------- Boss-Änderung ----------
// Letzte 10 % der Spielzeit, +5 % je weiterer Boss-Aufgabe auf dem Board. Nur wenn der Timer läuft oder lief.
export function twistState(room, now) {
  const cells = (room.board && room.board.cells) || [];
  const count = cells.filter(c => c && c.v && c.v.tw).length;
  const tm = room.timer || {};
  const dur = tm.dur || 0;
  if (!count || !dur) return { count, active: false, inMs: null, frac: 0 };
  const frac = Math.min(1, 0.10 + 0.05 * (count - 1));
  const rem = timerRemaining(tm, now);
  const started = tm.start != null || (tm.acc || 0) > 0 || !!tm.endedAt;
  const elapsed = dur - rem;
  const at = dur * (1 - frac);
  return { count, frac, active: started && elapsed >= at, inMs: Math.max(0, at - elapsed) };
}
// "Kills in einem Raid": in den letzten 10 % der Spielzeit werden offene Ziele halbiert
export function halveState(room, now) {
  const tm = room.timer || {};
  const dur = tm.dur || 0;
  if (!dur) return { active: false, inMs: null };
  const rem = timerRemaining(tm, now);
  const started = tm.start != null || (tm.acc || 0) > 0 || !!tm.endedAt;
  const at = dur * 0.9, elapsed = dur - rem;
  return { active: started && elapsed >= at, inMs: Math.max(0, at - elapsed) };
}
export function isHalvable(cell) {
  const t = cell && cell.id && TASK_BY_ID[cell.id];
  return !!(t && t.raidKills && cell.v && typeof cell.v.n === 'number');
}
export function halfValue(n) { return Math.max(1, Math.ceil(n / 2)); }
export function twistText(cell, lang = 'de') {
  const tw = cell && cell.v && cell.v.tw && TWISTS[cell.v.tw];
  return tw ? fillText(tw[lang] || tw.en, { n: cell.v.tn }) : '';
}

// ---------- Text ----------
const ANY_WORD = { de: 'beliebig', en: 'any', fr: 'au choix' };
const DN_WORD = { de: { day: '(im Tag-Raid)', night: '(im Nacht-Raid)' }, en: { day: '(day raid)', night: '(night raid)' }, fr: { day: '(raid de jour)', night: '(raid de nuit)' } };
export const WEAPON_CAT_EN = { pistol: 'pistol', ar: 'assault rifle', carbine: 'carbine', smg: 'SMG', shotgun: 'shotgun', dmr: 'DMR', sniper: 'bolt-action', mg: 'MG' };
export function cellText(cell, lang = 'de', twist = false, half = false) {
  if (twist && cell && cell.v && cell.v.tw) return twistText(cell, lang);
  if (half && isHalvable(cell)) cell = { ...cell, v: { ...cell.v, n: halfValue(cell.v.n) } };
  if (!cell) return '';
  if (cell.free) return { de: 'Freies Feld', en: 'Free space', fr: 'Case libre' }[lang] || 'Free';
  if (cell.c) return cell.c;
  const t = TASK_BY_ID[cell.id];
  if (!t) return '?' + cell.id;
  let vv = cell.v && cell.v.w === '*' ? { ...cell.v, w: ANY_WORD[lang] || ANY_WORD.en } : (cell.v || {});
  let tpl = t.t[lang] || t.t.en || t.t.de;
  if (t.armband && vv.ab && vv.ab.length) {
    tpl = t.tl[lang] || t.tl.en;
    vv = { ...vv, a: vv.ab.length <= 3 ? vv.ab.join(' / ') : ({ de: 'eine von {k} erlaubten (siehe Details)', en: 'one of {k} allowed (see details)', fr: 'un des {k} autorisés (voir détails)' }[lang] || '').replace('{k}', vv.ab.length) };
  }
  const txt = fillText(tpl, vv);
  const mp = cell.v && cell.v.mp && MAPS.find(m => m.id === cell.v.mp);
  const withMap = mp ? `${txt} ${({ de: 'auf', en: 'on', fr: 'sur' })[lang] || 'on'} ${mp.name}` : txt;
  return vv.dn ? withMap + ' ' + (DN_WORD[lang] || DN_WORD.en)[vv.dn] : withMap;
}
export function fillText(tpl, v) {
  const n = v.n;
  return tpl
    .replace(/\[([^\]|]*)\|([^\]]*)\]/g, (_, one, many) => (n === 1 ? one : many))
    .replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
}

// ---------- Timer ----------
// timer: { dur (ms), acc (ms bereits gelaufen), start (Serverzeit ms | null), endedAt (ms | null) }
export function timerRemaining(timer, now) {
  if (!timer) return null;
  if (timer.endedAt) return 0;
  const run = timer.start != null ? Math.max(0, now - timer.start) : 0;
  return Math.max(0, (timer.dur || 0) - (timer.acc || 0) - run);
}
export function timerEndAt(timer, now) {
  if (!timer) return null;
  if (timer.endedAt) return timer.endedAt;
  if (timer.start != null) {
    const end = timer.start + (timer.dur || 0) - (timer.acc || 0);
    if (now >= end) return end;
  }
  return null;
}

// ---------- Auswertung ----------
export function teamOf(p, teams) {
  const t = +(p && p.team) || 1;
  return t >= 1 && t <= teams ? t : 1;
}
export function entitiesFor(room) {
  const s = normalizeSettings(room.settings);
  const players = room.players || {};
  if (s.mode === 'coop') return [{ id: 'all', kind: 'all', color: 'cyan', members: Object.keys(players) }];
  if (s.teams > 0) {
    return [...Array(s.teams).keys()].map(i => {
      const k = i + 1;
      return { id: 'team' + k, kind: 'team', team: k, name: s.teamNames[k] || '', color: s.teamColors[k] || COLOR_IDS[i],
        members: Object.keys(players).filter(u => teamOf(players[u], s.teams) === k) };
    });
  }
  return Object.entries(players)
    .sort((a, b) => (a[1].joined || 0) - (b[1].joined || 0))
    .map(([uid, p]) => ({ id: uid, kind: 'player', name: p.name, color: p.color, members: [uid] }));
}
export function entityOf(room, uid) {
  const s = normalizeSettings(room.settings);
  if (s.mode === 'coop') return 'all';
  if (s.teams > 0) return 'team' + teamOf(room.players?.[uid], s.teams);
  return uid;
}

function linesFor(size) {
  const L = [];
  for (let r = 0; r < size; r++) L.push([...Array(size).keys()].map(c => r * size + c));
  for (let c = 0; c < size; c++) L.push([...Array(size).keys()].map(r => r * size + c));
  L.push([...Array(size).keys()].map(i => i * size + i));
  L.push([...Array(size).keys()].map(i => i * size + (size - 1 - i)));
  return L;
}

// Liefert pro Feld, wer es hat, und pro Entity Punkte; bestimmt Sieger rein aus Zeitstempeln.
// Nachspielzeit: nach Ablauf des Timers kann noch so lange abgehakt werden
export function gameEndAt(room, now) {
  const end = timerEndAt(room.timer, now);
  if (end == null) return null;
  const ge = end + normalizeSettings(room.settings).overtime * 60000;
  return now >= ge ? ge : null;
}
export function overtimeLeft(room, now) {
  const end = timerEndAt(room.timer, now);
  if (end == null) return null;
  return Math.max(0, end + normalizeSettings(room.settings).overtime * 60000 - now);
}
export function computeResults(room, now = Date.now()) {
  const s = normalizeSettings(room.settings);
  const board = room.board;
  if (!board || !board.cells) return { cells: [], entities: [], winner: null, ended: false };
  const size = board.size, N = size * size;
  const endAt = gameEndAt(room, now);
  const ents = entitiesFor(room);
  const eIdx = Object.fromEntries(ents.map((e, i) => [e.id, i]));
  const times = ents.map(() => Array(N).fill(Infinity));
  const cells = [];
  for (let i = 0; i < N; i++) {
    const raw = (room.checks && room.checks[i]) || {};
    const list = Object.entries(raw)
      .filter(([u, ts]) => typeof ts === 'number' && (endAt == null || ts <= endAt))
      .map(([u, ts]) => ({ uid: u, ts, ent: entityOf(room, u) }))
      .filter(x => x.ent in eIdx)
      .sort((a, b) => a.ts - b.ts);
    let holders = [];
    if (s.mode === 'lockout') {
      if (list.length) holders = [list[0].ent];
      if (list.length) times[eIdx[list[0].ent]][i] = list[0].ts;
    } else {
      for (const x of list) {
        const k = eIdx[x.ent];
        if (times[k][i] === Infinity) { times[k][i] = x.ts; holders.push(x.ent); }
      }
    }
    cells.push({ holders, checks: list });
  }
  const lines = linesFor(size);
  const majority = Math.floor(N / 2) + 1;
  const stats = ents.map((e, k) => {
    const t = times[k];
    const got = t.filter(x => x < Infinity).sort((a, b) => a - b);
    const lineTimes = lines.map(L => Math.max(...L.map(i => t[i])));
    const doneLines = lineTimes.filter(x => x < Infinity).length;
    return {
      ...e, count: got.length, lines: doneLines,
      lineAt: Math.min(...lineTimes),
      blackoutAt: got.length === N ? got[N - 1] : Infinity,
      majorityAt: got.length >= majority ? got[majority - 1] : Infinity,
      lastAt: got.length ? got[got.length - 1] : Infinity,
    };
  });
  const firstBy = key => {
    let best = null;
    for (const e of stats) if (e[key] < Infinity && (!best || e[key] < best[key])) best = e;
    return best ? { id: best.id, at: best[key] } : null;
  };
  let winner = null;
  const goal = s.mode === 'lockout' ? 'majority' : s.win;
  if (goal === 'line') winner = firstBy('lineAt');
  else if (goal === 'blackout') winner = firstBy('blackoutAt');
  else if (goal === 'majority') winner = firstBy('majorityAt');
  if (winner) winner.reason = goal;
  const ended = endAt != null;
  if (!winner && ended && s.mode !== 'coop') {
    // Zeit abgelaufen → meiste Felder, bei Gleichstand wer früher fertig war
    const ranked = stats.filter(e => e.count > 0).sort((a, b) => b.count - a.count || a.lastAt - b.lastAt);
    if (ranked.length) {
      const tie = ranked.length > 1 && ranked[1].count === ranked[0].count && ranked[1].lastAt === ranked[0].lastAt;
      winner = tie ? { id: null, reason: 'draw' } : { id: ranked[0].id, at: endAt, reason: 'time' };
    }
  }
  if (!winner && ended && s.mode === 'coop') winner = { id: null, reason: 'coopFail' };
  return { cells, entities: stats, winner, ended, endAt, majority };
}
