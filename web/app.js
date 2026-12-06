/* Cabina: interfaz (biblioteca, cola, reproductor y cabina de dos platos). */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const fmt = s => { s = Math.max(0, Math.round(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ':' + String(m).padStart(2, '0') : m) + ':' + String(s % 60).padStart(2, '0'); };
const LOC = () => (typeof S !== 'undefined' && S.ui && S.ui.lang === 'en' ? 'en' : 'es');   // idioma de la interfaz: es, en o gl
const nf = n => n.toLocaleString(LOC());
const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');   // sin mayúsculas ni acentos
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
  fwd: '<path d="M9 18l6-6-6-6"/>',
  now: '<path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/>',
  panel: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M9 4v16"/>',
  pin: '<path d="M12 17v5M5 17h14l-2-4V6l1.5-3h-13L7 6v7z"/>',
  chev: '<path d="M6 9l6 6 6-6"/>',
  image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="M21 15l-5-5L5 21"/>',
  mic: '<path d="M12 2a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3zM19 11a7 7 0 0 1-14 0M12 18v4"/>',
  playlist: '<path d="M3 6h13M3 12h9M3 18h7M20 15V5"/><circle cx="17" cy="16.5" r="3"/>',
  queue: '<rect x="3" y="4" width="18" height="6" rx="1.5"/><path d="M3 15h18M3 20h18"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  speaker: '<rect x="5" y="2" width="14" height="20" rx="2.5"/><circle cx="12" cy="14" r="4"/><path d="M12 6.5h.01"/>',
  trend: '<path d="M3 17l6-6 4 4 8-8M15 7h6v6"/>',
  chart: '<path d="M5 20V11M12 20V4M19 20v-6M2 20h20"/>',
  home: '<path d="M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5"/>',
  unplayed: '<circle cx="12" cy="12" r="9.5" stroke-dasharray="3.2 3.4"/><path d="M10 8.5l5.5 3.5-5.5 3.5z"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3.5 2"/>',
  hourglass: '<path d="M6 3h12M6 21h12M7 3v3.5a5 5 0 0 0 10 0V3M7 21v-3.5a5 5 0 0 1 10 0V21"/>',
  blend: '<circle cx="9" cy="12" r="6"/><circle cx="15" cy="12" r="6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  expand: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  open: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
};
const icon = n => `<svg class="i" viewBox="0 0 24 24">${ICONS[n] || ''}</svg>`;
$$('i[data-i]').forEach(e => { e.outerHTML = icon(e.dataset.i); });

/* ------------------------------------------------------------ estado */
const FIELDS = ['id', 'title', 'artist', 'album', 'genre', 'gsrc', 'year', 'dur', 'bpm', 'conf', 'key', 'energy',
  'start', 'intro', 'outro', 'end', 'fb', 'status', 'liked', 'plays', 'added', 'trackno', 'lastPlayed', 'albumartist', 'family', 'loud',
  'path', 'size', 'mtime', 'bitrate', 'srate', 'composer', 'comment', 'label', 'rating', 'cues', 'sect', 'euser'];
const S_DEF = { mode: 'player', vol: 0.9, muted: false, auto: false, vibe: 0, shuffle: false, repeat: 'off',
  fade: 0, strict: 1, scope: 'context', mixLen: 64, bassSwap: 'mid', sideW: 0, queueW: 0, normalize: true, autoSync: true, autoBass: true, queueOpen: true, last: null, queue: [],
  sideC: false, queueC: false, waveDJ: 'color', wavePlayer: 'gris', colW: {}, setTab: 'player', quant: true, gridSort: {}, listOrder: [],
  navLists: null, startView: 'home', dblAct: 'play', seekStep: 5, lyrOnline: false, lyrSize: 1, recFmt: 'flac', keylock: true, gapless: true, cueSink: null, midi: {}, midiOn: false };
const S = Object.assign({}, S_DEF,
  (() => { try { return JSON.parse(localStorage.getItem('cabina') || '{}'); } catch (e) { return {}; } })());
S.viz = vizLoad(S.viz);
const UI_DEF = { fStyle: false, fBpm: false, fKey: false, fCompat: false, tint: true, theme: 'dark', accent: '#ff6a3d', tintAmt: 100, motion: 'full', fYear: true, navStyle: 'new', density: 'comfy', lang: 'es' };   // filtros junto al buscador: ocultos de entrada
S.ui = Object.assign({}, UI_DEF, S.ui);
if (S.ui.tint == null) S.ui.tint = true;
document.documentElement.dataset.theme = S.ui.theme;   // cuanto antes, para que no parpadee el tema
/* Partes de la cabina que se pueden esconder si no se usan. */
const BOOTH_DEF = { tempo: true, cues: true, loop: true, nudge: true, eq: true, auto: true, phase: true, sect: true, fx: true, pfl: true, pitch: true };
S.booth = Object.assign({}, BOOTH_DEF, S.booth);
function applyBooth() { const el = document.getElementById('app'); for (const k in BOOTH_DEF) el.classList.toggle('nb-' + k, !S.booth[k]); }
applyBooth();
S.tours = Object.assign({ basic: false, booth: false, eq: false }, S.tours);   // recorridos ya vistos
let tour = null;
if (!['flac', 'wav', 'mp3'].includes(S.recFmt)) S.recFmt = 'flac';
S.eq = Object.assign(eqDef(), S.eq);
const save = () => { try { localStorage.setItem('cabina', JSON.stringify(S)); } catch (e) { /* sin almacenamiento */ } };

const ROWH = () => (S.mode === 'dj' ? 44 : S.ui.density === 'compact' ? 34 : 52);
const T = new Map();
let all = [], rev = 0, families = [], albums = new Map(), artists = new Map(), lists = [];
let view = { type: 'songs' }, viewIds = null, viewInfo = { title: 'Canciones' }, sort = { col: null, dir: 1 }, shown = [];
let sel = new Set(), lastSel = null;
let queue = S.queue || [], ctx = null, autoNext = null, hist = [];
let mixMap = new Map(), mixFor = null;
const app = $('#app');

const yearOf = y => { const m = /(19|20)\d\d/.exec(String(y || '')); return m ? +m[0] : 0; };
const decName = d => 'Años ' + (d < 2000 ? String(d % 100).padStart(2, '0') : d);
let YST = { rev: -1, m: null };
function yearStats() {                                       // año → canciones y álbumes
  if (YST.rev !== rev) {
    const m = new Map();
    for (const t of all) { let s = m.get(t.yr); if (!s) m.set(t.yr, s = { n: 0, al: new Set() }); s.n++; if (t.akey) s.al.add(t.akey); }
    YST = { rev, m };
  }
  return YST.m;
}
const yrRange = v => (!v ? null : v[0] === 'd' ? [+v.slice(1), +v.slice(1) + 9] : [+v, +v]);
/* Barra lateral nueva: dos entradas que abren una página con pestañas. */
const HUBS = { lib: ['Biblioteca', 'music', ['albums', 'songs', 'styles', 'years'], []],
  you: ['Para ti', 'spark', ['mix', 'history', 'top'], ['recent', 'rated', 'never', 'forgot']] };
