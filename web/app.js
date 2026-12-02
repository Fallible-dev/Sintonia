/* Cabina: interfaz (biblioteca, cola, reproductor y cabina de dos platos). */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = s => { s = Math.max(0, Math.round(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const nf = n => n.toLocaleString('es');
const api = url => fetch(url).then(r => r.json());
const post = (url, body) => fetch(url, { method: 'POST', body: JSON.stringify(body || {}) }).then(r => r.json());
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

/* ------------------------------------------------------------ iconos */
const ICONS = {
  play: '<path d="M7 4l13 8-13 8z" fill="currentColor" stroke="none"/>',
  pause: '<path d="M7 4h3.5v16H7zM13.5 4H17v16h-3.5z" fill="currentColor" stroke="none"/>',
  next: '<path d="M5 4l10 8-10 8z" fill="currentColor" stroke="none"/><path d="M19 5v14"/>',
  prev: '<path d="M19 20L9 12l10-8z" fill="currentColor" stroke="none"/><path d="M5 19V5"/>',
  shuffle: '<path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/>',
  repeat: '<path d="M17 1l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 23l-4-4 4-4M21 13v2a4 4 0 0 1-4 4H3"/>',
  heart: '<path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78L12 21.23l8.84-8.84a5.5 5.5 0 0 0 0-7.78z"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  volume: '<path d="M11 5L6 9H2v6h4l5 4zM15.5 8.5a5 5 0 0 1 0 7M19 5a10 10 0 0 1 0 14"/>',
  mute: '<path d="M11 5L6 9H2v6h4l5 4zM23 9l-6 6M17 9l6 6"/>',
  sliders: '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>',
  music: '<path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/>',
  disc: '<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="3"/>',
  user: '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  hash: '<path d="M4 9h16M4 15h16M10 3L8 21M16 3l-2 18"/>',
  clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  more: '<circle cx="5" cy="12" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><circle cx="19" cy="12" r="1.6" fill="currentColor"/>',
  x: '<path d="M18 6L6 18M6 6l12 12"/>',
  refresh: '<path d="M23 4v6h-6M1 20v-6h6M3.5 9a9 9 0 0 1 14.9-3.4L23 10M1 14l4.6 4.4A9 9 0 0 0 20.5 15"/>',
  star: '<path d="M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8-6.2-3.2-6.2 3.2L7 14.2 2 9.3l6.9-1z"/>',
  spark: '<path d="M12 2v4M12 18v4M4.9 4.9l2.9 2.9M16.2 16.2l2.9 2.9M2 12h4M18 12h4M4.9 19.1l2.9-2.9M16.2 7.8l2.9-2.9"/>',
  wave: '<path d="M2 12h1M6 8v8M10 4v16M14 7v10M18 10v4M22 12h0"/>',
  headphones: '<path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  bars: '<path d="M4 20V11M9 20V4M14 20v-7M19 20V8"/>',
  decks: '<circle cx="7" cy="9" r="4.2"/><circle cx="17" cy="9" r="4.2"/><path d="M4 19h16M11 17v4"/>',
  queueNext: '<path d="M3 6h12M3 12h8M3 18h8"/><path d="M15 12l6 4-6 4z" fill="currentColor" stroke="none"/>',
};
const icon = n => `<svg class="i" viewBox="0 0 24 24">${ICONS[n] || ''}</svg>`;
$$('i[data-i]').forEach(e => { e.outerHTML = icon(e.dataset.i); });

/* ------------------------------------------------------------ estado */
const FIELDS = ['id', 'title', 'artist', 'album', 'genre', 'gsrc', 'year', 'dur', 'bpm', 'conf', 'key', 'energy',
  'start', 'intro', 'outro', 'end', 'fb', 'status', 'liked', 'plays', 'added', 'trackno', 'lastPlayed', 'albumartist', 'family', 'loud'];
const S = Object.assign({ mode: 'player', vol: 0.9, muted: false, auto: false, vibe: 0, shuffle: false, repeat: 'off',
  fade: 0, strict: 1, scope: 'context', mixLen: 64, bassSwap: 'end', sideW: 0, queueW: 0, normalize: true, autoSync: true, autoBass: true, queueOpen: true, last: null, queue: [] },
  (() => { try { return JSON.parse(localStorage.getItem('cabina') || '{}'); } catch (e) { return {}; } })());
const save = () => { try { localStorage.setItem('cabina', JSON.stringify(S)); } catch (e) { /* sin almacenamiento */ } };

const ROWH = () => (S.mode === 'dj' ? 44 : 52);
const T = new Map();
let all = [], rev = 0, families = [], albums = new Map(), artists = new Map(), lists = [];
let view = { type: 'songs' }, viewIds = null, viewInfo = { title: 'Canciones' }, sort = { col: null, dir: 1 }, shown = [];
let sel = new Set(), lastSel = null;
let queue = S.queue || [], ctx = null, autoNext = null, hist = [];
let mixMap = new Map(), mixFor = null;
const app = $('#app');

function toTrack(a) {
  const t = T.get(a[0]) || {};
  FIELDS.forEach((f, i) => { t[f] = a[i]; });
  t.search = `${t.title} ${t.artist} ${t.album} ${t.genre}`.toLowerCase();
  t.akey = t.album ? (t.album + '\u0001' + (t.albumartist || t.artist)).toLowerCase() : '';
  return t;
}
function rebuildIndex() {
  albums = new Map(); artists = new Map();
  for (const t of all) {
    if (t.akey) {
      let a = albums.get(t.akey);
      if (!a) albums.set(t.akey, a = { key: t.akey, name: t.album, artist: t.albumartist || t.artist, ids: [], cover: t.id, year: t.year });
      a.ids.push(t.id);
    }
    if (t.artist) {
      let a = artists.get(t.artist);
      if (!a) artists.set(t.artist, a = { name: t.artist, n: 0, cover: t.id });
      a.n++;
    }
  }
}
const toast = (() => { let h; return msg => { const e = $('#toast'); e.textContent = msg; e.hidden = false; clearTimeout(h); h = setTimeout(() => { e.hidden = true; }, 1800); }; })();

/* ------------------------------------------------------------ compatibilidad (textos) */
function keyParts(k) { const m = /^(\d+)([AB])$/.exec(k || ''); return m ? [+m[1], m[2]] : null; }
function keyScore(a, b) {
  const x = keyParts(a), y = keyParts(b);
  if (!x || !y) return 0.1;
  const d = (y[0] - x[0] + 12) % 12, same = x[1] === y[1];
  if (same && d === 0) return 1;
  if (same && (d === 1 || d === 11)) return 0.9;
  if (!same && d === 0) return 0.85;
  if (same && (d === 2 || d === 7)) return 0.5;
  return 0.1;
}
function tempoRatio(a, b) { let r = b.bpm / a.bpm; while (r > 1.42) r /= 2; while (r < 0.71) r *= 2; return r; }
function why(a, b) {
  if (!a || !b || a.status !== 1 || b.status !== 1) return b && b.status === 0 ? 'analizando…' : '';
  const pct = (tempoRatio(a, b) - 1) * 100, ks = keyScore(a.key, b.key);
  const k = ks >= 1 ? 'misma tonalidad' : ks >= 0.85 ? 'tonalidad afín' : ks >= 0.5 ? 'sube de tono' : 'otra tonalidad';
  return `${pct >= 0 ? '+' : ''}${pct.toFixed(1)} % BPM · ${a.key}→${b.key} ${k}`;
}
function keyColor(k) { const p = keyParts(k); return p ? `hsl(${(p[0] - 1) * 30} 70% ${p[1] === 'A' ? 62 : 74}%)` : 'transparent'; }
const famColor = f => `hsl(${(f * 47 + 12) % 360} 62% 62%)`;
const thumb = (id, cls = 'th') => `<span class="${cls}">${icon('music')}<img loading="lazy" src="/api/cover/${id}?s=96" onerror="this.remove()" alt=""></span>`;

/* ------------------------------------------------------------ vistas */
const NAMES = { songs: 'Canciones', albums: 'Álbumes', artists: 'Artistas', styles: 'Estilos', lists: 'Listas', mix: 'Afines a lo que suena',
  liked: 'Me gusta', recent: 'Añadidas hace poco', history: 'Historial', top: 'Más escuchadas' };
const isGrid = () => ['albums', 'artists', 'styles', 'lists'].includes(view.type);
const byAlbum = (a, b) => a.album.localeCompare(b.album) || a.trackno - b.trackno || a.title.localeCompare(b.title);

function baseTracks() {
  const v = view, cur = Engine.cur;
  let list = all, native = true, info = { title: NAMES[v.type] || '', kind: '' };
  switch (v.type) {
    case 'songs': native = false; break;
    case 'liked': list = all.filter(t => t.liked); native = false; break;
    case 'recent': list = [...all].sort((a, b) => b.added - a.added).slice(0, 300); break;
    case 'history': list = all.filter(t => t.lastPlayed > 0).sort((a, b) => b.lastPlayed - a.lastPlayed).slice(0, 300); break;
    case 'top': list = all.filter(t => t.plays > 0).sort((a, b) => b.plays - a.plays).slice(0, 300); break;
    case 'mix':
      list = cur ? all.filter(t => (mixMap.get(t.id) || 0) >= 35).sort((a, b) => mixMap.get(b.id) - mixMap.get(a.id)).slice(0, 300) : [];
      info.sub = cur ? `Lo que mejor mezcla con «${cur.title}»` : 'Pon una canción y aquí verás con qué mezclarla';
      break;
    case 'list': list = (viewIds || []).map(id => T.get(id)).filter(Boolean); info = { title: v.name, kind: 'Lista' }; break;
    case 'album': {
      const a = albums.get(v.key);
      list = a ? a.ids.map(id => T.get(id)).filter(Boolean).sort(byAlbum) : [];
      info = { title: a ? a.name : 'Álbum', kind: 'Álbum', cover: a && a.cover, artist: a && a.artist, year: a && a.year };
      break;
    }
    case 'artist': list = all.filter(t => t.artist === v.key).sort(byAlbum); info = { title: v.key, kind: 'Artista' }; break;
    case 'style': list = all.filter(t => t.family === v.key); native = false; info = { title: families[v.key] || 'Estilo', kind: 'Estilo' }; break;
  }
  return { list, native, info };
}

function refresh() {
  $$('#nav button[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === view.type
    || (b.dataset.view === 'albums' && view.type === 'album') || (b.dataset.view === 'artists' && view.type === 'artist') || (b.dataset.view === 'styles' && view.type === 'style') || (b.dataset.view === 'lists' && view.type === 'list')));
  $$('.list').forEach(b => b.classList.toggle('on', view.type === 'list' && b.dataset.id === view.id));
  const grid = isGrid();
  $('#thead').hidden = $('#tbody').hidden = grid;
  $('#grid').hidden = !grid;
  ['#fStyle', '.range', '#fKey', '#fCompatWrap'].forEach(s => { $(s).style.display = grid ? 'none' : ''; });
  if (grid) return renderGrid();
  const cur = Engine.cur;
  const words = $('#search').value.trim().toLowerCase().split(/\s+/).filter(Boolean);
  const fs = $('#fStyle').value, k = $('#fKey').value, lo = +$('#fBpmMin').value || 0, hi = +$('#fBpmMax').value || 1e9;
  const compat = $('#fCompat').checked && cur, dj = S.mode === 'dj';
  $('#clearFilters').hidden = !(words.length || fs || k || lo || hi < 1e9 || $('#fCompat').checked);
  const { list, native, info } = baseTracks();
  viewInfo = info;
  shown = list.filter(t => {
    if (fs !== '' && t.family !== +fs) return false;
    if (k && t.key !== k) return false;
    if ((lo || hi < 1e9) && !(t.bpm >= lo && t.bpm <= hi)) return false;
    for (const w of words) if (!t.search.includes(w)) return false;
    if (compat) {
      if (!((mixMap.get(t.id) || 0) >= (dj ? 45 : 50))) return false;
      if (dj && (cur.status !== 1 || t.status !== 1 || Math.abs(tempoRatio(cur, t) - 1) > 0.06 || keyScore(cur.key, t.key) < 0.85)) return false;
    }
    return true;
  });
  let c = sort.col;
  if (!c && !native) c = 'artist';
  if (c) {
    const d = sort.col ? sort.dir : 1;
    const val = c === 'artist' ? t => `${t.artist || '~~~'}\u0000${t.album}\u0000${String(t.trackno).padStart(6, '0')}${t.title}`.toLowerCase()
      : c === 'match' ? t => mixMap.get(t.id) : t => (typeof t[c] === 'string' ? t[c].toLowerCase() : t[c]);
    shown = shown.map(t => [val(t), t]).sort((a, b) => {
      const x = a[0], y = b[0], ex = x == null || x === '', ey = y == null || y === '';
      if (ex || ey) return ex === ey ? 0 : ex ? 1 : -1;       // vacíos al final
      return (x < y ? -1 : x > y ? 1 : 0) * d;
    }).map(p => p[1]);
  }
  $('#spacer').style.height = shown.length * ROWH() + 'px';
  const none = !shown.length;
  $('#empty').hidden = !none;
  $('#tbody').hidden = none;
  if (none) $('#empty').innerHTML = all.length ? (view.type === 'mix' && !cur ? 'Pon una canción y aquí aparecerá lo que mejor mezcla con ella.' : 'No hay canciones que coincidan.') : 'Leyendo tu biblioteca…';
  renderViewHead();
  renderHead();
  renderRows();
}

function renderViewHead() {
  const i = viewInfo, n = shown.length, total = shown.reduce((s, t) => s + (t.dur || 0), 0);
  const drill = ['album', 'artist', 'style', 'list'].includes(view.type);
  let sub = i.sub || `${nf(n)} ${n === 1 ? 'canción' : 'canciones'}${n ? ' · ' + fmt(total) : ''}`;
  if (view.type === 'album' && i.artist) sub = `<span class="link" data-go="artist" data-key="${esc(i.artist)}">${esc(i.artist)}</span>${i.year ? ' · ' + esc(i.year) : ''} · ${sub}`;
  let acts = `<button class="btn primary" data-vh="play">${icon('play')}Reproducir</button><button class="btn" data-vh="shuffle">${icon('shuffle')}Aleatorio</button>`;
  if (view.type === 'list' && view.id[0] === 'u') acts += `<button class="btn" data-vh="rename">Renombrar</button><button class="btn" data-vh="delete">Borrar lista</button>`;
  $('#viewHead').innerHTML = (drill ? `<button class="ic" data-vh="back" title="Volver">${icon('back')}</button>` : '')
    + (i.cover ? `<div class="vh-cover" style="background-image:url(/api/cover/${i.cover}?s=400)"></div>` : '')
    + `<div class="vh-text">${i.kind ? `<div class="vh-kind">${i.kind}</div>` : ''}<h1 title="${esc(i.title)}">${esc(i.title)}</h1><div class="vh-sub">${sub}</div></div>`
    + (n ? `<div class="vh-acts">${acts}</div>` : '');
}
$('#viewHead').onclick = async e => {
  const go = e.target.closest('[data-go]');
  if (go) return setView({ type: go.dataset.go, key: go.dataset.key });
  const a = e.target.closest('[data-vh]');
  if (!a) return;
  const v = a.dataset.vh;
  if (v === 'play' && shown.length) { setShuffle(false); playFrom(shown[0]); }
  else if (v === 'shuffle' && shown.length) { setShuffle(true); playFrom(shown[Math.floor(Math.random() * shown.length)]); }
  else if (v === 'back') setView({ type: { album: 'albums', artist: 'artists', style: 'styles', list: 'lists' }[view.type] });
  else if (v === 'rename') { const n = prompt('Nuevo nombre', view.name); if (n && n.trim()) { await post(`/api/playlist/${view.id}/rename`, { name: n }); view.name = n.trim(); await loadLists(); refresh(); } }
  else if (v === 'delete' && confirm(`¿Borrar la lista «${view.name}»? Las canciones no se tocan.`)) { await post(`/api/playlist/${view.id}/delete`); await loadLists(); setView({ type: 'lists' }); }
  else if (v === 'newlist') { const n = prompt('Nombre de la nueva lista'); if (n && n.trim()) { await post('/api/playlists', { name: n }); await loadLists(); refresh(); } }
};

const HEAD = [['', '#'], ['title', 'Título'], ['album', 'Álbum', 'c-album'], ['genre', 'Género', 'c-genre'], ['bpm', 'BPM', 'num'], ['key', 'Tono'],
  ['energy', 'Energía', 'c-energy'], ['match', 'Mezcla', 'c-mix'], ['liked', ''], ['dur', 'Dur.', 'num'], ['', '']];
function renderHead() {
  $('#thead').innerHTML = '<div class="tr">' + HEAD.map(([c, n, cls]) =>
    `<span data-col="${c}" class="${cls || ''} ${sort.col === c && c ? 'sorted' : ''}">${n}${sort.col === c && c ? (sort.dir > 0 ? ' ▴' : ' ▾') : ''}</span>`).join('') + '</div>';
}
$('#thead').onclick = e => {
  const c = e.target.dataset.col;
  if (!c) return;
  if (sort.col === c) sort = sort.dir === (['match', 'energy', 'liked'].includes(c) ? -1 : 1) ? { col: c, dir: -sort.dir } : { col: null, dir: 1 };
  else sort = { col: c, dir: ['match', 'energy', 'liked'].includes(c) ? -1 : 1 };
  refresh();
};

function rowHtml(t, i, cur) {
  const an = t.status === 1, m = mixMap.get(t.id), isCur = cur && cur.id === t.id;
  const energy = an ? '<span class="energy">' + Array.from({ length: 10 }, (_, j) => `<i class="${j < t.energy ? 'on' : ''}" style="height:${4 + j}px"></i>`).join('') + '</span>' : '';
  const match = m == null || !cur || isCur ? '' : `<div class="match" title="${esc(why(cur, t))}"><div class="mb"><i style="width:${m}%;background:hsl(${Math.round(m * 1.3)} 65% 52%)"></i></div>${m}</div>`;
  return `<div class="tr ${isCur ? 'playing' : ''} ${sel.has(t.id) ? 'sel' : ''}" data-id="${t.id}" data-i="${i}" draggable="true">
    <span class="ix" data-act="play">${isCur ? '<span class="eqz"><i></i><i></i><i></i></span>' : `<b>${i + 1}</b>`}${icon('play')}</span>
    <span class="tt">${thumb(t.id)}<span class="tx"><span class="t1" title="${esc(t.title)}">${esc(t.title)}</span><span class="t2"><span class="link" data-go="artist" data-key="${esc(t.artist)}">${esc(t.artist)}</span></span></span></span>
    <span class="dimc c-album">${t.akey ? `<span class="link" data-go="album" data-key="${esc(t.akey)}">${esc(t.album)}</span>` : ''}</span>
    <span class="dimc c-genre ${t.gsrc === 'est' ? 'est' : ''}" title="${esc((t.family >= 0 ? families[t.family] : '') + (t.gsrc === 'est' ? ' · género estimado por parecido sonoro' : ''))}">${esc(t.genre || (t.family >= 0 ? families[t.family] : ''))}</span>
    <span class="num ${an ? '' : 'pending'}">${an ? (Math.round(t.bpm * 10) / 10) : t.status === 2 ? '–' : '···'}</span>
    <span>${an ? `<span class="keychip" style="background:${keyColor(t.key)}">${t.key}</span>` : ''}</span>
    <span class="c-energy">${energy}</span>
    <span class="c-mix">${match}</span>
    <button class="heart ${t.liked ? 'on' : ''}" data-act="like" title="Me gusta">${icon('heart')}</button>
    <span class="num dimc">${fmt(t.dur)}</span>
    <span class="acts"><button class="ld" data-act="deck0" title="Cargar en el plato A">A</button><button class="ld" data-act="deck1" title="Cargar en el plato B">B</button><button data-act="next" title="Reproducir a continuación">${icon('queueNext')}</button><button data-act="add" title="Añadir a la cola">${icon('plus')}</button><button data-act="menu" title="Más">${icon('more')}</button></span>
  </div>`;
}
function renderRows() {
  if (isGrid()) return;
  const body = $('#tbody'), h = ROWH(), top = body.scrollTop, vh = body.clientHeight || 600;
  const a = Math.max(0, Math.floor(top / h) - 5), b = Math.min(shown.length, Math.ceil((top + vh) / h) + 5);
  const cur = Engine.cur;
  let html = '';
  for (let i = a; i < b; i++) html += rowHtml(shown[i], i, cur);
  const rows = $('#rows');
  rows.style.top = a * h + 'px';
  rows.innerHTML = html;
  rows.classList.toggle('paused', Engine.paused);
}
$('#tbody').addEventListener('scroll', () => requestAnimationFrame(renderRows));
window.addEventListener('resize', () => { renderRows(); waveImgs.clear(); });

function renderGrid() {
  const words = $('#search').value.trim().toLowerCase();
  $('#clearFilters').hidden = !words;
  let html = '', n = 0;
  if (view.type === 'albums') {
    const list = [...albums.values()].filter(a => a.ids.length > 1 || words).filter(a => !words || (a.name + ' ' + a.artist).toLowerCase().includes(words)).sort((a, b) => a.name.localeCompare(b.name));
    n = list.length;
    html = list.map(a => `<div class="card" data-go="album" data-key="${esc(a.key)}"><div class="cv">${icon('disc')}<img loading="lazy" src="/api/cover/${a.cover}?s=400" onerror="this.remove()" alt=""></div><b title="${esc(a.name)}">${esc(a.name)}</b><small>${esc(a.artist)} · ${a.ids.length}</small></div>`).join('');
  } else if (view.type === 'artists') {
    const list = [...artists.values()].filter(a => !words || a.name.toLowerCase().includes(words)).sort((a, b) => a.name.localeCompare(b.name));
    n = list.length;
    html = list.map(a => `<div class="card round" data-go="artist" data-key="${esc(a.name)}"><div class="cv">${icon('user')}<img loading="lazy" src="/api/cover/${a.cover}?s=400" onerror="this.remove()" alt=""></div><b title="${esc(a.name)}">${esc(a.name)}</b><small>${a.n} ${a.n === 1 ? 'canción' : 'canciones'}</small></div>`).join('');
  } else if (view.type === 'lists') {
    const list = lists.filter(l => !words || l.name.toLowerCase().includes(words));
    n = list.length;
    html = list.map(l => `<div class="card" data-go="list" data-key="${l.id}"><div class="cv ${l.covers.length === 4 ? 'mosaic' : ''}">${icon('list')}${(l.covers.length === 4 ? l.covers : l.covers.slice(0, 1)).map(c => `<img loading="lazy" src="/api/cover/${c}?s=400" onerror="this.remove()" alt="">`).join('')}</div><b title="${esc(l.name)}">${esc(l.name)}</b><small>${nf(l.count)} ${l.count === 1 ? 'canción' : 'canciones'}${l.kind === 'user' ? '<span class="tag">tuya</span>' : ''}</small></div>`).join('');
  } else {
    const counts = families.map(() => 0);
    all.forEach(t => { if (t.family >= 0) counts[t.family]++; });
    const list = families.map((name, f) => ({ name, f, n: counts[f] })).filter(x => x.n && (!words || x.name.toLowerCase().includes(words))).sort((a, b) => b.n - a.n);
    n = list.length;
    html = list.map(x => `<div class="card style" data-go="style" data-key="${x.f}"><div class="cv" style="background:linear-gradient(135deg, ${famColor(x.f)}, hsl(${(x.f * 47 + 60) % 360} 55% 38%))">${esc(x.name.split(/[ ,]/)[0])}</div><b>${esc(x.name)}</b><small>${nf(x.n)} canciones</small></div>`).join('');
  }
  viewInfo = { title: NAMES[view.type], kind: '' };
  $('#viewHead').innerHTML = `<div class="vh-text"><h1>${NAMES[view.type]}</h1><div class="vh-sub">${nf(n)}${view.type === 'styles' ? ' estilos; las canciones sin género se clasifican por cómo suenan' : view.type === 'albums' && !words ? ' álbumes con dos o más canciones; busca para ver también los sencillos' : view.type === 'lists' ? ' listas' : ''}</div></div>`
    + (view.type === 'lists' ? `<div class="vh-acts"><button class="btn" data-vh="newlist">${icon('plus')}Nueva lista</button></div>` : '');
  $('#empty').hidden = true;
  $('#grid').innerHTML = html || '<div class="q-hint">Nada que mostrar.</div>';
}
$('#grid').onclick = e => {
  const c = e.target.closest('[data-go]');
  if (!c) return;
  if (c.dataset.go === 'list') return setView({ type: 'list', id: c.dataset.key, name: (lists.find(l => l.id === c.dataset.key) || {}).name || 'Lista' });
  setView({ type: c.dataset.go, key: c.dataset.go === 'style' ? +c.dataset.key : c.dataset.key });
};

async function setView(v) {
  view = v;
  viewIds = null;
  sort = { col: null, dir: 1 };
  sel.clear();
  if (v.type === 'list') viewIds = (await api('/api/playlist/' + v.id)).ids;
  if (['albums', 'artists', 'styles', 'lists', 'album', 'artist', 'style', 'list'].includes(v.type)) $('#search').value = '';
  $('#tbody').scrollTop = 0;
  $('#grid').scrollTop = 0;
  refresh();
}
$('#nav').onclick = e => { const b = e.target.closest('[data-view]'); if (b) setView({ type: b.dataset.view }); };

/* ------------------------------------------------------------ filas: clics, selección, menú, arrastre */
let linkTimer;
const rowTrack = e => { const r = e.target.closest('.tr[data-id]'); return r ? T.get(+r.dataset.id) : null; };
const targetIds = t => (sel.has(t.id) && sel.size > 1 ? shown.filter(x => sel.has(x.id)).map(x => x.id) : [t.id]);
$('#rows').addEventListener('click', e => {
  const t = rowTrack(e);
  if (!t) return;
  const go = e.target.closest('[data-go]');
  if (go && go.dataset.key) {            // espera un instante: si es un doble clic, se reproduce en vez de navegar
    clearTimeout(linkTimer);
    linkTimer = setTimeout(() => setView({ type: go.dataset.go, key: go.dataset.key }), 260);
    return;
  }
  const a = e.target.closest('[data-act]');
  if (a) { if (a.dataset.act === 'menu') return openMenu(t, e.clientX, e.clientY); return doAction(a.dataset.act, t); }
  const i = +e.target.closest('.tr').dataset.i;
  if (e.shiftKey && lastSel != null) { sel = new Set(shown.slice(Math.min(i, lastSel), Math.max(i, lastSel) + 1).map(x => x.id)); }
  else if (e.ctrlKey || e.metaKey) { sel.has(t.id) ? sel.delete(t.id) : sel.add(t.id); lastSel = i; }
  else { sel = new Set([t.id]); lastSel = i; }
  renderRows();
});
$('#rows').addEventListener('dblclick', e => { clearTimeout(linkTimer); const t = rowTrack(e); if (t && !e.target.closest('[data-act]')) doAction('play', t); });
$('#rows').addEventListener('contextmenu', e => {
  const t = rowTrack(e);
  if (!t) return;
  e.preventDefault();
  if (!sel.has(t.id)) { sel = new Set([t.id]); lastSel = +e.target.closest('.tr').dataset.i; renderRows(); }
  openMenu(t, e.clientX, e.clientY);
});
$('#rows').addEventListener('dragstart', e => {
  const t = rowTrack(e);
  if (t) { e.dataTransfer.setData('text/cabina', JSON.stringify(targetIds(t))); e.dataTransfer.effectAllowed = 'copy'; }
});

function openMenu(t, x, y) {
  const ids = targetIds(t), many = ids.length > 1, user = lists.filter(l => l.kind === 'user');
  let h = many ? `<div class="mt">${ids.length} canciones</div>` : '';
  if (!many) h += `<button data-act="play">${icon('play')}Reproducir</button>`;
  h += `<button data-act="next">${icon('queueNext')}Reproducir a continuación</button><button data-act="add">${icon('plus')}Añadir a la cola</button>`;
  if (!many) h += `<button data-act="radio">${icon('wave')}Auto DJ desde aquí</button><button data-act="deck0">${icon('disc')}Cargar en el plato A</button><button data-act="deck1">${icon('disc')}Cargar en el plato B</button>`;
  h += `<hr><button data-act="like">${icon('heart')}${t.liked && !many ? 'Quitar de Me gusta' : 'Me gusta'}</button>`;
  if (!many && t.akey) h += `<button data-act="goAlbum">${icon('disc')}Ir al álbum</button>`;
  if (!many && t.artist) h += `<button data-act="goArtist">${icon('user')}Ir al artista</button>`;
  h += `<button data-act="genre">${icon('hash')}Cambiar género…</button><hr><div class="mt">Añadir a lista</div>`;
  h += user.map(l => `<button data-act="list:${l.id}">${esc(l.name)}</button>`).join('') + `<button data-act="newlist">${icon('plus')}Nueva lista…</button>`;
  if (view.type === 'list' && view.id[0] === 'u') h += `<hr><button data-act="unlist">${icon('x')}Quitar de esta lista</button>`;
  const m = $('#menu');
  m.innerHTML = h;
  m.hidden = false;
  m.style.left = Math.max(8, Math.min(x, innerWidth - m.offsetWidth - 8)) + 'px';
  m.style.top = Math.max(8, Math.min(y, innerHeight - m.offsetHeight - 8)) + 'px';
  m.onclick = ev => { const a = ev.target.closest('[data-act]'); if (a) { m.hidden = true; doAction(a.dataset.act, t); } };
}
document.addEventListener('mousedown', e => { if (!e.target.closest('#menu')) $('#menu').hidden = true; });

async function doAction(act, t) {
  const ids = targetIds(t);
  if (act === 'play') playFrom(t);
  else if (act === 'radio') { setAuto(true); playFrom(t); }
  else if (act === 'next' || act === 'add') {
    if (!Engine.cur && S.mode === 'player') return playFrom(t);
    queue = queue.filter(id => !ids.includes(id));
    if (act === 'next') queue.unshift(...ids); else queue.push(...ids);
    toast(ids.length > 1 ? `${ids.length} canciones en la cola` : act === 'next' ? 'Sonará a continuación' : 'Añadida a la cola');
    refreshNext();
  } else if (act === 'like') {
    const v = ids.length > 1 ? 1 : (t.liked ? 0 : 1);
    ids.forEach(id => { T.get(id).liked = v; post('/api/like', { id, liked: v }); });
    renderRows(); reflect();
  } else if (act === 'deck0' || act === 'deck1') {
    if (S.mode !== 'dj') setMode('dj');
    Engine.loadDeck(+act.slice(4), t);
    toast(`Cargada en el plato ${act === 'deck0' ? 'A' : 'B'}`);
  } else if (act === 'goAlbum') setView({ type: 'album', key: t.akey });
  else if (act === 'goArtist') setView({ type: 'artist', key: t.artist });
  else if (act === 'genre') {
    const g = prompt('Género (afecta a con qué se mezcla). Solo se guarda en Cabina, no en el archivo.', t.genre || '');
    if (g != null) { await post('/api/genre', { ids, genre: g }); await pull(); toast('Género actualizado'); }
  } else if (act === 'newlist') {
    const n = prompt('Nombre de la nueva lista');
    if (n && n.trim()) { const r = await post('/api/playlists', { name: n }); await post(`/api/playlist/${r.id}/add`, { ids }); loadLists(); toast('Lista creada'); }
  } else if (act.startsWith('list:')) { await post(`/api/playlist/${act.slice(5)}/add`, { ids }); toast('Añadida a la lista'); }
  else if (act === 'unlist') { await post(`/api/playlist/${view.id}/remove`, { ids }); setView(view); }
}

/* ------------------------------------------------------------ listas */
async function loadLists() { lists = await api('/api/playlists'); if (view.type === 'lists') refresh(); }
let filterTimer;
['#search', '#fStyle', '#fKey', '#fBpmMin', '#fBpmMax', '#fCompat'].forEach(s =>
  $(s).addEventListener('input', () => { clearTimeout(filterTimer); filterTimer = setTimeout(() => { $('#tbody').scrollTop = 0; refresh(); }, 130); }));
$('#clearFilters').onclick = () => { $('#search').value = $('#fStyle').value = $('#fKey').value = $('#fBpmMin').value = $('#fBpmMax').value = ''; $('#fCompat').checked = false; refresh(); };
function fillFilters() {
  const sel0 = $('#fStyle'), val = sel0.value, counts = families.map(() => 0);
  all.forEach(t => { if (t.family >= 0) counts[t.family]++; });
  sel0.innerHTML = '<option value="">Todos los estilos</option>' + families.map((n, f) => counts[f] ? `<option value="${f}">${esc(n)} (${nf(counts[f])})</option>` : '').join('');
  sel0.value = val;
  if ($('#fKey').options.length < 2) for (let i = 1; i <= 12; i++) for (const m of 'AB') $('#fKey').insertAdjacentHTML('beforeend', `<option>${i}${m}</option>`);
}

/* ------------------------------------------------------------ contexto, cola y Auto DJ */
function shuffled(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function orderCtx(curId) {
  if (!ctx) return;
  if (S.shuffle) { ctx.order = [curId, ...shuffled(ctx.ids.filter(i => i !== curId))]; ctx.pos = 0; }
  else { ctx.order = ctx.ids; ctx.pos = Math.max(0, ctx.ids.indexOf(curId)); }
}
function playFrom(t, list = shown, label = viewInfo.title) {
  const ids = list.map(x => x.id);
  ctx = { label, ids: ids.includes(t.id) ? ids : [t.id], restricted: ids.length < all.length * 0.9 };
  orderCtx(t.id);
  autoNext = null;
  queue = queue.filter(id => id !== t.id);
  if (S.mode === 'dj') return djLoad(t);
  Engine.play(t, 0);
}
function djLoad(t) {
  const a = Engine.deck(0), b = Engine.deck(1);
  if (a.paused && b.paused) { const i = Engine.cur ? Engine.act : 0; Engine.loadDeck(i, t); Engine.toggleDeck(i); return; }
  const i = !a.paused && !b.paused ? 1 - Engine.act : (a.paused ? 0 : 1);
  Engine.loadDeck(i, t);
  toast(`Cargada en el plato ${'AB'[i]}: pulsa ▶ para que entre sincronizada`);
}
function ctxNext() {
  if (!ctx || !ctx.order.length) return null;
  let i = ctx.pos + 1;
  if (i >= ctx.order.length) { if (S.repeat !== 'all') return null; i = 0; }
  return ctx.order[i];
}
async function pickAuto(cur) {
  if (cur.status !== 1) { if (cur.status === 0) post('/api/prioritize', { ids: [cur.id] }); return; }
  const body = { id: cur.id, exclude: hist.slice(-80), dir: S.vibe, n: 6, strict: S.strict };
  const pool = S.scope === 'context' && ctx && ctx.restricted && ctx.ids.length >= 12 ? ctx.ids : null;
  let s = await post('/api/next', pool ? { ...body, pool } : body);
  if (!s.length && pool) s = await post('/api/next', body);
  if (!s.length || Engine.cur !== cur) return;
  const w = s.map(x => Math.max(0.01, x.score - s[s.length - 1].score + 0.02) ** 2);   // algo de azar entre las mejores
  let r = Math.random() * w.reduce((a, b) => a + b, 0), i = 0;
  while (i < s.length - 1 && (r -= w[i]) > 0) i++;
  autoNext = { for: cur.id, id: s[i].id };
}
let refreshing = false, again = false;
async function refreshNext() {
  if (refreshing) { again = true; return; }
  refreshing = true;
  try {
    const cur = Engine.cur;
    let id = null;
    if (cur && !(S.mode === 'dj' && !S.auto)) {
      if (queue.length) id = queue[0];
      else if (S.auto) { if (!autoNext || autoNext.for !== cur.id) await pickAuto(cur); if (autoNext && autoNext.for === cur.id) id = autoNext.id; }
      else if (S.repeat !== 'one') id = ctxNext();
      const pend = [cur, T.get(id)].filter(t => t && t.status === 0).map(t => t.id);
      if (pend.length) post('/api/prioritize', { ids: pend });
    }
    if (!Engine.mixing && Engine.cur === cur) Engine.setNext(id != null ? T.get(id) || null : null);
  } finally { refreshing = false; }
  S.queue = queue; save();
  renderQueue();
  if (again) { again = false; refreshNext(); }
}

function qi(t, o = {}) {
  if (!t) return '';
  return `<div class="qi ${o.cls || ''}" ${o.attr || ''} data-id="${t.id}">${thumb(t.id)}<span class="t1" title="${esc(t.title)}">${esc(t.title)}</span>
    <span class="qx">${o.btn || ''}</span><span class="t2">${esc(t.artist)}</span>${o.why ? `<span class="qw">${esc(o.why)}</span>` : ''}</div>`;
}
function renderQueue() {
  const cur = Engine.cur, manual = S.mode === 'dj' && !S.auto;
  const sec = (t, x = '') => `<div class="q-sec"><span>${t}</span>${x}</div>`;
  let h = '';
  if (cur) h += sec('Sonando') + qi(cur, { cls: 'now' });
  if (queue.length) {
    h += sec('En cola', '<button data-q="clear">Vaciar</button>');
    h += queue.map((id, i) => qi(T.get(id), { cls: 'drag', attr: `draggable="true" data-qi="${i}"`, why: i === 0 && !manual ? why(cur, T.get(id)) : '', btn: `<button class="ghost" data-q="del" title="Quitar">${icon('x')}</button>` })).join('');
  }
  if (manual) h += sec('Cabina') + '<div class="q-hint">Con el Auto DJ apagado mandas tú: carga pistas en los platos con A y B. La cola queda a la espera.</div>';
  else if (S.auto) {
    h += sec('Auto DJ');
    const t = autoNext && cur && autoNext.for === cur.id ? T.get(autoNext.id) : null;
    if (t && !queue.length) h += qi(t, { cls: 'auto', why: why(cur, t), btn: `<button class="ghost" data-q="other" title="Otra sugerencia">${icon('refresh')}</button>` });
    h += `<div class="q-hint">${!cur ? 'Pon una canción y el Auto DJ seguirá desde ahí.' : t ? 'Después de esta seguirá eligiendo sobre la marcha, sin salirse del estilo.' : cur.status === 1 ? 'Buscando la mejor siguiente…' : 'Analizando la canción para poder mezclarla…'}</div>`;
  } else if (ctx && cur) {
    const up = [];
    for (let i = ctx.pos + 1; i < ctx.order.length && up.length < 30; i++) up.push(ctx.order[i]);
    if (up.length && S.repeat !== 'one') h += sec(`A continuación · ${esc(ctx.label || '')}`) + up.map(id => qi(T.get(id), { cls: 'ctx' })).join('');
    else h += `<div class="q-hint">${S.repeat === 'one' ? 'Repitiendo esta canción.' : 'No hay nada más después. Añade canciones a la cola o activa el Auto DJ.'}</div>`;
  } else if (!cur) h += '<div class="q-hint">Nada sonando. Doble clic en una canción para empezar.</div>';
  $('#queueBody').innerHTML = h;
}
const qb = $('#queueBody');
qb.onclick = e => {
  const a = e.target.closest('[data-q]');
  if (!a) return;
  const el = e.target.closest('.qi');
  if (a.dataset.q === 'clear') queue = [];
  else if (a.dataset.q === 'del') queue.splice(+el.dataset.qi, 1);
  else if (a.dataset.q === 'other') { hist.push(autoNext.id); autoNext = null; }
  refreshNext();
};
qb.ondblclick = e => {
  const el = e.target.closest('.qi');
  if (!el || e.target.closest('[data-q]')) return;
  const t = T.get(+el.dataset.id);
  if (!t || (Engine.cur && t.id === Engine.cur.id)) return;
  queue = queue.filter(id => id !== t.id);
  if (S.mode === 'dj') djLoad(t); else Engine.play(t, 0);
};
let dragQ = null;
qb.addEventListener('dragstart', e => { const el = e.target.closest('[data-qi]'); if (el) { dragQ = +el.dataset.qi; e.dataTransfer.setData('text/plain', 'q'); } });
qb.addEventListener('dragover', e => { e.preventDefault(); $$('.qi.over', qb).forEach(x => x.classList.remove('over')); const el = e.target.closest('[data-qi]'); if (el) el.classList.add('over'); });
qb.addEventListener('drop', e => {
  e.preventDefault();
  const el = e.target.closest('[data-qi]'), to = el ? +el.dataset.qi : queue.length, ext = e.dataTransfer.getData('text/cabina');
  if (ext) { const ids = JSON.parse(ext); queue = queue.filter(id => !ids.includes(id)); queue.splice(Math.min(to, queue.length), 0, ...ids); }
  else if (dragQ != null) { const [x] = queue.splice(dragQ, 1); queue.splice(to > dragQ ? to - 1 : to, 0, x); }
  dragQ = null;
  refreshNext();
});

/* ------------------------------------------------------------ órdenes y estado visible */
function setAuto(v) { S.auto = v; Engine.setAuto(v); autoNext = null; reflect(); refreshNext(); }
function setShuffle(v) { S.shuffle = v; if (ctx && Engine.cur) orderCtx(Engine.cur.id); reflect(); refreshNext(); }
function setMode(m) {
  S.mode = m;
  app.dataset.mode = m;
  $$('#modeSeg button').forEach(b => b.classList.toggle('on', b.dataset.mode === m));
  $('#fCompatText').textContent = m === 'dj' ? 'Encaja encima' : 'Compatibles';
  $('#fCompatWrap').title = m === 'dj' ? 'Mismo estilo, tempo a menos de un 6 % y tonalidad compatible con el plato que manda' : 'Solo lo que mezcla bien con lo que suena';
  save(); refresh(); refreshNext(); renderBooth(true); waveImgs.clear();
}
$('#modeSeg').onclick = e => { const b = e.target.closest('[data-mode]'); if (b) setMode(b.dataset.mode); };

const CMD = {
  play() { if (Engine.cur) return Engine.toggle(); const t = T.get([...sel][0]) || shown[0]; if (t) playFrom(t); },
  async next() {
    if (!Engine.cur) return;
    if (!Engine.next_) await refreshNext();
    if (!Engine.next()) toast('No hay siguiente canción');
  },
  prev() {
    if (!Engine.cur) return;
    if (Engine.time > 4) return Engine.seek(0);
    let id = null;
    if (ctx && ctx.pos > 0 && ctx.order[ctx.pos] === Engine.cur.id) id = ctx.order[ctx.pos - 1];
    else if (hist.length > 1) { hist.pop(); id = hist.pop(); }
    const t = T.get(id);
    if (t) Engine.play(t, 0); else Engine.seek(0);
  },
  shuffle() { setShuffle(!S.shuffle); toast(S.shuffle ? 'Aleatorio activado' : 'Aleatorio desactivado'); },
  repeat() { S.repeat = { off: 'all', all: 'one', one: 'off' }[S.repeat]; reflect(); refreshNext(); toast({ off: 'Sin repetir', all: 'Repetir todo', one: 'Repetir esta canción' }[S.repeat]); },
  auto() { setAuto(!S.auto); toast(S.auto ? 'Auto DJ activado: elige y mezcla solo' : 'Auto DJ apagado'); },
  queue() { S.queueOpen = !S.queueOpen; reflect(); renderRows(); },
  viz() { setViz(!VZ.on); },
  mute() { S.muted = !S.muted; Engine.setMuted(S.muted); reflect(); },
  like() { if (Engine.cur) doAction('like', Engine.cur); },
  settings() { openSettings(); },
};
document.addEventListener('click', e => {
  const c = e.target.closest('[data-cmd]');
  if (c && CMD[c.dataset.cmd]) CMD[c.dataset.cmd]();
  const v = e.target.closest('[data-vibe]');
  if (v) { S.vibe = +v.dataset.vibe; autoNext = null; reflect(); refreshNext(); if (Engine.cur) loadMix(Engine.cur, true); }
});
document.addEventListener('input', e => {
  if (e.target.dataset.range === 'vol') { S.vol = +e.target.value; S.muted = false; Engine.setVolume(S.vol); Engine.setMuted(false); reflect(); }
});
function reflect() {
  const cur = Engine.cur;
  app.classList.toggle('auto-on', S.auto);
  app.classList.toggle('queue-open', S.queueOpen);
  $$('[data-cmd=auto]').forEach(b => b.classList.toggle('on', S.auto));
  $$('[data-cmd=shuffle]').forEach(b => b.classList.toggle('on', S.shuffle));
  $$('[data-cmd=repeat]').forEach(b => { b.classList.toggle('on', S.repeat !== 'off'); b.classList.toggle('one', S.repeat === 'one'); });
  $$('[data-cmd=queue]').forEach(b => b.classList.toggle('on', S.queueOpen && b.closest('#player')));
  $$('[data-cmd=mute]').forEach(b => { b.innerHTML = icon(S.muted || S.vol === 0 ? 'mute' : 'volume'); });
  $$('[data-cmd=play]').forEach(b => { b.innerHTML = icon(Engine.paused ? 'play' : 'pause'); });
  $$('[data-cmd=like]').forEach(b => { b.classList.toggle('on', !!(cur && cur.liked)); b.classList.add('fill'); });
  $$('[data-vibe]').forEach(b => b.classList.toggle('on', +b.dataset.vibe === S.vibe));
  $$('[data-range=vol]').forEach(r => { if (document.activeElement !== r) r.value = S.muted ? 0 : S.vol; });
  save();
}

/* ------------------------------------------------------------ motor → interfaz */
async function loadMix(t, force) {
  if (!t || t.status !== 1) { mixMap = new Map(); mixFor = null; return refresh(); }
  if (mixFor === t.id && !force) return;
  mixFor = t.id;
  const d = await api(`/api/mix?id=${t.id}&dir=${S.vibe}&strict=${S.strict}`);
  if (mixFor !== t.id) return;
  mixMap = new Map(d.ids.map((id, i) => [id, d.scores[i]]));
  if (view.type === 'mix' || sort.col === 'match' || $('#fCompat').checked) refresh(); else renderRows();
}
Engine.on('track', t => {
  if (!t) return;
  if (queue[0] === t.id) queue.shift();
  else if (ctx) { const i = ctx.order.indexOf(t.id); if (i >= 0) ctx.pos = i; }
  if (hist[hist.length - 1] !== t.id) { hist.push(t.id); post('/api/played', { id: t.id }); t.plays = (t.plays || 0) + 1; t.lastPlayed = Date.now() / 1000; }
  updateNow();
  renderRows();
  renderBooth();
  loadMix(t);
  refreshNext();
});
Engine.on('state', () => { reflect(); $('#rows').classList.toggle('paused', Engine.paused); renderBooth(); });
Engine.on('mix', () => { renderQueue(); renderBooth(); });
Engine.on('ended', () => { if (S.repeat === 'one' && Engine.cur) Engine.play(Engine.cur, 0); else reflect(); });
Engine.on('error', d => { toast(`No se pudo reproducir «${d.track ? d.track.title : ''}»`); if (Engine.next_ && d.i === Engine.act) Engine.next(); });

function updateNow() {
  const t = Engine.cur;
  if (!t) return;
  document.title = `${t.title} · ${t.artist || 'Cabina'}`;
  $('#npTitle').textContent = t.title;
  $('#npTitle').title = t.title;
  $('#npArtist').innerHTML = `<span class="link" data-go="artist" data-key="${esc(t.artist)}">${esc(t.artist || '—')}</span>${t.akey ? ` · <span class="link" data-go="album" data-key="${esc(t.akey)}">${esc(t.album)}</span>` : ''}`;
  $('#cover').style.backgroundImage = `url(/api/cover/${t.id}?s=400)`;
  const chips = [];
  if (t.status === 1) chips.push(`${Math.round(t.bpm * 10) / 10} BPM`, `<b style="color:${keyColor(t.key)}">${t.key}</b>`, `energía ${t.energy}`);
  else chips.push(t.status === 2 ? 'sin análisis' : 'analizando…');
  if (t.family >= 0) chips.push(esc(families[t.family]));
  $('#npChips').innerHTML = chips.join(' · ');
  $('#dur').textContent = fmt(t.dur);
  reflect();
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.album, artwork: [{ src: `/api/cover/${t.id}?s=400`, sizes: '400x400', type: 'image/jpeg' }] });
  }
}
$('#now').onclick = e => { const g = e.target.closest('[data-go]'); if (g && g.dataset.key) setView({ type: g.dataset.go, key: g.dataset.key }); };
if ('mediaSession' in navigator) {
  const ms = navigator.mediaSession;
  [['play', () => Engine.paused && CMD.play()], ['pause', () => !Engine.paused && CMD.play()], ['nexttrack', () => CMD.next()], ['previoustrack', () => CMD.prev()],
    ['seekto', d => Engine.seek(d.seekTime)]].forEach(([a, f]) => { try { ms.setActionHandler(a, f); } catch (e) { /* no disponible */ } });
}

