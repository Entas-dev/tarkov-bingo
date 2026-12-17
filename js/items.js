// Item-Finder: Loose Loot je Map (Daten: tarkov.dev, siehe tools/update_loot.py)
import { MAPS } from './tasks.js?v=4a0c4ad1';

const L = {
  de: { title: 'Item-Finder', back: 'Zum Bingo', intro: 'Items, die auf den gewählten Maps als Loose Loot (feste Spawn-Punkte) liegen können – als Ideen für „Finde …“-Aufgaben. Inhalte von Kisten/Containern sind nicht enthalten (gibt tarkov.dev nicht pro Map her).',
    maps: 'Maps', laby: 'Labyrinth', all: 'Alle', none: 'Keine', search: 'Suchen …', cat: 'Kategorie', anyCat: 'Alle Kategorien', minPrice: 'Mindestwert ₽', sort: 'Sortierung',
    sortValue: 'Wert ↓', sortSpots: 'Spots ↑ (selten zuerst)', sortName: 'Name', mode: 'Vorkommen', modeAny: 'auf mind. einer Map', modeAll: 'auf allen gewählten Maps',
    item: 'Item', value: 'Wert', spots: 'Spots je Map', noFlea: 'kein Flohmarkt', base: 'Basis', count: '{n} Items', selected: '{n} ausgewählt',
    copy: 'Liste kopieren', exportTasks: 'Als eigene Aufgaben (JSON)', clear: 'Auswahl leeren', find: 'Finde', copied: 'Kopiert!',
    source: 'Daten: tarkov.dev (json.tarkov.dev), Stand {d}. Spots = Anzahl möglicher Spawn-Punkte, nicht die Chance.', exportHelp: 'Die JSON-Datei kannst du in der Aufgabenliste unter „Import JSON“ laden.' },
  en: { title: 'Item finder', back: 'Back to bingo', intro: 'Items that can spawn as loose loot (fixed spawn points) on the selected maps – ideas for "Find …" tasks. Container contents are not included (tarkov.dev has no per-map data for them).',
    maps: 'Maps', laby: 'Labyrinth', all: 'All', none: 'None', search: 'Search …', cat: 'Category', anyCat: 'All categories', minPrice: 'Min. value ₽', sort: 'Sort',
    sortValue: 'Value ↓', sortSpots: 'Spots ↑ (rarest first)', sortName: 'Name', mode: 'Found', modeAny: 'on at least one map', modeAll: 'on all selected maps',
    item: 'Item', value: 'Value', spots: 'Spots per map', noFlea: 'no flea', base: 'base', count: '{n} items', selected: '{n} selected',
    copy: 'Copy list', exportTasks: 'As custom tasks (JSON)', clear: 'Clear selection', find: 'Find', copied: 'Copied!',
    source: 'Data: tarkov.dev (json.tarkov.dev), as of {d}. Spots = number of possible spawn points, not the chance.', exportHelp: 'Load the JSON file in the task list via "Import JSON".' },
  fr: { title: 'Recherche d\'objets', back: 'Retour au bingo', intro: 'Objets pouvant apparaître au sol (points fixes) sur les cartes choisies – idées pour des tâches « Trouve … ». Le contenu des conteneurs n\'est pas inclus.',
    maps: 'Cartes', laby: 'Labyrinthe', all: 'Toutes', none: 'Aucune', search: 'Rechercher …', cat: 'Catégorie', anyCat: 'Toutes catégories', minPrice: 'Valeur min. ₽', sort: 'Tri',
    sortValue: 'Valeur ↓', sortSpots: 'Spots ↑ (plus rares)', sortName: 'Nom', mode: 'Présence', modeAny: 'sur au moins une carte', modeAll: 'sur toutes les cartes choisies',
    item: 'Objet', value: 'Valeur', spots: 'Spots par carte', noFlea: 'pas de marché', base: 'base', count: '{n} objets', selected: '{n} sélectionnés',
    copy: 'Copier la liste', exportTasks: 'En tâches perso (JSON)', clear: 'Vider la sélection', find: 'Trouve', copied: 'Copié !',
    source: 'Données : tarkov.dev (json.tarkov.dev), au {d}. Spots = nombre de points d\'apparition possibles, pas la probabilité.', exportHelp: 'Charge le fichier JSON dans la liste des tâches via « Import JSON ».' },
};
const LS = { get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} } };
let lang = LS.get('tb_lang', null) || ((navigator.language || 'de').slice(0, 2) in L ? navigator.language.slice(0, 2) : 'en');
const t = (k, v) => (L[lang][k] ?? L.en[k] ?? k).replace(/\{(\w+)\}/g, (_, x) => v?.[x] ?? '');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => n ? Math.round(n).toLocaleString(lang) + ' ₽' : '–';
document.documentElement.dataset.theme = LS.get('tb_theme', 'dark');

