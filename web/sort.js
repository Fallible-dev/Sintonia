/* Sintonía: reordenar arrastrando, con los vecinos apartándose de forma fluida.
   El elemento original se queda en su sitio como hueco atenuado y va cambiando de posición en el DOM;
   una copia sigue al cursor y los demás se animan hasta su nuevo sitio (técnica FLIP).
   sortable(contenedor, { item, group?, canStart?, onMove?, onEnd }) */
const Sort = { busy: '' };                 // nombre de la lista que se está arrastrando ('' si ninguna)

function sortable(box, o) {
  const items = () => [...box.querySelectorAll(o.item)];
  box.addEventListener('pointerdown', e => {
    if (e.button || Sort.busy) return;
    const src = e.target.closest(o.item);
    if (!src || !box.contains(src) || (o.canStart && !o.canStart(src, e))) return;
    const x0 = e.clientX, y0 = e.clientY, grp = o.group ? o.group(src) : null;
    let ghost = null, last = null, raf = 0, px = x0, py = y0, moved = false;

    const flip = fn => {                    // anima a cada vecino desde donde estaba hasta donde queda
      const els = items().filter(el => el !== src), before = new Map(els.map(el => [el, el.getBoundingClientRect()]));
      fn();
      for (const el of els) {
        const a = before.get(el), b = el.getBoundingClientRect(), dx = a.left - b.left, dy = a.top - b.top;
        if (dx || dy) el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], { duration: 190, easing: 'cubic-bezier(.2, .8, .2, 1)' });
      }
    };
    const start = () => {
      const r = src.getBoundingClientRect();
      ghost = src.cloneNode(true);
      // la copia cuelga de <body>: se le fija el estilo ya calculado para que se vea igual fuera de su lista
      const freeze = (a, b) => {
        const cs = getComputedStyle(a);
        for (const p of cs) if (p !== 'pointer-events') b.style.setProperty(p, cs.getPropertyValue(p));
        for (let i = 0; i < a.children.length; i++) if (b.children[i]) freeze(a.children[i], b.children[i]);
      };
      freeze(src, ghost);
      ghost.classList.add('sort-ghost');
      Object.assign(ghost.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px', margin: 0, pointerEvents: 'none', zIndex: 50 });
      document.body.appendChild(ghost);
      src.classList.add('sort-src');
      document.body.classList.add('sorting');
      Sort.busy = o.name || 'x';
      const scroller = o.scroller || box;
      const loop = () => {                  // desplaza la lista si el cursor se acerca a un borde
        const sr = scroller.getBoundingClientRect();
        if (py < sr.top + 34) scroller.scrollTop -= 9; else if (py > sr.bottom - 34) scroller.scrollTop += 9;
        raf = requestAnimationFrame(loop);
      };
      if (!o.noScroll) raf = requestAnimationFrame(loop);
    };
    const move = ev => {
      px = ev.clientX; py = ev.clientY;
      if (!moved) { if (Math.hypot(px - x0, py - y0) < 6) return; moved = true; start(); }
      ghost.style.transform = `translate(${px - x0}px, ${py - y0}px) scale(1.03)`;
      place(false);
    };
    const place = force => {
      const over = document.elementFromPoint(px, py), tgt = over && over.closest(o.item);
      if (!tgt || tgt === src || !box.contains(tgt) || (grp !== null && o.group(tgt) !== grp)) { if (!tgt || tgt === src) last = null; return; }
      if (tgt === last || (!force && tgt.getAnimations().length)) return;       // evita que dos elementos se intercambien sin parar
      last = tgt;
      const after = !!(src.compareDocumentPosition(tgt) & Node.DOCUMENT_POSITION_FOLLOWING);
      flip(() => tgt.parentNode.insertBefore(src, after ? tgt.nextSibling : tgt));
      if (o.onMove) o.onMove(items());
    };
    const end = ev => {
      document.removeEventListener('pointermove', move);
      document.removeEventListener('pointerup', end);
      document.removeEventListener('pointercancel', end);
      if (!moved) return;
      cancelAnimationFrame(raf);
      if (ev.type === 'pointerup') place(true);            // un gesto rápido puede soltar sobre un vecino aún en movimiento
      const r = src.getBoundingClientRect(), g = ghost;
      src.classList.remove('sort-src');
      document.body.classList.remove('sorting');
      g.animate([{ transform: g.style.transform }, { transform: `translate(${r.left - parseFloat(g.style.left)}px, ${r.top - parseFloat(g.style.top)}px)` }], { duration: 140, easing: 'ease-out' });
      setTimeout(() => g.remove(), 150);
      const eat = c => { c.stopPropagation(); c.preventDefault(); };
      addEventListener('click', eat, { capture: true, once: true });
      setTimeout(() => removeEventListener('click', eat, { capture: true }), 80);    // si no hubo clic, que no se coma el siguiente   // soltar no cuenta como clic
      setTimeout(() => { Sort.busy = ''; o.onEnd(items(), src, ev.type === 'pointercancel'); }, 0);
    };
    document.addEventListener('pointermove', move);
    document.addEventListener('pointerup', end);
    document.addEventListener('pointercancel', end);
  });
  if (o.noNativeDrag) box.addEventListener('dragstart', e => { if (e.target.closest && e.target.closest(o.item)) e.preventDefault(); });
}