/* ------------------------------------------------------------ ondas */
const peaksCache = new Map(), waveImgs = new Map();
function peaksOf(t) {
  if (!t || t.status !== 1) return null;
  if (peaksCache.has(t.id)) return peaksCache.get(t.id);
  peaksCache.set(t.id, null);
  fetch('/api/peaks/' + t.id).then(r => r.arrayBuffer()).then(b => {
    const u = new Uint8Array(b);
    if (u.length >= 2000) peaksCache.set(t.id, u); else peaksCache.delete(t.id);
    if (peaksCache.size > 16) peaksCache.delete(peaksCache.keys().next().value);
  }).catch(() => peaksCache.delete(t.id));
  return null;
}
const lerp3 = (x, y, t) => x.map((v, i) => Math.round(v + (y[i] - v) * t));
const W_HI = [142, 214, 255], W_MID = [196, 164, 255], W_LO = [255, 112, 67];   // agudos · medios · graves
function waveImg(id, peaks, w, h) {
  const key = `${id}:${w}x${h}`;
  if (waveImgs.has(key)) return waveImgs.get(key);
  const dpr = devicePixelRatio, n = peaks.length / 2, bar = Math.max(2, Math.round(dpr * 2)), gap = Math.max(1, Math.round(dpr));
  const mk = lit => {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const g = c.getContext('2d');
    for (let x = 0; x < w; x += bar + gap) {
      const i0 = Math.floor(x / w * n), i1 = Math.max(i0 + 1, Math.floor((x + bar + gap) / w * n));
      let a = 0, b = 0;
      for (let i = i0; i < i1; i++) { a = Math.max(a, peaks[i]); b += peaks[n + i]; }
      const t = Math.min(1, b / ((i1 - i0) * 255) * 2.2);
      const hh = Math.max(bar, (a / 255) ** 1.25 * h * 0.94);
      // lo ya sonado, en color según el peso de graves; lo que queda, en gris neutro
      g.fillStyle = lit ? `rgb(${(t < 0.5 ? lerp3(W_HI, W_MID, t * 2) : lerp3(W_MID, W_LO, (t - 0.5) * 2)).join(',')})` : 'rgba(132, 142, 160, .34)';
      if (g.roundRect) { g.beginPath(); g.roundRect(x, (h - hh) / 2, bar, hh, bar / 2); g.fill(); } else g.fillRect(x, (h - hh) / 2, bar, hh);
    }
    return c;
  };
  const img = { dim: mk(false), lit: mk(true) };
  waveImgs.set(key, img);
  if (waveImgs.size > 8) waveImgs.delete(waveImgs.keys().next().value);
  return img;
}
function drawWave(cv, t, time, dur, plan) {
  const dpr = devicePixelRatio, w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (!w || !h) return;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d');
  g.clearRect(0, 0, w, h);
  if (!t) return;
  dur = dur || t.dur || 1;
  const px = clamp(time / dur, 0, 1) * w, peaks = peaksOf(t);
  if (peaks) {
    const img = waveImg(t.id, peaks, w, h);
    g.drawImage(img.dim, 0, 0);
    if (px > 0) g.drawImage(img.lit, 0, 0, px, h, 0, 0, px, h);
  } else {
    g.fillStyle = '#252932'; g.fillRect(0, h / 2 - 2 * dpr, w, 4 * dpr);
    g.fillStyle = '#ff6a3d'; g.fillRect(0, h / 2 - 2 * dpr, px, 4 * dpr);
  }
  if (plan) {                                                // zona donde entra la siguiente
    g.fillStyle = 'rgba(72,199,238,.16)'; g.fillRect(plan.aStart / dur * w, 0, plan.fade / dur * w, h);
    g.fillStyle = '#48c7ee'; g.fillRect(plan.aStart / dur * w, 0, dpr, h);
  }
  if (t.status === 1) {
    g.font = `600 ${9 * dpr}px Segoe UI`;
    for (const [pos, label] of [[t.intro > t.start + 1 ? t.intro : null, 'IN'], [t.outro < t.end - 1 ? t.outro : null, 'OUT']]) {
      if (pos == null) continue;
      const x = pos / dur * w;
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x, 0, dpr, h);
      g.fillText(label, x + 3 * dpr, 9 * dpr);
    }
  }
  g.fillStyle = '#fff'; g.fillRect(px - dpr, 0, 2 * dpr, h);
}
$('#waveWrap').onclick = e => {
  if (!Engine.cur) return;
  const r = e.currentTarget.getBoundingClientRect();
  Engine.seek((e.clientX - r.left) / r.width * Engine.duration);
};

