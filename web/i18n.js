/* Sintonía · idiomas.
   La interfaz está escrita en español. Con otro idioma elegido (Ajustes → Apariencia → Idioma), esta capa
   traduce el texto según aparece en pantalla: nodos de texto, etiquetas accesibles, textos de ayuda y los
   mensajes de prompt/confirm/alert. Los diccionarios están en i18n-*.js (español → [inglés, gallego]). */
const I18N = (() => {
  const EX = new Map(), PAT = [], HTML = new Map(), cache = new Map(), done = new WeakMap();
  let li = -1;                                                // 0 inglés, 1 gallego, -1 español (no hace nada)
  const norm = s => s.replace(/\s+/g, ' ').trim();
  function add(ex, pats, html) {
    for (const k in ex) { const q = norm(k); if (!EX.has(q)) EX.set(q, ex[k]); }   // si un texto está en varios diccionarios, vale el primero
    (pats || []).forEach(p => { try { PAT.push([new RegExp(p[0]), p[1], p[2]]); } catch (e) { /* patrón mal escrito: se ignora */ } });
    for (const k in (html || {})) HTML.set(norm(k), html[k]);
  }
  function one(t, deep) {
    const e = EX.get(t);
    if (e) return e[li];
    for (const p of PAT) {
      const m = p[0].exec(t);
      if (!m) continue;
      return p[1 + li].replace(/\$(\d)/g, (x, d) => {         // lo capturado también se traduce si es texto de la interfaz
        const g = m[+d] == null ? '' : m[+d], ge = EX.get(g);
        if (ge) return ge[li];
        if (deep || !g.includes(' · ')) return g;
        return g.split(' · ').map(q => { const r = one(q, true); return r == null ? q : r; }).join(' · ');
      });
    }
    return null;
  }
  function tr(s) {
    if (li < 0 || !s) return s;
    const t = norm(s);
    if (!t || t.length > 900 || !/[a-zñáéíóú]/i.test(t)) return s;
    let r = cache.get(t);
    if (r === undefined) {
      r = one(t);
      if (r == null && t.includes(' · ')) {                   // «12 canciones · 48:10»: cada trozo por separado
        let hit = false;
        const parts = t.split(' · ').map(p => { const q = one(p); if (q != null) hit = true; return q == null ? p : q; });
        if (hit) r = parts.join(' · ');
      }
      if (cache.size > 20000) cache.clear();
      cache.set(t, r == null ? null : r);
    }
    if (r == null) return s;
    return s.match(/^\s*/)[0] + r + s.match(/\s*$/)[0];
  }
  const ATTRS = ['aria-label', 'title', 'placeholder', 'data-ph', 'label'];
  /* lo que escribe el usuario o viene de sus archivos no se toca: títulos, artistas, nombres de listas, letras */
  const SKIP = '.t1, .t2, .link, .card > b, .sp-it b, #vhExtra b, #nav [data-list], .np-lyrics, [contenteditable], script, style, textarea';
  const HSEL = 'p, li, .hint, .mhint, .q-hint, summary';
  function attrs(el) {
    for (const a of ATTRS) { const v = el.getAttribute(a); if (v) { const r = tr(v); if (r !== v) el.setAttribute(a, r); } }
  }
  function walk(n) {
    if (n.nodeType === 3) {
      const p = n.parentElement, v = n.nodeValue;
      if (!p || done.get(n) === v || p.closest(SKIP)) return;
      const r = tr(v);
      if (r !== v) { n.nodeValue = r; done.set(n, r); }
      return;
    }
    if (n.nodeType !== 1) return;
    attrs(n);
    if (n.matches(SKIP)) return;
    if (n.firstElementChild && n.matches(HSEL)) {
      const h = HTML.get(norm(n.innerHTML));
      if (h) { n.innerHTML = h[li]; return; }
    }
    for (let c = n.firstChild; c; c = c.nextSibling) walk(c);
  }
  function start(lang) {
    li = lang === 'en' ? 0 : lang === 'gl' ? 1 : -1;
    if (li < 0) return;
    document.documentElement.lang = lang;
    ['prompt', 'confirm', 'alert'].forEach(f => { const o = window[f].bind(window); window[f] = (m, ...a) => o(tr(String(m == null ? '' : m)), ...a); });
    const go = () => {
      walk(document.body);
      new MutationObserver(ms => {
        for (const m of ms) {
          if (m.type === 'childList') m.addedNodes.forEach(walk);
          else if (m.type === 'characterData') walk(m.target);
          else if (m.target.nodeType === 1) attrs(m.target);
        }
      }).observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS });
    };
    if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
  }
  return { add, tr, start, lang: () => (li === 0 ? 'en' : li === 1 ? 'gl' : 'es'), size: () => [EX.size, PAT.length, HTML.size] };
})();
/* textos que añade la propia capa de idiomas */
I18N.add({
  "arrastra canciones aquí para añadirlas": ["drag songs here to add them", "arrastra cancións aquí para engadilas"],
  "Idioma": ["Language", "Idioma"],
  "Aceptar": ["OK", "Aceptar"], "Cancelar": ["Cancel", "Cancelar"], "Crear": ["Create", "Crear"], "Guardar": ["Save", "Gardar"],
  "Borrar": ["Delete", "Borrar"], "Quitar": ["Remove", "Quitar"], "Cerrar": ["Close", "Pechar"],
  "Sustituir": ["Replace", "Substituír"], "Crear otra": ["Create another", "Crear outra"],
  "automática": ["automatic", "automática"], "tuya": ["yours", "túa"],
  "reúne álbumes, canciones, estilos y años.": ["gathers albums, songs, styles and years.", "reúne álbums, cancións, estilos e anos."],
  "propone qué poner: lo que casa con lo que suena, lo más escuchado, lo olvidado…": ["suggests what to play: what goes well with what is playing, your most played, the forgotten ones…", "propón que poñer: o que casa co que soa, o máis escoitado, o esquecido…"],
  "y": ["and", "e"],
  "tienen su propia entrada, y debajo están tus listas fijadas.": ["have their own entry, and your pinned playlists are below.", "teñen a súa propia entrada, e debaixo están as túas listas fixadas."],
  "Con clic derecho puedes volver a la barra clásica.": ["Right-click to go back to the classic sidebar.", "Con clic dereito podes volver á barra clásica."],
  "doble clic: pantalla completa": ["double-click: full screen", "dobre clic: pantalla completa"],
  "Esc: salir": ["Esc: exit", "Esc: saír"],
  "el estilo se cambia en Ajustes → Visualizador": ["change the style in Settings → Visualizer", "o estilo cámbiase en Axustes → Visualizador"],
  "Subgraves": ["Sub-bass", "Subgraves"], "Graves": ["Bass", "Graves"], "Medios-graves": ["Low mids", "Medios-graves"], "Medios": ["Mids", "Medios"],
  "Muy estrecha": ["Very narrow", "Moi estreita"], "Estrecha": ["Narrow", "Estreita"], "Media": ["Medium", "Media"], "Ancha": ["Wide", "Ancha"], "Muy ancha": ["Very wide", "Moi ancha"],
  "Barras": ["Bars", "Barras"], "Espejo": ["Mirror", "Espello"], "Curva": ["Curve", "Curva"],
  "Quitar lista": ["Remove playlist", "Quitar lista"],
  "Creadas hace poco": ["Recently created", "Creadas hai pouco"],
  "Recuperar listas .m3u": ["Restore .m3u playlists", "Recuperar listas .m3u"],
  "Lista recuperada": ["Playlist restored", "Lista recuperada"],
  "Listas recuperadas": ["Playlists restored", "Listas recuperadas"],
  "Semana": ["Week", "Semana"],
  "Mes": ["Month", "Mes"],
  "Año": ["Year", "Ano"],
  "Siempre": ["All time", "Sempre"],
  "Diseño": ["Layout", "Deseño"],
  "Me gusta y listas fijadas": ["Liked and pinned playlists", "Gústame e listas fixadas"],
  "Toca una entrada para mostrarla u ocultarla y arrástrala para cambiar el orden.": ["Click an entry to show or hide it, and drag it to change the order.", "Toca unha entrada para amosala ou agochala e arrástraa para cambiar a orde."],
  "Me gusta": ["Liked", "Gústame"],
  "Sonando": ["Now playing", "Soando"],
  "Afines": ["Similar", "Afíns"],
  "Recientes": ["Recent", "Recentes"],
  "Más": ["More", "Máis"],
  "Tus listas": ["Your playlists", "As túas listas"],
  /* fechas: el navegador no trae el gallego, así que se traducen desde el español */
  "enero": ["January", "xaneiro"],
  "febrero": ["February", "febreiro"],
  "marzo": ["March", "marzo"],
  "abril": ["April", "abril"],
  "mayo": ["May", "maio"],
  "junio": ["June", "xuño"],
  "julio": ["July", "xullo"],
  "agosto": ["August", "agosto"],
  "septiembre": ["September", "setembro"],
  "octubre": ["October", "outubro"],
  "noviembre": ["November", "novembro"],
  "diciembre": ["December", "decembro"],
  "ene": ["Jan", "xan"],
  "feb": ["Feb", "feb"],
  "mar": ["Mar", "mar"],
  "abr": ["Apr", "abr"],
  "may": ["May", "maio"],
  "jun": ["Jun", "xuño"],
  "jul": ["Jul", "xul"],
  "ago": ["Aug", "ago"],
  "sept": ["Sep", "set"],
  "sep": ["Sep", "set"],
  "oct": ["Oct", "out"],
  "nov": ["Nov", "nov"],
  "dic": ["Dec", "dec"],
  "Lunes": ["Monday", "Luns"],
  "Martes": ["Tuesday", "Martes"],
  "Miércoles": ["Wednesday", "Mércores"],
  "Jueves": ["Thursday", "Xoves"],
  "Viernes": ["Friday", "Venres"],
  "Sábado": ["Saturday", "Sábado"],
  "Domingo": ["Sunday", "Domingo"],
}, [
  ["^¿Quitar la lista «(.+)» de Sintonía\\? El archivo \\.m3u no se borra: puedes recuperarla desde Listas\\.$", "Remove the playlist “$1” from Sintonía? The .m3u file is not deleted: you can restore it from Playlists.", "Quitar a lista «$1» de Sintonía? O ficheiro .m3u non se borra: podes recuperala desde Listas."],
  ["^Ya tienes una lista llamada «(.+)». ¿Quieres sustituirla o crear otra\\?$", "You already have a playlist called “$1”. Replace it or create another one?", "Xa tes unha lista chamada «$1». Queres substituíla ou crear outra?"],
  ["^mezcla de (\\d+) s en (\\S+)$", "$1 s mix in $2", "mestura de $1 s en $2"],
  ["^fundido en (\\S+)$", "fade in $1", "fundido en $1"],
  ["^(Lunes|Martes|Miércoles|Jueves|Viernes|Sábado|Domingo), (\\d+) de ([a-z]+)$", "$1, $3 $2", "$1, $2 de $3"],
  ["^(\\d+) (ene|feb|mar|abr|may|jun|jul|ago|sept|sep|oct|nov|dic)\\.?$", "$2 $1", "$1 $2"],
]);