const HUB_DETAIL = { album: 'lib', style: 'lib', year: 'lib' };
const HUB_SHORT = { mix: 'Afines', recent: 'Recientes' };
const hubTab = t => (HUBS.lib[2].includes(t) ? 'lib' : HUBS.you[2].includes(t) || HUBS.you[3].includes(t) ? 'you' : '');
const hubOf = t => hubTab(t) || HUB_DETAIL[t] || '';
const navNew = () => S.ui.navStyle !== 'classic';
function toTrack(a) {
  const t = T.get(a[0]) || {};
  FIELDS.forEach((f, i) => { t[f] = a[i]; });
  t.yr = yearOf(t.year);
  t.search = plain(`${t.title} ${t.artist} ${t.album} ${t.genre} ${t.yr || ''}`);
  t.akey = t.album ? (t.album + '\u0001' + (t.albumartist || t.artist)).toLowerCase() : '';
  const pth = t.path || '', k = Math.max(pth.lastIndexOf('\\'), pth.lastIndexOf('/'));
  t.file = pth.slice(k + 1); t.folder = pth.slice(0, Math.max(0, k));
  const dot = t.file.lastIndexOf('.');
  t.format = dot > 0 ? t.file.slice(dot + 1).toUpperCase() : '';
  t.disc = Math.floor((t.trackno || 0) / 1000); t.tno = (t.trackno || 0) % 1000;
  if (!Array.isArray(t.cues)) { try { t.cues = t.cues ? JSON.parse(t.cues) : []; } catch (e) { t.cues = []; } }
  if (typeof t.sect === 'string') { try { t.sect = t.sect ? JSON.parse(t.sect) : null; } catch (e) { t.sect = null; } }
  return t;
}
function rebuildIndex() {
  albums = new Map(); artists = new Map();
  for (const t of all) {
    if (t.akey) {
      let a = albums.get(t.akey);
      if (!a) albums.set(t.akey, a = { key: t.akey, name: t.album, artist: t.albumartist || t.artist, ids: [], cover: t.id, year: t.year, added: 0 });
      a.ids.push(t.id);
      if (t.added > a.added) a.added = t.added;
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
const NAMES = { songs: 'Canciones', albums: 'Álbumes', artists: 'Artistas', styles: 'Géneros', lists: 'Listas', mix: 'Afines a lo que suena',
  liked: 'Me gusta', recent: 'Añadidas hace poco', history: 'Historial', top: 'Más escuchadas',
  rated: 'Mejor valoradas', never: 'Sin escuchar', forgot: 'Hace mucho que no suenan', years: 'Años', eq: 'Ecualizador', now: 'Sonando ahora', stats: 'Estadísticas', home: 'Inicio' };
const isPage = () => view.type === 'eq' || view.type === 'now' || view.type === 'stats' || view.type === 'home';
const isGrid = () => ['albums', 'artists', 'styles', 'lists', 'years'].includes(view.type);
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
    case 'rated': list = all.filter(t => t.rating >= 4).sort((a, b) => b.rating - a.rating || b.plays - a.plays); break;
    case 'never': list = all.filter(t => !t.plays); native = false; break;
    case 'forgot': { const lim = Date.now() / 1000 - 180 * 86400; list = all.filter(t => t.plays > 0 && t.lastPlayed < lim).sort((a, b) => a.lastPlayed - b.lastPlayed).slice(0, 300); break; }
    case 'mix':
      list = cur ? all.filter(t => (mixMap.get(t.id) || 0) >= 35).sort((a, b) => mixMap.get(b.id) - mixMap.get(a.id)).slice(0, 300) : [];
      info.sub = cur ? `Lo que mejor mezcla con «${esc(cur.title)}»` : 'Pon una canción y aquí verás con qué mezclarla';
      break;
    case 'list': list = (viewIds || []).map(id => T.get(id)).filter(Boolean); info = { title: v.name, kind: 'Lista' }; break;
    case 'ids': list = v.ids.map(id => T.get(id)).filter(Boolean); info = { title: v.name, kind: v.kind || 'Revisión', sub: v.sub }; break;
    case 'album': {
      const a = albums.get(v.key);
      list = a ? a.ids.map(id => T.get(id)).filter(Boolean).sort(byAlbum) : [];
      info = { title: a ? a.name : 'Álbum', kind: 'Álbum', cover: a && a.cover, artist: a && a.artist, year: a && a.year };
      break;
    }
    case 'artist': list = all.filter(t => t.artist === v.key).sort(byAlbum); info = { title: v.key, kind: 'Artista', cover: (artists.get(v.key) || {}).cover, round: true }; break;
    case 'year': {
      const a = v.key, b = v.to || v.key;
      list = all.filter(t => t.yr >= a && t.yr <= b).sort((x, y) => x.yr - y.yr || byAlbum(x, y));
      info = { title: !a ? 'Sin año' : b > a ? `${a}–${b}` : String(a), kind: b > a ? 'Época' : 'Año' };
      break;
    }
    case 'style': list = all.filter(t => t.family === v.key); native = false; info = { title: families[v.key] || 'Estilo', kind: 'Estilo' }; break;
  }
  return { list, native, info };
}

function markNav() {
  const hb = $('#nav [data-home]'); if (hb) hb.classList.toggle('on', view.type === 'home');
  $$('#nav button[data-hub]').forEach(b => b.classList.toggle('on', hubOf(view.type) === b.dataset.hub));
  const lh = $('#nav [data-lists]'); if (lh) lh.classList.toggle('on', view.type === 'lists');
  $$('#nav button[data-view]').forEach(b => b.classList.toggle('on', b.dataset.view === view.type || (b.dataset.view === 'viz' && VZ.on)
    || (b.dataset.list && view.type === 'list' && view.id === b.dataset.list)
    || (b.dataset.view === 'albums' && view.type === 'album') || (b.dataset.view === 'artists' && view.type === 'artist') || (b.dataset.view === 'styles' && view.type === 'style') || (b.dataset.view === 'years' && view.type === 'year') || (b.dataset.view === 'lists' && view.type === 'list')));
}
function refresh() {
  markNav(); renderHub(); $('#vhExtra').hidden = true;
  const grid = isGrid(), page = isPage();
  $('#thead').hidden = $('#tbody').hidden = grid || page;
  $('#grid').hidden = !grid;
  if (!grid && $('#grid').firstChild) $('#grid').textContent = '';   // fuera de la rejilla no se guardan sus cientos de carátulas
  $('#eqPage').hidden = view.type !== 'eq';
  $('#nowPage').hidden = view.type !== 'now';
  $('#statsPage').hidden = view.type !== 'stats';
  $('#homePage').hidden = view.type !== 'home';
  $('#viewHead').hidden = page; $('#top').hidden = page && view.type !== 'home';
  if (view.type === 'home') { UI_FILTERS.forEach(([k, s]) => { $(s).style.display = 'none'; }); $('#clearFilters').hidden = true; }
  $$('[data-cmd=now]').forEach(b => b.classList.toggle('on', view.type === 'now'));
  if (page) { $('#empty').hidden = true; if (view.type === 'now') renderNow(true); else if (view.type === 'stats') renderStats(); else if (view.type === 'home') renderHome(); else if (view.type === 'eq' && !$('#eqCv')) renderEq(); return; }
  $('#rows').classList.toggle('manual', manualList());
  UI_FILTERS.forEach(([k, s]) => { $(s).style.display = (grid && !(k === 'fYear' && view.type === 'albums')) || !S.ui[k] ? 'none' : ''; });
  if (grid) return renderGrid();
  const cur = Engine.cur;
  const Q = qParse($('#search').value), words = Q.toks;
  const fs = $('#fStyle').value, k = $('#fKey').value, lo = +$('#fBpmMin').value || 0, hi = +$('#fBpmMax').value || 1e9;
  const compat = $('#fCompat').checked && cur, dj = S.mode === 'dj', fy = yrRange($('#fYear').value);
  $('#clearFilters').hidden = !(words.length || fs || k || fy || lo || hi < 1e9 || $('#fCompat').checked);
  const { list, native, info } = baseTracks();
  viewInfo = info;
  shown = list.filter(t => {
    if (fs !== '' && t.family !== +fs) return false;
    if (k && t.key !== k) return false;
    if (fy && !(t.yr >= fy[0] && t.yr <= fy[1])) return false;
    if ((lo || hi < 1e9) && !(t.bpm >= lo && t.bpm <= hi)) return false;
    if (words.length && !qTest(Q, t.search)) return false;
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
      : COLDEF[c] && COLDEF[c].val ? COLDEF[c].val : t => (typeof t[c] === 'string' ? t[c].toLowerCase() : t[c]);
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
  const L = view.type === 'list' ? lists.find(l => l.id === view.id) : null, mine = L && L.kind === 'user';
  if (L) acts += `<button class="btn ${isPinned(L.id) ? 'on' : ''}" data-vh="pin">${icon('pin')}${isPinned(L.id) ? 'Fijada' : 'Fijar'}</button>`;
  if (L && L.kind === 'smart') acts += `<button class="btn" data-vh="rules">${icon('spark')}Editar reglas</button>`;
  if (L) acts += `<button class="btn" data-vh="export">Exportar .m3u</button>`;
  if (L) acts += `<button class="btn" data-vh="delete">${L.kind === 'file' ? 'Quitar lista' : 'Borrar lista'}</button>`;
  let cover = i.cover ? `<div class="vh-cover ${i.round ? 'round' : ''}" style="background-image:url(/api/cover/${i.cover}?s=400)"></div>` : '';
  if (L) {                                               // carátula propia, o el mosaico de sus primeras canciones
    const imgs = L.cover ? `<img src="/api/listcover/${L.id}?v=${L.cover}" alt="">` : (L.covers.length === 4 ? L.covers : L.covers.slice(0, 1)).map(c => `<img src="/api/cover/${c}?s=400" onerror="this.remove()" alt="">`).join('');
    cover = `<button class="vh-cover edit ${L.covers.length === 4 && !L.cover ? 'mosaic' : ''}" data-vh="cover" aria-label="Cambiar la carátula de la lista">${icon('playlist')}${imgs}<span>${icon('image')}Elegir imagen</span></button>`;
  }
  const title = mine ? `<h1 class="editable" data-edit="name" spellcheck="false">${esc(i.title)}</h1>` : `<h1>${esc(i.title)}</h1>`;
  const descr = L ? `<div class="vh-descr editable ${L.descr ? '' : 'empty'}" data-edit="descr" spellcheck="false" data-ph="Añade una descripción">${esc(L.descr || '')}</div>` : '';
  $('#viewHead').className = L ? 'list' : '';
  $('#viewHead').innerHTML = (drill ? `<button class="ic" data-vh="back" aria-label="Volver">${icon('back')}</button>` : '')
    + cover
    + `<div class="vh-text">${i.kind ? `<div class="vh-kind">${i.kind}${L && L.kind === 'file' ? ' · de un archivo .m3u' : L && L.kind === 'smart' ? ' automática' : ''}</div>` : ''}${title}${descr}<div class="vh-sub">${sub}</div></div>`
    + (n || L || hubHtml() ? `<div class="vh-acts">${hubHtml()}${n || L ? acts : ''}${L && L.cover ? '<button class="btn" data-vh="nocover">Quitar imagen</button>' : ''}</div>` : '');
  /* la cabecera toma el color de la carátula */
  const vh = $('#viewHead'), tid = i.cover || (L && !L.cover && L.covers[0]) || 0, v0 = view;
  vh.style.removeProperty('--vh-tint');
  if (tid && S.ui.tint) coverTint(tid, c => { if (view === v0) { vh.style.setProperty('--vh-tint', c); vh.classList.add('tinted'); } });
  /* en un artista, sus álbumes antes de las canciones */
  const ex = $('#vhExtra');
  if (view.type === 'artist' && !$('#search').value.trim()) {
    const cnt = new Map();
    shown.forEach(t => { if (t.akey) cnt.set(t.akey, (cnt.get(t.akey) || 0) + 1); });
    const al = [...cnt.keys()].map(k => albums.get(k)).filter(Boolean).sort((a, b) => yearOf(b.year) - yearOf(a.year) || a.name.localeCompare(b.name));
    ex.hidden = al.length < 2;
    ex.innerHTML = al.map(a => `<button data-key="${esc(a.key)}"><span class="th">${icon('disc')}<img loading="lazy" src="/api/cover/${a.cover}?s=240" onerror="this.remove()" alt=""></span><b>${esc(a.name)}</b><small>${yearOf(a.year) ? yearOf(a.year) + ' · ' : ''}${cnt.get(a.key)} ${cnt.get(a.key) === 1 ? 'canción' : 'canciones'}</small></button>`).join('');
  }
}
const TINTS = new Map();
function coverTint(id, cb) {                                  // color medio de la carátula, dando más peso a los tonos vivos
  if (TINTS.has(id)) return cb(TINTS.get(id));
  const im = new Image();
  im.onload = () => {
    try {
      const c = document.createElement('canvas'); c.width = c.height = 12;
      const g = c.getContext('2d', { willReadFrequently: true });
      g.drawImage(im, 0, 0, 12, 12);
      const d = g.getImageData(0, 0, 12, 12).data;
      let r = 0, gr = 0, b = 0, w = 0;
      for (let k = 0; k < d.length; k += 4) { const q = (Math.max(d[k], d[k + 1], d[k + 2]) - Math.min(d[k], d[k + 1], d[k + 2])) / 255 + 0.05; r += d[k] * q; gr += d[k + 1] * q; b += d[k + 2] * q; w += q; }
      const col = `rgb(${Math.round(r / w)} ${Math.round(gr / w)} ${Math.round(b / w)})`;
      if (TINTS.size > 300) TINTS.clear();
      TINTS.set(id, col); cb(col);
    } catch (e) { /* sin color: la cabecera se queda como estaba */ }
  };
  im.src = `/api/cover/${id}?s=96`;
}
$('#vhExtra').onclick = e => { const b = e.target.closest('[data-key]'); if (b) setView({ type: 'album', key: b.dataset.key }); };
/* Título y descripción de una lista: se editan escribiendo encima; Enter o salir del campo guarda, Esc descarta. */
$('#viewHead').addEventListener('click', e => {
  const el = e.target.closest('.editable');
  if (!el || el.isContentEditable) return;
  el.dataset.old = el.textContent; el.contentEditable = 'plaintext-only'; el.classList.remove('empty'); el.focus();
  const r = document.createRange(); r.selectNodeContents(el); r.collapse(false); getSelection().removeAllRanges(); getSelection().addRange(r);
});
$('#viewHead').addEventListener('keydown', e => {
  const el = e.target.closest('.editable');
  if (!el) return;
  e.stopPropagation();
  if (e.key === 'Enter') { e.preventDefault(); el.blur(); }
  else if (e.key === 'Escape') { el.textContent = el.dataset.old; el.blur(); }
});
$('#viewHead').addEventListener('focusout', async e => {
  const el = e.target.closest('.editable');
  if (!el || !el.isContentEditable) return;
  el.contentEditable = 'false';
  const v = el.textContent.replace(/\s+/g, ' ').trim(), old = (el.dataset.old || '').trim();
  if (el.dataset.edit === 'name') {
    if (!v || v === old) { el.textContent = old; return; }
    await post(`/api/playlist/${view.id}/rename`, { name: v }); view.name = v; viewInfo.title = v;
  } else {
    if (v === old) { el.classList.toggle('empty', !v); return; }
    await post('/api/listmeta', { id: view.id, descr: v });
  }
  await loadLists(); renderViewHead();
});
function pickListCover() {                                 // imagen del disco → se reduce a 600 px y se guarda en Sintonía (no en tus archivos)
  const inp = Object.assign(document.createElement('input'), { type: 'file', accept: 'image/*' });
  inp.onchange = () => {
    const f = inp.files[0];
    if (!f) return;
    const img = new Image();
    img.onload = async () => {
      const s = Math.min(img.width, img.height), cv = Object.assign(document.createElement('canvas'), { width: 600, height: 600 });
      cv.getContext('2d').drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, 600, 600);
      URL.revokeObjectURL(img.src);
      try { await post('/api/listmeta', { id: view.id, cover: cv.toDataURL('image/jpeg', 0.86) }); await loadLists(); renderViewHead(); }
      catch (err) { toast('No se pudo guardar la imagen'); }
    };
    img.onerror = () => toast('Ese archivo no es una imagen que se pueda abrir');
    img.src = URL.createObjectURL(f);
  };
  inp.click();
}
$('#viewHead').onclick = async e => {
  const go = e.target.closest('[data-go]');
  if (go) return setView({ type: go.dataset.go, key: go.dataset.key });
  const a = e.target.closest('[data-vh]');
  if (!a) return;
  const v = a.dataset.vh;
  if (v === 'play' && shown.length) { setShuffle(false); playFrom(shown[0]); }
  else if (v === 'shuffle' && shown.length) { setShuffle(true); playFrom(shown[Math.floor(Math.random() * shown.length)]); }
  else if (v === 'gdir') { const g = gsort(view.type); S.gridSort[view.type] = { k: g.k, dir: -g.dir }; save(); renderGrid(); }
  else if (v === 'back') setView({ type: { album: 'albums', artist: 'artists', style: 'styles', list: 'lists' }[view.type] });
  else if (v === 'cover') pickListCover();
  else if (v === 'nocover') { await post('/api/listmeta', { id: view.id, cover: '' }); await loadLists(); renderViewHead(); }
  else if (v === 'pin') togglePin(view.id);
  else if (v === 'delete') { if (await deleteList(view.id)) setView({ type: 'lists' }); }
  else if (v === 'restorem3u') { const r = await post('/api/filelist/restore'); await loadLists(); refresh(); toast(r && r.n === 1 ? 'Lista recuperada' : 'Listas recuperadas'); }
  else if (v === 'rules') smartOpen(view.id);
  else if (v === 'newsmart') smartOpen(null);
  else if (v === 'export') exportM3u(view.name, shown);
  else if (v === 'newlist') { if (await makeList(await askText('Nombre de la nueva lista', '', 'Crear'))) refresh(); }
};

/* ------------------------------------------------------------ columnas configurables */
const dateS = s => (s ? new Date(s * 1000).toLocaleDateString(LOC(), { day: '2-digit', month: '2-digit', year: '2-digit' }) : '');
const cDim = v => `<span class="dimc">${esc(v)}</span>`;
const cNum = v => `<span class="num dimc">${v || ''}</span>`;
const famName = t => (t.family >= 0 ? families[t.family] || '' : '');
/* n: cabecera · full: nombre en el menú · w: ancho · pri: cuanto mayor, antes se oculta si no cabe · desc: ordena primero de mayor a menor */
const COLDEF = {
  title: { n: 'Título', w: 'minmax(160px, 5fr)', pri: 0, cell: (t, x) => `<span class="tt">${thumb(t.id)}<span class="tx"><span class="t1">${esc(t.title)}</span>${x.artist ? '' : `<span class="t2"><span class="link" data-go="artist" data-key="${esc(t.artist)}">${esc(t.artist)}</span></span>`}</span></span>` },
  artist: { n: 'Artista', w: 'minmax(90px, 2fr)', pri: 3, cell: t => `<span class="dimc"><span class="link" data-go="artist" data-key="${esc(t.artist)}">${esc(t.artist)}</span></span>` },
  album: { n: 'Álbum', w: 'minmax(90px, 2fr)', pri: 5, cell: t => `<span class="dimc">${t.akey ? `<span class="link" data-go="album" data-key="${esc(t.akey)}">${esc(t.album)}</span>` : ''}</span>` },
  albumartist: { n: 'Artista del álbum', w: 'minmax(90px, 1.5fr)', cell: t => cDim(t.albumartist) },
  genre: { n: 'Género', w: 'minmax(80px, 1.5fr)', pri: 5, cell: t => `<span class="dimc ${t.gsrc === 'est' ? 'est' : ''}">${esc(t.genre || famName(t))}</span>` },
  family: { n: 'Estilo', w: 'minmax(80px, 1.5fr)', cell: t => cDim(famName(t)), val: t => famName(t).toLowerCase() },
  year: { n: 'Año', w: '44px', num: 1, cell: t => cNum(esc(t.year)) },
  tno: { n: 'N.º', full: 'N.º de pista', w: '34px', num: 1, cell: t => cNum(t.tno), val: t => t.trackno || null },
  disc: { n: 'Disco', w: '42px', num: 1, cell: t => cNum(t.disc), val: t => t.disc || null },
  dur: { n: 'Dur.', full: 'Duración', w: '46px', num: 1, pri: 1, cell: t => cNum(fmt(t.dur)) },
  composer: { n: 'Compositor', w: 'minmax(90px, 1.5fr)', cell: t => cDim(t.composer) },
  comment: { n: 'Comentario', w: 'minmax(100px, 2fr)', cell: t => cDim(t.comment) },
  label: { n: 'Sello', w: 'minmax(80px, 1.5fr)', cell: t => cDim(t.label) },
  bpm: { n: 'BPM', w: '50px', num: 1, pri: 2, cell: t => `<span class="num ${t.status === 1 ? '' : 'pending'}">${t.status === 1 ? (Math.round(t.bpm * 10) / 10) : t.status === 2 ? '–' : '···'}</span>`, val: t => (t.status === 1 ? t.bpm : null) },
  key: { n: 'Tono', full: 'Tono (Camelot)', w: '44px', pri: 2, cell: t => `<span>${t.status === 1 ? `<span class="keychip" style="background:${keyColor(t.key)}">${t.key}</span>` : ''}</span>`, val: t => { const k = keyParts(t.key); return k ? k[0] * 2 + (k[1] === 'B' ? 1 : 0) : null; } },
  energy: { n: 'Energía', w: '56px', pri: 6, desc: 1, cell: t => `<span>${t.status === 1 ? '<span class="energy">' + Array.from({ length: 10 }, (_, j) => `<i class="${j < t.energy ? 'on' : ''}" style="height:${4 + j}px"></i>`).join('') + '</span>' : ''}</span>`, val: t => (t.status === 1 ? t.energy : null) },
  match: { n: 'Mezcla', full: 'Mezcla con lo que suena', w: '62px', pri: 4, desc: 1, val: t => mixMap.get(t.id),
    cell: (t, x) => { const m = mixMap.get(t.id); return `<span>${m == null || !x.cur || x.isCur ? '' : `<div class="match"><div class="mb"><i style="width:${m}%;background:hsl(${Math.round(m * 1.3)} 65% 52%)"></i></div>${m}</div>`}</span>`; } },
  liked: { n: '♥', full: 'Me gusta', w: '26px', pri: 3, desc: 1, cell: t => `<button class="heart ${t.liked ? 'on' : ''}" data-act="like" aria-label="Me gusta">${icon('heart')}</button>` },
  rating: { n: 'Valoración', w: '82px', desc: 1, cell: t => `<span class="stars">${[1, 2, 3, 4, 5].map(k => `<button data-act="rate" data-v="${k}" class="${k <= (t.rating || 0) ? 'on' : ''}" aria-label="${k} de 5">★</button>`).join('')}</span>` },
  plays: { n: 'Repr.', full: 'Reproducciones', w: '46px', num: 1, desc: 1, cell: t => cNum(t.plays) },
  lastPlayed: { n: 'Última', full: 'Última escucha', w: '66px', num: 1, desc: 1, cell: t => cNum(dateS(t.lastPlayed)), val: t => t.lastPlayed || null },
  added: { n: 'Añadida', full: 'Fecha de añadida', w: '66px', num: 1, desc: 1, cell: t => cNum(dateS(t.added)) },
  format: { n: 'Formato', w: '54px', cell: t => cDim(t.format) },
  bitrate: { n: 'kbps', full: 'Bitrate (kbps)', w: '44px', num: 1, desc: 1, cell: t => cNum(t.bitrate), val: t => t.bitrate || null },
  srate: { n: 'kHz', full: 'Frecuencia de muestreo', w: '40px', num: 1, desc: 1, cell: t => cNum(t.srate ? (t.srate / 1000).toFixed(1) : ''), val: t => t.srate || null },
  size: { n: 'Tamaño', w: '62px', num: 1, desc: 1, cell: t => cNum(t.size ? (t.size / 1048576).toFixed(1) + ' MB' : ''), val: t => t.size || null },
  file: { n: 'Archivo', full: 'Nombre de archivo', w: 'minmax(120px, 2fr)', cell: t => cDim(t.file) },
  folder: { n: 'Carpeta', w: 'minmax(120px, 2fr)', cell: t => cDim(t.folder) },
  mtime: { n: 'Modificado', full: 'Fecha de modificación', w: '70px', num: 1, desc: 1, cell: t => cNum(dateS(t.mtime)) },
};
for (const c of Object.values(COLDEF)) { c.min = parseInt(/(\d+)px/.exec(c.w)[1], 10); if (c.pri == null) c.pri = 7; }
const COL_GROUPS = [['Canción', ['title', 'artist', 'album', 'albumartist', 'genre', 'family', 'year', 'tno', 'disc', 'dur', 'composer', 'comment', 'label']],
  ['Mezcla', ['bpm', 'key', 'energy', 'match']], ['Tú', ['liked', 'rating', 'plays', 'lastPlayed', 'added']],
  ['Archivo', ['format', 'bitrate', 'srate', 'size', 'file', 'folder', 'mtime']]];
const COL_DEFAULT = ['title', 'album', 'genre', 'bpm', 'key', 'energy', 'match', 'liked', 'dur'];
if (!S.cols) S.cols = {};
for (const m of ['player', 'dj']) {
  S.cols[m] = (S.cols[m] || COL_DEFAULT).filter((id, i, a) => COLDEF[id] && a.indexOf(id) === i);
  if (!S.cols[m].includes('title')) S.cols[m].unshift('title');
}
let visCols = COL_DEFAULT, artistCol = false;
/* Decide qué columnas caben (pick) y fija los anchos; las filas los heredan por CSS. */
function layoutCols(pick = true) {
  const actW = S.mode === 'dj' ? 146 : 90, wOf = id => S.colW[id] || COLDEF[id].min, c = $('#content');
  if (pick) { visCols = S.cols[S.mode].slice(); artistCol = visCols.includes('artist'); }
  // ninguna columna elegida se esconde: si no caben, la tabla se desplaza en horizontal
  const tw = 40 + 30 + actW + visCols.reduce((s, id) => s + wOf(id), 0) + (visCols.length + 1) * 12;
  c.style.setProperty('--cols', ['30px', ...visCols.map(id => (S.colW[id] ? S.colW[id] + 'px' : COLDEF[id].w)), `minmax(${actW}px, auto)`].join(' '));
  c.style.setProperty('--tw', tw + 'px');
  c.classList.toggle('hx', tw > $('#tbody').clientWidth && $('#tbody').clientWidth > 0);
}
function renderHead() {
  if (Sort.busy === 'cols') return;
  layoutCols();
  $('#thead').innerHTML = '<div class="tr"><span>#</span>' + visCols.map(id => {
    const c = COLDEF[id], on = sort.col === id;
    return `<span data-col="${id}" class="hc ${c.num ? 'num' : ''} ${on ? 'sorted' : ''}">${c.n}${on ? (sort.dir > 0 ? ' ▴' : ' ▾') : ''}<i class="cw"></i></span>`;
  }).join('') + '<span></span></div>';
}
function relayout() { if (!isGrid() && view.type !== 'eq') { renderHead(); renderRows(); } }
function colMenu(x, y) {
  const set = S.cols[S.mode];
  let h = `<div class="mt">Columnas del modo ${S.mode === 'dj' ? 'Cabina' : 'Reproductor'}</div>`;
  for (const [name, ids] of COL_GROUPS) h += `<div class="mt sub">${name}</div>` + ids.map(id => `<button class="chk ${set.includes(id) ? 'on' : ''}" data-act="col:${id}" ${id === 'title' ? 'disabled' : ''}>${esc(COLDEF[id].full || COLDEF[id].n)}</button>`).join('');
  h += '<hr><button data-act="colauto">Anchos automáticos</button><button data-act="colreset">Restablecer columnas</button>';
  popMenu(h, x, y, act => {
    if (act === 'colauto') S.colW = {};
    else if (act === 'colreset') { S.cols[S.mode] = COL_DEFAULT.slice(); S.colW = {}; }
    else {
      const id = act.slice(4), i = set.indexOf(id);
      if (i >= 0) set.splice(i, 1); else set.push(id);
      const st = $('#menu').scrollTop;
      colMenu(x, y);
      $('#menu').scrollTop = st;
    }
    save(); relayout();
    if (act.startsWith('col:') && set.includes(act.slice(4)) && !visCols.includes(act.slice(4))) toast('No cabe ahora mismo: ensancha la ventana, pliega un panel o quita otra columna');
  }, 'cols');
}
(() => {
  const th = $('#thead');
  let colResize = false;
  th.addEventListener('click', e => {
    const sp = e.target.closest('[data-col]');
    if (!sp || colResize || e.target.classList.contains('cw')) return;
    const c = sp.dataset.col, first = COLDEF[c].desc ? -1 : 1;
    if (sort.col === c) sort = sort.dir === first ? { col: c, dir: -sort.dir } : { col: null, dir: 1 };
    else sort = { col: c, dir: first };
    refresh();
  });
  th.addEventListener('contextmenu', e => { e.preventDefault(); colMenu(e.clientX, e.clientY); });
  th.addEventListener('mousedown', e => { if (e.target.classList.contains('cw')) e.preventDefault(); });
  th.addEventListener('pointerdown', e => {
    const h = e.target;
    if (!h.classList.contains('cw') || e.button) return;
    const sp = h.parentNode, id = sp.dataset.col, x0 = e.clientX, w0 = sp.offsetWidth;
    let moved = false;
    colResize = true; h.setPointerCapture(e.pointerId); document.body.classList.add('resizing');
    const move = ev => { if (Math.abs(ev.clientX - x0) < 2 && !moved) return; moved = true; S.colW[id] = Math.round(clamp(w0 + ev.clientX - x0, 26, 900)); layoutCols(false); };
    const up = () => {
      h.removeEventListener('pointermove', move); document.body.classList.remove('resizing');
      setTimeout(() => { colResize = false; }, 0);
      if (moved) { save(); relayout(); }
    };
    h.addEventListener('pointermove', move);
    h.addEventListener('pointerup', up, { once: true });
  });
  th.addEventListener('dblclick', e => { if (e.target.classList.contains('cw')) { delete S.colW[e.target.parentNode.dataset.col]; save(); relayout(); } });
  sortable(th, { name: 'cols', item: '.hc', noScroll: true, canStart: (el, e) => !e.target.classList.contains('cw'),
    onMove: els => { visCols = els.map(el => el.dataset.col); layoutCols(false); renderRows(); },      // las filas siguen a la cabecera
    onEnd: els => {
      const old = S.cols[S.mode], out = els.map(el => el.dataset.col);
      old.forEach((id, i) => {                             // las que no caben conservan su sitio relativo
        if (out.includes(id)) return;
        const prev = old.slice(0, i).reverse().find(x => out.includes(x));
        out.splice(prev ? out.indexOf(prev) + 1 : 0, 0, id);
      });
      S.cols[S.mode] = out; save(); relayout();
    } });
  new ResizeObserver(relayout).observe($('#content'));
})();

function rowHtml(t, i, cur) {
  const isCur = cur && cur.id === t.id, x = { cur, isCur, artist: artistCol };
  return `<div class="tr ${isCur ? 'playing' : ''} ${sel.has(t.id) ? 'sel' : ''}" data-id="${t.id}" data-i="${i}" draggable="true">
    <span class="ix" data-act="play">${isCur ? '<span class="eqz"><i></i><i></i><i></i></span>' : `<b>${i + 1}</b>`}${icon('play')}</span>
    ${visCols.map(id => COLDEF[id].cell(t, x)).join('')}
    <span class="acts"><button class="ld" data-act="deck0" aria-label="Cargar en el plato A">A</button><button class="ld" data-act="deck1" aria-label="Cargar en el plato B">B</button><button data-act="next" aria-label="Reproducir a continuación">${icon('queueNext')}</button><button data-act="add" aria-label="Añadir a la cola">${icon('plus')}</button><button data-act="menu" aria-label="Más">${icon('more')}</button></span>
  </div>`;
}
function renderRows() {
  if (isGrid() || Sort.busy === 'rows') return;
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
$('#tbody').addEventListener('scroll', () => { $('#thead').scrollLeft = $('#tbody').scrollLeft; requestAnimationFrame(renderRows); });
window.addEventListener('resize', () => waveImgs.clear());

/* Orden de las rejillas (álbumes, artistas, listas, estilos). */
const GSORT = {
  albums: [['name', 'Nombre'], ['artist', 'Artista'], ['year', 'Año'], ['n', 'N.º de canciones'], ['added', 'Añadido hace poco']],
  artists: [['name', 'Nombre'], ['n', 'N.º de canciones']],
  lists: [['manual', 'Mi orden (arrastra)'], ['created', 'Creadas hace poco'], ['name', 'Nombre'], ['n', 'N.º de canciones']],
  styles: [['n', 'N.º de canciones'], ['name', 'Nombre']],
  years: [['year', 'Año'], ['n', 'N.º de canciones']],
};
const GDESC = { year: 1, n: 1, added: 1, created: 1 };
function gsort(type) { const k = GSORT[type][0][0]; return S.gridSort[type] || { k, dir: GDESC[k] ? -1 : 1 }; }
function sortGrid(list, type, get) {
  const { k, dir } = gsort(type), f = get[k] || get.name, cmp = new Intl.Collator('es', { sensitivity: 'base', numeric: true }).compare;
  return list.map(x => [f(x), get.name(x), x]).sort((a, b) => ((typeof a[0] === 'string' ? cmp(a[0], b[0]) : a[0] - b[0]) * dir) || cmp(a[1], b[1])).map(x => x[2]);
}
function orderedLists(arr) {                             // orden manual de las listas (el mismo en la rejilla y en la barra)
  const pos = id => { const i = S.listOrder.indexOf(id); return i < 0 ? 1e6 : i; };
  return arr.map((l, i) => [pos(l.id), i, l]).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(x => x[2]);
}
function renderGrid() {
  if (Sort.busy === 'grid') return;
  const GQ = qParse($('#search').value), words = GQ.toks.length, type = view.type;
  const fy = type === 'albums' ? yrRange($('#fYear').value) : null;
  $('#clearFilters').hidden = !(words || fy);
  let html = '', n = 0;
  if (type === 'albums') {
    const list = sortGrid([...albums.values()].filter(a => a.ids.length > 1 || words).filter(a => !words || qTest(GQ, plain(a.name + ' ' + a.artist + ' ' + (yearOf(a.year) || '')))).filter(a => !fy || (yearOf(a.year) >= fy[0] && yearOf(a.year) <= fy[1])), type,
      { name: a => a.name, artist: a => a.artist || '', year: a => +a.year || 0, n: a => a.ids.length, added: a => a.added });
    n = list.length;
    html = list.map(a => `<div class="card" data-go="album" data-key="${esc(a.key)}"><div class="cv">${icon('disc')}<img loading="lazy" src="/api/cover/${a.cover}?s=240" onerror="this.remove()" alt=""></div><b>${esc(a.name)}</b><small>${esc(a.artist)}${a.year ? ' · ' + esc(a.year) : ''} · ${a.ids.length}</small></div>`).join('');
  } else if (type === 'artists') {
    const list = sortGrid([...artists.values()].filter(a => !words || qTest(GQ, plain(a.name))), type, { name: a => a.name, n: a => a.n });
    n = list.length;
    html = list.map(a => `<div class="card round" data-go="artist" data-key="${esc(a.name)}"><div class="cv">${icon('user')}<img loading="lazy" src="/api/cover/${a.cover}?s=240" onerror="this.remove()" alt=""></div><b>${esc(a.name)}</b><small>${a.n} ${a.n === 1 ? 'canción' : 'canciones'}</small></div>`).join('');
  } else if (type === 'lists') {
    let list = lists.filter(l => !words || qTest(GQ, plain(l.name)));
    list = gsort(type).k === 'manual' ? orderedLists(list) : sortGrid(list, type, { name: l => l.name, n: l => l.count, created: l => l.created || 0 });
    n = list.length;
    html = list.map(l => `<div class="card" data-go="list" data-key="${l.id}"><div class="cv ${l.covers.length === 4 && !l.cover ? 'mosaic' : ''}">${icon('playlist')}${l.cover ? `<img loading="lazy" draggable="false" src="/api/listcover/${l.id}?v=${l.cover}" onerror="this.remove()" alt="">` : (l.covers.length === 4 ? l.covers : l.covers.slice(0, 1)).map(c => `<img loading="lazy" draggable="false" src="/api/cover/${c}?s=400" onerror="this.remove()" alt="">`).join('')}</div><b>${esc(l.name)}</b>${isPinned(l.id) ? `<span class="pinned">${icon('pin')}</span>` : ''}<small>${nf(l.count)} ${l.count === 1 ? 'canción' : 'canciones'}${l.kind === 'user' ? '<span class="tag">tuya</span>' : l.kind === 'smart' ? '<span class="tag">automática</span>' : ''}</small></div>`).join('');
  } else if (type === 'years') {
    const Y = yearStats(), decs = new Map();
    for (const [y, s] of Y) if (y) decs.set(y - y % 10, (decs.get(y - y % 10) || 0) + s.n);
    const list = sortGrid([...Y].map(([y, s]) => ({ y, n: s.n, al: s.al.size })).filter(x => !words || qTest(GQ, String(x.y))), type, { name: x => String(x.y), year: x => x.y, n: x => x.n });
    n = list.length;
    html = (words ? '' : `<div class="yr-decs">${[...decs].sort((a, b) => b[0] - a[0]).map(([d, k]) => `<button data-go="year" data-key="${d}" data-to="${d + 9}">${decName(d)}<small>${nf(k)}</small></button>`).join('')}</div>`)
      + list.map(x => { const hue = (Math.floor(x.y / 10) * 47 + 200) % 360; return `<div class="card style year" data-go="year" data-key="${x.y}"><div class="cv" style="background:linear-gradient(135deg, hsl(${hue} 62% 58%), hsl(${(hue + 40) % 360} 55% 36%))">${x.y || '—'}</div><b>${x.y || 'Sin año'}</b><small>${nf(x.n)} ${x.n === 1 ? 'canción' : 'canciones'} · ${nf(x.al)} ${x.al === 1 ? 'álbum' : 'álbumes'}</small></div>`; }).join('');
  } else {
    const counts = families.map(() => 0);
    all.forEach(t => { if (t.family >= 0) counts[t.family]++; });
    const list = sortGrid(families.map((name, f) => ({ name, f, n: counts[f] })).filter(x => x.n && (!words || qTest(GQ, plain(x.name)))), type, { name: x => x.name, n: x => x.n });
    n = list.length;
    html = list.map(x => `<div class="card style" data-go="style" data-key="${x.f}"><div class="cv" style="background:linear-gradient(135deg, ${famColor(x.f)}, hsl(${(x.f * 47 + 60) % 360} 55% 38%))">${esc(x.name.split(/[ ,]/)[0])}</div><b>${esc(x.name)}</b><small>${nf(x.n)} canciones</small></div>`).join('');
  }
  const gs = gsort(type);
  viewInfo = { title: NAMES[type], kind: '' };
  $('#viewHead').innerHTML = `<div class="vh-text"><h1>${NAMES[type]}</h1><div class="vh-sub">${nf(n)}${type === 'styles' ? ' géneros' : type === 'albums' && !words ? ' álbumes' : type === 'lists' ? ' listas' : type === 'years' ? ' años' : ''}</div></div>`
    + `<div class="vh-acts">${hubHtml()}<label class="vh-sort">Ordenar<select data-gs>${GSORT[type].map(([k, nm]) => `<option value="${k}" ${k === gs.k ? 'selected' : ''}>${nm}</option>`).join('')}</select></label>`
    + (gs.k === 'manual' ? '' : `<button class="btn" data-vh="gdir" aria-label="Invertir el orden">${gs.dir > 0 ? '▴ Ascendente' : '▾ Descendente'}</button>`)
    + (type === 'lists' ? `<button class="btn" data-vh="newlist">${icon('plus')}Nueva lista</button><button class="btn" data-vh="newsmart">${icon('spark')}Lista automática</button>${HIDDEN_LISTS ? `<button class="btn" data-vh="restorem3u">Recuperar listas .m3u</button>` : ''}` : '') + '</div>';
  $('#empty').hidden = true;
  /* la rejilla se dibuja por tramos: con mil álbumes, cargar todas las carátulas de golpe gasta cientos de MB */
  const cards = html ? html.split(/(?=<div class="card)/) : [];
  GRID_REST = cards.slice(120);
  $('#grid').innerHTML = cards.slice(0, 120).join('') || '<div class="q-hint">Nada que mostrar.</div>';
}
let GRID_REST = [];
{
  const vh = $('#viewHead');
  const onScroll = e => {                                    // al bajar, la cabecera (carátula, descripción) se pliega en una franja fina
    const el = e.target, st = el.scrollTop;
    if (st < 4 || vh._can == null) vh._can = el.scrollHeight - el.clientHeight > 320;   // con poco que desplazar no se pliega (bailaría)
    const k = vh._can ? Math.min(1, st / 130) : 0;           // 0 = cabecera entera, 1 = miniatura; todo lo de en medio, de forma continua
    if (vh._aw == null) { const a = $('.vh-acts', vh); vh._aw = a ? [...a.children].reduce((w, b) => w + b.offsetWidth + 8, 8) : 0; $('#main').style.setProperty('--aw', vh._aw + 'px');
      $('#main').style.setProperty('--fit', vh.clientWidth - vh._aw > 330 ? 1 : 0); }   // en una ventana estrecha los botones no caben junto al título: se quedan en su fila
    $('#main').style.setProperty('--k', k.toFixed(3)); vh.classList.toggle('compact', k >= 1);
    if (el.id === 'grid' && GRID_REST.length && st + el.clientHeight > el.scrollHeight - 900) el.insertAdjacentHTML('beforeend', GRID_REST.splice(0, 120).join(''));
  };
  $('#tbody').addEventListener('scroll', onScroll, { passive: true });
  $('#grid').addEventListener('scroll', onScroll, { passive: true });
}
$('#viewHead').addEventListener('change', e => {
  if (!('gs' in e.target.dataset)) return;
  const k = e.target.value;
  S.gridSort[view.type] = { k, dir: GDESC[k] ? -1 : 1 };
  save(); $('#grid').scrollTop = 0; renderGrid();
});
sortable($('#grid'), { name: 'grid', item: '.card',
  canStart: () => view.type === 'lists' && gsort('lists').k === 'manual' && !$('#search').value.trim(),
  onEnd: els => { S.listOrder = els.map(el => el.dataset.key); save(); renderNav(); renderGrid(); } });
$('#grid').addEventListener('contextmenu', e => {
  const c = e.target.closest('[data-go=list]');
  if (c) { e.preventDefault(); listMenu(c.dataset.key, e.clientX, e.clientY); }
});
$('#grid').onclick = e => {
  const c = e.target.closest('[data-go]');
  if (!c) return;
  if (c.dataset.go === 'list') return setView({ type: 'list', id: c.dataset.key, name: (lists.find(l => l.id === c.dataset.key) || {}).name || 'Lista' });
  if (c.dataset.go === 'year') return setView({ type: 'year', key: +c.dataset.key, to: +c.dataset.to || undefined });
  setView({ type: c.dataset.go, key: c.dataset.go === 'style' ? +c.dataset.key : c.dataset.key });
};

/* Historial de vistas, para los botones de atrás y adelante. */
const vhist = [{ type: 'songs' }];
let vpos = 0;
const sameView = (a, b) => a && b && a.type === b.type && a.key === b.key && a.id === b.id && a.to === b.to;
async function setView(v, keep) {
  $('#searchPop').hidden = true; $('#viewHead').classList.remove('compact'); $('#viewHead')._can = null; $('#viewHead')._aw = null; $('#main').style.setProperty('--fit', 1); $('#main').style.setProperty('--k', 0);
  if (v.type === 'viz') return setViz(!VZ.on);
  if (VZ.on) setViz(false);
  if (!keep && !sameView(v, vhist[vpos])) { vhist.splice(vpos + 1); vhist.push(v); if (vhist.length > 80) vhist.shift(); vpos = vhist.length - 1; }
  view = v;
  viewIds = null;
  sort = { col: null, dir: 1 };
  sel.clear();
  if (v.type === 'list') {
    if (v.id[0] === 's') { const L = lists.find(l => l.id === v.id); if (L) smartFill(L); viewIds = L ? L.ids : []; }   // automática: se calcula aquí
    else viewIds = (await api('/api/playlist/' + v.id)).ids;
  }
  if (['albums', 'artists', 'styles', 'lists', 'album', 'artist', 'style', 'list', 'years', 'year'].includes(v.type)) $('#search').value = '';
  { const hb = hubTab(v.type); if (hb) { S.hub = S.hub || {}; if (S.hub[hb] !== v.type) { S.hub[hb] = v.type; save(); } } }
  $('#tbody').scrollTop = 0;
  $('#grid').scrollTop = 0;
  refresh();
  if (v.type === 'eq') maybeTour('eq');
  histBtns();
}
function goHist(d) {
  if (VZ.on) return setViz(false);
  const i = vpos + d;
  if (i < 0 || i >= vhist.length) return;
  vpos = i;
  setView(vhist[i], true);
}
function histBtns() {
  $$('[data-cmd=back]').forEach(b => { b.disabled = vpos <= 0; });
  $$('[data-cmd=fwd]').forEach(b => { b.disabled = vpos >= vhist.length - 1; });
}
addEventListener('mouseup', e => { if (e.button === 3) { e.preventDefault(); goHist(-1); } else if (e.button === 4) { e.preventDefault(); goHist(1); } });
/* ------------------------------------------------------------ barra lateral configurable */
const NAV = [
  ['lib', 'Biblioteca', [['songs', 'music', 'Canciones'], ['albums', 'disc', 'Álbumes'], ['artists', 'user', 'Artistas'], ['styles', 'hash', 'Géneros'], ['years', 'clock', 'Años'], ['lists', 'playlist', 'Listas']]],
  ['you', 'Para ti', [['mix', 'blend', 'Afines a lo que suena'], ['recent', 'spark', 'Añadidas hace poco'], ['history', 'history', 'Historial'], ['top', 'trend', 'Más escuchadas'],
    ['rated', 'star', 'Mejor valoradas'], ['never', 'unplayed', 'Sin escuchar'], ['forgot', 'hourglass', 'Hace mucho que no suenan']]],
  ['listen', 'Escucha', [['now', 'mic', 'Sonando ahora'], ['eq', 'sliders', 'Ecualizador'], ['stats', 'chart', 'Estadísticas']]],
];
const NAV_HIDDEN = ['rated', 'never', 'forgot'];
if (!S.nav || !S.nav.order || !Array.isArray(S.nav.hidden)) S.nav = { order: {}, hidden: NAV_HIDDEN.slice() };
const UI_FILTERS = [['fStyle', '#fStyle'], ['fYear', '#fYear'], ['fBpm', '#top .range'], ['fKey', '#fKey'], ['fCompat', '#fCompatWrap']];
/* Un filtro oculto no puede seguir filtrando: se vacía. */
function clearHiddenFilters() {
  if (!S.ui.fStyle) $('#fStyle').value = '';
  if (!S.ui.fYear) $('#fYear').value = '';
  if (!S.ui.fBpm) $('#fBpmMin').value = $('#fBpmMax').value = '';
  if (!S.ui.fKey) $('#fKey').value = '';
  if (!S.ui.fCompat) $('#fCompat').checked = false;
}
/* Orden de las secciones de la barra lateral (las tres fijas y «Tus listas»). */
function navSecs() {
  const all = [...NAV.map(s => s[0]), 'ulists'], o = (S.nav.secs || []).filter(x => all.includes(x));
  return [...o, ...all.filter(x => !o.includes(x))];
}
function navItems(sec) {
  const ord = S.nav.order[sec[0]] || [], pos = id => { const i = ord.indexOf(id); return i < 0 ? (id === 'now' ? -1 : 99) : i; };
  return sec[2].slice().sort((a, b) => pos(a[0]) - pos(b[0]));
}
/* Listas que se ven en la barra lateral: las que hayas fijado; si no has fijado ninguna, las creadas en Sintonía
   o, si tampoco hay, las primeras de tu orden. */
function navLists() {
  if (Array.isArray(S.navLists)) return S.navLists.map(id => lists.find(l => l.id === id)).filter(Boolean);
  const mine = orderedLists(lists.filter(l => l.kind === 'user'));
  return mine.length ? mine : orderedLists(lists).slice(0, 6);
}
const isPinned = id => navLists().some(l => l.id === id);
function togglePin(id) {
  const cur = navLists().map(l => l.id), i = cur.indexOf(id);
  if (i >= 0) cur.splice(i, 1); else cur.push(id);
  S.navLists = cur;
  const k = S.nav.hidden.indexOf('ulists');
  if (i < 0 && k >= 0) S.nav.hidden.splice(k, 1);          // al fijar una, la sección vuelve a verse
  save(); renderNav();
  if (view.type === 'lists') renderGrid(); else if (view.type === 'list') renderViewHead();
  toast(i >= 0 ? 'Quitada de la barra lateral' : 'Fijada en la barra lateral');
}
function listMenu(id, x, y) {
  const l = lists.find(q => q.id === id);
  if (!l) return;
  popMenu(`<div class="mt">${esc(l.name)}</div><button data-act="open">${icon('open')}Abrir</button><button data-act="play">${icon('play')}Reproducir</button>
    <button data-act="pin">${icon('pin')}${isPinned(id) ? 'Quitar de la barra lateral' : 'Fijar en la barra lateral'}</button><hr><button data-act="del">${icon('x')}${l.kind === 'file' ? 'Quitar lista' : 'Borrar lista'}</button>`, x, y, async act => {
    if (act === 'pin') return togglePin(id);
    if (act === 'del') { if (await deleteList(id)) { if (view.type === 'list' && view.id === id) setView({ type: 'lists' }); else refresh(); } return; }
    await setView({ type: 'list', id, name: l.name });
    if (act === 'play' && shown.length) { setShuffle(false); playFrom(shown[0]); }
  });
}
const navListBtn = l => `<button data-view="ulist" data-list="${l.id}" data-sec="ulists" aria-label="${esc(l.name)}${l.kind === 'user' ? ' · arrastra canciones aquí para añadirlas' : ''}"><span class="nl-cv">${icon('playlist')}${l.cover ? `<img loading="lazy" draggable="false" src="/api/listcover/${l.id}?v=${l.cover}" onerror="this.remove()" alt="">` : l.covers.length ? `<img loading="lazy" draggable="false" src="/api/cover/${l.covers[0]}?s=96" onerror="this.remove()" alt="">` : ''}</span>${esc(l.name)}</button>`;
const NAV_LIKED = () => `<button data-view="liked" class="nav-liked" aria-label="Me gusta"><span class="nl-cv">${icon('heart')}</span>Me gusta</button>`;   // «Me gusta» es la primera de tus listas, en las dos barras
function renderHub() { $('#hubTabs').hidden = true; }
function hubHtml() {                                         // selector de Biblioteca y Para ti (solo con la barra nueva), junto al título
  const k = navNew() ? hubTab(view.type) : '';
  if (!k) return '';
  const [, , tabs, more] = HUBS[k], cur = view.type, nm = t => HUB_SHORT[t] || NAMES[t];
  return '<div class="seg small hub-seg">' + tabs.map(t => `<button data-tab="${t}" class="${t === cur ? 'on' : ''}">${nm(t)}</button>`).join('')
    + (more.length ? `<button data-more class="${more.includes(cur) ? 'on' : ''}">${more.includes(cur) ? NAMES[cur] : 'Más'}${icon('chev')}</button>` : '') + '</div>';
}
$('#viewHead').addEventListener('click', e => {
  const b = e.target.closest('[data-tab]');
  if (b) return setView({ type: b.dataset.tab });
  const m = e.target.closest('[data-more]');
  if (m) { const r = m.getBoundingClientRect(); popMenu(HUBS.you[3].map(t => `<button data-act="${t}">${NAMES[t]}</button>`).join(''), r.left, r.bottom + 4, act => setView({ type: act })); }
});
function renderNav() {
  if (Sort.busy === 'nav') return;
  document.documentElement.classList.toggle('nav-new', navNew());
  const mine = navLists();
  if (navNew()) {
    const it = (id, ic, name) => `<button data-view="${id}" aria-label="${esc(name)}">${icon(ic)}${esc(name)}</button>`;
    $('#nav').innerHTML = `<button class="nav-home" data-home aria-label="Inicio">${icon('home')}Inicio</button>`
      + it('now', 'mic', 'Sonando ahora') + it('lists', 'playlist', 'Listas') + it('artists', 'user', 'Artistas')
      + Object.entries(HUBS).map(([k, h]) => `<button class="nav-hub" data-hub="${k}" aria-label="${h[0]}">${icon(h[1])}${h[0]}</button>`).join('')
      + it('eq', 'sliders', 'Ecualizador') + it('stats', 'chart', 'Estadísticas')
      + `<div class="nav-h nav-lh"><button data-lists aria-label="Ver todas las listas">Tus listas</button><button data-newlist aria-label="Nueva lista">${icon('plus')}</button></div>`
      + NAV_LIKED() + mine.map(navListBtn).join('');
    fitSide(); markNav();
    return;
  }
  const parts = {};
  NAV.forEach(sec => {
    const items = navItems(sec).filter(it => !S.nav.hidden.includes(it[0]));
    parts[sec[0]] = items.length ? `<div class="nav-h">${sec[1]}</div>` + items.map(([id, ic, name]) => `<button data-view="${id}" data-sec="${sec[0]}" aria-label="${esc(name)}">${icon(ic)}${esc(name)}</button>`).join('') : '';
  });
  parts.ulists = (!S.nav.hidden.includes('ulists') ? '<div class="nav-h">Tus listas</div>' + NAV_LIKED()
    + mine.map(navListBtn).join('') : '');
  $('#nav').innerHTML = `<button class="nav-home" data-home aria-label="Inicio">${icon('home')}Inicio</button>` + navSecs().map(k => parts[k] || '').join('');
  fitSide();
  markNav();
}
function navMenu(x, y) {
  if (navNew()) return popMenu('<div class="mt">Barra lateral</div><button data-act="classic">Volver a la barra clásica</button><div class="mhint">Para elegir qué listas se ven aquí: clic derecho sobre una lista → «Fijar en la barra lateral».</div>', x, y,
    () => { S.ui.navStyle = 'classic'; save(); renderNav(); refresh(); });
  let h = '<div class="mt">Qué se ve en la barra lateral</div>';
  for (const sec of NAV) h += `<div class="mt sub">${sec[1]}</div>` + navItems(sec).map(([id, , name]) => `<button class="chk ${S.nav.hidden.includes(id) ? '' : 'on'}" data-act="nav:${id}">${esc(name)}</button>`).join('');
  h += `<div class="mt sub">Tus listas</div><button class="chk ${S.nav.hidden.includes('ulists') ? '' : 'on'}" data-act="nav:ulists">Me gusta y listas fijadas</button>`;
  h += '<div class="mhint">Para elegir cuáles: clic derecho sobre una lista → «Fijar en la barra lateral».</div>';
  h += '<hr><button data-act="navnew">Usar la barra nueva</button><button data-act="navreset">Restablecer</button>';
  popMenu(h, x, y, act => {
    if (act === 'navnew') { S.ui.navStyle = 'new'; save(); renderNav(); refresh(); return; }
    if (act === 'navreset') { S.nav = { order: {}, hidden: NAV_HIDDEN.slice() }; S.navLists = null; }
    else { const id = act.slice(4), i = S.nav.hidden.indexOf(id); if (i >= 0) S.nav.hidden.splice(i, 1); else S.nav.hidden.push(id); navMenu(x, y); }
    save(); renderNav();
  });
}
(() => {
  const nav = $('#nav');
  nav.onclick = e => {
    if (e.target.closest('[data-home]')) return setView({ type: 'home' });
    const hub = e.target.closest('[data-hub]');
    if (hub) { const h = HUBS[hub.dataset.hub], last = S.hub && S.hub[hub.dataset.hub]; return setView({ type: h[2].includes(last) || h[3].includes(last) ? last : h[2][0] }); }
    if (e.target.closest('[data-lists]')) return setView({ type: 'lists' });
    if (e.target.closest('[data-newlist]')) { askText('Nombre de la nueva lista', '', 'Crear').then(makeList).then(id => { if (id && view.type === 'lists') refresh(); }); return; }
    const b = e.target.closest('[data-view]');
    if (!b) return;
    if (b.dataset.list) setView({ type: 'list', id: b.dataset.list, name: (lists.find(l => l.id === b.dataset.list) || {}).name || 'Lista' });
    else setView({ type: b.dataset.view });
  };
  $('#side').addEventListener('contextmenu', e => {
    if (e.target.closest('#modeSeg, #analysis')) return;
    e.preventDefault();
    const b = e.target.closest('[data-list]');
    if (b) listMenu(b.dataset.list, e.clientX, e.clientY); else navMenu(e.clientX, e.clientY);
  });
  sortable(nav, { name: 'nav', item: '[data-view]', group: el => el.dataset.sec,
    onEnd: els => {
      if (!navNew()) for (const sec of NAV) S.nav.order[sec[0]] = [...els.filter(el => el.dataset.sec === sec[0]).map(el => el.dataset.view), ...sec[2].map(x => x[0]).filter(id => S.nav.hidden.includes(id))];
      const mine = els.filter(el => el.dataset.list).map(el => el.dataset.list);
      if (mine.length) { if (Array.isArray(S.navLists)) S.navLists = mine; else S.listOrder = [...mine, ...S.listOrder.filter(id => !mine.includes(id))]; }
      save(); renderNav();
      if (view.type === 'lists') renderGrid();
    } });
  /* soltar canciones sobre una lista de la barra las añade */
  nav.addEventListener('dragover', e => { const b = e.target.closest('[data-list^=u]'); if (b && e.dataTransfer.types.includes('text/cabina')) { e.preventDefault(); $$('.dropping', nav).forEach(x => x.classList.remove('dropping')); b.classList.add('dropping'); } });
  nav.addEventListener('dragleave', e => { const b = e.target.closest('[data-list]'); if (b) b.classList.remove('dropping'); });
  nav.addEventListener('drop', async e => {
    const b = e.target.closest('[data-list^=u]'), d = e.dataTransfer.getData('text/cabina');
    if (!b || !d) return;
    e.preventDefault(); b.classList.remove('dropping');
    const ids = JSON.parse(d);
    await post(`/api/playlist/${b.dataset.list}/add`, { ids });
    toast(ids.length > 1 ? `${ids.length} canciones añadidas a la lista` : 'Añadida a la lista');
    loadLists();
    if (view.type === 'list' && view.id === b.dataset.list) setView(view);
  });
})();

/* ------------------------------------------------------------ filas: clics, selección, menú, arrastre */
/* En una lista propia sin filtros ni orden por columna, el número de la fila sirve de asa para reordenar. */
const manualList = () => view.type === 'list' && view.id[0] === 'u' && !sort.col && !!viewIds && shown.length === viewIds.length;
async function saveListOrder() { await post(`/api/playlist/${view.id}/order`, { ids: viewIds }); refresh(); }
$('#rows').addEventListener('mousedown', e => { if (manualList() && e.target.closest('.ix')) e.preventDefault(); });   // que no arranque el arrastre nativo
sortable($('#rows'), { name: 'rows', item: '.tr', scroller: $('#tbody'), noScroll: true,
  canStart: (el, e) => manualList() && !!e.target.closest('.ix'),
  onEnd: els => {
    const a = Math.min(...els.map(el => +el.dataset.i));
    viewIds.splice(a, els.length, ...els.map(el => +el.dataset.id));
    saveListOrder();
  } });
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
  if (a) { if (a.dataset.act === 'menu') return openMenu(t, e.clientX, e.clientY); if (a.dataset.act === 'rate') { const v = t.rating === +a.dataset.v ? 0 : +a.dataset.v; $$('button', a.parentNode).forEach(b => b.classList.toggle('on', +b.dataset.v <= v)); }   // se ve al instante
    return doAction(a.dataset.act === 'rate' ? 'rate:' + a.dataset.v : a.dataset.act, t); }
  const i = +e.target.closest('.tr').dataset.i;
  if (e.shiftKey && lastSel != null) { sel = new Set(shown.slice(Math.min(i, lastSel), Math.max(i, lastSel) + 1).map(x => x.id)); }
  else if (e.ctrlKey || e.metaKey) { sel.has(t.id) ? sel.delete(t.id) : sel.add(t.id); lastSel = i; }
  else { sel = new Set([t.id]); lastSel = i; }
  renderRows();
});
$('#rows').addEventListener('dblclick', e => { clearTimeout(linkTimer); const t = rowTrack(e); if (t && !e.target.closest('[data-act]')) doAction(S.dblAct || 'play', t); });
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
  if (!many) h += `<button data-act="radio">${icon('wave')}Auto DJ desde aquí</button><button data-act="deck0">${icon('decks')}Cargar en el plato A</button><button data-act="deck1">${icon('decks')}Cargar en el plato B</button>`;
  h += `<hr><button data-act="like">${icon('heart')}${t.liked && !many ? 'Quitar de Me gusta' : 'Me gusta'}</button>`;
  h += `<div class="mrate"><span>Valoración</span>${[1, 2, 3, 4, 5].map(k => `<button data-act="rate:${k}" class="${!many && k <= (t.rating || 0) ? 'on' : ''}" aria-label="${k} de 5">★</button>`).join('')}</div>`;
  if (!many && t.status === 1) h += `<div class="mrate men"><span>Energía${t.euser ? ' (tuya)' : ''}</span>${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(k => `<button data-act="energy:${k}" class="${k <= t.energy ? 'on' : ''}" aria-label="Energía ${k} de 10">${k}</button>`).join('')}${t.euser ? '<button data-act="energy:0" aria-label="Volver a la energía automática">auto</button>' : ''}</div>`;
  if (!many && t.akey) h += `<button data-act="goAlbum">${icon('disc')}Ir al álbum</button>`;
  if (!many && t.artist) h += `<button data-act="goArtist">${icon('user')}Ir al artista</button>`;
  h += `<button data-act="genre">${icon('hash')}Cambiar género…</button><hr><div class="mt">Añadir a lista</div>`;
  h += user.map(l => `<button data-act="list:${l.id}">${esc(l.name)}</button>`).join('') + `<button data-act="newlist">${icon('plus')}Nueva lista…</button>`;
  if (manualList()) h += `<hr><button data-act="totop">${icon('back')}Mover al principio de la lista</button><button data-act="tobottom">${icon('back')}Mover al final de la lista</button>`;
  if (view.type === 'list' && view.id[0] === 'u') h += `<hr><button data-act="unlist">${icon('x')}Quitar de esta lista</button>`;
  popMenu(h, x, y, act => doAction(act, t));
}
/* Menú flotante. Las opciones con casilla (.chk) no lo cierran: quien lo abre lo vuelve a pintar. */
function popMenu(h, x, y, fn, cls = '') {
  const m = $('#menu');
  m.className = cls;
  m.innerHTML = h;
  m.hidden = false;
  m.style.left = Math.max(8, Math.min(x, innerWidth - m.offsetWidth - 8)) + 'px';
  m.style.top = Math.max(8, Math.min(y, innerHeight - m.offsetHeight - 8)) + 'px';
  m.onclick = ev => { const a = ev.target.closest('[data-act]'); if (!a || a.disabled) return; if (!a.classList.contains('chk')) m.hidden = true; fn(a.dataset.act); };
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
  } else if (act.startsWith('energy:')) {                  // corrección a mano: manda en esta pista y enseña al cálculo automático
    const lv = +act.slice(7);
    t.euser = lv; if (lv) t.energy = lv;
    post('/api/energy', { id: t.id, level: lv }).then(poll).catch(() => {});
    toast(lv ? `Energía ${lv} guardada. Sintonía aprende de tus correcciones a partir de cinco.` : 'Energía automática otra vez');
    renderRows();
  } else if (act.startsWith('rate:')) {
    const v = ids.length === 1 && t.rating === +act.slice(5) ? 0 : +act.slice(5);       // repetir la misma nota la quita
    ids.forEach(id => { T.get(id).rating = v; });
    post('/api/rating', { ids, rating: v });
    renderRows();
  } else if (act === 'deck0' || act === 'deck1') {
    if (S.mode !== 'dj') setMode('dj');
    Engine.loadDeck(+act.slice(4), t);
    toast(`Cargada en el plato ${act === 'deck0' ? 'A' : 'B'}`);
  } else if (act === 'goAlbum') setView({ type: 'album', key: t.akey });
  else if (act === 'goArtist') setView({ type: 'artist', key: t.artist });
  else if (act === 'genre') {
    const g = await askText('Género (afecta a con qué se mezcla). Solo se guarda en Sintonía, no en el archivo.', t.genre || '', 'Guardar');
    if (g != null) { await post('/api/genre', { ids, genre: g }); await pull(); toast('Género actualizado'); }
  } else if (act === 'newlist') {
    const id = await makeList(await askText('Nombre de la nueva lista', '', 'Crear'));
    if (id) { await post(`/api/playlist/${id}/add`, { ids }); loadLists(); toast('Lista creada'); }
  } else if (act.startsWith('list:')) { await post(`/api/playlist/${act.slice(5)}/add`, { ids }); toast('Añadida a la lista'); }
  else if (act === 'totop' || act === 'tobottom') {
    const rest = viewIds.filter(id => !ids.includes(id));
    viewIds = act === 'totop' ? [...ids, ...rest] : [...rest, ...ids];
    saveListOrder();
  } else if (act === 'unlist') { await post(`/api/playlist/${view.id}/remove`, { ids }); setView(view); }
}

/* ------------------------------------------------------------ listas */
/* Preguntas dentro de la propia aplicación (en vez de los cuadros del navegador, que enseñan «localhost dice»).
   ask() devuelve 'ok', 'extra' o null; con campo de texto, el texto escrito o null. */
function ask(msg, o = {}) {
  return new Promise(done => {
    const d = $('#askDlg'), inp = $('#askIn'), ok = $('[data-a=ok]', d), ex = $('[data-a=extra]', d);
    $('#askMsg').textContent = msg;
    inp.hidden = o.input == null; inp.value = o.input || '';
    ok.textContent = o.ok || 'Aceptar'; ok.classList.toggle('danger', !!o.danger);
    ex.hidden = !o.extra; ex.textContent = o.extra || '';
    $('[data-a=cancel]', d).textContent = o.cancel || 'Cancelar';
    let res = null;
    d.onclick = e => { const b = e.target.closest('[data-a]'); if (!b) return; e.preventDefault(); res = b.dataset.a === 'cancel' ? null : b.dataset.a; d.close(); };
    d.onsubmit = e => { e.preventDefault(); res = 'ok'; d.close(); };
    d.onclose = () => done(res === 'ok' && o.input != null ? inp.value : res);
    d.showModal();
    (o.input != null ? inp : ok).focus(); if (o.input != null) inp.select();
  });
}
const askText = (msg, def = '', ok) => ask(msg, { input: def, ok });
const askOk = async (msg, ok, danger) => (await ask(msg, { ok, danger })) === 'ok';
/* Crea una lista (normal o automática). Si ya hay una con ese nombre, pregunta si se sustituye o se hace otra. */
async function makeList(name, rules) {
  name = String(name || '').trim().slice(0, 80);
  if (!name) return null;
  const same = n => lists.find(l => l.kind !== 'file' && l.name.trim().toLowerCase() === n.toLowerCase());
  const old = same(name);
  if (old) {
    const c = await ask(`Ya tienes una lista llamada «${old.name}». ¿Quieres sustituirla o crear otra?`, { ok: 'Sustituir', extra: 'Crear otra' });
    if (!c) return null;
    if (c === 'extra') { let k = 2; while (same(`${name} (${k})`)) k++; name = `${name} (${k})`; }
    else if (rules && old.kind === 'smart') { await post('/api/smart', { id: old.id, name, rules }); await loadLists(); return old.id; }
    else {
      if (old.kind === 'smart') await post('/api/smart/delete', { id: old.id }); else await post(`/api/playlist/${old.id}/delete`);
      if (Array.isArray(S.navLists) && S.navLists.includes(old.id)) { S.navLists = S.navLists.filter(x => x !== old.id); save(); }
    }
  }
  const r = rules ? await post('/api/smart', { name, rules }) : await post('/api/playlists', { name });
  await loadLists();
  return r && r.id;
}
let HIDDEN_LISTS = 0;
/* Borra una lista propia o automática; una que viene de un archivo .m3u solo se quita de la vista (el archivo no se toca). */
async function deleteList(id) {
  const L = lists.find(l => l.id === id);
  if (!L) return false;
  if (!await askOk(L.kind === 'file' ? `¿Quitar la lista «${L.name}» de Sintonía? El archivo .m3u no se borra: puedes recuperarla desde Listas.` : `¿Borrar la lista «${L.name}»? Las canciones no se tocan.`, L.kind === 'file' ? 'Quitar' : 'Borrar', true)) return false;
  if (L.kind === 'file') await post('/api/filelist/hide', { id }); else if (L.kind === 'smart') await post('/api/smart/delete', { id }); else await post(`/api/playlist/${id}/delete`);
  if (Array.isArray(S.navLists) && S.navLists.includes(id)) { S.navLists = S.navLists.filter(x => x !== id); save(); }
  await loadLists();
  return true;
}
async function loadLists() { lists = await api('/api/playlists'); try { HIDDEN_LISTS = (await api('/api/filelists/hidden')).n || 0; } catch (e) { HIDDEN_LISTS = 0; } lists.forEach(l => { if (l.kind === 'smart') smartFill(l); }); renderNav(); if (view.type === 'lists') refresh(); }
/* ------------------------------------------------------------ búsqueda que perdona acentos y erratas
   Cada palabra buscada vale si aparece tal cual (sin acentos ni mayúsculas); si no aparece en ninguna canción,
   se aceptan las palabras de la biblioteca que se le parecen (una letra de diferencia, o dos si es larga). */
const SRCH = { rev: -1, vocab: null, cache: new Map(), sel: -1 };
const SPLIT = /[\s\-_.,;:()\[\]'"!?¿¡\/&]+/;
function dlDist(a, b, max) {                                 // distancia de edición (cuenta letras cambiadas, de más, de menos o bailadas)
  const la = a.length, lb = b.length;
  if (Math.abs(la - lb) > max) return max + 1;
  let p2 = null, p1 = Array.from({ length: lb + 1 }, (_, j) => j);
  for (let i = 1; i <= la; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= lb; j++) {
      let v = Math.min(p1[j] + 1, cur[j - 1] + 1, p1[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      cur[j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
    p2 = p1; p1 = cur;
  }
  return p1[lb];
}
function srchTok(w) {
  if (SRCH.rev !== rev) {
    SRCH.rev = rev; SRCH.cache.clear();
    const v = new Map();
    for (const t of all) for (const x of t.search.split(SPLIT)) if (x.length > 2) v.set(x, (v.get(x) || 0) + 1);
    SRCH.vocab = v;
  }
  if (SRCH.cache.has(w)) return SRCH.cache.get(w);
  let hit = false;
  for (const t of all) if (t.search.includes(w)) { hit = true; break; }
  const alts = [];
  if (!hit && w.length >= 4) {
    const max = w.length >= 5 ? 2 : 1, c = [];
    for (const [x, n] of SRCH.vocab) {
      let d = dlDist(w, x, max);
      if (d > max && x.length > w.length + 1) d = dlDist(w, x.slice(0, w.length), max) + 0.5;   // palabra a medio escribir, con errata
      if (d <= max + 0.5) c.push([d, -n, x]);
    }
    c.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
    for (const x of c.slice(0, 80)) alts.push(x[2]);
  }
  const r = { w, hit, alts };
  if (SRCH.cache.size > 400) SRCH.cache.clear();
  SRCH.cache.set(w, r);
  return r;
}
function qParse(raw) {
  const key = rev + '|' + raw, hadQ = SRCH.q && SRCH.q[0] === key;
  if (hadQ) return SRCH.q[1];
  const yrs = [], Y = yearStats();
  const txt = plain(raw).trim()                                // «1970-1979», «años 80», «80s»
    .replace(/\b((?:19|20)\d\d)\s*[-–]\s*((?:19|20)\d\d)\b/g, (m, a, b) => { yrs.push([Math.min(+a, +b), Math.max(+a, +b)]); return ' '; })
    .replace(/\b(?:anos|decada de los|decada)\s+((?:19|20)?\d0)s?\b|\b((?:19|20)?\d0)s\b/g, (m, a, b) => { let d = +(a || b); if (d < 100) d += d < 30 ? 2000 : 1900; yrs.push([d, d + 9]); return ' '; });
  let toks = txt.split(/\s+/).filter(Boolean).map(srchTok).map(t => (/^(19|20)\d\d$/.test(t.w) && Y.has(+t.w) ? { ...t, yr: [+t.w, +t.w] } : t));
  const sure = toks.filter(t => t.hit).map(t => t.w);
  toks = toks.map(t => {                                       // entre las correcciones posibles, primero las que casan con el resto de lo escrito
    if (t.hit || !t.alts.length) return t;
    const ok = sure.length ? t.alts.filter(a => all.some(x => x.search.includes(a) && sure.every(w => x.search.includes(w)))) : [];
    return { ...t, alts: (ok.length ? ok : t.alts).slice(0, 1) };   // una sola corrección: varias a la vez cuelan resultados que no vienen a cuento
  });
  for (const [lo, b] of yrs) { const hi = Math.min(b, lo + 60); toks.push({ w: String(lo), hit: true, alts: Array.from({ length: hi - lo }, (_, i) => String(lo + i + 1)), yr: [lo, hi] }); }
  const fix = toks.some(t => !t.hit && t.alts.length);
  const Q = { toks, yrs: toks.filter(t => t.yr).map(t => t.yr), dym: fix ? toks.map(t => (t.hit || !t.alts.length ? t.w : t.alts[0])).join(' ') : '' };
  SRCH.q = [key, Q];
  return Q;
}
const qTest = (Q, str) => Q.toks.every(t => str.includes(t.w) || t.alts.some(a => str.includes(a)));
function searchPop() {
  const inp = $('#search'), pop = $('#searchPop'), raw = inp.value.trim();
  if (raw.length < 2 || document.activeElement !== inp) { pop.hidden = true; return; }
  const Q = qParse(raw), full = plain(raw);
  const score = (name, yrOk) => {                            // 0 = no coincide; más alto = más parecido
    const p = plain(name), ws = p.split(SPLIT);
    let s = 0, k = 0;
    for (const t of Q.toks) {
      if (t.yr) continue;                                    // los años se comprueban aparte
      k++;
      let b = 0;
      if (p.includes(t.w)) b = ws.includes(t.w) ? 1 : ws.some(x => x.startsWith(t.w)) ? 0.85 : 0.6;
      else if (t.alts.some(a => p.includes(a))) b = 0.45;
      if (!b) return 0;
      s += b;
    }
    if (!k) return yrOk ? 0.3 : 0;
    s /= k;
    return s + (p === full ? 1 : p.startsWith(full) ? 0.5 : 0) - Math.min(0.2, p.length / 400);
  };
  const top = (items, sc, k) => items.map(x => [sc(x), x]).filter(x => x[0] > 0).sort((a, b) => b[0] - a[0]).slice(0, k).map(x => x[1]);
  const songs = top(all.filter(t => qTest(Q, t.search)), t => { const v = score(t.title, true) || 0.5 * score(`${t.title} ${t.artist} ${t.album}`, true); return v && v + Math.min(0.1, (t.plays || 0) / 200); }, 5);
  const arts = top([...artists.values()], a => { const v = score(a.name); return v && v + Math.min(0.1, a.n / 300); }, 4);
  const albs = top([...albums.values()], a => { const y = yearOf(a.year); if (!Q.yrs.every(r => y >= r[0] && y <= r[1])) return 0; return score(a.name, true) || 0.6 * score(`${a.name} ${a.artist}`, true); }, 4);
  const lsts = top(lists, l => score(l.name), 3);
  const Y0 = yearStats();
  const sec = (title, rows) => (rows.length ? `<div class="sp-h">${title}</div>` + rows.join('') : '');
  let h = Q.dym ? `<div class="sp-it sp-dym" data-dym="${esc(Q.dym)}">${icon('search')}<span>¿Querías decir <b>${esc(Q.dym)}</b>?</span></div>` : '';
  h += sec('Años', Q.yrs.slice(0, 2).map(([a, b]) => {
    let n = 0; const al = new Set();
    for (const [y, s] of Y0) if (y >= a && y <= b) { n += s.n; s.al.forEach(x => al.add(x)); }
    return n ? `<div class="sp-it" data-year="${a}" data-to="${b}"><span class="th">${icon('clock')}</span><span><b>${b > a ? (b - a === 9 && a % 10 === 0 ? decName(a) : a + '–' + b) : a}</b><small>${nf(n)} canciones · ${nf(al.size)} álbumes</small></span></div>` : '';
  }).filter(Boolean));
  h += sec('Canciones', songs.map(t => `<div class="sp-it" data-song="${t.id}">${thumb(t.id)}<span><b>${esc(t.title)}</b><small>${esc([t.artist, t.album].filter(Boolean).join(' · '))}</small></span><em>${fmt(t.dur)}</em></div>`));
  h += sec('Artistas', arts.map(a => `<div class="sp-it round" data-artist="${esc(a.name)}">${thumb(a.cover)}<span><b>${esc(a.name)}</b><small>${a.n} ${a.n === 1 ? 'canción' : 'canciones'}</small></span></div>`));
  h += sec('Álbumes', albs.map(a => `<div class="sp-it" data-album="${esc(a.key)}">${thumb(a.cover)}<span><b>${esc(a.name)}</b><small>${esc(a.artist || '')}${a.year ? ' · ' + esc(a.year) : ''}</small></span></div>`));
  h += sec('Listas', lsts.map(l => `<div class="sp-it" data-list="${esc(l.id)}"><span class="th">${icon('playlist')}</span><span><b>${esc(l.name)}</b><small>Lista</small></span></div>`));
  const nAll = all.reduce((n, t) => n + (qTest(Q, t.search) ? 1 : 0), 0);
  if (nAll) h += `<div class="sp-it sp-all" data-all>${icon('search')}<span>Ver las ${nf(nAll)} canciones que coinciden</span><em>Intro</em></div>`;
  pop.innerHTML = h || '<div class="sp-none">Nada parecido en tu biblioteca.</div>';
  pop.hidden = false; SRCH.sel = -1;
}
function searchGo(el) {
  const inp = $('#search'), d = el.dataset;
  if (d.dym != null) { inp.value = d.dym; return searchRun(); }
  if (d.all != null) return searchRun();
  $('#searchPop').hidden = true;
  if (d.song) { const t = T.get(+d.song); if (t) playFrom(t, [t], 'Búsqueda'); }
  else if (d.artist != null) setView({ type: 'artist', key: d.artist });
  else if (d.album != null) setView({ type: 'album', key: d.album });
  else if (d.year != null) setView({ type: 'year', key: +d.year, to: +d.to > +d.year ? +d.to : undefined });
  else if (d.list != null) setView({ type: 'list', id: d.list, name: (lists.find(l => l.id === d.list) || {}).name || 'Lista' });
  if (!d.song) inp.blur();
}
function searchRun() {                                       // buscar de verdad: filtra la lista (desde Inicio u otra página, va a Canciones)
  $('#searchPop').hidden = true;
  if (isPage()) return setView({ type: 'songs' });
  $('#tbody').scrollTop = 0; refresh();
}
{
  const inp = $('#search'), pop = $('#searchPop');
  let popTimer;
  inp.addEventListener('input', () => { clearTimeout(popTimer); popTimer = setTimeout(searchPop, 90); if (!inp.value && !isPage()) refresh(); });
  $('.search > svg, .search > i').addEventListener('click', e => { e.preventDefault(); searchRun(); });
  inp.addEventListener('focus', searchPop);
  inp.addEventListener('blur', () => setTimeout(() => { if (document.activeElement !== inp) pop.hidden = true; }, 160));
  document.addEventListener('pointerdown', e => { if (!e.target.closest('.search')) pop.hidden = true; }, true);
  pop.addEventListener('mousedown', e => e.preventDefault());            // el clic no le quita el foco al buscador
  pop.addEventListener('click', e => { e.preventDefault(); const it = e.target.closest('.sp-it'); if (it) searchGo(it); });
  inp.addEventListener('keydown', e => {
    if (e.key === 'Enter' && (pop.hidden || SRCH.sel < 0)) { e.preventDefault(); return searchRun(); }
    if (pop.hidden) return;
    const its = $$('.sp-it', pop);
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault(); e.stopPropagation();
      SRCH.sel = its.length ? (SRCH.sel + (e.key === 'ArrowDown' ? 1 : -1) + its.length + (SRCH.sel < 0 && e.key === 'ArrowUp' ? 1 : 0)) % its.length : -1;
      its.forEach((x, i) => x.classList.toggle('on', i === SRCH.sel));
      if (its[SRCH.sel]) its[SRCH.sel].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && its[SRCH.sel]) { e.preventDefault(); e.stopPropagation(); searchGo(its[SRCH.sel]); }
    else if (e.key === 'Escape') { e.stopPropagation(); pop.hidden = true; }
  });
}
let filterTimer;
['#fStyle', '#fYear', '#fKey', '#fBpmMin', '#fBpmMax', '#fCompat'].forEach(s =>
  $(s).addEventListener('input', () => { clearTimeout(filterTimer); filterTimer = setTimeout(() => { $('#tbody').scrollTop = 0; refresh(); }, 130); }));
$('#clearFilters').onclick = () => { $('#search').value = $('#fStyle').value = $('#fYear').value = $('#fKey').value = $('#fBpmMin').value = $('#fBpmMax').value = ''; $('#fCompat').checked = false; refresh(); };
function fillFilters() {
  const sel0 = $('#fStyle'), val = sel0.value, counts = families.map(() => 0);
  all.forEach(t => { if (t.family >= 0) counts[t.family]++; });
  sel0.innerHTML = '<option value="">Todos los géneros</option>' + families.map((n, f) => counts[f] ? `<option value="${f}">${esc(n)} (${nf(counts[f])})</option>` : '').join('');
  sel0.value = val;
  const sy = $('#fYear'), vy = sy.value, Y = yearStats(), decs = new Map();
  for (const [y, s] of Y) if (y) decs.set(y - y % 10, (decs.get(y - y % 10) || 0) + s.n);
  sy.innerHTML = '<option value="">Cualquier año</option><optgroup label="Décadas">' + [...decs].sort((a, b) => b[0] - a[0]).map(([d, n]) => `<option value="d${d}">${decName(d)} (${nf(n)})</option>`).join('')
    + '</optgroup><optgroup label="Años">' + [...Y].filter(x => x[0]).sort((a, b) => b[0] - a[0]).map(([y, s]) => `<option value="${y}">${y} (${nf(s.n)})</option>`).join('') + '</optgroup>'
    + (Y.has(0) ? `<option value="0">Sin año (${nf(Y.get(0).n)})</option>` : '');
  sy.value = vy;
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
  return `<div class="qi ${o.cls || ''}" ${o.attr || ''} data-id="${t.id}">${o.cls === 'now' ? thumb(t.id) : `<span class="th qth">${icon('music')}<img loading="lazy" src="/api/cover/${t.id}?s=96" onerror="this.remove()" alt=""><button class="qp" data-q="play" aria-label="Reproducir ahora">${icon('play')}</button></span>`}<span class="t1">${esc(t.title)}</span>
    <span class="qx">${o.btn || ''}</span><span class="t2">${esc(t.artist)}</span>${o.why ? `<span class="qw">${esc(o.why)}</span>` : ''}</div>`;
}
function renderQueue() {
  if (Sort.busy === 'queue') return;
  const cur = Engine.cur, manual = S.mode === 'dj' && !S.auto;
  const sec = (t, x = '') => `<div class="q-sec"><span>${t}</span>${x}</div>`;
  let h = '';
  if (cur) h += sec('Sonando') + qi(cur, { cls: 'now' });
  if (queue.length) {
    h += sec('En cola', '<button data-q="clear">Vaciar</button>');
    h += queue.map((id, i) => qi(T.get(id), { cls: 'drag', attr: `data-qi="${i}"`, why: i === 0 && !manual ? why(cur, T.get(id)) : '', btn: `<button class="ghost" data-q="del" aria-label="Quitar">${icon('x')}</button>` })).join('');
  }
  if (manual) h += sec('Cabina') + '<div class="q-hint">Con el Auto DJ apagado mandas tú: carga pistas en los platos con A y B. La cola queda a la espera.</div>';
  else if (S.auto) {
    h += sec('Auto DJ');
    const t = autoNext && cur && autoNext.for === cur.id ? T.get(autoNext.id) : null;
    if (t && !queue.length) h += qi(t, { cls: 'auto', why: why(cur, t), btn: `<button class="ghost" data-q="other" aria-label="Otra sugerencia">${icon('refresh')}</button>` });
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
  if (a.dataset.q === 'play') {                                 // el play de la carátula: un clic basta
    const t = T.get(+el.dataset.id);
    if (t) { queue = queue.filter(id => id !== t.id); if (S.mode === 'dj') djLoad(t); else Engine.play(t, 0); }
    return;
  }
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
sortable(qb, { name: 'queue', item: '[data-qi]', onEnd: els => { queue = els.map(el => +el.dataset.id); refreshNext(); } });
qb.addEventListener('dragover', e => { e.preventDefault(); $$('.qi.over', qb).forEach(x => x.classList.remove('over')); const el = e.target.closest('[data-qi]'); if (el) el.classList.add('over'); });
qb.addEventListener('drop', e => {
  e.preventDefault();
  const el = e.target.closest('[data-qi]'), to = el ? +el.dataset.qi : queue.length, ext = e.dataTransfer.getData('text/cabina');
  if (ext) { const ids = JSON.parse(ext); queue = queue.filter(id => !ids.includes(id)); queue.splice(Math.min(to, queue.length), 0, ...ids); }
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
  applyWidths(); save(); refresh(); refreshNext(); renderBooth(true); waveImgs.clear();
  if (m === 'dj') maybeTour('booth'); else Engine.fxOff();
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
  queue() { sideTab('queue'); },
  nowside() { sideTab('now'); },
  device() { deviceMenu(); },
  closeside() { S.queueOpen = false; applyWidths(); reflect(); save(); },
  viz() { setViz(!VZ.on); },
  now() { if (VZ.on) setViz(false); if (view.type === 'now') goHist(-1); else setView({ type: 'now' }); },
  back() { goHist(-1); },
  fwd() { goHist(1); },
  fold() { togglePanel(true); },
  mute() { S.muted = !S.muted; Engine.setMuted(S.muted); reflect(); },
  like() { if (Engine.cur) doAction('like', Engine.cur); },
  settings() { openSettings(); },
  rec() { toggleRec(); },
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
  {
    const now = S.sideTab === 'now';
    $$('[data-qtab]').forEach(b => b.classList.toggle('on', (b.dataset.qtab === 'now') === now));
    $('#queueBody').hidden = now; $('#sideNow').hidden = !now;
    if (now && S.queueOpen) renderSideNow();
  }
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
  recMark(t);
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
  $('#npTitle').textContent = t.title;
  $('#npArtist').innerHTML = `<span class="link" data-go="artist" data-key="${esc(t.artist)}">${esc(t.artist || '—')}</span>${t.akey ? ` · <span class="link" data-go="album" data-key="${esc(t.akey)}">${esc(t.album)}</span>` : ''}`;
  $('#cover').style.backgroundImage = `url(/api/cover/${t.id}?s=400)`;
  const chips = [];
  if (t.status === 1) chips.push(`${Math.round(t.bpm * 10) / 10} BPM`, `<b style="color:${keyColor(t.key)}">${t.key}</b>`, `energía ${t.energy}`);
  else chips.push(t.status === 2 ? 'sin análisis' : 'analizando…');
  if (t.family >= 0) chips.push(esc(families[t.family]));
  $('#npChips').innerHTML = chips.join(' · ');
  $('#dur').textContent = fmt(t.dur);
  if (view.type === 'now') renderNow();
  if (view.type === 'home') homeNow();
  renderSideNow();
  applyTint();
  reflect();
  if ('mediaSession' in navigator) {
    navigator.mediaSession.metadata = new MediaMetadata({ title: t.title, artist: t.artist, album: t.album, artwork: [{ src: `/api/cover/${t.id}?s=400`, sizes: '400x400', type: 'image/jpeg' }] });
  }
}
$('#now').onclick = e => { const g = e.target.closest('[data-go]'); if (g && g.dataset.key) return setView({ type: g.dataset.go, key: g.dataset.key }); if (e.target.closest('#cover') && Engine.cur) CMD.now(); };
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
  const accent = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ff6a3d';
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
      // «lit»: color según el peso de graves · «dim»: gris neutro (se elige en Ajustes cuál se ve en lo que falta)
      g.fillStyle = lit === 'acc' ? accent : lit === 'dark' ? 'rgba(132, 142, 160, .16)' : lit ? `rgb(${(t < 0.5 ? lerp3(W_HI, W_MID, t * 2) : lerp3(W_MID, W_LO, (t - 0.5) * 2)).join(',')})` : 'rgba(132, 142, 160, .34)';
      if (g.roundRect) { g.beginPath(); g.roundRect(x, (h - hh) / 2, bar, hh, bar / 2); g.fill(); } else g.fillRect(x, (h - hh) / 2, bar, hh);
    }
    return c;
  };
  const img = { dim: mk(false), lit: mk(true), get acc() { return this._a || (this._a = mk('acc')); }, get dark() { return this._d || (this._d = mk('dark')); } };
  waveImgs.set(key, img);
  if (waveImgs.size > 8) waveImgs.delete(waveImgs.keys().next().value);
  return img;
}
function drawWave(cv, t, time, dur, plan, full, extra) {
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
    if (full) {                                              // toda la pista en color; lo ya sonado, atenuado
      g.drawImage(img.lit, 0, 0);
      if (px > 0) { g.fillStyle = 'rgba(11,12,15,.66)'; g.fillRect(0, 0, px, h); }
    } else if (!extra) {                                     // reproductor: lo ya sonado en el color principal, el resto apagado
      g.drawImage(img.dark, 0, 0);
      if (px > 0) g.drawImage(img.acc, 0, 0, px, h, 0, 0, px, h);
    } else {
      g.drawImage(img.dim, 0, 0);
      if (px > 0) g.drawImage(img.lit, 0, 0, px, h, 0, 0, px, h);
    }
    if (cv._hov != null && cv._hov * w > px) {               // cursor encima: lo que falta hasta donde apunta, en blanco
      g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,255,255,.88)'; g.fillRect(px, 0, cv._hov * w - px, h); g.restore();
    }
  } else {
    g.fillStyle = '#252932'; g.fillRect(0, h / 2 - 2 * dpr, w, 4 * dpr);
    g.fillStyle = ACCENT; g.fillRect(0, h / 2 - 2 * dpr, px, 4 * dpr);
  }
  if (cv._hov != null) { g.fillStyle = 'rgba(255,255,255,.7)'; g.fillRect(cv._hov * w, 0, dpr, h); }
  if (extra && S.booth.sect && t.sect && t.sect.s && t.sect.s.length > 1) {   // solo en los platos, y si no se ha apagado         // tramos: alto (naranja), medio (gris) y bajo (sin marca)
    const ss = t.sect.s, hh = Math.max(2, Math.round(3 * dpr));
    for (let i = 0; i < ss.length; i++) {
      if (!ss[i][1]) continue;
      const xa = ss[i][0] / dur * w, xb = (i + 1 < ss.length ? ss[i + 1][0] : (t.end || dur)) / dur * w;
      g.fillStyle = ss[i][1] === 2 ? accA(0.9) : 'rgba(160,168,182,.45)';
      g.fillRect(xa + dpr, h - hh, Math.max(1, xb - xa - 2 * dpr), hh);
    }
  }
  if (plan) {                                                // zona donde entra la siguiente
    g.fillStyle = 'rgba(72,199,238,.16)'; g.fillRect(plan.aStart / dur * w, 0, plan.fade / dur * w, h);
    g.fillStyle = '#48c7ee'; g.fillRect(plan.aStart / dur * w, 0, dpr, h);
  }
  if (t.status === 1) {
    g.font = `600 ${9 * dpr}px Segoe UI`;
    if (S.mode === 'dj') for (const [pos, label] of [[t.intro > t.start + 1 ? t.intro : null, 'IN'], [t.outro < t.end - 1 ? t.outro : null, 'OUT']]) {
      if (pos == null) continue;
      const x = pos / dur * w;
      g.fillStyle = 'rgba(255,255,255,.5)'; g.fillRect(x, 0, dpr, h);
      g.fillText(label, x + 3 * dpr, 9 * dpr);
    }
  }
  if (extra) {
    const l = extra.loop;
    if (l) {                                                  // tramo en bucle
      const a = l.a / dur * w, b = l.b / dur * w;
      g.fillStyle = 'rgba(74,210,149,.25)'; g.fillRect(a, 0, Math.max(2 * dpr, b - a), h);
      g.fillStyle = '#4ad295'; g.fillRect(a, 0, dpr, h); g.fillRect(Math.max(a + dpr, b), 0, dpr, h);
    }
    g.font = `700 ${8 * dpr}px Segoe UI`;
    (extra.cues || []).forEach((c, k) => {                    // puntos de cue: banderita numerada
      if (c == null) return;
      const x = c / dur * w;
      g.fillStyle = CUE_COL[k]; g.fillRect(x, 0, 2 * dpr, h); g.fillRect(x, 0, 9 * dpr, 10 * dpr);
      g.fillStyle = '#111317'; g.fillText(k + 1, x + 2.5 * dpr, 8 * dpr);
    });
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
const CUE_COL = ['#ff5d5d', '#ffb84d', '#4ad295', '#48c7ee'];
let gridOpen = false;
const loopBeats = [4, 4], tempoRange = () => S.tempoRange === 16 ? 16 : 8, taps = [[], []];
const beatLabel = b => (b < 1 ? '1/' + Math.round(1 / b) : String(b));
/* Cue: si está vacío se marca en la posición actual (ajustada al beat si Cuantizar está puesto); si no, se salta a él. */
function hotcue(i, k, del) {
  const d = Engine.deck(i), t = d.track;
  if (!t) return;
  const cues = [0, 1, 2, 3].map(j => (t.cues[j] == null ? null : t.cues[j]));
  if (del) { if (cues[k] == null) return; cues[k] = null; }
  else if (cues[k] != null) return Engine.seekDeck(i, cues[k]);
  else {
    let pos = d.time;
    if (S.quant && t.status === 1) { const p = 60 / t.bpm; pos = t.fb + Math.round((pos - t.fb) / p) * p; }
    cues[k] = Math.max(0, Math.round(pos * 1000) / 1000);
  }
  t.cues = cues;
  post('/api/cues', { id: t.id, cues });
}
/* Corrección manual de la rejilla: tempo (mitad, doble, a golpes, a mano) y posición del beat. */
const gridTimers = {};
function setGrid(t, bpm, fb) {
  bpm = Math.round(clamp(bpm, 30, 300) * 100) / 100;
  const p = 60 / bpm;
  t.bpm = bpm; t.fb = fb < 0 || fb >= 4 * p ? ((fb % p) + p) % p : fb;      // sin reducir de más: ×2 y ÷2 deben poder deshacerse t.conf = Math.max(t.conf || 0, 9);
  Engine.replan();
  clearTimeout(gridTimers[t.id]);
  const body = { id: t.id, bpm: t.bpm, fb: t.fb };          // valores fijados ahora: un refresco del servidor no debe pisarlos
  gridTimers[t.id] = setTimeout(() => post('/api/grid', body).then(poll), 500);
  renderRows(); updateNow();
}
function gridAct(i, a, e) {
  const d = Engine.deck(i), t = d.track;
  if (!t || t.status !== 1) return toast('La pista aún no está analizada');
  const step = e.shiftKey ? 0.001 : 0.005;
  if (a === 'ghalf') setGrid(t, t.bpm / 2, t.fb);
  else if (a === 'gdbl') setGrid(t, t.bpm * 2, t.fb);
  else if (a === 'gleft') setGrid(t, t.bpm, t.fb - step);
  else if (a === 'gright') setGrid(t, t.bpm, t.fb + step);
  else if (a === 'ghere') { setGrid(t, t.bpm, d.time); toast('Rejilla alineada con este punto'); }
  else if (a === 'gtap') {
    const now = performance.now(), tp = taps[i];
    if (tp.length && now - tp[tp.length - 1] > 2000) tp.length = 0;
    tp.push(now);
    if (tp.length >= 4) { const bpm = 60000 * (tp.length - 1) / (tp[tp.length - 1] - tp[0]) / (d.rate || 1); setGrid(t, bpm, t.fb); toast(`${t.bpm.toFixed(1)} BPM (${tp.length} golpes)`); }
    else toast(`Sigue marcando el ritmo… ${tp.length}/4`);
  } else if (a === 'greset') { post('/api/reanalyze', { ids: [t.id] }).then(poll); toast('Se vuelve a analizar la pista'); }
}
function renderBooth(force) {
  if (S.mode !== 'dj') return;
  const d = [Engine.deck(0), Engine.deck(1)];
  const key = d.map((x, i) => (x.track ? x.track.id + ':' + x.track.status : '-') + (gridOpen ? 'g' : '') + tempoRange()).join('|');
  if (key === boothKey && !force) return;
  boothKey = key;
  d.forEach((x, i) => {
    const t = x.track, el = $(`.deck[data-d="${i}"]`);
    el.classList.toggle('has', !!t);
    el.innerHTML = t ? `<div class="dk-main"><div class="dk-head"><span class="dk-letter">${'AB'[i]}</span>${thumb(t.id)}
        <div class="dk-meta"><div class="t1">${esc(t.title)}</div><div class="t2">${esc(t.artist)}${t.family >= 0 ? ' · ' + esc(families[t.family]) : ''}</div></div>
        ${t.status === 1 ? `<span class="keychip" data-r="kc" style="background:${keyColor(t.key)}">${t.key}</span>` : ''}
        <div class="dk-bpm"><b data-r="bpm">–</b><small data-r="orig"></small></div></div>
      <div class="dk-wave"><canvas></canvas><span class="tl" data-r="time"></span><span class="tr2" data-r="left"></span></div>
      <div class="dk-ctl"><button class="pad" data-dk="cue" aria-label="Volver al principio y parar">CUE</button><button class="pad go" data-dk="play" aria-label="Reproducir / pausa">${icon('play')}</button>
        <button class="pad" data-dk="back" aria-label="Retroceder 16 beats">−16</button><button class="pad" data-dk="fwd" aria-label="Avanzar 16 beats">+16</button>
        <button class="pad" data-dk="sync" aria-label="Igualar tempo y fase con el otro plato">SYNC</button><span class="dk-gap"></span><button class="pad pfl" data-dk="pfl" aria-label="Preescucha: este plato suena por los auriculares aunque tenga el volumen bajado">${icon('headphones')}</button></div>
      <div class="dk-ctl dk-cues">${[0, 1, 2, 3].map(k => `<button class="pad cue" style="--c:${CUE_COL[k]}" data-dk="hot" data-k="${k}" aria-label="Cue ${k + 1} · vacío: lo marca aquí · marcado: salta a él · clic derecho: lo borra">${k + 1}</button>`).join('')}<span class="dk-gap"></span><span class="dk-key"><button class="pad" data-dk="keydn" aria-label="Baja el tono un semitono sin cambiar el tempo">♭</button><b data-r="keysh" aria-label="Cambio de tono en semitonos · doble clic lo quita">0</b><button class="pad" data-dk="keyup" aria-label="Sube el tono un semitono sin cambiar el tempo">♯</button></span></div>
      <div class="dk-ctl dk-loops"><button class="pad" data-dk="loophalf" aria-label="Bucle a la mitad">½</button><button class="pad loop" data-dk="loop" aria-label="Bucle: repite los próximos beats · otro clic lo suelta">BUCLE <b data-r="loopn">4</b></button><button class="pad" data-dk="loopdbl" aria-label="Bucle al doble">×2</button><span class="dk-sep"></span><button class="pad" data-nudge="-1" aria-label="Frena un poco mientras lo mantienes pulsado">‹‹</button><button class="pad" data-nudge="1" aria-label="Acelera un poco mientras lo mantienes pulsado">››</button></div>
      <div class="dk-ctl dk-fx"><label><span>FILTRO</span><input type="range" data-fx="filter" data-snap="0" min="-1" max="1" step="0.01" value="${x.fx.filter}" aria-label="Filtro: a la izquierda quita agudos, a la derecha quita graves · doble clic lo centra"></label><label><span>ECO</span><input type="range" data-fx="echo" min="0" max="1" step="0.01" value="${x.fx.echo}" aria-label="Eco al ritmo de la canción (medio beat)"></label><label><span>REVERB</span><input type="range" data-fx="reverb" min="0" max="1" step="0.01" value="${x.fx.reverb}" aria-label="Reverberación"></label></div>
      ${gridOpen ? `<div class="dk-ctl dk-grid"><small>Rejilla</small><button class="pad" data-dk="ghalf" aria-label="El tempo real es la mitad">÷2</button><button class="pad" data-dk="gdbl" aria-label="El tempo real es el doble">×2</button>
        <input type="number" data-gbpm step="0.01" min="30" max="300" aria-label="Tempo en BPM"><button class="pad" data-dk="gtap" aria-label="Marca el ritmo con cuatro o más clics para fijar el tempo">TAP</button>
        <span class="dk-sep"></span>
        <button class="pad" data-dk="gleft" aria-label="Mueve los beats 5 ms antes (con Mayús, 1 ms)">◀</button><button class="pad" data-dk="gright" aria-label="Mueve los beats 5 ms después (con Mayús, 1 ms)">▶</button>
        <button class="pad" data-dk="ghere" aria-label="Para la pista justo en un golpe de bombo y pulsa: la rejilla se alinea con ese punto">Beat aquí</button>
        <button class="pad" data-dk="greset" aria-label="Descarta la corrección y vuelve a analizar la pista">Reanalizar</button></div>` : ''}</div>
      <div class="dk-tempo"><small>TEMPO</small><b>+</b><input type="range" class="vert" data-tempo data-snap="0" min="${-tempoRange()}" max="${tempoRange()}" step="0.05" value="0" aria-label="Tempo del plato ${'AB'[i]}"><b>−</b>
        <button class="pad" data-dk="trange" aria-label="Recorrido del fader de tempo">±${tempoRange()}</button><button class="pad" data-dk="tempo" aria-label="Volver al tempo original">0</button></div>`
      : `<div class="dk-head"><span class="dk-letter">${'AB'[i]}</span><div class="dk-meta"><div class="t1">Plato ${'AB'[i]} vacío</div></div></div>
         <div class="dk-empty">Pulsa <b>${'AB'[i]}</b> en una canción, o arrástrala aquí.</div>`;
  });
  if (!$('#mixer').firstChild) {
    const col = i => `<div class="mx-col" data-d="${i}"><span>AGU</span><input type="range" min="-1" max="1" step="0.01" value="0" data-eq="high" data-snap="0" aria-label="Agudos · doble clic para centrar"><span>MED</span><input type="range" min="-1" max="1" step="0.01" value="0" data-eq="mid" data-snap="0" aria-label="Medios"><span data-r="low" aria-label="Con «Graves auto» solo un plato conserva los graves (el otro se pone azul) · clic: pásaselos al otro">GRA</span><input type="range" min="-1" max="1" step="0.01" value="0" data-eq="low" data-snap="0" aria-label="Graves"><span>VOL</span><input type="range" min="0" max="1" step="0.01" value="1" data-vol aria-label="Volumen del plato"></div>`;
    $('#mixer').innerHTML = `<div class="mx-cols">${col(0)}${col(1)}</div>
      <div class="phase"><i></i></div><div class="phase-txt"></div>
      <div class="xf"><span>A</span><input type="range" id="xfader" data-snap="0.5" min="0" max="1" step="0.005" value="0" aria-label="Crossfader"><span>B</span></div>
      <div class="mx-tog"><button class="pad" data-mx="autoSync" aria-label="Al dar a ▶ con otro plato sonando, entra ya sincronizado">Sync auto</button><button class="pad" data-mx="autoBass" aria-label="Si suenan los dos, solo conserva graves el lado dominante del crossfader">Graves auto</button><button class="pad" data-mx="mixnow" aria-label="Pasa al otro plato con una transición automática">Mezclar ya</button><button class="pad" data-mx="quant" aria-label="Cues y bucles se ajustan al beat más cercano">Cuantizar</button><button class="pad" data-mx="keylock" aria-label="Encendido: al cambiar el tempo no cambia el tono. Apagado: el tono sube y baja con la velocidad, como en un vinilo">Tono fijo</button></div>`;
  }
  reflectMixer();
}
function reflectMixer() {
  $$('[data-mx=autoSync]').forEach(b => b.classList.toggle('on', S.autoSync));
  $$('[data-mx=autoBass]').forEach(b => b.classList.toggle('on', S.autoBass));
  $$('[data-mx=quant]').forEach(b => b.classList.toggle('on', S.quant));
  $$('[data-mx=keylock]').forEach(b => b.classList.toggle('on', S.keylock !== false));
  $('#boothMore').classList.toggle('open', gridOpen);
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
    else if (a === 'hot') hotcue(i, +dk.dataset.k, false);
    else if (a === 'loop') Engine.setLoop(i, Engine.deck(i).loop ? 0 : loopBeats[i], S.quant);
    else if (a === 'loophalf' || a === 'loopdbl') { loopBeats[i] = clamp(loopBeats[i] * (a === 'loophalf' ? 0.5 : 2), 0.25, 64); if (Engine.deck(i).loop) Engine.setLoop(i, loopBeats[i], S.quant); }
    else if (a === 'trange') { S.tempoRange = tempoRange() === 8 ? 16 : 8; save(); renderBooth(true); }
    else if (a === 'pfl') togglePfl(i);
    else if (a === 'keyup' || a === 'keydn') shiftPitch(i, a === 'keyup' ? 1 : -1);
    else if (a[0] === 'g') gridAct(i, a, e);
    else if (a === 'sync') { const on = !Engine.deck(i).sync; if (!Engine.setSync(i, on) && on) toast('No se puede sincronizar: tempos demasiado distintos o pista sin analizar'); }
  } else if (e.target.closest('[data-r=low]')) {
    if (!Engine.swapBass()) toast('Sirve cuando suenan los dos platos con «Graves auto»: pasa los graves de uno a otro');
  } else if (mx) {
    const a = mx.dataset.mx;
    if (a === 'mixnow') mixNow();
    else if (a === 'grid') { gridOpen = !gridOpen; renderBooth(true); }
    else if (a === 'keylock') { S.keylock = S.keylock === false; Engine.setKeylock(S.keylock); reflectMixer(); save(); }
    else { S[a] = !S[a]; Engine.setAutoSync(S.autoSync); Engine.setAutoBass(S.autoBass); reflectMixer(); save(); }
  } else {
    const w = e.target.closest('.dk-wave');
    if (w) { const i = +w.closest('.deck').dataset.d, r = w.getBoundingClientRect(); Engine.seekDeck(i, (e.clientX - r.left) / r.width * Engine.deck(i).duration); }
  }
});
$('#booth').addEventListener('contextmenu', e => {
  const b = e.target.closest('[data-dk=hot]');
  if (b) { e.preventDefault(); hotcue(+b.closest('.deck').dataset.d, +b.dataset.k, true); }
});
$('#booth').addEventListener('change', e => {
  if (!('gbpm' in e.target.dataset)) return;
  const t = Engine.deck(+e.target.closest('.deck').dataset.d).track;
  if (t && t.status === 1 && +e.target.value >= 30) setGrid(t, +e.target.value, t.fb);
});
$('#booth').addEventListener('input', e => {
  const el = e.target, col = el.closest('.mx-col');
  if ((el.dataset.eq || el.dataset.fx === 'filter') && Math.abs(+el.value) < 0.07) el.value = 0;      // imán en el centro: 0 dB / filtro apagado
  if (el.id === 'xfader') Engine.setXf(+el.value);
  else if ('tempo' in el.dataset) Engine.setTempo(+el.closest('.deck').dataset.d, 1 + el.value / 100);
  else if (col && el.dataset.eq) Engine.setEq(+col.dataset.d, el.dataset.eq, deckEqDb(+el.value));
  else if (col && 'vol' in el.dataset) Engine.setVol(+col.dataset.d, +el.value);
  else if (el.dataset.fx) Engine.setFx(+el.closest('.deck').dataset.d, el.dataset.fx, +el.value);
});
$('#booth').addEventListener('dblclick', e => {
  const el = e.target, col = el.closest('.mx-col');
  if (col && el.dataset.eq) { el.value = 0; Engine.setEq(+col.dataset.d, el.dataset.eq, 0); }
  if (el.id === 'xfader') { el.value = 0.5; Engine.setXf(0.5); }
  if (el.dataset.fx) { el.value = 0; Engine.setFx(+el.closest('.deck').dataset.d, el.dataset.fx, 0); }
  if (el.dataset.r === 'keysh') shiftPitch(+el.closest('.deck').dataset.d, 0);
  if ('tempo' in el.dataset) { el.value = 0; Engine.resetTempo(+el.closest('.deck').dataset.d); }
});
{ // empujón de tempo: dura lo que dure la pulsación
  let held = null;
  const stop = () => { if (held != null) { Engine.nudge(held, 0); held = null; } };
  $('#booth').addEventListener('pointerdown', e => {
    const b = e.target.closest('[data-nudge]');
    if (!b) return;
    held = +b.closest('.deck').dataset.d;
    Engine.nudge(held, +b.dataset.nudge * 0.04);
  });
  ['pointerup', 'pointercancel', 'blur'].forEach(ev => window.addEventListener(ev, stop));
}
/* Imán: los deslizadores con un punto de reposo (data-snap) se quedan un poco pegados a él
   al pasar por encima con el ratón. Con Mayús se desactiva, para afinar justo al lado. */
{
  let drag = null, shift = false;
  document.addEventListener('pointerdown', e => { drag = e.target.matches && e.target.matches('input[type=range][data-snap]') ? e.target : null; shift = e.shiftKey; }, true);
  document.addEventListener('pointermove', e => { if (drag) shift = e.shiftKey; }, true);
  window.addEventListener('pointerup', () => { drag = null; }, true);
  document.addEventListener('input', e => {
    const el = e.target;
    if (el !== drag || shift) return;
    const z = +el.dataset.snap;
    if (Math.abs(el.value - z) <= (el.max - el.min) * 0.035) el.value = z;
  }, true);
  document.addEventListener('dblclick', e => {            // doble clic: vuelve al reposo (los que no lo hacían ya)
    const el = e.target;
    if (!el.matches || !el.matches('#settings input[type=range][data-snap]')) return;
    el.value = el.dataset.snap;
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}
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
const shiftKey = (k, n) => { const p = keyParts(k); return p && n ? (((p[0] - 1 + 7 * n) % 12 + 12) % 12 + 1) + p[1] : k; };   // cada semitono son 7 pasos en la rueda Camelot
function togglePfl(i) {
  if (!Engine.canCue) return toast('Esta ventana no deja elegir una segunda salida para los auriculares');
  if (!S.cueSink) { toast('Elige primero por dónde suenan los auriculares'); return deviceMenu(); }
  Engine.setCue(i, !Engine.deck(i).cue);
}
function shiftPitch(i, by) {
  const n = by ? clamp((Engine.deck(i).fx.pitch || 0) + by, -6, 6) : 0;
  Engine.setPitch(i, n).then(ok => { if (!ok) toast('No se pudo activar el cambio de tono'); });
}
const deckEqDb = v => (v < 0 ? v * 26 : v * 6);                // el centro es 0 dB: a la izquierda corta hasta −26, a la derecha realza hasta +6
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
    if (cv) drawWave(cv, t, d.time, d.duration, d.master && !Engine.mixing ? Engine.plan : null, S.waveDJ === 'color', { cues: t.cues, loop: d.loop });
    const r = k => $(`[data-r="${k}"]`, el);
    if (!r('bpm')) continue;
    if (t.status === 1) {
      r('bpm').textContent = (t.bpm * d.rate).toFixed(1);
      const pct = (d.rate - 1) * 100;
      r('orig').textContent = Math.abs(pct) < 0.05 ? 'BPM' : `BPM · ${pct > 0 ? '+' : ''}${pct.toFixed(1)} %`;
    } else { r('bpm').textContent = '–'; r('orig').textContent = t.status === 0 ? 'analizando…' : 'sin análisis'; }
    r('time').textContent = fmt(d.time);
    r('left').textContent = '−' + fmt(d.duration - d.time);
    const pf = $('[data-dk=pfl]', el), ks = r('keysh'), kc = r('kc'), sh = d.fx.pitch || 0;
    if (pf) pf.classList.toggle('on', d.cue);
    if (ks) { const s = sh ? (sh > 0 ? '+' : '−') + Math.abs(sh) : '0'; if (ks.textContent !== s) { ks.textContent = s; ks.classList.toggle('on', !!sh); } }
    if (kc) { const k = shiftKey(t.key, sh); if (kc.textContent !== k) { kc.textContent = k; kc.style.background = keyColor(k); } }
    $$('[data-dk=hot]', el).forEach((b, k) => b.classList.toggle('set', t.cues[k] != null));
    const lb = $('[data-dk=loop]', el), ln = beatLabel(d.loop ? d.loop.beats : loopBeats[i]);
    lb.classList.toggle('on', !!d.loop);
    if (r('loopn').textContent !== ln) r('loopn').textContent = ln;
    $('.dk-letter', el).classList.toggle('beat', t.status === 1 && !d.paused && (((d.time - t.fb) / (60 / t.bpm)) % 1 + 1) % 1 < 0.16);   // parpadea en cada beat
    const gi = $('[data-gbpm]', el);
    if (gi && document.activeElement !== gi && t.status === 1 && gi.value !== t.bpm.toFixed(2)) gi.value = t.bpm.toFixed(2);
    const pb = $('[data-dk=play]', el), want = d.paused ? 'play' : 'pause';
    if (pb.dataset.s !== want) { pb.dataset.s = want; pb.innerHTML = icon(want); }
    const tf = $('[data-tempo]', el);
    if (tf && document.activeElement !== tf) tf.value = clamp((d.base - 1) * 100, -tempoRange(), tempoRange());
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

/* ------------------------------------------------------------ paneles redimensionables y plegables */
/* Ancho máximo de la barra lateral: el justo para que se lea entera su entrada más larga. */
let sideMax = 300;
const SIDE_MIN = 120, QUEUE_MAX = 460, BOOTH_MIN = 760;     // BOOTH_MIN: ancho que necesita la cabina para que platos y mesa no se monten
if (S.queueW > QUEUE_MAX) S.queueW = QUEUE_MAX;
if (S.sideW && S.sideW < SIDE_MIN) S.sideW = SIDE_MIN;
function fitSide() {
  const nav = $('#nav'), old = nav.style.cssText;
  nav.style.cssText = 'width:max-content;position:absolute;visibility:hidden';      // ancho natural, sin recortes
  const need = nav.offsetWidth;
  nav.style.cssText = old;
  if (!need) return;                                       // plegada: no se puede medir
  sideMax = clamp(need + 26, 236, 360);
  if (S.sideW > sideMax) { S.sideW = sideMax; applyWidths(); }
}
function applyWidths() {
  let sw = S.sideC ? 9 : (S.sideW || 236), qw = !S.queueOpen ? 0 : S.queueC ? 9 : (S.queueW || 300), forced = false;
  if (S.mode === 'dj' && innerWidth > 900) {              // en Cabina las barras ceden sitio a la mesa: primero la derecha, luego la izquierda
    let over = sw + qw - (innerWidth - BOOTH_MIN);
    if (over > 0 && qw > 240) { const n = Math.max(240, qw - over); over -= qw - n; qw = n; }
    if (over > 0 && sw > SIDE_MIN) { const n = Math.max(SIDE_MIN, sw - over); over -= sw - n; sw = n; }
    if (over > 0 && qw > 9) { qw = 9; forced = true; }    // ni así cabe: la derecha se pliega (vuelve sola al haber sitio)
  }
  app.classList.toggle('side-c', !!S.sideC);
  app.classList.toggle('queue-c', !!S.queueC || forced);
  if (!S.sideC && (S.sideW || sw !== 236)) app.style.setProperty('--side-w', sw + 'px'); else app.style.removeProperty('--side-w');
  if (S.queueOpen && !S.queueC && !forced && (S.queueW || qw !== 300)) app.style.setProperty('--queue-w', qw + 'px'); else app.style.removeProperty('--queue-w');
}
addEventListener('resize', () => applyWidths());
function togglePanel(side) { if (side) S.sideC = !S.sideC; else S.queueC = !S.queueC; applyWidths(); save(); waveImgs.clear(); if (side && !S.sideC) fitSide(); }
$$('.rs').forEach(el => {
  const side = el.dataset.rs === 'side';
  el.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault();
    const x0 = e.clientX, w0 = side ? S.sideW : S.queueW;
    let moved = false;
    el.setPointerCapture(e.pointerId); el.classList.add('drag'); document.body.classList.add('resizing');
    const move = ev => {
      if (!moved && Math.abs(ev.clientX - x0) < 3) return;          // un doble clic no es un arrastre
      moved = true;
      const x = side ? ev.clientX : innerWidth - ev.clientX;
      if (side) { S.sideC = x < SIDE_MIN - 30; if (!S.sideC) S.sideW = clamp(x, SIDE_MIN, sideMax); }      // tope: los dos botones de modo, uno junto a otro; más allá, se pliega
      else { S.queueC = x < 110; if (!S.queueC) S.queueW = clamp(x, 220, QUEUE_MAX); }
      applyWidths();
    };
    const up = () => {
      el.removeEventListener('pointermove', move); el.classList.remove('drag'); document.body.classList.remove('resizing');
      if (side && S.sideC) S.sideW = w0; else if (!side && S.queueC) S.queueW = w0;      // plegado arrastrando: al abrir vuelve al ancho de antes
      save(); waveImgs.clear();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up, { once: true });
  });
  el.addEventListener('dblclick', () => togglePanel(side));
});
applyWidths();

/* ------------------------------------------------------------ Sonando: carátula, datos y letra */
const NOWP = { id: null, lines: null, cur: -1, src: '', busy: false, next: '', hover: false };
function parseLrc(text) {
  const out = [];
  for (const raw of text.split(/\r?\n/)) {
    const tags = [...raw.matchAll(/\[(\d+):(\d+(?:[.:]\d+)?)\]/g)];
    if (!tags.length) continue;
    const txt = raw.replace(/\[[^\]]*\]/g, '').trim();
    for (const m of tags) out.push({ t: +m[1] * 60 + parseFloat(m[2].replace(':', '.')), txt });
  }
  return out.length >= 3 ? out.sort((a, b) => a.t - b.t) : null;
}
function showLyrics(d) {
  const box = $('#npLyrics'), t = Engine.cur;
  if (!box || !t || t.id !== NOWP.id) return;
  NOWP.src = d.src || ''; NOWP.cur = -1; NOWP.lines = null;
  const src = $('#npSrc');
  src.textContent = d.text ? { archivo: 'del archivo .lrc o .txt junto a la canción', etiqueta: 'de las etiquetas del archivo', internet: 'de LRCLIB (internet)' }[d.src] || '' : '';
  $('#npForget').hidden = d.src !== 'internet';
  if (!d.text) {
    box.className = 'np-lyrics none';
    box.innerHTML = `<div class="np-none">${icon('mic')}<b>${d.error ? esc(d.error) : 'Esta canción no trae letra'}</b>
      <span>Sintonía la busca en las etiquetas del archivo y en un .lrc o .txt con su mismo nombre.</span>
      <button class="btn" data-np="online">Buscar en internet</button>
      <small>Solo se envían el artista, el título, el álbum y la duración a lrclib.net.</small></div>`;
    return;
  }
  const lrc = parseLrc(d.text);
  NOWP.lines = lrc;
  box.className = 'np-lyrics' + (lrc ? ' sync' : '');
  box.innerHTML = lrc ? lrc.map((l, i) => `<p data-li="${i}">${esc(l.txt) || '♪'}</p>`).join('')
    : d.text.replace(/\[[^\]]*\]/g, '').split(/\r?\n/).map(l => `<p>${esc(l) || '&nbsp;'}</p>`).join('');
  box.scrollTop = 0;
}
async function loadLyrics(online) {
  const t = Engine.cur;
  if (!t || NOWP.busy) return;
  NOWP.busy = true;
  if (online) $('#npLyrics').innerHTML = '<div class="np-none"><b>Buscando la letra…</b></div>';
  try { const d = await api(`/api/lyrics/${t.id}${online ? '?online=1' : ''}`); NOWP.busy = false; showLyrics(d); }
  catch (e) { NOWP.busy = false; showLyrics({ text: '', error: 'No se pudo leer la letra' }); }
}
function nowNextText() {
  const n = Engine.next_;
  return n ? `${n.title}${n.artist ? ' · ' + n.artist : ''}` : (queue.length && T.get(queue[0]) ? T.get(queue[0]).title : '');
}
function nowLeftHtml(t) {                               // carátula, título, datos: lo comparten la página Sonando y la barra derecha
  const chips = [];
  if (t.status === 1) chips.push(`<span><b>${Math.round(t.bpm * 10) / 10}</b> BPM</span>`, `<span>Tono <b style="color:${keyColor(t.key)}">${t.key}</b></span>`, `<span>Energía <b>${t.energy}</b></span>`);
  else chips.push(`<span>${t.status === 2 ? 'Sin análisis' : 'Analizando…'}</span>`);
  if (t.family >= 0) chips.push(`<span data-go="style" data-key="${t.family}" class="link">${esc(families[t.family])}</span>`);
  const rows = [['Álbum', t.akey ? `<span class="link" data-go="album" data-key="${esc(t.akey)}">${esc(t.album)}</span>` : esc(t.album)], ['Año', esc(t.year)], ['Género', esc(t.genre)],
    ['Compositor', esc(t.composer)], ['Sello', esc(t.label)],
    ['Formato', [t.format, t.srate ? (t.srate / 1000).toFixed(1).replace('.0', '') + ' kHz' : '', t.bitrate ? Math.round(t.bitrate) + ' kbps' : ''].filter(Boolean).join(' · ')],
    ['Escuchas', t.plays ? `${t.plays}${t.lastPlayed ? ' · última el ' + dateS(t.lastPlayed) : ''}` : 'Nunca hasta ahora'], ['Añadida', dateS(t.added)], ['Archivo', `<span>${esc(t.file || '')}</span>`]]
    .filter(r => r[1]);
  const left = `<div class="np-cover">${icon('music')}<img src="/api/cover/${t.id}?s=800" onerror="this.remove()" alt=""><button class="np-full" data-np="full" aria-label="Pantalla completa: solo la carátula y la letra (Esc para salir)">${icon('expand')}</button></div>
      <h1>${esc(t.title)}</h1>
      <div class="np-art"><span class="link" data-go="artist" data-key="${esc(t.artist)}">${esc(t.artist || 'Artista desconocido')}</span></div>
      <div class="np-chips">${chips.join('')}</div>
      <div class="np-acts"><button class="ic fill ${t.liked ? 'on' : ''}" data-np="like" aria-label="Me gusta (L)">${icon('heart')}</button>
        <span class="stars">${[1, 2, 3, 4, 5].map(n => `<button data-np="rate" data-n="${n}" class="${t.rating >= n ? 'on' : ''}">${icon('star')}</button>`).join('')}</span>
        <button class="btn" data-np="mix">${icon('blend')}Qué mezcla bien</button></div>
      <dl class="np-info">${rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl>`;
  return left;
}
function renderSideNow(force) {
  const box = $('#sideNow'), t = Engine.cur;
  if (box.hidden) return;
  const key = t ? t.id + ':' + t.status + ':' + t.rating + ':' + t.liked + ':' + t.plays + ':' + t.energy : '-';
  if (!force && box.dataset.key === key) return;
  box.dataset.key = key;
  box.innerHTML = t ? nowLeftHtml(t) + `<button class="btn" data-np="lyrics">${icon('mic')}Ver la letra</button>`
    : `<div class="np-empty">${icon('music')}<b>No suena nada</b><span>Pon una canción y aquí verás su carátula y sus datos.</span></div>`;
}
function sideTab(tab) {                                  // abre la barra derecha en esa pestaña; si ya está, la cierra
  if (S.queueOpen && !S.queueC && (S.sideTab || 'queue') === tab) S.queueOpen = false;
  else { S.queueOpen = true; S.queueC = false; S.sideTab = tab; }
  applyWidths(); reflect(); save();
}
/* ------------------------------------------------------------ estadísticas de escucha
   «Siempre» sale del contador de cada canción; los otros periodos, del registro con fecha que el
   servidor guarda desde la 0.7.1 (lo anterior a esa versión no tiene fecha). */