/* ------------------------------------------------------------ cabina: platos y mezclador */
let boothKey = '';
function renderBooth(force) {
  if (S.mode !== 'dj') return;
  const d = [Engine.deck(0), Engine.deck(1)];
  const key = d.map(x => (x.track ? x.track.id + ':' + x.track.status : '-')).join('|');
  if (key === boothKey && !force) return;
  boothKey = key;
  d.forEach((x, i) => {
    const t = x.track, el = $(`.deck[data-d="${i}"]`);
    el.innerHTML = t ? `<div class="dk-head"><span class="dk-letter">${'AB'[i]}</span>${thumb(t.id)}
        <div class="dk-meta"><div class="t1" title="${esc(t.title)}">${esc(t.title)}</div><div class="t2">${esc(t.artist)}${t.family >= 0 ? ' · ' + esc(families[t.family]) : ''}</div></div>
        ${t.status === 1 ? `<span class="keychip" style="background:${keyColor(t.key)}">${t.key}</span>` : ''}
        <div class="dk-bpm"><b data-r="bpm">–</b><small data-r="orig"></small></div></div>
      <div class="dk-wave"><canvas></canvas><span class="tl" data-r="time"></span><span class="tr2" data-r="left"></span></div>
      <div class="dk-ctl"><button class="pad" data-dk="cue" title="Volver al principio y parar">CUE</button><button class="pad go" data-dk="play" title="Reproducir / pausa">${icon('play')}</button>
        <button class="pad" data-dk="back" title="Retroceder 16 beats">−16</button><button class="pad" data-dk="fwd" title="Avanzar 16 beats">+16</button>
        <button class="pad" data-dk="sync" title="Igualar tempo y fase con el otro plato">SYNC</button><button class="pad" data-dk="tempo" title="Volver al tempo original">1:1</button>
</div>`
      : `<div class="dk-head"><span class="dk-letter">${'AB'[i]}</span><div class="dk-meta"><div class="t1">Plato ${'AB'[i]} vacío</div></div></div>
         <div class="dk-empty">Pulsa <b>${'AB'[i]}</b> en una canción, o arrástrala aquí.</div>`;
  });
  if (!$('#mixer').firstChild) {
    const col = i => `<div class="mx-col" data-d="${i}"><span>AGU</span><input type="range" min="-26" max="6" step="0.5" value="0" data-eq="high" title="Agudos · doble clic para centrar"><span>MED</span><input type="range" min="-26" max="6" step="0.5" value="0" data-eq="mid" title="Medios"><span data-r="low">GRA</span><input type="range" min="-26" max="6" step="0.5" value="0" data-eq="low" title="Graves"><span>VOL</span><input type="range" min="0" max="1" step="0.01" value="1" data-vol title="Volumen del plato"></div>`;
    $('#mixer').innerHTML = `<div class="mx-cols">${col(0)}${col(1)}</div>
      <div class="phase" title="Desfase de beat entre los platos"><i></i></div><div class="phase-txt"></div>
      <div class="xf"><span>A</span><input type="range" id="xfader" min="0" max="1" step="0.005" value="0" title="Crossfader"><span>B</span></div>
      <div class="mx-tog"><button class="pad" data-mx="autoSync" title="Al dar a ▶ con otro plato sonando, entra ya sincronizado">Sync auto</button><button class="pad" data-mx="autoBass" title="Si suenan los dos, solo conserva graves el lado dominante del crossfader">Graves auto</button><button class="pad" data-mx="mixnow" title="Pasa al otro plato con una transición automática">Mezclar ya</button></div>`;
  }
  reflectMixer();
}
function reflectMixer() {
  $$('[data-mx=autoSync]').forEach(b => b.classList.toggle('on', S.autoSync));
  $$('[data-mx=autoBass]').forEach(b => b.classList.toggle('on', S.autoBass));
}
$('#booth').addEventListener('click', e => {
  const dk = e.target.closest('[data-dk]'), mx = e.target.closest('[data-mx]');
  if (dk) {
    const i = +e.target.closest('.deck').dataset.d, a = dk.dataset.dk;
    if (a === 'play') Engine.toggleDeck(i);
    else if (a === 'cue') Engine.cueDeck(i);
    else if (a === 'back') Engine.jumpDeck(i, -16);
    else if (a === 'fwd') Engine.jumpDeck(i, 16);
    else if (a === 'tempo') Engine.resetTempo(i);
    else if (a === 'sync') { const on = !Engine.deck(i).sync; if (!Engine.setSync(i, on) && on) toast('No se puede sincronizar: tempos demasiado distintos o pista sin analizar'); }
  } else if (mx) {
    const a = mx.dataset.mx;
    if (a === 'mixnow') mixNow();
    else { S[a] = !S[a]; Engine.setAutoSync(S.autoSync); Engine.setAutoBass(S.autoBass); reflectMixer(); save(); }
  } else {
    const w = e.target.closest('.dk-wave');
    if (w) { const i = +w.closest('.deck').dataset.d, r = w.getBoundingClientRect(); Engine.seekDeck(i, (e.clientX - r.left) / r.width * Engine.deck(i).duration); }
  }
});
$('#booth').addEventListener('input', e => {
  const el = e.target, col = el.closest('.mx-col');
  if (el.id === 'xfader') Engine.setXf(+el.value);
  else if (col && el.dataset.eq) Engine.setEq(+col.dataset.d, el.dataset.eq, +el.value);
  else if (col && 'vol' in el.dataset) Engine.setVol(+col.dataset.d, +el.value);
});
$('#booth').addEventListener('dblclick', e => {
  const el = e.target, col = el.closest('.mx-col');
  if (col && el.dataset.eq) { el.value = 0; Engine.setEq(+col.dataset.d, el.dataset.eq, 0); }
  if (el.id === 'xfader') { el.value = 0.5; Engine.setXf(0.5); }
});
$$('.deck').forEach(el => {
  el.addEventListener('dragover', e => { e.preventDefault(); el.classList.add('dropping'); });
  el.addEventListener('dragleave', () => el.classList.remove('dropping'));
  el.addEventListener('drop', e => {
    e.preventDefault(); el.classList.remove('dropping');
    const d = e.dataTransfer.getData('text/cabina');
    if (d) { const t = T.get(JSON.parse(d)[0]); if (t) Engine.loadDeck(+el.dataset.d, t); }
  });
});
let xfAnim = null;
function mixNow() {
  const m = Engine.act, o = 1 - m, M = Engine.deck(m), O = Engine.deck(o);
  if (!M.track || !O.track) return toast('Carga una pista en cada plato');
  if (!M.paused && !O.paused) {                          // ya suenan los dos: lleva el crossfader al otro lado en ~8 s
    cancelAnimationFrame(xfAnim);
    const from = Engine.xf, t0 = performance.now();
    const step = () => { const x = clamp((performance.now() - t0) / 8000, 0, 1); Engine.setXf(from + (o - from) * x); if (x < 1) xfAnim = requestAnimationFrame(step); };
    return step();
  }
  if (M.paused) return Engine.toggleDeck(m);
  Engine.setNext(O.track);
  Engine.next(true);
}
function drawBooth() {
  renderBooth();                                         // por si un plato cambió de pista sin avisar
  const ph = Engine.phase(), both = !Engine.deck(0).paused && !Engine.deck(1).paused;
  for (let i = 0; i < 2; i++) {
    const d = Engine.deck(i), el = $(`.deck[data-d="${i}"]`), t = d.track;
    el.classList.toggle('master', d.master && !!t);
    if (!t) continue;
    const cv = $('canvas', el);
    if (cv) drawWave(cv, t, d.time, d.duration, d.master && !Engine.mixing ? Engine.plan : null);
    const r = k => $(`[data-r="${k}"]`, el);
    if (!r('bpm')) continue;
    if (t.status === 1) {
      r('bpm').textContent = (t.bpm * d.rate).toFixed(1);
      const pct = (d.rate - 1) * 100;
      r('orig').textContent = Math.abs(pct) < 0.05 ? 'BPM' : `BPM · ${pct > 0 ? '+' : ''}${pct.toFixed(1)} %`;
    } else { r('bpm').textContent = '–'; r('orig').textContent = t.status === 0 ? 'analizando…' : 'sin análisis'; }
    r('time').textContent = fmt(d.time);
    r('left').textContent = '−' + fmt(d.duration - d.time);
    const pb = $('[data-dk=play]', el), want = d.paused ? 'play' : 'pause';
    if (pb.dataset.s !== want) { pb.dataset.s = want; pb.innerHTML = icon(want); }
    const sb = $('[data-dk=sync]', el);
    sb.classList.toggle('on', d.sync);
    sb.classList.toggle('warn', d.sync && both && ph != null && Math.abs(ph) > 0.08);
    const low = $(`.mx-col[data-d="${i}"] [data-r=low]`);
    if (low) low.classList.toggle('cut', d.bassCut);
  }
  const xfEl = $('#xfader');
  if (xfEl && document.activeElement !== xfEl) xfEl.value = Engine.xf;
  const pe = $('.phase'), pt = $('.phase-txt');
  if (pe) {
    pe.classList.toggle('lock', ph != null && Math.abs(ph) < 0.04);
    pe.classList.toggle('off', ph != null && Math.abs(ph) >= 0.04);
    $('i', pe).style.left = (50 + clamp(ph || 0, -0.5, 0.5) * 100) + '%';
    const M = Engine.deck(Engine.act).track;
    pt.textContent = ph == null ? (both ? 'tempos demasiado distintos para sincronizar' : 'desfase entre platos') : Math.abs(ph) < 0.04 ? 'en fase' : `${ph > 0 ? '+' : '−'}${Math.round(Math.abs(ph) * 60000 / M.bpm)} ms`;
  }
}