const MAP_LIST = MAPS.concat([{ id: 'laby', name: 'The Labyrinth' }]);
const st = LS.get('tb_items_state', null) || { maps: MAP_LIST.map(m => m.id).filter(m => m !== 'laby'), q: '', cat: '', min: 0, sort: 'value', mode: 'any', sel: [] };
let D = null;
const save = () => LS.set('tb_items_state', st);

function header() {
  document.getElementById('hdr').innerHTML = `<div class="top-row"><div class="brand"><span>Tarkov Bingo · ${t('title')}</span></div>
    <div class="hdr-r"><a class="btn btn-s" href="./">${t('back')}</a>
    <select id="lang">${Object.keys(L).map(k => `<option value="${k}" ${k === lang ? 'selected' : ''}>${{ de: 'Deutsch', en: 'English', fr: 'Français' }[k]}</option>`).join('')}</select></div></div>`;
}
function rows() {
  const sel = st.maps.filter(m => D.maps[m]);
  const q = st.q.trim().toLowerCase();
  let list = Object.entries(D.items).map(([id, it]) => {
    const per = sel.map(m => [m, D.maps[m].items[id] || 0]).filter(x => x[1] > 0);
    return { id, it, per, total: per.reduce((a, x) => a + x[1], 0), val: it.p || it.b };
  }).filter(r => r.per.length && (st.mode === 'any' || r.per.length === sel.length));
  if (q) list = list.filter(r => (r.it.n + ' ' + r.it.s).toLowerCase().includes(q));
  if (st.cat) list = list.filter(r => r.it.c === st.cat);
  if (st.min > 0) list = list.filter(r => r.val >= st.min);
  if (st.sort === 'value') list.sort((a, b) => b.val - a.val);
  else if (st.sort === 'spots') list.sort((a, b) => a.total - b.total || b.val - a.val);
  else list.sort((a, b) => a.it.n.localeCompare(b.it.n));
  return list;
}
function render() {
  header();
  const cats = [...new Set(Object.values(D.items).map(i => i.c).filter(Boolean))].sort();
  const list = rows();
  const name = id => MAP_LIST.find(m => m.id === id)?.name || id;
  document.getElementById('app').innerHTML = `
    <div class="panel"><h2>${t('title')}</h2><p class="muted small" style="margin:6px 0 12px">${t('intro')}</p>
    <div class="if-filters">
      <div><div class="set-row" style="margin:0"><div class="lbl">${t('maps')}
        <button class="btn btn-s" data-a="all">${t('all')}</button><button class="btn btn-s" data-a="none">${t('none')}</button></div>
        <div class="chips">${MAP_LIST.map(m => `<button class="chip ${st.maps.includes(m.id) ? 'on' : ''}" data-map="${m.id}">${esc(m.name)}</button>`).join('')}</div></div></div>
      <div class="if-row">
        <input type="text" id="q" placeholder="${t('search')}" value="${esc(st.q)}" style="flex:1;min-width:180px">
        <select id="cat"><option value="">${t('anyCat')}</option>${cats.map(c => `<option ${c === st.cat ? 'selected' : ''}>${esc(c)}</option>`).join('')}</select>
        <label class="small muted">${t('minPrice')} <input type="number" id="min" min="0" step="10000" value="${st.min || ''}" style="width:120px"></label>
        <select id="sort">${['value', 'spots', 'name'].map(s => `<option value="${s}" ${s === st.sort ? 'selected' : ''}>${t('sort' + s[0].toUpperCase() + s.slice(1))}</option>`).join('')}</select>
        <select id="mode"><option value="any" ${st.mode === 'any' ? 'selected' : ''}>${t('modeAny')}</option><option value="all" ${st.mode === 'all' ? 'selected' : ''}>${t('modeAll')}</option></select>
      </div>
    </div></div>
    <div class="panel"><div class="panel-h"><h3>${t('count', { n: list.length })}</h3></div>
    <table class="tl if-table"><thead><tr><th></th><th></th><th>${t('item')}</th><th>${t('cat')}</th><th class="num">${t('value')}</th><th>${t('spots')}</th></tr></thead><tbody>
    ${list.map(r => `<tr class="${st.sel.includes(r.id) ? 'sel' : ''}"><td><input type="checkbox" data-sel="${r.id}" ${st.sel.includes(r.id) ? 'checked' : ''} aria-label="${esc(r.it.n)}"></td>
      <td>${r.it.ic ? `<img src="${esc(r.it.ic)}" alt="" loading="lazy">` : ''}</td>
      <td><a href="${esc(r.it.l)}" target="_blank" rel="noopener">${esc(r.it.n)}</a><div class="small muted">${esc(r.it.s)}</div></td>
      <td class="small">${esc(r.it.c)}</td>
      <td class="num">${r.it.p ? fmt(r.it.p) : `<span class="muted small">${r.it.nf ? t('noFlea') + ' · ' : ''}${t('base')}</span> ${fmt(r.it.b)}`}</td>
      <td class="spots">${r.per.sort((a, b) => b[1] - a[1]).map(([m, n]) => `${esc(name(m))} <b>${n}</b>`).join(' · ')}</td></tr>`).join('')}
    </tbody></table><div class="src">${t('source', { d: D.generated || '' })}</div></div>`;
  document.getElementById('bar').innerHTML = `<b>${t('selected', { n: st.sel.length })}</b>
    <button class="btn btn-s" data-a="copy" ${st.sel.length ? '' : 'disabled'}>${t('copy')}</button>
    <button class="btn btn-s btn-p" data-a="export" ${st.sel.length ? '' : 'disabled'}>${t('exportTasks')}</button>
    <button class="btn btn-s" data-a="clear" ${st.sel.length ? '' : 'disabled'}>${t('clear')}</button>
    <span class="small muted">${t('exportHelp')}</span>`;
}
function toast(msg) { const el = document.createElement('div'); el.className = 'toast'; el.textContent = msg; document.body.appendChild(el); setTimeout(() => el.remove(), 2000); }
document.addEventListener('click', async e => {
  const m = e.target.closest('[data-map]');
  if (m) { const id = m.dataset.map; st.maps = st.maps.includes(id) ? st.maps.filter(x => x !== id) : st.maps.concat(id); save(); render(); return; }
  const a = e.target.closest('[data-a]'); if (!a) return;
  const names = () => st.sel.map(id => D.items[id]?.n).filter(Boolean);
  if (a.dataset.a === 'all') st.maps = MAP_LIST.map(x => x.id);
  if (a.dataset.a === 'none') st.maps = [];
  if (a.dataset.a === 'clear') st.sel = [];
  if (a.dataset.a === 'copy') { try { await navigator.clipboard.writeText(names().join('\n')); toast(t('copied')); } catch (err) { prompt('', names().join('\n')); } return; }
  if (a.dataset.a === 'export') {
    const json = JSON.stringify(names().map(n => ({ text: `${t('find')}: ${n}` })), null, 2);
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const l = document.createElement('a'); l.href = url; l.download = 'tarkov-bingo-find-tasks.json'; l.click(); setTimeout(() => URL.revokeObjectURL(url), 1000); return;
  }
  save(); render();
});
document.addEventListener('change', e => {
  const el = e.target;
  if (el.dataset.sel) { const id = el.dataset.sel; st.sel = el.checked ? st.sel.concat(id) : st.sel.filter(x => x !== id); save(); render(); return; }
  if (el.id === 'lang') { lang = el.value; LS.set('tb_lang', lang); document.documentElement.lang = lang; render(); return; }
  if (el.id === 'cat') st.cat = el.value;
  if (el.id === 'sort') st.sort = el.value;
  if (el.id === 'mode') st.mode = el.value;
  if (el.id === 'min') st.min = Math.max(0, +el.value || 0);
  save(); render();
});
let qT;
document.addEventListener('input', e => {
  if (e.target.id !== 'q') return;
  st.q = e.target.value; clearTimeout(qT);
  qT = setTimeout(() => { save(); render(); const q = document.getElementById('q'); q.focus(); q.setSelectionRange(q.value.length, q.value.length); }, 200);
});
(async () => {
  document.documentElement.lang = lang;
  D = await fetch('data/map-loot.json' + new URL(import.meta.url).search).then(r => r.json());
  render();
})();