const STATS = { per: '30', chart: 'days', log: null };
const hrs = s => { const h = s / 3600; return h >= 100 ? Math.round(h) + ' h' : h >= 1 ? h.toFixed(1).replace('.', ',') + ' h' : Math.round(s / 60) + ' min'; };
const mesName = (m, o) => new Date(2024, m, 1).toLocaleDateString(LOC(), { month: o || 'long' });
function statsRange(per) {                                   // [desde, hasta, nombre del periodo, regla para una lista automática]
  const d = new Date(), now = Date.now() / 1000, y = d.getFullYear();
  if (per === '7' || per === '30' || per === '365') return [now - per * 86400, 1e12, per === '365' ? 'los últimos 12 meses' : `los últimos ${per} días`, { days: +per }];
  if (per === 'year') { const a = new Date(y, 0, 1) / 1000, b = new Date(y + 1, 0, 1) / 1000; return [a, b, String(y), { from: a, to: b }]; }
  if (per === 'month') per = `m:${y}-${d.getMonth() + 1}`;
  if (per.startsWith('m:')) { const [yy, mm] = per.slice(2).split('-').map(Number), a = new Date(yy, mm - 1, 1) / 1000, b = new Date(yy, mm, 1) / 1000; return [a, b, `${mesName(mm - 1)} de ${yy}`, { from: a, to: b }]; }
  return [0, 1e12, 'siempre', { all: true }];
}
function topIds(top, limit) {                                // las más escuchadas de un periodo, de más a menos
  let cnt;
  if (top.all) cnt = all.filter(t => t.plays).map(t => [t.id, t.plays]);
  else {
    const now = Date.now() / 1000, from = top.days ? now - top.days * 86400 : top.from, to = top.days ? 1e12 : top.to, m = new Map();
    (STATS.log || []).forEach(([ts, id]) => { if (ts >= from && ts < to && T.has(id)) m.set(id, (m.get(id) || 0) + 1); });
    cnt = [...m];
  }
  return cnt.sort((a, b) => b[1] - a[1]).slice(0, limit || 50).map(x => x[0]);
}
async function renderStats() {
  const page = $('#statsPage');
  if (!STATS.log) page.innerHTML = '<div class="st-wrap"><h1>Estadísticas</h1></div>';
  STATS.log = (await api('/api/stats').catch(() => ({ log: STATS.log || [] }))).log;
  if (view.type !== 'stats') return;
  const by = T, now = Date.now() / 1000, per = STATS.per, [from, to, label] = statsRange(per), today = new Date();
  const cnt = new Map();                                    // canción → reproducciones en el periodo
  if (per === 'all') all.forEach(t => { if (t.plays) cnt.set(t.id, t.plays); });
  else STATS.log.forEach(([ts, id]) => { if (ts >= from && ts < to && by.has(id)) cnt.set(id, (cnt.get(id) || 0) + 1); });
  let plays = 0, secs = 0;
  const art = new Map(), gen = new Map();
  cnt.forEach((n, id) => {
    const t = by.get(id), d = t.dur || 0;
    plays += n; secs += n * d;
    const a = t.artist || 'Sin artista', g = t.genre || 'Sin género';
    art.set(a, (art.get(a) || 0) + n); gen.set(g, (gen.get(g) || 0) + n * d);
  });
  const top = (m, k) => [...m].sort((x, y) => y[1] - x[1]).slice(0, k);
  const songs = top(cnt, 10), arts = top(art, 10), gens = top(gen, 8);
  /* gráficos: últimos 30 días, últimos 12 meses (se puede pulsar un mes) y horas del día en el periodo */
  const days = Array(30).fill(0), hours = Array(24).fill(0), months = [];
  for (let i = 11; i >= 0; i--) { const m = new Date(today.getFullYear(), today.getMonth() - i, 1); months.push({ key: `m:${m.getFullYear()}-${m.getMonth() + 1}`, a: m / 1000, b: new Date(m.getFullYear(), m.getMonth() + 1, 1) / 1000, y: m.getFullYear(), m: m.getMonth(), n: 0 }); }
  STATS.log.forEach(([ts]) => {
    const d = Math.floor((now - ts) / 86400);
    if (d < 30) days[29 - d]++;
    if (per === 'all' || (ts >= from && ts < to)) hours[new Date(ts * 1000).getHours()]++;
    for (const m of months) if (ts >= m.a && ts < m.b) { m.n++; break; }
  });
  const bars = (arr, lab, attr, ax) => {
    const mx = Math.max(1, ...arr);
    return `<div class="st-bars">${arr.map((v, i) => `<i style="height:${Math.max(v ? 4 : 1, v / mx * 100)}%" aria-label="${lab(i)}: ${v}" ${attr ? attr(i) : ''}></i>`).join('')}</div>` + (ax ? `<div class="st-ax">${ax.map(x => `<span>${x}</span>`).join('')}</div>` : '');
  };
  const rows = (list, name, val, attr) => { const mx = list.length ? list[0][1] : 1; return list.length ? list.map(([k, v], i) => `<div class="st-row" ${attr ? attr(k) : ''}><span class="n">${i + 1}</span><span class="t">${name(k)}</span><span class="v">${val(v)}</span><i style="width:${v / mx * 100}%"></i></div>`).join('') : '<p class="st-none">Sin reproducciones en este periodo.</p>'; };
  const heard = all.filter(t => t.plays).length, libSecs = all.reduce((s, t) => s + (t.dur || 0), 0);
  const dayName = i => new Date((now - (29 - i) * 86400) * 1000).toLocaleDateString(LOC(), { day: 'numeric', month: 'short' });
  const curM = `m:${today.getFullYear()}-${today.getMonth() + 1}`;
  const chips = [['7', 'Semana'], ['30', 'Mes'], ['year', 'Año'], ['all', 'Siempre']];
  if (per.startsWith('m:')) chips.splice(3, 0, [per, label[0].toUpperCase() + label.slice(1)]);
  const chart = STATS.chart === 'months' ? bars(months.map(m => m.n), i => `${mesName(months[i].m)} de ${months[i].y}`, i => `data-per="${months[i].key === curM ? 'month' : months[i].key}" class="${months[i].key === per || (per === 'month' && months[i].key === curM) ? 'on' : ''}"`, months.map(m => mesName(m.m, 'short').slice(0, 3)))
    : STATS.chart === 'hours' ? bars(hours, i => i + ' h', null, ['0', '', '', '', '', '', '6', '', '', '', '', '', '12', '', '', '', '', '', '18', '', '', '', '', '23'])
      : bars(days, dayName, null, null);
  page.innerHTML = `<div class="st-wrap">
    <div class="st-head"><h1>Estadísticas</h1><div class="seg small">${chips.map(([d, n]) => `<button data-per="${d}" class="${per === d ? 'on' : ''}">${n}</button>`).join('')}</div></div>
    <div class="st-cards">
      <div><b>${plays.toLocaleString(LOC())}</b><span>reproducciones</span></div>
      <div><b>${hrs(secs)}</b><span>de música escuchada</span></div>
      <div><b>${cnt.size.toLocaleString(LOC())}</b><span>canciones distintas</span></div>
      <div><b>${all.length ? Math.round(heard / all.length * 100) : 0} %</b><span>de la biblioteca ha sonado alguna vez</span></div>
      <div><b>${all.length.toLocaleString(LOC())}</b><span>canciones · ${hrs(libSecs)}</span></div>
    </div>
    <section class="st-chart"><div class="st-ch"><h3>Reproducciones</h3><div class="seg small">${[['days', 'Por día'], ['months', 'Por mes'], ['hours', 'Por hora']].map(([k, n]) => `<button data-chart="${k}" class="${STATS.chart === k ? 'on' : ''}">${n}</button>`).join('')}</div></div>${chart}</section>
    <div class="st-grid">
      <section><div class="st-ch"><h3>Canciones más escuchadas</h3>${songs.length ? `<span class="st-acts"><button data-st="open">Ver las 50</button><button data-st="list">Crear lista</button></span>` : ''}</div>${rows(songs, id => `<b>${esc(by.get(id).title)}</b> <small>${esc(by.get(id).artist || '')}</small>`, v => v, id => `data-play="${id}"`)}</section>
      <section><h3>Artistas</h3>${rows(arts, a => `<b>${esc(a)}</b>`, v => v, a => `data-artist="${esc(a)}"`)}</section>
      <section><h3>Géneros, por tiempo</h3>${rows(gens, g => `<b>${esc(g)}</b>`, v => hrs(v))}</section>
    </div></div>`;
}
$('#statsPage').addEventListener('click', async e => {
  const p = e.target.closest('[data-per]'), a = e.target.closest('[data-artist]'), c = e.target.closest('[data-chart]'), s = e.target.closest('[data-st]');
  if (p) { STATS.per = p.dataset.per; renderStats(); }
  else if (c) { STATS.chart = c.dataset.chart; renderStats(); }
  else if (a) setView({ type: 'artist', key: a.dataset.artist });
  else if (s) {
    const [, , label, rule] = statsRange(STATS.per), name = 'Lo más escuchado de ' + label;
    if (s.dataset.st === 'open') { const ids = topIds(rule, 50); setView({ type: 'ids', ids, name, kind: 'Estadísticas', sub: `${nf(ids.length)} canciones, de más a menos reproducciones` }); }
    else {                                                  // lista automática: se recalcula sola con lo que vayas escuchando
      const id = await makeList(name, { top: rule, limit: 50 });
      const L = id && lists.find(l => l.id === id);
      if (L) { toast(`Lista creada: «${L.name}»`); setView({ type: 'list', id, name: L.name }); }
    }
  }
});
$('#statsPage').addEventListener('dblclick', e => {
  const r = e.target.closest('[data-play]'), t = r && all.find(x => x.id === +r.dataset.play);
  if (t) playFrom(t, [t], 'Estadísticas');
});
/* ------------------------------------------------------------ apariencia: tema, color principal, tinte y movimiento */
let ACCENT = '#ff6a3d';
const accA = a => { const n = parseInt(ACCENT.slice(1), 16); return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`; };
const THEMES = ['dark', 'gray', 'black', 'light'];
function applyLook() {
  const root = document.documentElement, u = S.ui;
  if (!THEMES.includes(u.theme)) u.theme = 'dark';
  if (!/^#[0-9a-f]{6}$/i.test(u.accent || '')) u.accent = '#ff6a3d';
  if (!['full', 'calm', 'eco'].includes(u.motion)) u.motion = 'full';
  root.dataset.theme = u.theme;
  root.classList.toggle('dense', u.density === 'compact');
  root.classList.toggle('m-calm', u.motion === 'calm'); root.classList.toggle('m-eco', u.motion === 'eco');
  MOTION = u.motion;
  EQG = u.theme === 'light' ? ['#dfe2e7', '#b4bac5', '#15171c'] : ['#1d212a', '#39404d', '#f0f2f5'];
  const ch = ACCENT.toLowerCase() !== u.accent.toLowerCase();
  ACCENT = u.accent;
  const n = parseInt(ACCENT.slice(1), 16), lum = (0.299 * (n >> 16) + 0.587 * ((n >> 8) & 255) + 0.114 * (n & 255)) / 255;
  root.style.setProperty('--accent', ACCENT);
  root.style.setProperty('--accent-soft', accA(u.theme === 'light' ? 0.16 : 0.13));
  root.style.setProperty('--accent-ink', lum > 0.55 ? '#14110f' : '#ffffff');     // texto sobre el color: oscuro o claro según su brillo
  const k = (u.tintAmt == null ? 100 : u.tintAmt) / 100 * (u.theme === 'light' ? 0.75 : 1);
  [9, 11, 13, 15, 16].forEach((p, i) => root.style.setProperty('--t' + i, Math.min(60, p * k).toFixed(1) + '%'));
  if (ch) { waveImgs.clear(); NWS.col = ACCENT; if (typeof EQ !== 'undefined') EQ.dirty = true; }
}

/* ------------------------------------------------------------ Inicio
   Un vistazo al entrar: lo que suena, mezclas del día según el análisis (energía, tempo y tonalidad),
   lo último que se ha oído y lo que lleva tiempo sin sonar. Todo sale de la biblioteca local. */
const HOME = { rem: '', sig: '', mixes: null, day: '' };
const dayKey = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
function seeded(str) {                                       // azar estable: el mismo día, la misma mezcla
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16; return (h >>> 0) / 4294967296; };
}
const MIXES = [
  ['calm', 'Tranquila', 'Poca energía, para bajar el ritmo', 200, t => t.energy <= 4],
  ['energy', 'Enérgica', 'Lo más intenso de tu biblioteca', 8, t => t.energy >= 7],
  ['happy', 'Alegre', 'Tonalidad mayor y buen pulso', 42, t => /B$/.test(t.key || '') && t.energy >= 5 && t.energy <= 8],
  ['sad', 'Melancólica', 'Tonalidad menor y calma', 255, t => /A$/.test(t.key || '') && t.energy <= 5],
  ['party', 'Fiesta', 'Bailable: de 112 a 135 BPM con energía', 320, t => t.bpm >= 112 && t.bpm <= 135 && t.energy >= 6],
  ['focus', 'Concentración', 'Energía media y estable, sin sobresaltos', 165, t => t.energy >= 3 && t.energy <= 5 && t.bpm >= 70 && t.bpm <= 125 && t.dur >= 150],
];
function homeMixes() {
  const day = dayKey();
  if (HOME.mixes && HOME.day === day && HOME.rev === rev) return HOME.mixes;
  const ok = all.filter(t => t.status === 1 && t.energy && t.dur > 60);
  HOME.day = day; HOME.rev = rev;
  return HOME.mixes = MIXES.map(([id, name, sub, hue, f]) => {
    const rnd = seeded(day + id), pool = ok.filter(f).map(t => [rnd(), t]).sort((a, b) => a[0] - b[0]);
    const per = new Map(), ids = [];
    for (const [, t] of pool) {                              // variedad: como mucho tres canciones por artista
      const n = per.get(t.artist) || 0;
      if (n >= 3) continue;
      per.set(t.artist, n + 1); ids.push(t.id);
      if (ids.length >= 40) break;
    }
    return { id, name, sub, hue, ids };
  }).filter(m => m.ids.length >= 8);
}
function homeNowHtml() {
  const t = Engine.cur;
  if (!t) return `<div class="hm-now idle"><div class="hm-cv">${icon('music')}</div><div class="hm-ni"><b>Nada sonando</b><small>Elige una mezcla o pon toda la biblioteca en aleatorio.</small>
    <div class="hm-btns"><button class="btn primary" data-hcmd="shuffle">${icon('shuffle')}Aleatorio</button></div></div></div>`;
  const next = nwNextIds().slice(0, 3).map(([id, tag]) => { const x = T.get(id); return x ? `<div class="hm-nx" data-id="${id}">${thumb(id)}<span><b>${esc(x.title)}</b><small>${esc(x.artist || '')}</small></span><em>${tag}</em></div>` : ''; }).join('');
  return `<div class="hm-now"><div class="hm-cv" data-hcmd="now">${icon('disc')}<img src="/api/cover/${t.id}?s=400" onerror="this.remove()" alt=""></div>
    <div class="hm-ni"><span class="hm-k">Sonando</span><b>${esc(t.title)}</b><small>${esc([t.artist, t.album].filter(Boolean).join(' · '))}</small>
      <span class="hm-rem" id="hmRem"></span>
      <div class="hm-btns"><button class="btn primary" data-hcmd="play" id="hmPlay">${icon(Engine.paused ? 'play' : 'pause')}${Engine.paused ? 'Reproducir' : 'Pausa'}</button><button class="btn" data-hcmd="next">${icon('next')}Siguiente</button></div></div>
    <div class="hm-next"><span class="hm-k">A continuación</span>${next || '<small class="hm-none">Nada en cola. Activa el Auto DJ o elige una lista.</small>'}</div></div>`;
}
function homeNow() { const el = $('#hmNow'); if (el) { el.innerHTML = homeNowHtml(); HOME.rem = ''; HOME.sig = ''; } }
function tickHome(time) {
  const t = Engine.cur, el = $('#hmRem');
  if (!t || !el) return;
  const rem = 'quedan ' + fmt(Math.max(0, (t.dur || 0) - (time || 0)));
  if (rem !== HOME.rem) el.textContent = HOME.rem = rem;
  const sig = (Engine.paused ? 'p' : 'r') + nwNextIds().slice(0, 3).map(x => x[0]).join(',');
  if (sig !== HOME.sig) { const first = !HOME.sig; HOME.sig = sig; if (!first) { homeNow(); HOME.sig = sig; } }
}
async function renderHome() {
  const page = $('#homePage'), d = new Date(), h = d.getHours();
  const hello = h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
  const date = d.toLocaleDateString(LOC(), { weekday: 'long', day: 'numeric', month: 'long' });
  if (!STATS.log) STATS.log = (await api('/api/stats').catch(() => ({ log: [] }))).log;
  else api('/api/stats').then(r => { STATS.log = r.log; }).catch(() => {});
  if (view.type !== 'home') return;
  const now = Date.now() / 1000, mid = new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 1000;
  let tn = 0, ts = 0;
  const c30 = new Map();
  STATS.log.forEach(([s, id]) => { const t = T.get(id); if (!t) return; if (s >= mid) { tn++; ts += t.dur || 0; } if (s > now - 30 * 86400) c30.set(id, (c30.get(id) || 0) + 1); });
  const today = tn ? `Hoy: ${nf(tn)} ${tn === 1 ? 'canción' : 'canciones'} · ${hrs(ts)}` : 'Hoy aún no ha sonado nada';
  const albCard = a => `<div class="card" data-go="album" data-key="${esc(a.key)}"><div class="cv">${icon('disc')}<img loading="lazy" src="/api/cover/${a.cover}?s=240" onerror="this.remove()" alt=""></div><b>${esc(a.name)}</b><small>${esc(a.artist || '')}</small></div>`;
  const seen = new Set(), cont = [];
  all.filter(t => t.lastPlayed && t.akey).sort((a, b) => b.lastPlayed - a.lastPlayed).some(t => { if (!seen.has(t.akey) && albums.has(t.akey)) { seen.add(t.akey); cont.push(albums.get(t.akey)); } return cont.length >= 12; });
  const fresh = [...albums.values()].filter(a => a.added).sort((a, b) => b.added - a.added).slice(0, 12);
  let top = [...c30].sort((a, b) => b[1] - a[1]).slice(0, 6).map(([id, n]) => [T.get(id), n + (n === 1 ? ' vez' : ' veces')]), topSub = 'Últimos 30 días';
  if (top.length < 3) { top = all.filter(t => t.plays).sort((a, b) => b.plays - a.plays).slice(0, 6).map(t => [t, t.plays + (t.plays === 1 ? ' vez' : ' veces')]); topSub = 'Desde siempre'; }
  const old = all.filter(t => t.plays >= 2 && t.lastPlayed && t.lastPlayed < now - 90 * 86400).sort((a, b) => b.plays - a.plays).slice(0, 6)
    .map(t => [t, 'hace ' + (now - t.lastPlayed > 730 * 86400 ? Math.round((now - t.lastPlayed) / 31557600) + ' años' : Math.round((now - t.lastPlayed) / 2629800) + ' meses')]);
  const trs = (list, grp) => list.map(([t, v]) => `<div class="hm-tr" data-id="${t.id}" data-grp="${grp}">${thumb(t.id)}<span><b>${esc(t.title)}</b><small>${esc(t.artist || '')}</small></span><em>${v}</em></div>`).join('');
  HOME.top = top.map(x => x[0]); HOME.old = old.map(x => x[0]);
  const sec = (title, sub, more, body, cls) => body ? `<section class="hm-sec ${cls || ''}"><div class="hm-h"><h2>${title}</h2>${sub ? `<small>${sub}</small>` : ''}${more ? `<button class="hm-more" data-hview="${more}">Ver todo</button>` : ''}</div>${body}</section>` : '';
  const mixes = homeMixes();
  page.innerHTML = `<div class="hm-wrap">
    <header class="hm-head"><div><h1>${hello}</h1><small>${date[0].toUpperCase() + date.slice(1)}</small></div><span class="hm-today">${icon('chart')}${today}</span></header>
    <div id="hmNow">${homeNowHtml()}</div>
    ${sec('Mezclas del día', 'Cambian cada día, según el análisis de tus canciones', '', mixes.length ? `<div class="hm-mixes">${mixes.map(m => `<div class="hm-mix" data-mix="${m.id}" style="--h:${m.hue}"><button class="hm-mp" data-mixplay="${m.id}" aria-label="Reproducir">${icon('play')}</button><b>${m.name}</b><small>${m.sub}</small><em>${m.ids.length} canciones</em></div>`).join('')}</div>` : (all.length ? '<p class="hm-none">Aparecerán cuando termine el análisis de la biblioteca.</p>' : ''))}
    ${sec('Seguir escuchando', 'Los últimos discos que han sonado', '', cont.length ? `<div class="hm-row">${cont.map(albCard).join('')}</div>` : '')}
    ${sec('Añadidos hace poco', '', 'recent', fresh.length ? `<div class="hm-row">${fresh.map(albCard).join('')}</div>` : '')}
    <div class="hm-two">${sec('Lo que más suena', topSub, 'top', trs(top, 'top'))}${sec('Hace mucho que no suenan', 'Te gustaban y llevan más de tres meses calladas', 'forgot', trs(old, 'old'))}</div>
  </div>`;
  HOME.rem = ''; HOME.sig = '';
}
{
  const page = $('#homePage');
  const mixOf = id => (HOME.mixes || []).find(m => m.id === id);
  const playMix = m => { const ts = m.ids.map(id => T.get(id)).filter(Boolean); if (ts.length) playFrom(ts[0], ts, 'Mezcla ' + m.name.toLowerCase()); };
  page.addEventListener('click', e => {
    const mp = e.target.closest('[data-mixplay]'), mx = e.target.closest('[data-mix]'), go = e.target.closest('[data-go]'), hv = e.target.closest('[data-hview]'), hc = e.target.closest('[data-hcmd]');
    if (mp) { const m = mixOf(mp.dataset.mixplay); if (m) playMix(m); }
    else if (mx) { const m = mixOf(mx.dataset.mix); if (m) setView({ type: 'ids', ids: m.ids, name: 'Mezcla ' + m.name.toLowerCase(), kind: 'Mezcla del día', sub: m.sub + ' · se renueva cada día' }); }
    else if (go) setView({ type: go.dataset.go, key: go.dataset.key });
    else if (hv) setView({ type: hv.dataset.hview });
    else if (hc) {
      const c = hc.dataset.hcmd;
      if (c === 'play') CMD.play(); else if (c === 'next') CMD.next(); else if (c === 'now') CMD.now();
      else if (c === 'shuffle' && all.length) { const rnd = seeded(String(Date.now())), ts = all.map(t => [rnd(), t]).sort((a, b) => a[0] - b[0]).map(x => x[1]); playFrom(ts[0], ts, 'Toda la biblioteca'); }
    }
  });
  page.addEventListener('dblclick', e => {
    const r = e.target.closest('.hm-tr, .hm-nx'), t = r && T.get(+r.dataset.id);
    if (!t) return;
    if (r.classList.contains('hm-nx')) return playFrom(t, [t], 'Inicio');
    playFrom(t, r.dataset.grp === 'old' ? HOME.old : HOME.top, 'Inicio');
  });
  page.addEventListener('contextmenu', e => {
    const r = e.target.closest('.hm-tr, .hm-nx'), t = r && T.get(+r.dataset.id);
    if (t) { e.preventDefault(); openMenu(t, e.clientX, e.clientY); }
  });
}
/* ------------------------------------------------------------ fondo teñido con el color de la carátula
   Se saca el color dominante (los píxeles con más color pesan más) y se mezcla un poco con los fondos. */
const TINT = { id: null };
function applyTint() {
  const root = document.documentElement, t = Engine.cur;
  if (!S.ui.tint || !t) { root.classList.remove('tint'); TINT.id = null; return; }
  if (TINT.id === t.id) return;
  TINT.id = t.id;
  const im = new Image();
  im.onload = () => {
    if (TINT.id !== t.id) return;
    const c = document.createElement('canvas'); c.width = c.height = 24;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(im, 0, 0, 24, 24);
    const d = g.getImageData(0, 0, 24, 24).data;
    let r = 0, gg = 0, b = 0, ws = 0;
    for (let i = 0; i < d.length; i += 4) {
      const mx = Math.max(d[i], d[i + 1], d[i + 2]), mn = Math.min(d[i], d[i + 1], d[i + 2]);
      const w = ((mx - mn) / 255) ** 1.5 * (mx / 255) + 0.002;         // saturación × brillo
      r += d[i] * w; gg += d[i + 1] * w; b += d[i + 2] * w; ws += w;
    }
    r /= ws; gg /= ws; b /= ws;
    const mx = Math.max(r, gg, b), mn = Math.min(r, gg, b);
    if (ws < 6 || mx - mn < 18) { root.classList.remove('tint'); return; }   // carátula sin color: fondo neutro
    const k = 200 / mx;                                               // mismo tono, brillo fijo: el fondo no se aclara ni se apaga según el disco
    root.style.setProperty('--tint', `rgb(${Math.round(r * k)}, ${Math.round(gg * k)}, ${Math.round(b * k)})`);
    root.classList.add('tint');
  };
  im.onerror = () => { if (TINT.id === t.id) root.classList.remove('tint'); };
  im.src = `/api/cover/${t.id}?s=96`;
}
function nowFull(on) {
  const p = $('#nowPage');
  if (on && Engine.cur) { p.classList.add('full'); p.requestFullscreen().catch(() => {}); }
  else { p.classList.remove('full'); if (document.fullscreenElement === p) document.exitFullscreen(); }
}
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) $('#nowPage').classList.remove('full'); });
document.addEventListener('keydown', e => {      // si el sistema no dio pantalla completa, Esc también sale de la vista ampliada
  if (e.key === 'Escape' && !document.fullscreenElement && $('#nowPage').classList.contains('full')) { nowFull(false); e.stopPropagation(); }
}, true);
/* ------------------------------------------------------------ página Sonando
   Carátula a la izquierda; a la derecha, título grande, etiquetas, acciones, un espectro pequeño y tres
   pestañas (A continuación, Letra, Sobre el álbum). A pantalla completa quedan la carátula y la letra,
   con tres modos y sus propios mandos. */
const NW_TABS = [['next', 'A continuación'], ['lyrics', 'Letra'], ['album', 'Sobre el álbum']];
const NW_MODES = [['cover', 'Carátula'], ['lyrics', 'Letra'], ['min', 'Mínimo']];
const NWS = { fb: new Uint8Array(2048), lv: new Float32Array(56), col: '#ff6a3d', pz: null };
function nwHeadHtml(t) {
  const tags = [t.format, t.srate ? (t.srate / 1000).toFixed(1).replace('.0', '') + ' kHz' : '', t.bitrate ? Math.round(t.bitrate) + ' kbps' : ''].filter(Boolean).map(x => `<span>${esc(x)}</span>`);
  if (t.genre) tags.push(`<span>${esc(t.genre)}</span>`);
  if (t.family >= 0 && families[t.family] !== t.genre) tags.push(`<span class="link" data-go="style" data-key="${t.family}">${esc(families[t.family])}</span>`);
  if (t.status === 1) tags.push(`<span><b>${Math.round(t.bpm * 10) / 10}</b> BPM</span>`, `<span>Tono <b style="color:${keyColor(t.key)}">${t.key}</b></span>`, `<span>Energía <b>${t.energy}</b></span>`);
  else tags.push(`<span>${t.status === 2 ? 'Sin análisis' : 'Analizando…'}</span>`);
  const alb = t.album ? (t.akey ? `<span class="link" data-go="album" data-key="${esc(t.akey)}">${esc(t.album)}</span>` : esc(t.album)) + (t.year ? ' · ' + esc(t.year) : '') : esc(t.year || '');
  return `<small class="nw-kick"><i class="nw-eq"><b></b><b></b><b></b></i>Sonando</small>
    <h1>${esc(t.title)}</h1>
    <div class="nw-artist"><span class="link" data-go="artist" data-key="${esc(t.artist)}">${esc(t.artist || 'Artista desconocido')}</span></div>
    <div class="nw-album">${alb}</div>
    <div class="nw-tags">${tags.join('')}</div>
    <div class="nw-acts"><button class="nw-btn ${t.liked ? 'on' : ''}" data-np="like">${icon('heart')}${t.liked ? 'Te gusta' : 'Me gusta'}</button>
      ${t.akey ? `<button class="nw-btn" data-np="album">${icon('disc')}Álbum</button>` : ''}
      <button class="nw-btn" data-np="mix">${icon('blend')}Afines</button>
      <span class="stars">${[1, 2, 3, 4, 5].map(n => `<button data-np="rate" data-n="${n}" class="${t.rating >= n ? 'on' : ''}">${icon('star')}</button>`).join('')}</span>
      <button class="nw-btn sq" data-np="more" aria-label="Más opciones">${icon('more')}</button></div>`;
}
function nwNextIds() {                                    // lo que viene: la cola, la elección del Auto DJ o el resto de la lista
  const cur = Engine.cur, out = [];
  queue.forEach(id => out.push([id, 'En cola']));
  if (S.auto) { if (!queue.length && autoNext && cur && autoNext.for === cur.id) out.push([autoNext.id, 'Auto DJ']); }
  else if (ctx && cur && S.repeat !== 'one') for (let i = ctx.pos + 1; i < ctx.order.length && out.length < 40; i++) out.push([ctx.order[i], '']);
  return out;
}
function nwNextHtml(list) {
  const h = list.map(([id, tag]) => {
    const t = T.get(id);
    return t ? `<div class="nw-row" data-id="${id}">${thumb(id)}<span class="t"><b>${esc(t.title)}</b><small>${esc([t.artist, t.album].filter(Boolean).join(' · '))}</small></span>${tag ? `<em>${tag}</em>` : '<em></em>'}<span class="d">${fmt(t.dur)}</span></div>` : '';
  }).join('');
  return h || `<div class="q-hint">${S.repeat === 'one' ? 'Repitiendo esta canción.' : S.auto ? 'El Auto DJ elegirá la siguiente sobre la marcha.' : 'No hay nada más después. Añade canciones a la cola o activa el Auto DJ.'}</div>`;
}
function nwAlbumTracks(t) {
  const a = t.akey && albums.get(t.akey);
  return a ? a.ids.map(id => T.get(id)).filter(Boolean).sort((x, y) => (x.trackno || 0) - (y.trackno || 0) || x.title.localeCompare(y.title)) : [];
}
function nwAlbumHtml(t) {
  const a = t.akey && albums.get(t.akey), tr = nwAlbumTracks(t);
  let h = '';
  if (a && tr.length > 1) {
    h += `<div class="nw-alh"><b>${esc(a.name)}</b><small>${esc(a.artist || '')}${a.year ? ' · ' + esc(a.year) : ''} · ${tr.length} canciones · ${hrs(tr.reduce((x, y) => x + (y.dur || 0), 0))}</small></div>`
      + tr.map(x => `<div class="nw-row al ${x.id === t.id ? 'cur' : ''}" data-id="${x.id}" data-al="1"><span class="n">${x.tno || ''}</span><span class="t"><b>${esc(x.title)}</b>${x.artist && x.artist !== a.artist ? `<small>${esc(x.artist)}</small>` : ''}</span><span class="d">${fmt(x.dur)}</span></div>`).join('');
  }
  const rows = [['Compositor', esc(t.composer)], ['Sello', esc(t.label)], ['Escuchas', t.plays ? `${t.plays}${t.lastPlayed ? ' · última el ' + dateS(t.lastPlayed) : ''}` : 'Nunca hasta ahora'],
    ['Añadida', dateS(t.added)], ['Archivo', `<span>${esc(t.file || '')}</span>`]].filter(r => r[1]);
  return h + `<h3 class="nw-h3">Esta canción</h3><dl class="np-info">${rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('')}</dl>`;
}
function renderNow(force) {
  const page = $('#nowPage'), t = Engine.cur;
  if (t) page.style.setProperty('--cv', `url(/api/cover/${t.id}?s=800)`);
  if (!t) { NOWP.id = null; page.innerHTML = `<div class="np-empty">${icon('music')}<b>No suena nada</b><span>Pon una canción y aquí verás su carátula, sus datos y la letra.</span></div>`; return; }
  const key = t.id + ':' + t.status + ':' + t.rating + ':' + t.liked + ':' + t.plays + ':' + t.energy;
  if (!force && NOWP.key === key && $('#npLyrics')) return;
  const sameSong = NOWP.id === t.id && $('#npLyrics');
  NOWP.key = key;
  NWS.col = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#ff6a3d';
  if (sameSong) { $('#nwHead').innerHTML = nwHeadHtml(t); return; }      // mismos datos nuevos: la letra y las listas no se tocan
  NOWP.id = t.id; NOWP.lines = null; NOWP.cur = -1; NOWP.next = null; NWS.pz = null;
  const tab = NW_TABS.some(x => x[0] === S.nowTab) ? S.nowTab : 'next', mode = NW_MODES.some(x => x[0] === S.nowMode) ? S.nowMode : 'cover';
  page.innerHTML = `<div class="nw" data-tab="${tab}" data-fmode="${mode}">
    <div class="nw-cover np-cover">${icon('music')}<img src="/api/cover/${t.id}?s=800" onerror="this.remove()" alt=""><button class="np-full" data-np="full" aria-label="Pantalla completa (Esc para salir)">${icon('expand')}</button></div>
    <div class="nw-main">
      <div class="nw-head" id="nwHead">${nwHeadHtml(t)}</div>
      <canvas class="nw-spec" id="nwSpec"></canvas>
      <div class="nw-tabs">${NW_TABS.map(([k, n]) => `<button data-nwtab="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}<span class="gap"></span>
        <span class="nw-ltools"><span id="npSrc"></span><button class="btn" id="npForget" data-np="forget" hidden aria-label="Descarta la letra descargada">Quitar</button>
          <button class="ic" data-np="smaller" aria-label="Letra más pequeña">A−</button><button class="ic" data-np="bigger" aria-label="Letra más grande">A+</button></span></div>
      <div class="nw-pane" data-pane="next" id="nwNext"></div>
      <div class="nw-pane" data-pane="lyrics"><div class="np-lyrics" id="npLyrics" style="--ls:${S.lyrSize}"></div></div>
      <div class="nw-pane" data-pane="album" id="nwAlbum">${nwAlbumHtml(t)}</div>
    </div>
    <div class="nw-ctl"><div class="nw-prog" id="nwProg"><i></i></div>
      <span class="nw-time" id="nwT0">0:00</span><span class="gap"></span>
      <button class="ic" data-np="prev" aria-label="Anterior">${icon('prev')}</button><button class="nw-play" data-np="play" id="nwPlay" aria-label="Reproducir o pausar">${icon('pause')}</button><button class="ic" data-np="next" aria-label="Siguiente">${icon('next')}</button>
      <span class="gap"></span>
      <div class="seg small">${NW_MODES.map(([k, n]) => `<button data-nwmode="${k}" class="${k === mode ? 'on' : ''}">${n}</button>`).join('')}</div>
      <input type="range" class="vol" id="nwVol" min="0" max="1" step="0.01" value="${S.vol}" aria-label="Volumen">
      <button class="ic" data-np="full" aria-label="Salir de la pantalla completa">${icon('x')}</button>
      <span class="nw-time" id="nwT1"></span></div></div>`;
  loadLyrics(false).then(() => { if (S.lyrOnline && !NOWP.src && Engine.cur && Engine.cur.id === t.id && !$('#npLyrics p')) loadLyrics(true); });
}
function nwSpecDraw() {                                   // espectro pequeño: pocas barras redondeadas, en el color principal
  const cv = $('#nwSpec');
  if (!cv || !cv.clientWidth) return;
  const dpr = devicePixelRatio || 1, w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d'), N = 56, lv = NWS.lv, fb = NWS.fb;
  g.clearRect(0, 0, w, h);
  const sr = Engine.paused ? 0 : Engine.spectrum(fb), binHz = (sr || 44100) / 4096, bw = w / N, bar = Math.max(2, Math.round(bw * 0.62));
  g.fillStyle = NWS.col;
  for (let i = 0; i < N; i++) {
    let v = 0;
    if (sr) {
      const k0 = Math.max(1, Math.floor(40 * 400 ** (i / N) / binHz)), k1 = Math.min(2047, Math.max(k0 + 1, Math.ceil(40 * 400 ** ((i + 1) / N) / binHz)));
      for (let k = k0; k < k1; k++) if (fb[k] > v) v = fb[k];
      v = clamp(v / 255 + 0.1 * (i / N), 0, 1) ** 2.4;
    }
    lv[i] = v > lv[i] ? lv[i] + (v - lv[i]) * 0.55 : Math.max(v, lv[i] - 0.03);
    const hh = Math.max(2 * dpr, lv[i] * h), x = Math.round(i * bw + (bw - bar) / 2);
    g.globalAlpha = 0.35 + 0.65 * lv[i];
    if (g.roundRect) { g.beginPath(); g.roundRect(x, h - hh, bar, hh, [bar / 2, bar / 2, 0, 0]); g.fill(); } else g.fillRect(x, h - hh, bar, hh);
  }
  g.globalAlpha = 1;
}
function tickNow(time) {                                 // en cada fotograma: espectro, «a continuación», mandos y línea actual de la letra
  const nb = $('#nwNext');
  if (nb) {
    const list = nwNextIds(), sig = list.map(x => x[0]).join(',') + '|' + S.auto + S.repeat;
    if (sig !== NOWP.next) { NOWP.next = sig; nb.innerHTML = nwNextHtml(list); }
    nwSpecDraw();
    if ($('#nowPage').classList.contains('full')) {
      const dur = Engine.duration || 1;
      $('#nwProg').firstElementChild.style.width = clamp(time / dur * 100, 0, 100) + '%';
      $('#nwT0').textContent = fmt(time); $('#nwT1').textContent = '−' + fmt(Math.max(0, dur - time));
      if (NWS.pz !== Engine.paused) { NWS.pz = Engine.paused; $('#nwPlay').innerHTML = icon(Engine.paused ? 'play' : 'pause'); }
    }
  }
  const L = NOWP.lines;
  if (!L) return;
  let i = NOWP.cur;
  if (i >= L.length || (i >= 0 && L[i].t > time)) i = -1;
  while (i + 1 < L.length && L[i + 1].t <= time + 0.15) i++;
  if (i === NOWP.cur) return;
  const box = $('#npLyrics'), old = box.children[NOWP.cur], el = box.children[i];
  if (old) old.classList.remove('cur');
  NOWP.cur = i;
  if (!el) return;
  el.classList.add('cur');
  if (!NOWP.hover) box.scrollTo({ top: el.offsetTop - box.clientHeight * 0.4, behavior: 'smooth' });
}
const npClick = e => {
  const t = Engine.cur, go = e.target.closest('[data-go]'), li = e.target.closest('[data-li]'), b = e.target.closest('[data-np]');
  if (go) { nowFull(false); return setView({ type: go.dataset.go, key: go.dataset.go === 'style' ? +go.dataset.key : go.dataset.key }); }
  const nw = e.target.closest('.nw'), tb = e.target.closest('[data-nwtab]'), md = e.target.closest('[data-nwmode]'), pg = e.target.closest('#nwProg');
  if (tb) { S.nowTab = nw.dataset.tab = tb.dataset.nwtab; save(); $$('[data-nwtab]', nw).forEach(x => x.classList.toggle('on', x === tb)); return; }
  if (md) { S.nowMode = nw.dataset.fmode = md.dataset.nwmode; save(); $$('[data-nwmode]', nw).forEach(x => x.classList.toggle('on', x === md)); return; }
  if (pg) { const r = pg.getBoundingClientRect(); return Engine.seek(clamp((e.clientX - r.left) / r.width, 0, 1) * (Engine.duration || 0)); }
  if (li && NOWP.lines) return Engine.seek(NOWP.lines[+li.dataset.li].t);
  if (!b || !t) return;
  const a = b.dataset.np;
  if (a === 'like') { doAction('like', t); renderNow(); renderSideNow(); }
  else if (a === 'rate') { doAction('rate:' + (t.rating === +b.dataset.n ? 0 : b.dataset.n), t); renderNow(); renderSideNow(); }   // sin esperar al siguiente repaso
  else if (a === 'mix') { nowFull(false); setView({ type: 'mix' }); }
  else if (a === 'album') { nowFull(false); setView({ type: 'album', key: t.akey }); }
  else if (a === 'more') { const r = b.getBoundingClientRect(); openMenu(t, r.left, r.bottom + 4); }
  else if (a === 'prev' || a === 'play' || a === 'next') CMD[a]();
  else if (a === 'full') nowFull(!$('#nowPage').classList.contains('full'));
  else if (a === 'lyrics') { if (VZ.on) setViz(false); setView({ type: 'now' }); }
  else if (a === 'online') loadLyrics(true);
  else if (a === 'forget') post('/api/lyrics/forget', { id: t.id }).then(() => loadLyrics(false));
  else if (a === 'smaller' || a === 'bigger') { S.lyrSize = clamp(Math.round((S.lyrSize + (a === 'bigger' ? 0.1 : -0.1)) * 10) / 10, 0.7, 1.8); $('#npLyrics').style.setProperty('--ls', S.lyrSize); save(); }
};
$('#nowPage').addEventListener('click', npClick);
$('#nowPage').addEventListener('dblclick', e => {        // doble clic en una fila de «A continuación» o del álbum: suena esa
  const r = e.target.closest('.nw-row'), t = r && T.get(+r.dataset.id), cur = Engine.cur;
  if (!t || !cur) return;
  if (r.dataset.al) playFrom(t, nwAlbumTracks(cur), cur.album);
  else if (ctx && ctx.ids.includes(t.id) && !queue.includes(t.id)) playFrom(t, ctx.ids.map(id => T.get(id)).filter(Boolean), ctx.label);
  else Engine.play(t, 0);
});
$('#nowPage').addEventListener('input', e => {
  if (e.target.id !== 'nwVol') return;
  const v = $('[data-range=vol]'); v.value = e.target.value; v.dispatchEvent(new Event('input', { bubbles: true }));
});
$('#sideNow').addEventListener('click', npClick);
$('.q-tabs').addEventListener('click', e => { const b = e.target.closest('[data-qtab]'); if (b) { S.sideTab = b.dataset.qtab; save(); reflect(); } });
$('#nowPage').addEventListener('mouseover', e => { NOWP.hover = !!e.target.closest('#npLyrics'); });
$('#nowPage').addEventListener('mouseleave', () => { NOWP.hover = false; });

/* ------------------------------------------------------------ temporizador de apagado */
let sleepAt = 0, sleepTimer = 0;
function setSleep(min) {
  clearTimeout(sleepTimer);
  sleepAt = min ? Date.now() + min * 60000 : 0;
  if (min) sleepTimer = setTimeout(() => { sleepAt = 0; if (!Engine.paused) Engine.toggle(); toast('Temporizador: música en pausa'); }, min * 60000);
}
const sleepLeft = () => (sleepAt ? `Se pausará en ${Math.max(1, Math.round((sleepAt - Date.now()) / 60000))} min` : '');

/* ------------------------------------------------------------ grabar la sesión */
/* ------------------------------------------------------------ salida de audio
   El navegador solo da los nombres de los dispositivos si se le concede el permiso de micrófono (Sintonía no graba
   nada con él: lo pide, lee la lista y lo suelta). Sin ese permiso queda la salida predeterminada de Windows. */
if (S.sink && S.sink.id) Engine.setSink(S.sink.id);
else if (!S.sinkWin && Engine.canSink && navigator.mediaDevices) {
  navigator.mediaDevices.enumerateDevices().then(ds => {
    const outs = ds.filter(d => d.kind === 'audiooutput' && d.label && d.deviceId !== 'default' && d.deviceId !== 'communications');
    const sp = outs.find(d => /altavo|speaker|parlante/i.test(d.label) && !/bluetooth|auricular|headphone|headset|hands-free|manos libres/i.test(d.label));
    if (sp && !S.sink) { S.sink = { id: sp.deviceId, label: sp.label }; save(); return Engine.setSink(sp.deviceId); }
  }).catch(() => {});
}
if (S.cueSink && S.cueSink.id) Engine.setCueSink(S.cueSink.id);
Engine.on('cuefail', () => { toast('No encuentro la salida de los auriculares: preescucha desactivada'); S.cueSink = null; save(); });
Engine.on('sinkfail', () => { toast(`No encuentro «${S.sink ? S.sink.label : 'el dispositivo'}»: suena por la salida predeterminada`); S.sink = null; save(); });
async function deviceMenu() {
  const b = $('[data-cmd=device]').getBoundingClientRect(), md = navigator.mediaDevices;
  let outs = [];
  const can = Engine.canSink && md && md.enumerateDevices;
  if (can) outs = (await md.enumerateDevices().catch(() => [])).filter(d => d.kind === 'audiooutput' && d.label && d.deviceId !== 'default' && d.deviceId !== 'communications');
  const cur = S.sink && S.sink.id;
  let h = `<div class="mt">Salida de audio</div><button data-act="s:" class="${cur ? '' : 'sel'}">${icon(cur ? 'speaker' : 'check')}Predeterminada de Windows</button>`
    + outs.map((d, i) => `<button data-act="s:${i}" class="${d.deviceId === cur ? 'sel' : ''}">${icon(d.deviceId === cur ? 'check' : 'speaker')}${esc(d.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/i, ''))}</button>`).join('');
  const cc = S.cueSink && S.cueSink.id;
  if (can && outs.length && Engine.canCue) h += `<hr><div class="mt">Auriculares (preescucha en Cabina)</div><button data-act="c:" class="${cc ? '' : 'sel'}">${icon(cc ? 'headphones' : 'check')}Sin preescucha</button>`
    + outs.map((d, i) => `<button data-act="c:${i}" class="${d.deviceId === cc ? 'sel' : ''}">${icon(d.deviceId === cc ? 'check' : 'headphones')}${esc(d.label.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)$/i, ''))}</button>`).join('')
    + '<div class="mh">Elige una salida distinta de la principal. Llega con un ligero retraso: sirve para elegir y preparar la entrada.</div>';
  if (!can) h += '<div class="mh">Esta ventana no deja elegir la salida: cámbiala en Windows.</div>';
  else if (!outs.length) h += `<hr><button data-act="ask">${icon('search')}Mostrar mis dispositivos…</button><div class="mh">Windows pedirá permiso de micrófono: es la única forma de ver sus nombres. Sintonía no graba nada con él.</div>`;
  h += `<hr><button data-act="win">${icon('gear')}Ajustes de sonido de Windows</button>`;
  popMenu(h, b.left, 8, async act => {
    if (act === 'win') return post('/api/soundsettings').catch(() => {});
    if (act === 'ask') {
      try { (await md.getUserMedia({ audio: true })).getTracks().forEach(t => t.stop()); }
      catch (e) { return toast('Sin ese permiso no puedo ver los dispositivos; puedes cambiar la salida en Windows'); }
      return deviceMenu();
    }
    if (act[0] === 'c') {
      const d = outs[+act.slice(2)], id = act === 'c:' ? '' : d.deviceId;
      try {
        await Engine.setCueSink(id);
        S.cueSink = id ? { id, label: d.label } : null; save();
        if (!id) [0, 1].forEach(i => Engine.setCue(i, false));
        toast(id ? `Preescucha por ${d.label}` : 'Preescucha desactivada');
      } catch (e) { toast('No se pudo usar ese dispositivo para los auriculares'); }
      return;
    }
    const d = outs[+act.slice(2)], id = act === 's:' ? '' : d.deviceId;
    try {
      await Engine.setSink(id);
      S.sink = id ? { id, label: d.label } : null; S.sinkWin = !id; save();
      toast(id ? `Suena por ${d.label}` : 'Suena por la salida predeterminada');
    } catch (e) { toast('No se pudo cambiar a ese dispositivo'); }
  });
  const m = $('#menu');
  m.style.top = Math.max(8, b.top - m.offsetHeight - 8) + 'px';
}

let recLog = [], recUrl = null, recId = null, recName = '';
const recClock = s => fmt(s).padStart(5, '0');
function recMark(t) { if (Engine.recording && t && (!recLog.length || recLog[recLog.length - 1].id !== t.id)) recLog.push({ id: t.id, at: Engine.recTime, title: t.title, artist: t.artist }); }
let recBusy = false;
async function toggleRec() {
  if (!Engine.recording) {
    if (recBusy) return;
    recBusy = true;
    const ok = await Engine.recStart().catch(() => false);
    recBusy = false;
    if (!ok) return toast('No se pudo empezar a grabar');
    recLog = [];
    if (Engine.cur && !Engine.paused) recMark(Engine.cur);
    app.classList.add('rec-on');
    return toast('Grabando la sesión');
  }
  const secs = Engine.recTime, res = await Engine.recStop();
  app.classList.remove('rec-on');
  $('#recTime').textContent = 'REC';
  if (!res || res.error || (res.blob && !res.blob.size)) return toast(res && res.error ? 'La grabación falló: no se pudo guardar el audio' : 'No se grabó nada');
  const blob = res.blob;
  if (recUrl) URL.revokeObjectURL(recUrl);
  recUrl = blob ? URL.createObjectURL(blob) : null;
  recId = res.id || null;
  const d = new Date(), stamp = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')} ${String(d.getHours()).padStart(2, '0')}.${String(d.getMinutes()).padStart(2, '0')}`;
  const name = `Sintonía - sesión ${stamp}`, list = recLog.map(x => `${recClock(x.at)}  ${x.artist ? x.artist + ' – ' : ''}${x.title}`).join('\r\n');
  recName = name;
  $('#recInfo').textContent = `${fmt(secs)} · ${blob ? (blob.size / 1048576).toFixed(1) + ' MB · WebM (no se pudo grabar sin pérdida)' : 'grabada sin pérdida'} · ${recLog.length} ${recLog.length === 1 ? 'canción' : 'canciones'}`;
  const a = $('#recAudio'), l = $('#recList');
  $('#recFmt').hidden = !!blob; $('#recFmt').value = S.recFmt;
  a.textContent = 'Guardar audio'; a.classList.remove('busy'); delete a.dataset.ready;
  if (blob) { a.href = recUrl; a.download = name + (blob.type.includes('ogg') ? '.ogg' : '.webm'); }
  else { a.removeAttribute('href'); a.removeAttribute('download'); }
  l.href = 'data:text/plain;charset=utf-8,' + encodeURIComponent('﻿' + name + '\r\n\r\n' + list + '\r\n'); l.download = name + '.txt';
  $('#recTracks').textContent = list || 'No sonó ninguna canción durante la grabación.';
  $('#recDone').showModal();
}
/* Grabación sin pérdida: el servidor prepara el archivo en el formato elegido y entonces se descarga. */
$('#recAudio').addEventListener('click', async e => {
  const a = e.currentTarget;
  if (!recId || a.dataset.ready === recId + $('#recFmt').value) return;
  e.preventDefault();
  if (a.classList.contains('busy')) return;
  const fmt_ = $('#recFmt').value;
  a.classList.add('busy'); a.textContent = fmt_ === 'flac' ? 'Preparando…' : 'Convirtiendo…';
  try {
    const r = await post('/api/rec/encode', { id: recId, fmt: fmt_ });
    if (!r.file) throw new Error(r.error || 'sin archivo');
    S.recFmt = fmt_; save();
    a.href = '/api/rec/file/' + r.file; a.download = `${recName}.${fmt_}`; a.dataset.ready = recId + fmt_;
    a.textContent = `Guardar audio (${(r.size / 1048576).toFixed(1)} MB)`;
    a.classList.remove('busy');
    a.click();
  } catch (er) { a.classList.remove('busy'); a.textContent = 'Guardar audio'; toast(String(er.message || er).slice(0, 140)); }
});
$('#recFmt').addEventListener('change', () => { const a = $('#recAudio'); a.textContent = 'Guardar audio'; a.removeAttribute('href'); delete a.dataset.ready; });
addEventListener('beforeunload', e => { if (Engine.recording) { e.preventDefault(); e.returnValue = ''; } });

/* ------------------------------------------------------------ bucle de dibujo */
function frame(now) {
  requestAnimationFrame(frame);
  now = now || performance.now();
  const t = Engine.cur, m = Engine.mixing, n = Engine.next_, time = Engine.time;
  if (Engine.recording) { const rt = fmt(Engine.recTime), re = $('#recTime'); if (re.textContent !== rt) re.textContent = rt; }
  if (VZ.on) { drawViz(now); return; }
  if (S.mode === 'dj') drawBooth();
  else {
    drawWave($('#wave'), t, time, Engine.duration, m ? { aStart: m.t0, fade: m.fade } : (n ? Engine.plan : null), S.wavePlayer === 'color');
    const tm = fmt(time), te = $('#time');
    if (te.textContent !== tm) te.textContent = tm;
  }
  if (view.type === 'eq') drawEq(now); else if (view.type === 'now') tickNow(time); else if (view.type === 'home') tickHome(time);
  let text = '';
  if (m) text = `Mezclando → ${m.b.title}` + (m.p.sync ? ` · sincronizada ${Math.round(m.a.bpm)}→${Math.round(m.b.bpm)} BPM · ${m.p.beats} beats (${Math.round(m.fade)} s juntas)` : ' · fundido');
  else if (n && Engine.plan && S.auto) text = `Siguiente: ${n.title} · ${Engine.plan.sync ? `mezcla de ${Math.round(Engine.plan.fade)} s` : 'fundido'} en ${fmt((Engine.plan.aStart - time) / Engine.rate)}`;
  else if (n && S.mode === 'dj') text = `Siguiente: ${n.title}`;
  else if (S.mode === 'dj' && t) text = `Manda el plato ${'AB'[Engine.act]}: ${t.title}`;
  const mt = $('#mixText');
  if (mt.textContent !== text) mt.textContent = text;
  mt.classList.toggle('live', !!m);
}

/* ------------------------------------------------------------ ajustes (pestañas; cada control lleva data-s="clave") */
const SET_FMT = { 'ui.tintAmt': v => (v ? v + ' %' : 'no'), 'viz.wave': v => v + ' %', fade: v => (v ? v + ' s' : 'no'), 'viz.rise': v => v + ' ms', 'viz.fall': v => (v / 1000).toFixed(2).replace('.', ',') + ' s', 'viz.gain': v => (v > 0 ? '+' : '') + v + ' dB', 'viz.contrast': v => Math.round(v / 60 * 100) + ' %', lyrSize: v => Math.round(v * 100) + ' %' };
const getS = k => k.split('.').reduce((o, p) => o[p], S);
function setS(k, v) { const ps = k.split('.'), last = ps.pop(); ps.reduce((o, p) => o[p], S)[last] = v; }
const SET_TABS = { lib: 'Biblioteca', play: 'Reproducción', sound: 'Sonido', auto: 'Auto DJ', booth: 'Cabina', look: 'Apariencia', viz: 'Visualizador', help: 'Atajos y ayuda' };
/* Selectores visuales: algunos desplegables se muestran como recuadros con una muestra de lo que hacen. */
const THEME_PREV = { dark: ['#0b0c0f', '#191c22', '#f0f2f5'], gray: ['#1a1c21', '#31353e', '#f0f2f5'], black: ['#000000', '#171a1f', '#f0f2f5'], light: ['#f2f3f5', '#dfe2e7', '#15171c'] };
const VZ_SW = { nivel: 'linear-gradient(0deg, #1fd27a, #ffc233 72%, #ff4d3d)', mono: 'linear-gradient(0deg, #8d96a6, #fff)', acento: 'linear-gradient(90deg, var(--accent), #48c7ee)',
  arco: 'linear-gradient(90deg, hsl(0 88% 60%), hsl(60 88% 60%), hsl(120 88% 60%), hsl(180 88% 60%), hsl(240 88% 60%), hsl(300 88% 60%))' };
const VZ_SHAPE = {
  0: [3, 7, 12, 9, 15, 11, 6, 9, 4].map((h, i) => `<rect x="${2 + i * 5}" y="${20 - h}" width="3.4" height="${h}" rx="1"/>`).join(''),
  3: [2, 4, 6, 5, 7, 5, 3, 4, 2].map((n, i) => Array.from({ length: n }, (_, k) => `<rect x="${2 + i * 5}" y="${17.4 - k * 2.6}" width="3.4" height="1.8"/>`).join('')).join(''),
  1: [3, 6, 10, 8, 13, 9, 5, 7, 3].map((h, i) => `<rect x="${2 + i * 5}" y="${11 - h / 2}" width="3.4" height="${h}" rx="1"/>`).join(''),
  2: '<path d="M1 20 C7 20 8 6 14 8 S20 16 25 9 S34 3 38 12 S44 20 47 20 Z" opacity=".35"/><path d="M1 20 C7 20 8 6 14 8 S20 16 25 9 S34 3 38 12 S44 20 47 20" fill="none" stroke="currentColor" stroke-width="1.6"/>',
};
const TILES = {
  'ui.theme': v => { const p = THEME_PREV[v]; return `<span class="tp" style="background:${p[0]}"><i style="background:${p[1]}"></i><i></i><em style="background:${p[2]}"></em><em style="background:${p[2]}"></em></span>`; },
  'ui.motion': null,
  'viz.style': v => `<svg class="tv" viewBox="0 0 48 22">${VZ_SHAPE[v]}</svg>`,
  'viz.color': v => `<span class="tsw" style="background:${VZ_SW[v]}"></span>`,
};
function buildSettingsUi() {
  for (const k in TILES) {
    const sel = $(`#settings select[data-s="${k}"]`);
    if (!sel) continue;
    sel.closest('.row').classList.add('row-tiles'); sel.hidden = true;
    const d = document.createElement('div');
    d.className = 'tiles'; d.dataset.tiles = k;
    d.innerHTML = [...sel.options].map(o => `<button type="button" data-tv="${o.value}">${TILES[k] ? TILES[k](o.value) : ''}<b>${esc(o.textContent.split(/[:(]/)[0].trim())}</b></button>`).join('');
    sel.after(d);
    d.onclick = e => { const b = e.target.closest('[data-tv]'); if (!b) return; e.preventDefault(); sel.value = b.dataset.tv; sel.dispatchEvent(new Event('input', { bubbles: true })); };
  }
  $$('#settings .pane').forEach(p => {                       // cada apartado (título + sus filas), en su recuadro
    if (p.dataset.pane === 'help' || p.classList.contains('guide')) return;
    let card = null;
    [...p.children].forEach(el => {
      if (el.matches('.set-reset, details.adv')) { card = null; return; }
      if (el.tagName === 'H3' || !card) { card = document.createElement('div'); card.className = 'set-card'; el.before(card); }
      card.append(el);
    });
  });
}
buildSettingsUi();
function fillSettings() {
  if (!SET_TABS[S.setTab]) S.setTab = 'play';
  $$('#accSw button').forEach(b => b.classList.toggle('on', b.dataset.acc.toLowerCase() === String(S.ui.accent).toLowerCase()));
  $('#settings [data-s="ui.tintAmt"]').closest('.row').hidden = !S.ui.tint;
  $$('#settings [data-s]').forEach(el => { const v = getS(el.dataset.s); if (el.type === 'checkbox') el.checked = !!v; else if (document.activeElement !== el) el.value = v; });
  $$('#settings [data-o]').forEach(o => { const f = SET_FMT[o.dataset.o], v = getS(o.dataset.o); o.textContent = f ? f(v) : v; });
  $$('#settings [data-fiel]').forEach(r => { r.hidden = S.viz.mode !== 'fiel'; });
  $$('#settings [data-ritmo]').forEach(r => { r.hidden = S.viz.mode === 'fiel'; });
  $$('#settings .tiles[data-tiles]').forEach(d => { const v = String(getS(d.dataset.tiles)); $$('button', d).forEach(b => b.classList.toggle('on', b.dataset.tv === v)); });
  $$('#vizPresets button').forEach(b => { const p = VZ_PRESETS[b.dataset.vp]; b.classList.toggle('on', Object.keys(p).every(k => S.viz[k] === p[k])); });
  $('#sSink').textContent = S.sink && S.sink.label ? S.sink.label : 'Predeterminada de Windows';
  /* buscador: con texto, se ven juntas todas las filas que lo contienen, de cualquier categoría */
  const qs = plain($('#setSearch').value.trim()), dlg = $('#settings');
  dlg.classList.toggle('searching', !!qs);
  if (!qs && dlg.dataset.was) $$('details', dlg).forEach(d => { d.open = false; });   // al dejar de buscar, «Avanzado» vuelve a plegarse
  dlg.dataset.was = qs ? '1' : '';
  $$('#setTabs button').forEach(b => b.classList.toggle('on', !qs && b.dataset.tab === S.setTab));
  $('#setTitle').textContent = qs ? 'Resultados' : SET_TABS[S.setTab];
  let any = false;
  $$('#settings .pane').forEach(p => {
    if (!qs) { p.hidden = p.dataset.pane !== S.setTab; return; }
    let n = 0;
    $$('.row', p).forEach(r => { const hit = !r.classList.contains('set-reset') && plain(r.textContent).includes(qs); r.classList.toggle('nomatch', !hit); if (hit) n++; });
    p.hidden = !n; any = any || !!n;
    $$('details', p).forEach(d => { d.open = true; });
  });
  dlg.classList.toggle('noresults', !!qs && !any);
}
/* editor de la barra lateral: qué se ve y en qué orden */
function renderNavEdit() {
  const pill = (id, ic, name, sec) => `<button type="button" class="ne-pill ${S.nav.hidden.includes(id) ? '' : 'on'}" data-id="${id}" data-sec="${sec}">${icon(ic)}<span>${esc(name)}</span></button>`;
  $('#navEdit').innerHTML = NAV.map(sec => `<div class="ne-sec"><b>${sec[1]}</b><div class="ne-pills">${navItems(sec).map(([id, ic, name]) => pill(id, ic, name, sec[0])).join('')}</div></div>`).join('')
    + `<div class="ne-sec"><b>Tus listas</b><div class="ne-pills">${pill('ulists', 'playlist', 'Me gusta y listas fijadas', 'ulists')}</div></div>`;
}
$('#navEdit').addEventListener('click', e => {
  const b = e.target.closest('.ne-pill');
  if (!b) return;
  const i = S.nav.hidden.indexOf(b.dataset.id);
  if (i >= 0) S.nav.hidden.splice(i, 1); else S.nav.hidden.push(b.dataset.id);
  b.classList.toggle('on', i >= 0);
  save(); renderNav();
});
sortable($('#navEdit'), { name: 'navedit', item: '.ne-pill', group: el => el.dataset.sec, noScroll: true,
  onEnd: els => {
    for (const sec of NAV) S.nav.order[sec[0]] = els.filter(el => el.dataset.sec === sec[0]).map(el => el.dataset.id);
    save(); renderNav(); renderNavEdit();
  } });
$('#navReset').onclick = () => { S.nav = { order: {}, hidden: NAV_HIDDEN.slice() }; save(); renderNav(); renderNavEdit(); };
$('#setSearch').addEventListener('input', fillSettings);

/* ------------------------------------------------------------ listas automáticas (por reglas)
   El servidor solo guarda el nombre y las reglas; qué canciones entran se calcula aquí, con los datos que
   la interfaz ya tiene de cada pista, así que la lista está siempre al día. */
const SM_F = { bpm: ['BPM', 'num'], energy: ['Energía (1–10)', 'num'], key: ['Tono (Camelot)', 'key'], family: ['Estilo', 'fam'], genre: ['Género', 'text'],
  artist: ['Artista', 'text'], album: ['Álbum', 'text'], title: ['Título', 'text'], year: ['Año', 'num'], rating: ['Valoración (0–5)', 'num'],
  plays: ['Veces escuchada', 'num'], liked: ['Me gusta', 'bool'], added: ['Añadida', 'days'], lastPlayed: ['Escuchada', 'days'], dur: ['Duración (minutos)', 'num'] };
const SM_OPS = { num: [['ge', 'como mínimo'], ['le', 'como máximo'], ['bt', 'entre']], text: [['has', 'contiene'], ['not', 'no contiene'], ['is', 'es exactamente']],
  key: [['is', 'es'], ['compat', 'es compatible con']], fam: [['is', 'es'], ['not', 'no es']], bool: [['yes', 'sí'], ['no', 'no']],
  days: [['in', 'en los últimos (días)'], ['out', 'hace más de (días)'], ['never', 'nunca']] };
function smTest(t, r) {
  const kind = (SM_F[r.f] || [])[1], v = t[r.f];
  if (kind === 'num') {
    if (v == null || v === '' || (r.f !== 'plays' && r.f !== 'rating' && !+v)) return false;
    const x = r.f === 'dur' ? v / 60 : +v, a = +r.v || 0, b = +r.v2 || 0;
    return r.op === 'ge' ? x >= a : r.op === 'le' ? x <= a : x >= Math.min(a, b) && x <= Math.max(a, b);
  }
  if (kind === 'text') { const s = String(v || '').toLowerCase(), w = String(r.v || '').toLowerCase().trim(); return r.op === 'has' ? s.includes(w) : r.op === 'not' ? !s.includes(w) : s === w; }
  if (kind === 'key') return !!t.key && (r.op === 'is' ? t.key === r.v : keyScore(r.v, t.key) >= 0.85);
  if (kind === 'fam') return (t.family === +r.v) === (r.op === 'is');
  if (kind === 'bool') return !!v === (r.op === 'yes');
  if (kind === 'days') { const ts = v || 0, lim = Date.now() / 1000 - (+r.v || 0) * 86400; return r.op === 'never' ? !ts : r.op === 'in' ? ts >= lim : ts < lim; }
  return false;
}
function smartIds(R) {
  if (R && R.top) return topIds(R.top, +R.limit);          // «lo más escuchado» de un periodo
  const rules = (R && R.rules || []).filter(r => SM_F[r.f]);
  let list = !rules.length ? [] : all.filter(t => (R.match === 'any' ? rules.some(r => smTest(t, r)) : rules.every(r => smTest(t, r))));
  const by = { plays: (x, y) => y.plays - x.plays, added: (x, y) => y.added - x.added, rating: (x, y) => y.rating - x.rating || y.plays - x.plays,
    bpm: (x, y) => (x.bpm || 999) - (y.bpm || 999), energy: (x, y) => (y.energy || 0) - (x.energy || 0), old: (x, y) => (x.lastPlayed || 0) - (y.lastPlayed || 0) }[R && R.sort];
  if (R && R.sort === 'random') { list = list.slice(); for (let i = list.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [list[i], list[j]] = [list[j], list[i]]; } }
  else list = list.slice().sort(by || byAlbumArtist);
  if (R && +R.limit > 0) list = list.slice(0, +R.limit);
  return list.map(t => t.id);
}
const byAlbumArtist = (x, y) => (x.artist || '~').localeCompare(y.artist || '~', 'es') || (x.album || '').localeCompare(y.album || '', 'es') || (x.trackno || 0) - (y.trackno || 0);
function smartFill(l) {
  if (typeof l.rules === 'string') { try { l.rules = JSON.parse(l.rules) || {}; } catch (e) { l.rules = {}; } }
  l.ids = smartIds(l.rules);
  l.count = l.ids.length;
  const seen = new Set(); l.covers = [];
  for (const id of l.ids) { const t = T.get(id); if (t && !seen.has(t.album)) { seen.add(t.album); l.covers.push(id); if (l.covers.length === 4) break; } }
}
let smEdit = null;
function smartOpen(id) {
  const L = id ? lists.find(l => l.id === id) : null, R = L ? L.rules || {} : {};
  if (R.top) return toast('Esta lista se actualiza sola con lo más escuchado de su periodo; no tiene reglas que editar.');
  smEdit = { id: L ? L.id : null, rules: (R.rules || [{ f: 'bpm', op: 'bt', v: 120, v2: 128 }]).map(r => Object.assign({}, r)) };
  $('#smTitle').textContent = L ? 'Editar lista automática' : 'Nueva lista automática';
  $('#smName').value = L ? L.name : '';
  $('#smMatch').value = R.match === 'any' ? 'any' : 'all';
  $('#smSort').value = R.sort || '';
  $('#smLimit').value = +R.limit || 0;
  $('#smDel').hidden = !L;
  smartRows();
  $('#smartDlg').showModal();
}
const smCur = () => ({ match: $('#smMatch').value, rules: smEdit.rules, sort: $('#smSort').value, limit: Math.max(0, +$('#smLimit').value || 0) });
function smartCount() {
  const c = smCur(), n = smartIds(Object.assign({}, c, { limit: 0, sort: '' })).length;
  $('#smCount').textContent = `${nf(n)} ${n === 1 ? 'canción cumple' : 'canciones cumplen'} las reglas` + (c.limit > 0 && n > c.limit ? ` · entran ${nf(c.limit)}` : '');
}
function smartRows() {
  const opt = (list, sel) => list.map(([v, t]) => `<option value="${esc(v)}" ${String(v) === String(sel) ? 'selected' : ''}>${esc(t)}</option>`).join('');
  const keys = []; for (let i = 1; i <= 12; i++) for (const m of 'AB') keys.push([i + m, i + m]);
  $('#smRules').innerHTML = smEdit.rules.map((r, i) => {
    const kind = SM_F[r.f][1];
    let val = '';
    if (kind === 'num') val = `<input type="number" step="any" data-k="v" value="${esc(r.v ?? '')}">` + (r.op === 'bt' ? `<span>y</span><input type="number" step="any" data-k="v2" value="${esc(r.v2 ?? '')}">` : '');
    else if (kind === 'text') val = `<input type="text" data-k="v" value="${esc(r.v ?? '')}">`;
    else if (kind === 'key') val = `<select data-k="v">${opt(keys, r.v)}</select>`;
    else if (kind === 'fam') val = `<select data-k="v">${opt(families.map((f, k) => [k, f]), r.v)}</select>`;
    else if (kind === 'days' && r.op !== 'never') val = `<input type="number" min="0" step="1" data-k="v" value="${esc(r.v ?? '')}">`;
    return `<div class="sm-r" data-i="${i}"><select data-k="f">${opt(Object.keys(SM_F).map(k => [k, SM_F[k][0]]), r.f)}</select><select data-k="op">${opt(SM_OPS[kind], r.op)}</select>${val}<span class="sm-gap"></span><button type="button" class="ghost" data-k="del" aria-label="Quitar regla">${icon('x')}</button></div>`;
  }).join('') || '<div class="hint">Sin reglas la lista queda vacía: añade al menos una.</div>';
  smartCount();
}
$('#smRules').addEventListener('input', e => {
  const row = e.target.closest('.sm-r'), k = e.target.dataset.k;
  if (!row || !k) return;
  const r = smEdit.rules[+row.dataset.i];
  if (k === 'f') { r.f = e.target.value; const kind = SM_F[r.f][1]; r.op = SM_OPS[kind][0][0]; r.v = kind === 'key' ? '8A' : kind === 'fam' ? 0 : kind === 'days' ? 30 : ''; r.v2 = ''; smartRows(); }
  else if (k === 'op') { r.op = e.target.value; smartRows(); }
  else { r[k] = e.target.value; smartCount(); }
});
$('#smRules').addEventListener('click', e => { const b = e.target.closest('[data-k=del]'); if (b) { smEdit.rules.splice(+b.closest('.sm-r').dataset.i, 1); smartRows(); } });
$('#smAdd').onclick = () => { smEdit.rules.push({ f: 'energy', op: 'ge', v: 7 }); smartRows(); };
['#smMatch', '#smSort', '#smLimit'].forEach(s => $(s).addEventListener('input', smartCount));
$('#smSave').onclick = async () => {
  const name = $('#smName').value.trim() || 'Lista automática';
  const id = smEdit.id ? (await post('/api/smart', { id: smEdit.id, name, rules: smCur() })).id : await makeList(name, smCur());
  if (!id) return;
  $('#smartDlg').close();
  await loadLists();
  setView({ type: 'list', id, name: (lists.find(l => l.id === id) || { name }).name });
};
$('#smDel').onclick = async () => {
  if (!smEdit.id || !await askOk('¿Borrar esta lista automática? Las canciones no se tocan.', 'Borrar', true)) return;
  await post('/api/smart/delete', { id: smEdit.id });
  $('#smartDlg').close();
  await loadLists();
  setView({ type: 'lists' });
};
/* exportar lo que se ve de una lista a un .m3u (se descarga; no se escribe nada en las carpetas de música) */
function exportM3u(name, tracks) {
  if (!tracks.length) return toast('La lista está vacía');
  const txt = '#EXTM3U\r\n' + tracks.map(t => `#EXTINF:${Math.round(t.dur || 0)},${t.artist ? t.artist + ' - ' : ''}${t.title}\r\n${t.path}`).join('\r\n') + '\r\n';
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\ufeff' + txt], { type: 'audio/x-mpegurl' }));
  a.download = String(name || 'lista').replace(/[\\/:*?"<>|]+/g, ' ').trim() + '.m3u8';
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  toast(`Lista exportada: ${nf(tracks.length)} canciones`);
}
/* revisión de la biblioteca: duplicados y archivos que faltan, como una lista más */
$('#settings').addEventListener('click', async e => {
  const b = e.target.closest('[data-health]');
  if (!b) return;
  b.disabled = true; const old = b.textContent; b.textContent = 'Buscando…';
  let r = null;
  try { r = await api('/api/health'); } catch (er) { r = null; }
  b.disabled = false; b.textContent = old;
  if (!r) return toast('No se pudo revisar la biblioteca');
  if (b.dataset.health === 'dupes') {
    if (!r.dupes.length) return toast('No he encontrado duplicados');
    $('#settings').close();
    setView({ type: 'ids', ids: r.dupes.flat(), name: 'Posibles duplicados', sub: `${nf(r.dupes.flat().length)} canciones en ${nf(r.dupes.length)} grupos: mismo artista y título, duración casi igual` });
  } else {
    if (!r.missing.length) return toast('Todos los archivos están en su sitio');
    $('#settings').close();
    setView({ type: 'ids', ids: r.missing, name: 'Archivos que faltan', sub: `${nf(r.missing.length)} canciones cuyo archivo ya no está donde Sintonía lo leyó` });
  }
});
/* «Restablecer esta sección»: cada ajuste de la categoría vuelve a su valor de fábrica */
const defOf = k => { const p = k.split('.'); return p[0] === 'viz' ? VZ_DEF[p[1]] : p[0] === 'ui' ? UI_DEF[p[1]] : p[0] === 'booth' ? BOOTH_DEF[p[1]] : S_DEF[k]; };
$('#settings').addEventListener('click', e => {
  const r = e.target.closest('[data-reset]'), t = e.target.closest('[data-tour]');
  if (r) { const ks = $$('[data-s]', r.closest('.pane')).map(el => el.dataset.s); ks.forEach(k => setS(k, defOf(k))); ks.forEach(applySettings); fillSettings(); toast('Sección restablecida'); }
  if (t) { $('#settings').close(); startTour(t.dataset.tour); }
});
function openSettings(tab) {
  if (tab) S.setTab = tab;
  $('#setSearch').value = '';
  fillSettings(); renderNavEdit();
  api('/api/status').then(s => { $('#sFolders').value = s.folders.join('\n'); $('#sVersion').textContent = s.version || ''; });
  api('/api/app').then(a => { $('#sQuitHint').textContent = a.window ? 'Al cerrar la ventana se detienen la música y el análisis.' : 'Sigue en segundo plano aunque cierres la ventana.'; }).catch(() => {});
  $('#sSleep').value = '0'; $('#sSleepLeft').textContent = sleepLeft();
  $('#settings').showModal();
}
function applySettings(k) {
  Engine.setBassSwap(S.bassSwap); Engine.setMixLen(S.mixLen); Engine.setFade(S.fade); Engine.setGapless(S.gapless !== false); Engine.setNormalize(S.normalize);
  Engine.setAutoSync(S.autoSync); Engine.setAutoBass(S.autoBass);
  reflectMixer(); save();
  if (['strict', 'scope', 'mixLen', 'bassSwap', 'fade'].includes(k)) { autoNext = null; refreshNext(); }
  if (k === 'strict' && Engine.cur) loadMix(Engine.cur, true);
  if (k === 'viz.style') VZ.t0 = performance.now();
  if (k === 'lyrSize') $$('.np-lyrics').forEach(el => el.style.setProperty('--ls', S.lyrSize));
  if (k && k.startsWith('ui.')) { applyLook(); if (/^ui\.f/.test(k)) { clearHiddenFilters(); refresh(); } if (k === 'ui.navStyle') { renderNav(); refresh(); } if (k === 'ui.density') refresh(); if (k === 'ui.lang') { save(); setTimeout(() => location.reload(), 120); } applyTint(); }
  if (k && k.startsWith('booth.')) applyBooth();
  if (k === 'keylock') Engine.setKeylock(S.keylock !== false);
}
$('#accSw').onclick = e => { const b = e.target.closest('[data-acc]'); if (b) { S.ui.accent = b.dataset.acc; applySettings('ui.accent'); fillSettings(); } };
$('#setTabs').onclick = e => { const b = e.target.closest('[data-tab]'); if (b) { S.setTab = b.dataset.tab; $('#setSearch').value = ''; $('#settings .set-body').scrollTop = 0; save(); fillSettings(); } };
$('#settings').addEventListener('input', e => {
  const el = e.target, k = el.dataset.s;
  if (!k) return;
  setS(k, el.type === 'checkbox' ? el.checked : el.type === 'range' || 'num' in el.dataset ? +el.value : el.value);
  fillSettings();
  applySettings(k);
});
$('[data-go-eq]').onclick = () => { $('#settings').close(); setView({ type: 'eq' }); };
$('#sSleep').onchange = e => { setSleep(+e.target.value); $('#sSleepLeft').textContent = sleepLeft(); toast(+e.target.value ? `La música se pausará en ${e.target.value} min` : 'Temporizador cancelado'); };
$('#sVizReset').onclick = () => { S.viz = Object.assign({}, VZ_DEF); save(); fillSettings(); };
$('#vizPresets').onclick = e => { const b = e.target.closest('[data-vp]'); if (b) { Object.assign(S.viz, VZ_PRESETS[b.dataset.vp]); save(); fillSettings(); } };
$('#sQuit').onclick = async () => {
  if (!await askOk('¿Cerrar Sintonía? Se detienen la música y el análisis.', 'Cerrar')) return;
  await post('/api/quit').catch(() => {});
  document.body.innerHTML = '<div id="empty" style="height:100vh">Sintonía se ha cerrado. Puedes cerrar esta ventana.</div>';
};
$('#sRescan').onclick = async () => {
  const r = await post('/api/rescan', { folders: $('#sFolders').value.split('\n').filter(x => x.trim()) });
  $('#sFolders').value = r.folders.join('\n');
  toast('Leyendo carpetas…');
};

/* ------------------------------------------------------------ teclado */
document.addEventListener('keydown', e => {
  if (/INPUT|SELECT|TEXTAREA/.test(e.target.tagName) && e.target.type !== 'range') { if (e.key === 'Escape') e.target.blur(); return; }
  if ($('#settings').open || tour) return;
  const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
  if (e.code === 'Space') { e.preventDefault(); CMD.play(); }
  else if (e.altKey && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { e.preventDefault(); goHist(e.key === 'ArrowLeft' ? -1 : 1); }
  else if (e.key === 'ArrowRight') { e.preventDefault(); mod ? CMD.next() : Engine.seek(Engine.time + (S.seekStep || 5)); }
  else if (e.key === 'ArrowLeft') { e.preventDefault(); mod ? CMD.prev() : Engine.seek(Engine.time - (S.seekStep || 5)); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    if (isGrid() || isPage() || !shown.length) return;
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
  else if (k === 'm') CMD.mute(); else if (k === 'q') CMD.queue(); else if (k === 'v') CMD.viz(); else if (k === 'n') CMD.now(); else if (k === 'e') setView({ type: view.type === 'eq' ? 'songs' : 'eq' }); else if (k === 'b') togglePanel(true); else if (k === 'c') setMode(S.mode === 'dj' ? 'player' : 'dj');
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
    $('#anText').textContent = s.scanning ? `Leyendo carpetas… ${nf(s.total)}` : s.pending ? `Analizadas ${nf(done)} de ${nf(s.total)}` : s.upgrading ? `Afinando energía y estructura: faltan ${nf(s.upgrading)}` : `${nf(s.total)} canciones analizadas`;
    $('#analysis').hidden = !(s.scanning || s.pending || s.upgrading);   // solo se ve mientras hay trabajo en marcha
    const b = $('#anPause');
    b.hidden = !s.pending;
    b.textContent = s.paused ? 'Reanudar' : 'Pausar';
    b.onclick = () => post('/api/analysis', { paused: !s.paused }).then(poll);
    /* mientras se analiza la biblioteca hay cambios en cada sondeo: se recogen cada 12 s para no redibujar la vista sin parar */
    const busy = (s.pending || s.upgrading) && !s.scanning && all.length;
    if (s.rev !== rev && (!busy || Date.now() - (poll.last || 0) > 12000 || (cur && cur.status !== 1))) { poll.last = Date.now(); await pull(); }
    if (s.scanning || !lists.length) loadLists();
  } catch (e) { $('#analysis').hidden = false; $('#anText').textContent = 'Sin conexión con Sintonía'; }
}
setInterval(() => { if (Engine.cur) { S.last = { id: Engine.cur.id, pos: Math.floor(Engine.time) }; save(); } }, 5000);

(async () => {
  if (!S.mixV2) { S.mixV2 = true; S.bassSwap = 'mid'; save(); }      // mezclas por frases: los graves cambian donde sube la nueva
  Engine.setVolume(S.vol); Engine.setMuted(S.muted); Engine.setAuto(S.auto); Engine.setFade(S.fade); Engine.setMixLen(S.mixLen); Engine.setBassSwap(S.bassSwap);
  Engine.setNormalize(S.normalize); Engine.setAutoSync(S.autoSync); Engine.setAutoBass(S.autoBass); Engine.setKeylock(S.keylock !== false);
  Engine.setSmoothing(0.5);                              // el resto del suavizado lo hace el visualizador
  renderNav(); initViz(); initEq();
  try { applyEq(); } catch (e) { /* sin audio todavía */ }
  applyLook();
  setMode(S.mode);
  reflect();
  histBtns();
  if (!S.homeSeen) { S.homeSeen = true; if (S.startView === 'songs') S.startView = 'home'; }   // la primera vez tras actualizar, Inicio pasa a ser la portada
  if (S.startView && S.startView !== 'songs' && NAMES[S.startView]) { vhist[0] = { type: S.startView }; view = vhist[0]; }
  await pull().catch(() => {});
  if (view.type === 'home' && !all.length) { vhist[0] = { type: 'songs' }; view = vhist[0]; }   // biblioteca vacía: la bienvenida está en Canciones
  STATS.log = (await api('/api/stats').catch(() => ({ log: [] }))).log;   // antes que las listas: las de «lo más escuchado» salen de aquí
  await loadLists().catch(() => {});
  await poll();
  setInterval(poll, 3000);
  frame();
})();

/* ------------------------------------------------------------------ ventana propia sin barra de título
   Los botones de minimizar, maximizar y cerrar los pone la interfaz; la ventana se arrastra desde las zonas
   vacías de arriba (app-region), y Windows sigue encargándose de redimensionar y acoplar. */
{
  let done = false;
  window.cabinaFrame = () => {
    if (done) return;
    done = true;
  document.documentElement.classList.add('framed');
  $('#winBtns').hidden = false;
  const wapi = () => window.pywebview && window.pywebview.api;
  const sync = () => { const p = wapi(); if (p) p.is_max().then(m => document.documentElement.classList.toggle('maxed', !!m)).catch(() => {}); };
  $('#winBtns').addEventListener('click', e => {
    const b = e.target.closest('[data-win]'), p = wapi();
    if (b && p) Promise.resolve(p[b.dataset.win]()).then(() => setTimeout(sync, 150)).catch(() => {});
  });
  // reserva: si la zona de arrastre no la atiende WebView2, estos eventos llegan aquí y se mueve a mano
  const grip = e => e.button === 0 && e.target.closest('#winDrag, .side-top, #top, .q-head') && !e.target.closest('button, input, select, label, a');
  document.addEventListener('mousedown', e => { const p = wapi(); if (p && grip(e) && e.detail < 2) p.drag(); });
  document.addEventListener('dblclick', e => { const p = wapi(); if (p && grip(e)) Promise.resolve(p.toggle_max()).then(() => setTimeout(sync, 150)); });
  let rt;
  window.addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(sync, 120); });
  window.addEventListener('pywebviewready', sync);
  sync();
  };
  const ask = () => { const p = window.pywebview && window.pywebview.api; if (p && p.frameless) p.frameless().then(f => { if (f) window.cabinaFrame(); }).catch(() => {}); };
  window.addEventListener('pywebviewready', ask);
  ask(); setTimeout(ask, 1500); setTimeout(ask, 5000);
}

/* ------------------------------------------------------------------ tutorial interactivo
   Oscurece la pantalla y deja a la vista una zona cada vez, con una tarjeta que cuenta para qué sirve.
   Hay tres recorridos: el general (primer arranque), el de la cabina y el del ecualizador (la primera vez
   que se entra en cada uno). Saltarlo también lo da por visto; se repiten desde Ajustes → Atajos y ayuda. */
const openSide = tab => { if (!S.queueOpen || S.sideTab !== tab) { S.queueOpen = true; S.sideTab = tab; applyWidths(); reflect(); save(); } };
const TOURS = {
  basic: [
    { title: 'Bienvenido a Sintonía', html: 'Te enseño el programa en un minuto. Puedes <b>saltarlo</b> ahora y volver a verlo cuando quieras en Ajustes → Atajos y ayuda.' },
    { sel: ['.side-top', '#modeSeg'], title: 'Dos modos', html: '<b>Reproductor</b> es para escuchar. <b>Cabina</b> abre dos platos y una mesa para mezclar tú.<br><br>Las flechas de arriba vuelven a la vista anterior.' },
    { sel: ['#nav'], title: 'Tu música', html: '<b>Biblioteca</b> reúne canciones, álbumes, artistas, estilos y listas.<br><b>Para ti</b> propone qué poner: lo que casa con lo que suena, tus Me gusta, lo más reciente…<br><b>Escucha</b> lleva a la letra, al visualizador y al ecualizador.<br><br>Con clic derecho eliges qué entradas se ven; arrastrándolas cambias su orden.',
      htmlNew: '<b>Biblioteca</b> reúne álbumes, canciones, estilos y años.<br><b>Para ti</b> propone qué poner: lo que casa con lo que suena, lo más escuchado, lo olvidado…<br><b>Listas</b> y <b>Artistas</b> tienen su propia entrada, y debajo están tus listas fijadas.<br><br>Con clic derecho puedes volver a la barra clásica.' },
    { sel: ['#top'], title: 'Buscar', html: 'Escribe un título, un artista, un álbum o un género y la lista se filtra al momento.' },
    { sel: ['#content'], title: 'Las canciones', html: '<b>Doble clic</b> en una canción la pone.<br><b>Clic derecho</b> abre todo lo demás: añadirla a la cola o a una lista, valorarla, ver su álbum…<br><br>Pulsa una cabecera para ordenar por esa columna, y clic derecho en ella para elegir qué columnas ves.' },
    { sel: ['#player'], title: 'Lo que suena', html: 'Los botones de siempre: aleatorio, anterior, play, siguiente y repetir.<br><br>Debajo está la <b>onda</b> de la canción: pulsa en cualquier punto para saltar ahí.' },
    { sel: ['#right'], title: 'Auto DJ y sonido', html: 'Con <b>Auto DJ</b> encendido, Sintonía elige la siguiente canción y las mezcla sola; <b>Bajar · Mantener · Subir</b> le dice si quieres ir a más o a menos.<br><br><b>REC</b> graba lo que suena. Los iconos de la derecha eligen la <b>salida de audio</b>, abren la <b>cola</b> y los <b>ajustes</b>.' },
    { sel: ['#queue'], pre: () => openSide('queue'), title: 'La cola', html: 'Aquí ves lo que va a sonar. Arrastra para cambiar el orden, o pulsa el <b>play</b> de una carátula para ponerla ya.<br><br>La pestaña <b>Sonando</b> muestra la carátula y los datos de la canción.' },
    { title: 'Eso es todo', html: 'La primera vez que abras la <b>Cabina</b> o el <b>Ecualizador</b> verás una explicación corta de cada uno.<br><br>Si dejas el cursor quieto sobre cualquier botón, te dice para qué sirve.' },
  ],
  booth: [
    { sel: ['.deck[data-d="0"]'], title: 'Los platos', html: 'Cada plato lleva una canción. Cárgala con los botones <b>A</b> y <b>B</b> de su fila en la lista, o arrástrala hasta aquí.<br><br><b>Play</b> la arranca, <b>CUE</b> la devuelve al principio y <b>SYNC</b> la pone al mismo ritmo que el otro plato.<br><br>Debajo: cuatro <b>marcas</b> para volver a un punto con un clic, el <b>bucle</b> y los empujones <b>‹‹ ››</b> para afinar a mano.' },
    { sel: ['#mixer'], title: 'La mesa', html: '<b>AGU · MED · GRA</b> suben o bajan agudos, medios y graves de cada plato: en el centro no tocan nada. <b>VOL</b> es el volumen de cada uno.<br><br>El <b>crossfader</b> pasa el sonido de A a B. El punto de encima indica si los dos van a compás.<br><br><b>Mezclar ya</b> hace la transición sola.' },
    { sel: ['.deck[data-d="0"] .dk-fx', '.deck[data-d="0"]'], title: 'Efectos y tono', html: '<b>FILTRO</b> apaga los agudos hacia la izquierda y los graves hacia la derecha. <b>ECO</b> y <b>REVERB</b> añaden repetición y sala.<br><br><b>♭ ♯</b> cambian el tono sin cambiar la velocidad, para que dos canciones suenen bien juntas.<br><br>El botón de los <b>auriculares</b> te deja oír ese plato antes de que entre (elige la salida en el icono del altavoz, abajo).' },
    { sel: ['#content'], title: 'Qué poner después', html: 'La columna <b>Mezcla</b> puntúa cuánto casa cada canción con la que suena: por tempo, tono y energía. Cuanto más alta, más fácil la transición.' },
    { sel: ['#boothMore'], title: 'Si el ritmo no cuadra', html: 'Esta flecha abre la <b>rejilla</b>: sirve para corregir el tempo de una canción cuando Sintonía lo ha detectado mal.' },
    { title: 'A tu medida', html: 'En <b>Ajustes → Cabina</b> puedes esconder lo que no uses y conectar una controladora MIDI.' },
  ],
  eq: [
    { sel: ['.eq-top'], title: 'Ecualizador', html: 'Cambia el sonido de todo lo que suena. El interruptor lo enciende o lo apaga para comparar.<br><br><b>Gráfico</b>: diez bandas fijas, lo más sencillo. <b>Paramétrico</b>: ocho puntos que colocas donde quieras.' },
    { sel: ['.eq-graph'], title: 'La curva', html: 'Arrastra un punto <b>arriba o abajo</b> para dar o quitar esa zona, y <b>a los lados</b> para elegir cuál: graves a la izquierda, agudos a la derecha.<br><br>El fondo azul es lo que está sonando ahora mismo.' },
    { sel: ['#eqBandBox', '.eq-g'], title: 'Las bandas', html: 'En el paramétrico, pulsa un punto y elige su <b>tipo</b>: campana (una zona), estante (todo lo grave o todo lo agudo) o corte (quita lo que hay más allá).<br><br>Pulsar el tipo que ya está activo apaga esa banda.' },
    { sel: ['.eq-side'], title: 'Volumen', html: 'Si subes mucho alguna banda, el sonido puede saturar. Con <b>Nivel automático</b> Sintonía lo compensa sola.' },
  ],
};
function tourRect(st) {
  let r = null;
  for (const s of st.sel || []) {
    const el = $(s);
    if (!el || !el.getClientRects().length) continue;
    const b = el.getBoundingClientRect();
    if (!b.width || !b.height) continue;
    r = r ? { l: Math.min(r.l, b.left), t: Math.min(r.t, b.top), r: Math.max(r.r, b.right), b: Math.max(r.b, b.bottom) } : { l: b.left, t: b.top, r: b.right, b: b.bottom };
  }
  return r;
}
function tourShow() {
  const st = tour.steps[tour.i], box = $('#tour'), hole = $('.tour-hole', box), card = $('.tour-card', box);
  if (st.pre) st.pre();
  $('.tour-n', card).textContent = `${tour.i + 1} de ${tour.steps.length}`;
  $('h3', card).textContent = st.title;
  $('.tour-t', card).innerHTML = st.htmlNew && S.ui.navStyle === 'new' ? st.htmlNew : st.html;   // la barra lateral nueva se explica con su propio texto
  $('[data-t=prev]', card).hidden = !tour.i;
  $('[data-t=next]', card).textContent = tour.i === tour.steps.length - 1 ? 'Terminar' : 'Siguiente';
  $('[data-t=skip]', card).hidden = tour.i === tour.steps.length - 1;
  const r = tourRect(st), W = innerWidth, H = innerHeight, pad = 6, gap = 14;
  if (r) {
    const l = Math.max(4, r.l - pad), t = Math.max(4, r.t - pad), rr = Math.min(W - 4, r.r + pad), bb = Math.min(H - 4, r.b + pad);
    Object.assign(hole.style, { left: l + 'px', top: t + 'px', width: rr - l + 'px', height: bb - t + 'px' });
    hole.classList.remove('none');
    const cw = card.offsetWidth, ch = card.offsetHeight;
    let x, y;
    if (W - rr >= cw + gap + 8) { x = rr + gap; y = t; }                       // a la derecha
    else if (l >= cw + gap + 8) { x = l - gap - cw; y = t; }                   // a la izquierda
    else if (H - bb >= ch + gap + 8) { x = l; y = bb + gap; }                  // debajo
    else if (t >= ch + gap + 8) { x = l; y = t - gap - ch; }                   // encima
    else if (bb - t > ch + 60) { x = rr - cw - 16; y = bb - ch - 16; }         // zona grande: dentro, en una esquina
    else { x = l; y = H - bb >= t ? bb + gap : t - gap - ch; }                 // sin sitio: donde menos tape
    card.style.left = clamp(x, 8, W - cw - 8) + 'px';
    card.style.top = clamp(y, 8, H - ch - 8) + 'px';
  } else {
    Object.assign(hole.style, { left: W / 2 + 'px', top: H / 2 + 'px', width: '0px', height: '0px' });
    hole.classList.add('none');
    card.style.left = (W - card.offsetWidth) / 2 + 'px';
    card.style.top = (H - card.offsetHeight) / 2 + 'px';
  }
}
function startTour(name) {
  if (!TOURS[name]) return;
  $$('dialog[open]').forEach(d => d.close());
  $('#menu').hidden = true;
  if (VZ.on) setViz(false);
  if (name === 'booth' && S.mode !== 'dj') { S.tours.booth = true; setMode('dj'); }
  if (name === 'eq' && view.type !== 'eq') { S.tours.eq = true; setView({ type: 'eq' }); }
  tour = { name, i: 0, steps: TOURS[name] };
  $('#tour').hidden = false;
  setTimeout(tourShow, name === 'basic' ? 0 : 250);
}
function endTour() {
  if (!tour) return;
  const name = tour.name;
  S.tours[name] = true; save();
  tour = null;
  $('#tour').hidden = true;
  if (name === 'basic' && S.mode === 'dj') maybeTour('booth');
}
function maybeTour(name) { if (!S.tours[name] && !tour) setTimeout(() => { if (!S.tours[name] && !tour) startTour(name); }, 350); }
$('#tour').addEventListener('click', e => {
  const b = e.target.closest('[data-t]');
  if (!b || !tour) return;
  if (b.dataset.t === 'skip') return endTour();
  if (b.dataset.t === 'prev') tour.i = Math.max(0, tour.i - 1);
  else if (tour.i >= tour.steps.length - 1) return endTour();
  else tour.i++;
  tourShow();
});
document.addEventListener('keydown', e => {
  if (!tour) return;
  if (e.key === 'Escape') endTour();
  else if (e.key === 'ArrowRight' || e.key === 'Enter') $('#tour [data-t=next]').click();
  else if (e.key === 'ArrowLeft') $('#tour [data-t=prev]').click();
  else return;
  e.preventDefault(); e.stopPropagation();
}, true);
addEventListener('resize', () => { if (tour) tourShow(); });
setTimeout(() => { if (!S.tours.basic && !$('dialog[open]')) startTour('basic'); }, 1500);

/* ------------------------------------------------------------ controladora MIDI (modo aprender)
   Cada función de la cabina se puede atar a un mando o botón de la controladora: «Aprender» y mover el mando.
   Los mandos actúan sobre los mismos deslizadores y botones que el ratón, así que hacen exactamente lo mismo. */
S.midi = Object.assign({}, S.midi);
const MIDI_ACTS = (() => {
  const L = [['xf', 'Crossfader', 'c'], ['master', 'Volumen general', 'c'], ['mixnow', 'Mezclar ya', 'b']];
  [0, 1].forEach(i => {
    const P = 'AB'[i];
    L.push(['play' + i, `Reproducir / pausa ${P}`, 'b'], ['cue' + i, `CUE ${P}`, 'b'], ['sync' + i, `SYNC ${P}`, 'b'], ['load' + i, `Cargar en ${P} la canción seleccionada`, 'b'],
      ['vol' + i, `Volumen ${P}`, 'c'], ['high' + i, `Agudos ${P}`, 'c'], ['mid' + i, `Medios ${P}`, 'c'], ['low' + i, `Graves ${P}`, 'c'],
      ['filter' + i, `Filtro ${P}`, 'c'], ['echo' + i, `Eco ${P}`, 'c'], ['reverb' + i, `Reverb ${P}`, 'c'], ['tempo' + i, `Tempo ${P}`, 'c'],
      ['pfl' + i, `Preescucha ${P}`, 'b'], ['loop' + i, `Bucle ${P}`, 'b'], ['keydn' + i, `Tono − ${P}`, 'b'], ['keyup' + i, `Tono + ${P}`, 'b'],
      ...[0, 1, 2, 3].map(k => ['hot' + i + '_' + k, `Marca ${k + 1} ${P}`, 'b']));
  });
  return L;
})();
const MIDI_KIND = Object.fromEntries(MIDI_ACTS.map(x => [x[0], x[2]]));
let midi = null, midiLearn = null;
const midiLast = {};
function midiSlider(sel, v) {
  const el = $(sel);
  if (!el) return;
  const mn = +el.min, mx = +el.max;
  let x = mn + (mx - mn) * v;
  if (el.dataset.snap != null && el.dataset.snap !== '' && Math.abs(x - +el.dataset.snap) < (mx - mn) * 0.025) x = +el.dataset.snap;   // imán en el punto de reposo
  el.value = x;
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
function midiDo(a, v) {
  const m = /^([a-z]+)(\d)?(?:_(\d))?$/.exec(a);
  if (!m) return;
  const k = m[1], i = m[2], dk = `.deck[data-d="${i}"]`, col = `.mx-col[data-d="${i}"]`;
  if (k === 'master') return midiSlider('[data-range=vol]', v);
  if (S.mode !== 'dj') return;
  if (k === 'xf') midiSlider('#xfader', v);
  else if (k === 'vol') midiSlider(col + ' [data-vol]', v);
  else if (k === 'high' || k === 'mid' || k === 'low') midiSlider(`${col} [data-eq=${k}]`, v);
  else if (k === 'filter' || k === 'echo' || k === 'reverb') midiSlider(`${dk} [data-fx=${k}]`, v);
  else if (k === 'tempo') midiSlider(dk + ' [data-tempo]', v);
  else if (k === 'mixnow') mixNow();
  else if (k === 'load') { const t = T.get([...sel][0]); if (t) Engine.loadDeck(+i, t); }
  else if (k === 'hot') { const b = $(`${dk} [data-dk=hot][data-k="${m[3]}"]`); if (b) b.click(); }
  else { const b = $(`${dk} [data-dk=${k}]`); if (b) b.click(); }
}
function midiMsg(e) {
  const st = e.data[0], d1 = e.data[1], d2 = e.data[2] || 0, type = st & 0xf0, ch = st & 15;
  let key, v, press = false;
  if (type === 0xb0) { key = `cc:${ch}:${d1}`; v = d2 / 127; }
  else if (type === 0x90 && d2 > 0) { key = `note:${ch}:${d1}`; v = 1; press = true; }
  else if (type === 0xe0) { key = `pb:${ch}`; v = ((d2 << 7) | d1) / 16383; }
  else return;
  if (midiLearn) {
    for (const k in S.midi) if (S.midi[k] === midiLearn) delete S.midi[k];
    S.midi[key] = midiLearn; midiLearn = null; midiLast[key] = v;
    save(); midiRender();
    return;
  }
  const a = S.midi[key];
  if (!a) return;
  if (MIDI_KIND[a] === 'c') { if (!press) midiDo(a, v); }
  else { const was = midiLast[key] || 0; midiLast[key] = press ? 0 : v; if (press || (v >= 0.5 && was < 0.5)) midiDo(a, 1); }
}
async function midiConnect(quiet) {
  if (!navigator.requestMIDIAccess) { if (!quiet) toast('Esta ventana no admite MIDI'); return false; }
  try { midi = await navigator.requestMIDIAccess(); }
  catch (e) { midi = null; if (!quiet) toast('No se pudo acceder a MIDI: el permiso fue denegado'); return false; }
  const hook = () => { for (const inp of midi.inputs.values()) inp.onmidimessage = midiMsg; midiRender(); };
  midi.onstatechange = hook;
  hook();
  return true;
}
const midiName = k => { const p = k.split(':'); return (p[0] === 'cc' ? `Mando ${p[2]}` : p[0] === 'note' ? `Botón ${p[2]}` : 'Rueda de tono') + ` · canal ${+p[1] + 1}`; };
function midiRender() {
  const st = $('#midiState');
  if (!st) return;
  const ins = midi ? [...midi.inputs.values()].filter(x => x.state !== 'disconnected') : [];
  st.textContent = !navigator.requestMIDIAccess ? 'Esta ventana no admite MIDI' : !midi ? 'Sin conectar' : ins.length ? 'Conectada: ' + ins.map(x => x.name).join(', ') : 'No veo ninguna controladora: enchúfala por USB';
  $('#midiConn').hidden = !!midi || !navigator.requestMIDIAccess;
  const by = {};
  for (const k in S.midi) by[S.midi[k]] = k;
  $('#midiList').innerHTML = MIDI_ACTS.map(([a, name]) => `<div class="row md-r"><span>${esc(name)}</span><span><code>${midiLearn === a ? 'Mueve el mando…' : by[a] ? midiName(by[a]) : '—'}</code><button type="button" class="btn ${midiLearn === a ? 'primary' : ''}" data-learn="${a}">${midiLearn === a ? 'Cancelar' : 'Aprender'}</button><button type="button" class="ghost" data-munset="${a}" aria-label="Quitar asignación" ${by[a] ? '' : 'disabled'}>${icon('x')}</button></span></div>`).join('');
}
$('#midiConn').onclick = async () => { if (await midiConnect()) { S.midiOn = true; save(); } midiRender(); };
$('#midiList').addEventListener('click', async e => {
  const l = e.target.closest('[data-learn]'), u = e.target.closest('[data-munset]');
  if (l) {
    if (!midi && !(await midiConnect())) return;
    S.midiOn = true;
    midiLearn = midiLearn === l.dataset.learn ? null : l.dataset.learn;
  } else if (u) { for (const k in S.midi) if (S.midi[k] === u.dataset.munset) delete S.midi[k]; }
  else return;
  save(); midiRender();
});
$('#midiClear').onclick = async () => { if (await askOk('¿Borrar todas las asignaciones MIDI?', 'Borrar', true)) { S.midi = {}; midiLearn = null; save(); midiRender(); } };
midiRender();
if (S.midiOn) midiConnect(true);

/* ------------------------------------------------------------ indicaciones al pasar el cursor
   Cualquier botón con descripción (aria-label) la muestra si el cursor se queda quieto encima.
   Sobre una onda, en cambio, se ve al instante el minuto al que apunta. */
{
  const tip = $('#tip');
  const FOOT_TIP = { like: 'Me gusta', shuffle: 'Aleatorio', prev: 'Anterior', play: 'Reproducir', next: 'Siguiente', repeat: 'Repetir', auto: 'Auto DJ', rec: 'Grabar',
    device: 'Dispositivo', queue: 'Cola', mute: 'Silenciar', settings: 'Ajustes' };
  let th = null, cur = null, hovCv = null;
  const unHov = () => { if (hovCv) { hovCv._hov = null; hovCv = null; } };
  const place = (x, y, above) => {
    tip.hidden = false;
    const w = tip.offsetWidth, h = tip.offsetHeight;
    tip.style.left = clamp(x - w / 2, 6, innerWidth - w - 6) + 'px';
    tip.style.top = Math.max(4, above ? y - h - 8 : y + 10) + 'px';
  };
  const hide = () => { clearTimeout(th); cur = null; tip.hidden = true; delete tip.dataset.wave; };
  document.addEventListener('mouseover', e => {
    const el = e.target.closest ? e.target.closest('button[aria-label], input[aria-label], span[aria-label], b[aria-label], a[aria-label], .st-bars i[aria-label]') : null;
    if (el === cur) return;
    hide();
    if (!el || tour || el.closest('#tour, #menu')) return;
    const txt = el.closest('#bar, footer') ? (FOOT_TIP[el.dataset.cmd] || (el.type === 'range' ? 'Volumen' : '')) : el.getAttribute('aria-label');
    if (!txt) return;
    cur = el;
    th = setTimeout(() => {
      if (!el.isConnected || cur !== el) return;
      const r = el.getBoundingClientRect(), above = r.top > innerHeight * 0.6;
      tip.textContent = txt;
      place(r.left + r.width / 2, above ? r.top : r.bottom, above);
    }, 450);
  });
  document.addEventListener('mousedown', hide, true);
  document.addEventListener('wheel', hide, { passive: true, capture: true });
  document.addEventListener('mouseleave', () => { unHov(); hide(); });
  document.addEventListener('mousemove', e => {
    const w = e.target.closest ? (e.target.closest('#waveWrap') || e.target.closest('.dk-wave')) : null;
    if (!w) { unHov(); if (tip.dataset.wave) hide(); return; }
    const dk = w.closest('.deck'), dur = dk ? Engine.deck(+dk.dataset.d).duration : Engine.duration;
    if (!dur) return;
    const r = w.getBoundingClientRect();
    clearTimeout(th); cur = null;
    tip.dataset.wave = '1';
    const pos = clamp((e.clientX - r.left) / r.width, 0, 1), cv = w.querySelector('canvas');
    if (cv !== hovCv) unHov();
    if (cv) { hovCv = cv; cv._hov = pos; }
    tip.textContent = fmt(pos * dur);
    place(e.clientX, r.top, true);
  });
}

addEventListener('resize', () => { $('#viewHead')._aw = null; });   // al cambiar el ancho se vuelve a medir si los botones caben junto al título