/* ------------------------------------------------------------ visualizador de espectro */
const VZ = { on: false, style: 0, lv: [], pk: [], mx: -1, t0: 0, buf: new Uint8Array(2048) };
const VZ_NAMES = ['Barras', 'Espejo', 'Línea'];
function setViz(on) {
  VZ.on = on; VZ.t0 = performance.now();
  $('#viz').hidden = !on;
  $$('[data-cmd=viz]').forEach(b => b.classList.toggle('on', on));
  if (!on && document.fullscreenElement) document.exitFullscreen();
}
function drawViz() {
  const cv = $('#viz'), dpr = devicePixelRatio, w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (!w || !h) return;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const sr = Engine.spectrum(VZ.buf) || 44100, binHz = sr / 4096, FMIN = 32, FMAX = 16000;
  const N = clamp(Math.floor(w / (13 * dpr)), 40, 110), live = !Engine.paused;
  let bass = 0;
  for (let i = 0; i < N; i++) {
    const b0 = Math.floor(FMIN * (FMAX / FMIN) ** (i / N) / binHz), b1 = Math.max(b0 + 1, Math.ceil(FMIN * (FMAX / FMIN) ** ((i + 1) / N) / binHz));
    let m = 0;
    for (let b = b0; b < b1 && b < 2048; b++) m = Math.max(m, VZ.buf[b]);
    const v = live ? Math.min(1, (m / 255) ** 1.7 * (0.72 + 0.55 * i / N)) : 0;    // compensa la caída natural de los agudos
    const prev = VZ.lv[i] || 0;
    VZ.lv[i] = v > prev ? prev + (v - prev) * 0.7 : prev * 0.88;                      // ataque rápido, caída suave: «rebota»
    const p = VZ.pk[i] || (VZ.pk[i] = { y: 0, v: 0 });
    if (VZ.lv[i] >= p.y) { p.y = VZ.lv[i]; p.v = 0; } else { p.v += 0.0014; p.y = Math.max(0, p.y - p.v); }
    if (i < N * 0.14) bass += VZ.lv[i];
  }
  bass /= Math.ceil(N * 0.14);
  const x0 = w * 0.05, bw = w * 0.9 / N, bar = bw * 0.68, hov = VZ.mx < 0 ? -1 : Math.floor((VZ.mx - x0) / bw);
  const glow = g.createRadialGradient(w / 2, h * 0.8, 0, w / 2, h * 0.8, w * 0.6);       // pulso con el bombo
  glow.addColorStop(0, `rgba(255,255,255,${0.13 * bass})`); glow.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = glow; g.fillRect(0, 0, w, h);
  if (VZ.style === 2) {
    const base = h * 0.62, amp = h * 0.5;
    g.beginPath(); g.moveTo(x0, base);
    for (let i = 0; i < N; i++) { const x = x0 + (i + 0.5) * bw, y = base - VZ.lv[i] * amp; if (i) { const px = x0 + (i - 0.5) * bw, py = base - VZ.lv[i - 1] * amp; g.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2); } else g.lineTo(x, y); }
    g.lineTo(x0 + N * bw, base);
    const fill = g.createLinearGradient(0, base - amp, 0, base);
    fill.addColorStop(0, 'rgba(255,255,255,.55)'); fill.addColorStop(1, 'rgba(255,255,255,.02)');
    g.fillStyle = fill; g.fill();
    g.strokeStyle = '#fff'; g.lineWidth = 2 * dpr; g.stroke();
    g.fillStyle = 'rgba(255,255,255,.14)';
    for (let i = 0; i < N; i++) g.fillRect(x0 + i * bw + (bw - bar) / 2, base + 6 * dpr, bar, VZ.lv[i] * amp * 0.28);
  } else {
    const mirror = VZ.style === 1, base = mirror ? h / 2 : h * 0.8, amp = mirror ? h * 0.4 : h * 0.68;
    for (let i = 0; i < N; i++) {
      const x = x0 + i * bw + (bw - bar) / 2, hh = Math.max(2 * dpr, VZ.lv[i] * amp);
      g.fillStyle = i === hov ? '#fff' : `rgba(255,255,255,${0.42 + 0.58 * VZ.lv[i]})`;
      g.fillRect(x, base - hh, bar, mirror ? hh * 2 : hh);
      g.fillStyle = 'rgba(255,255,255,.9)';
      g.fillRect(x, base - VZ.pk[i].y * amp - 3 * dpr, bar, 2 * dpr);                // tope que cae con gravedad
      if (mirror) g.fillRect(x, base + VZ.pk[i].y * amp + dpr, bar, 2 * dpr);
      else { g.fillStyle = `rgba(255,255,255,${0.06 + 0.1 * VZ.lv[i]})`; g.fillRect(x, base + 4 * dpr, bar, hh * 0.22); }
    }
  }
  g.textAlign = 'center';
  if (hov >= 0 && hov < N) {                                                         // frecuencia bajo el cursor
    const f = FMIN * (FMAX / FMIN) ** ((hov + 0.5) / N), x = x0 + (hov + 0.5) * bw;
    g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x, 0, dpr, h);
    g.fillStyle = '#fff'; g.font = `600 ${13 * dpr}px Segoe UI`;
    g.fillText(f >= 1000 ? (f / 1000).toFixed(1) + ' kHz' : Math.round(f) + ' Hz', clamp(x, 50 * dpr, w - 50 * dpr), 28 * dpr);
  }
  const t = Engine.cur;
  if (t) {
    g.fillStyle = 'rgba(255,255,255,.85)'; g.font = `600 ${16 * dpr}px Segoe UI`;
    g.fillText(t.title, w / 2, h - 42 * dpr, w * 0.8);
    g.fillStyle = 'rgba(255,255,255,.45)'; g.font = `${12.5 * dpr}px Segoe UI`;
    g.fillText(t.artist || '', w / 2, h - 23 * dpr, w * 0.8);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(0, h - 3 * dpr, w, 3 * dpr);
    g.fillStyle = '#fff'; g.fillRect(0, h - 3 * dpr, w * clamp(Engine.time / (Engine.duration || 1), 0, 1), 3 * dpr);
  }
  const age = performance.now() - VZ.t0;
  if (age < 5000) {
    g.fillStyle = `rgba(255,255,255,${0.5 * Math.min(1, (5000 - age) / 1000)})`; g.font = `${12 * dpr}px Segoe UI`;
    g.fillText(`${VZ_NAMES[VZ.style]} · clic: cambiar estilo · doble clic: pantalla completa · Esc: salir`, w / 2, 54 * dpr);
  }
}
(() => {
  const cv = $('#viz');
  cv.addEventListener('mousemove', e => { VZ.mx = e.offsetX * devicePixelRatio; });
  cv.addEventListener('mouseleave', () => { VZ.mx = -1; });
  cv.addEventListener('click', e => {
    if (e.offsetY > cv.clientHeight - 26 && Engine.cur) return Engine.seek(e.offsetX / cv.clientWidth * Engine.duration);
    VZ.style = (VZ.style + 1) % 3; VZ.t0 = performance.now();
  });
  cv.addEventListener('dblclick', () => { VZ.style = (VZ.style + 1) % 3; if (document.fullscreenElement) document.exitFullscreen(); else $('#main').requestFullscreen().catch(() => {}); });
})();

/* ------------------------------------------------------------ paneles redimensionables */
function applyWidths() {
  if (S.sideW) app.style.setProperty('--side-w', S.sideW + 'px'); else app.style.removeProperty('--side-w');
  if (S.queueW) app.style.setProperty('--queue-w', S.queueW + 'px'); else app.style.removeProperty('--queue-w');
}
$$('.rs').forEach(el => {
  const side = el.dataset.rs === 'side';
  el.addEventListener('pointerdown', e => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId); el.classList.add('drag'); document.body.classList.add('resizing');
    const move = ev => { if (side) S.sideW = clamp(ev.clientX, 180, 440); else S.queueW = clamp(innerWidth - ev.clientX, 240, 620); applyWidths(); renderRows(); };
    const up = () => { el.removeEventListener('pointermove', move); el.classList.remove('drag'); document.body.classList.remove('resizing'); save(); waveImgs.clear(); renderRows(); };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up, { once: true });
  });
  el.addEventListener('dblclick', () => { if (side) S.sideW = 0; else S.queueW = 0; applyWidths(); save(); waveImgs.clear(); renderRows(); });
});
applyWidths();

/* ------------------------------------------------------------ bucle de dibujo */
function frame() {
  requestAnimationFrame(frame);
  const t = Engine.cur, m = Engine.mixing, n = Engine.next_, time = Engine.time;
  if (VZ.on) drawViz();
  else if (S.mode === 'dj') drawBooth();
  else {
    drawWave($('#wave'), t, time, Engine.duration, m ? { aStart: m.t0, fade: m.fade } : (n ? Engine.plan : null));
    $('#time').textContent = fmt(time);
  }
  let text = '';
  if (m) text = `Mezclando → ${m.b.title}` + (m.p.sync ? ` · sincronizada ${Math.round(m.a.bpm)}→${Math.round(m.b.bpm)} BPM · ${m.p.beats} beats (${Math.round(m.fade)} s juntas)` : ' · fundido');
  else if (n && Engine.plan && S.auto) text = `Siguiente: ${n.title} · ${Engine.plan.sync ? `mezcla de ${Math.round(Engine.plan.fade)} s` : 'fundido'} en ${fmt((Engine.plan.aStart - time) / Engine.rate)}`;
  else if (n && S.mode === 'dj') text = `Siguiente: ${n.title}`;
  else if (S.mode === 'dj' && t) text = `Manda el plato ${'AB'[Engine.act]}: ${t.title}`;
  const mt = $('#mixText');
  if (mt.textContent !== text) mt.textContent = text;
  mt.classList.toggle('live', !!m);
}

/* ------------------------------------------------------------ ajustes */
function openSettings() {
  $('#sFade').value = S.fade; $('#sFadeOut').textContent = S.fade ? S.fade + ' s' : 'no';
  $('#sNorm').checked = S.normalize; $('#sStrict').value = S.strict; $('#sScope').value = S.scope; $('#sMixLen').value = S.mixLen; $('#sBass').value = S.bassSwap;
  api('/api/status').then(s => { $('#sFolders').value = s.folders.join('\n'); });
  $('#settings').showModal();
}
$('#settings').addEventListener('input', () => {
  S.fade = +$('#sFade').value; $('#sFadeOut').textContent = S.fade ? S.fade + ' s' : 'no';
  S.normalize = $('#sNorm').checked; S.strict = +$('#sStrict').value; S.scope = $('#sScope').value; S.mixLen = +$('#sMixLen').value; S.bassSwap = $('#sBass').value;
  Engine.setBassSwap(S.bassSwap); Engine.setMixLen(S.mixLen); Engine.setFade(S.fade); Engine.setNormalize(S.normalize);
  autoNext = null; save(); refreshNext();
  if (Engine.cur) loadMix(Engine.cur, true);
});
$('#sQuit').onclick = async () => {
  if (!confirm('¿Cerrar Cabina? Se detienen la música y el análisis.')) return;
  await post('/api/quit').catch(() => {});
  document.body.innerHTML = '<div id="empty" style="height:100vh">Cabina se ha cerrado. Puedes cerrar esta ventana.</div>';
};
$('#sRescan').onclick = async () => {
  const r = await post('/api/rescan', { folders: $('#sFolders').value.split('\n').filter(x => x.trim()) });
  $('#sFolders').value = r.folders.join('\n');
  toast('Leyendo carpetas…');
};

/* ------------------------------------------------------------ teclado */
document.addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') { if (e.key === 'Escape') e.target.blur(); return; }
  if ($('#settings').open) return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (e.code === 'Space') { e.preventDefault(); CMD.play(); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); mod ? CMD.next() : Engine.seek(Engine.time + 5); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); mod ? CMD.prev() : Engine.seek(Engine.time - 5); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (isGrid() || !shown.length) return;
    e.preventDefault();
    const i = clamp((lastSel == null ? -1 : lastSel) + (e.key === 'ArrowDown' ? 1 : -1), 0, shown.length - 1);
    lastSel = i; sel = new Set([shown[i].id]);
    const body = $('#tbody'), h = ROWH();
    if (i * h < body.scrollTop) body.scrollTop = i * h; else if ((i + 1) * h > body.scrollTop + body.clientHeight) body.scrollTop = (i + 1) * h - body.clientHeight;
    renderRows();
  } else if (e.key === 'Enter' && sel.size) { const t = T.get([...sel][0]); if (t) playFrom(t); }
  else if (e.key === '/') { e.preventDefault(); $('#search').focus(); }
  else if (e.key === 'Escape' && VZ.on) setViz(false);
  else if (e.key === 'Escape') { $('#menu').hidden = true; sel.clear(); renderRows(); }
  else if (mod) return;
  else if (k === 'l') CMD.like(); else if (k === 'd') CMD.auto(); else if (k === 's') CMD.shuffle(); else if (k === 'r') CMD.repeat();
  else if (k === 'm') CMD.mute(); else if (k === 'q') CMD.queue(); else if (k === 'v') CMD.viz(); else if (k === 'c') setMode(S.mode === 'dj' ? 'player' : 'dj');
});

/* ------------------------------------------------------------ sincronía con el servidor */
let firstLoad = true;
async function pull() {
  const d = await api('/api/tracks?since=' + rev);
  if (d.rev === rev && !d.tracks.length) return;
  rev = d.rev;
  families = d.families || families;
  d.tracks.forEach(a => T.set(a[0], toTrack(a)));
  if (d.ids && d.ids.length !== T.size) { const keep = new Set(d.ids); for (const id of [...T.keys()]) if (!keep.has(id)) T.delete(id); }
  all = [...T.values()];
  rebuildIndex();
  fillFilters();
  const cur = Engine.cur;
  if (firstLoad && all.length) {
    firstLoad = false;
    queue = queue.filter(id => T.has(id));
    const last = S.last && T.get(S.last.id);
    if (last) { ctx = { label: 'Canciones', ids: [last.id], restricted: false }; orderCtx(last.id); hist.push(last.id); Engine.cue(last, S.last.pos || 0); }
  } else if (cur && d.tracks.some(a => a[0] === cur.id)) { updateNow(); renderBooth(true); if (cur.status === 1 && !mixFor) loadMix(cur); }
  refresh();
  if (cur && S.auto && !Engine.next_) refreshNext(); else renderQueue();
}
async function poll() {
  try {
    const s = await api('/api/status'), done = s.analyzed + s.errors;
    $('#anBar').style.width = (s.total ? done / s.total * 100 : 0) + '%';
    $('#anText').textContent = s.scanning ? `Leyendo carpetas… ${nf(s.total)}` : s.pending ? `Analizadas ${nf(done)} de ${nf(s.total)}` : `${nf(s.total)} canciones analizadas`;
    const b = $('#anPause');
    b.hidden = !s.pending;
    b.textContent = s.paused ? 'Reanudar' : 'Pausar';
    b.onclick = () => post('/api/analysis', { paused: !s.paused }).then(poll);
    if (s.rev !== rev) await pull();
    if (s.scanning || !lists.length) loadLists();
  } catch (e) { $('#anText').textContent = 'Sin conexión con Cabina'; }
}
setInterval(() => { if (Engine.cur) { S.last = { id: Engine.cur.id, pos: Math.floor(Engine.time) }; save(); } }, 5000);

(async () => {
  Engine.setVolume(S.vol); Engine.setMuted(S.muted); Engine.setAuto(S.auto); Engine.setFade(S.fade); Engine.setMixLen(S.mixLen); Engine.setBassSwap(S.bassSwap);
  Engine.setNormalize(S.normalize); Engine.setAutoSync(S.autoSync); Engine.setAutoBass(S.autoBass);
  setMode(S.mode);
  reflect();
  await pull().catch(() => {});
  await loadLists().catch(() => {});
  await poll();
  setInterval(poll, 3000);
  frame();
})();
