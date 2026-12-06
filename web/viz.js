let MOTION = 'full';   // perfil de movimiento (Ajustes → Apariencia): full · calm · eco
/* Sintonía: visualizador a pantalla completa.
   Dos maneras de leer el sonido:
   · Vivo (por defecto): cada banda se compara con el máximo reciente, con sus vecinas y con su propia media,
     de modo que lo que destaca sube mucho y lo demás se queda abajo. El volumen general se compensa solo.
   · Fiel: analizador de estudio, con el nivel de cada banda en decibelios.
   Usa $, $$, S, save, clamp, api y post de app.js. */
const VZ_DEF = { v: 4, mode: 'vivo', contrast: 60, punch: 60, wave: 60, style: 0, color: 'acento', bars: 0, rise: 15, fall: 300, gain: 0, range: 60, blend: false, peaks: true,
  reflect: false, grid: false, info: true, quality: 'alta', pauseAn: true };
const VZ_NAMES = ['Barras', 'Espejo', 'Curva', 'LED'];
const VZ_MAX = 256, VZ_FMIN = 20, VZ_FMAX = 20000, VZ_TOP = -18, VZ_R = 44;   // VZ_TOP: nivel (dB) que llega arriba en modo Fiel · VZ_R: margen del modo Vivo
const VZ_TICKS = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const VZ = { on: false, cw: 0, ch: 0, g: null, last: 0, t0: 0, fb: new Float32Array(2048), pw: new Float32Array(2049),
  tg: new Float32Array(VZ_MAX), lv: new Float32Array(VZ_MAX), pk: new Float32Array(VZ_MAX), ph: new Float32Array(VZ_MAX),
  db: new Float32Array(VZ_MAX), av: new Float32Array(VZ_MAX), cs: new Float32Array(VZ_MAX + 1), tilt: new Float32Array(VZ_MAX), ag: null, avOk: false,
  lo: new Float32Array(VZ_MAX), hi: new Float32Array(VZ_MAX), norm: new Float32Array(VZ_MAX), mapKey: '', grad: null, gradKey: '', pausedAn: false, pu: 0, bs: null,
  tmp: new Float32Array(VZ_MAX), ht: new Float64Array(96), hv: new Float32Array(96), hn: 0 };   // ht/hv: historial del golpe, para que recorra las barras como una ola

/* Ajustes guardados por una versión anterior: se conserva lo que sigue teniendo sentido. */
function vizLoad(old) {
  if (old && old.v === 4) return Object.assign({}, VZ_DEF, old);
  const o = Object.assign({}, VZ_DEF);
  if (old) for (const k of ['style', 'bars', 'peaks', 'info', 'quality', 'pauseAn', 'reflect', 'blend', 'grid', 'mode']) if (k in old) o[k] = old[k];
  if (old && old.color && old.color !== 'nivel') o.color = old.color;
  return o;
}

function setViz(on) {
  VZ.on = on; VZ.t0 = performance.now(); VZ.last = 0;
  Engine.setSmoothing(on ? 0 : 0.5);                  // sin suavizado del analizador: los golpes llegan enteros (la subida y la caída las pone el dibujo)
  $('#viz').hidden = !on;
  $$('[data-cmd=viz]').forEach(b => b.classList.toggle('on', on));
  $$('#nav [data-view=viz]').forEach(b => b.classList.toggle('on', on));
  if (!on && document.fullscreenElement) document.exitFullscreen();
  if (on && S.viz.pauseAn) {                          // el análisis compite por la CPU: se pausa mientras tanto
    api('/api/status').then(s => { if (VZ.on && s.pending && !s.paused) { VZ.pausedAn = true; post('/api/analysis', { paused: true }); } }).catch(() => {});
  } else if (!on && VZ.pausedAn) { VZ.pausedAn = false; post('/api/analysis', { paused: false }).catch(() => {}); }
}

function vizMap(N, sr) {
  const binHz = sr / 4096, oct = Math.log2(VZ_FMAX / VZ_FMIN) / N;
  for (let i = 0; i < N; i++) {
    VZ.lo[i] = Math.min(2047, VZ_FMIN * (VZ_FMAX / VZ_FMIN) ** (i / N) / binHz);
    VZ.hi[i] = Math.min(2047, VZ_FMIN * (VZ_FMAX / VZ_FMIN) ** ((i + 1) / N) / binHz);
    VZ.norm[i] = 10 * Math.log10((1 / 3) / oct);      // el nivel se expresa por tercio de octava: no depende del número de barras
    VZ.tilt[i] = 1.5 * Math.log2(VZ_FMIN * (VZ_FMAX / VZ_FMIN) ** ((i + 0.5) / N) / 1000);   // la música pierde fuerza hacia los agudos: se compensa
  }
  VZ.lv.fill(0); VZ.pk.fill(0); VZ.ph.fill(0); VZ.avOk = false;
}
const vizX = (f, x0, cw) => x0 + Math.log(f / VZ_FMIN) / Math.log(VZ_FMAX / VZ_FMIN) * cw;
const vizHz = f => (f >= 1000 ? (f / 1000).toFixed(f >= 10000 || f % 1000 === 0 ? 0 : 1) + ' k' : String(Math.round(f)));

function drawViz(now) {
  const cv = $('#viz'), o = S.viz;
  const dpr = MOTION === 'eco' ? 1 : Math.min(devicePixelRatio || 1, o.quality === 'alta' ? 2 : o.quality === 'media' ? 1.25 : 1);
  const w = Math.round(VZ.cw * dpr), h = Math.round(VZ.ch * dpr);
  if (!w || !h) return;
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = VZ.g || (VZ.g = cv.getContext('2d', { alpha: false, desynchronized: true }));
  const dt = VZ.last ? clamp((now - VZ.last) / 1000, 0.001, 0.1) : 0.016;
  VZ.last = now;
  g.globalAlpha = 1;
  g.fillStyle = '#06070a'; g.fillRect(0, 0, w, h);
  if (VZ.pu > 0.03 && o.mode !== 'fiel' && MOTION === 'full') { g.fillStyle = `rgba(255,255,255,${(0.05 * (o.punch == null ? 60 : o.punch) / 100 * VZ.pu).toFixed(4)})`; g.fillRect(0, 0, w, h); }   // el bombo enciende un poco el fondo

  const sr = Engine.spectrumDb(VZ.fb) || 44100;
  const style = o.style, curve = style === 2, mirror = style === 1, led = style === 3;
  const N = Math.min(VZ_MAX, o.bars || clamp(Math.floor(VZ.cw / (curve ? 8 : led ? 10 : 7)), 48, 200));
  if (VZ.mapKey !== N + ':' + sr) { VZ.mapKey = N + ':' + sr; vizMap(N, sr); }

  /* 1 · nivel de cada banda, en dB por tercio de octava */
  const live = !Engine.paused, vivo = o.mode !== 'fiel', fb = VZ.fb, pw = VZ.pw, tg = VZ.tg, lv = VZ.lv, pk = VZ.pk, ph = VZ.ph, db = VZ.db;
  const range = vivo ? VZ_R : o.range;
  if (live) for (let k = 0; k < 2048; k++) pw[k] = fb[k] > -160 ? Math.exp(fb[k] * 0.2302585) : 0;      // 10^(dB/10)
  let gmax = -200;
  for (let i = 0; i < N; i++) {
    let d = -200;
    if (live) {
      const a = VZ.lo[i], b = VZ.hi[i];
      let P;
      if (b - a < 1) {                                // banda más estrecha que un punto del análisis: se interpola
        const c = (a + b) / 2, i0 = Math.floor(c), f = c - i0;
        P = (pw[i0] * (1 - f) + pw[i0 + 1] * f) * (b - a);
      } else {
        const k0 = Math.floor(a), k1 = Math.floor(b);
        P = pw[k0] * (k0 + 1 - a) + pw[k1] * (b - k1);
        for (let k = k0 + 1; k < k1; k++) P += pw[k];
      }
      if (P > 1e-16) d = 4.3429448 * Math.log(P) + VZ.norm[i] + (vivo ? VZ.tilt[i] : 0);
    }
    db[i] = d;
    if (d > gmax) gmax = d;
  }
  if (!vivo) {
    const floor = VZ_TOP - o.gain - range;
    for (let i = 0; i < N; i++) tg[i] = clamp((db[i] - floor) / range, 0, 1);
  } else if (!live || gmax < -110) {
    tg.fill(0); VZ.pu = 0;
  } else {
    /* ganancia automática: el máximo reciente manda; sube enseguida y baja despacio */
    const want = Math.max(gmax, -72);
    VZ.ag = VZ.ag == null ? want : VZ.ag + (want - VZ.ag) * (1 - Math.exp(-dt / (want > VZ.ag ? 0.2 : 5)));
    const fl = VZ.ag + 6 - o.gain - range, K = (o.contrast == null ? 60 : o.contrast) / 60;
    const Wn = Math.max(2, Math.round(N * 0.07)), cs = VZ.cs, av = VZ.av, ka = 1 - Math.exp(-dt / 0.9);
    const P = (o.punch == null ? 60 : o.punch) / 100;
    /* golpe: cuando los graves (40–160 Hz) saltan por encima de su media reciente, todo el dibujo da un empujón */
    let bs = 0, bn = 0;
    for (let i = 0; i < N; i++) { const f = VZ_FMIN * (VZ_FMAX / VZ_FMIN) ** ((i + 0.5) / N); if (f >= 40 && f <= 160) { bs += Math.max(db[i], fl - 6); bn++; } }
    bs = bn ? bs / bn : fl;
    if (VZ.bs == null) VZ.bs = bs;
    VZ.pu = Math.max(clamp((bs - VZ.bs) / 7, 0, 1), VZ.pu * Math.exp(-dt / 0.13));
    VZ.bs += (bs - VZ.bs) * (1 - Math.exp(-dt / 0.5));
    /* ondulación: el golpe no llega a todas las barras a la vez, sino que las recorre de graves a agudos */
    const Wv = (o.wave == null ? 60 : o.wave) / 100, hN = 96;
    VZ.hn = (VZ.hn + 1) % hN; VZ.ht[VZ.hn] = now; VZ.hv[VZ.hn] = VZ.pu;
    const pulseAt = i => {
      if (!Wv) return VZ.pu;
      const want = now - Wv * 480 * (i / N);                  // hasta medio segundo de retraso en la barra más aguda
      for (let k = 0, j = VZ.hn; k < hN; k++, j = (j + hN - 1) % hN) if (VZ.ht[j] <= want) return VZ.ht[j] > want - 250 ? VZ.hv[j] : 0;
      return 0;
    };
    cs[0] = 0;
    for (let i = 0; i < N; i++) cs[i + 1] = cs[i] + Math.max(db[i], fl - 6);
    for (let i = 0; i < N; i++) {
      const d = Math.max(db[i], fl - 6), a = Math.max(0, i - Wn), b = Math.min(N, i + Wn + 1);
      if (!VZ.avOk) av[i] = d;
      const e = clamp((d - fl) / range, 0, 1);                          // nivel frente al máximo reciente
      const c = clamp((d - (cs[b] - cs[a]) / (b - a)) / 9, -1, 1);        // cuánto sobresale de sus vecinas
      const f = clamp((d - av[i]) / 6, -1, 1.5);                         // cuánto sobresale de su propia media (golpes)
      av[i] += (d - av[i]) * ka;
      // lo sostenido se queda más abajo y lo que golpea sube mucho más: eso es lo que da pegada
      const hit = (1 - 0.35 * P) * (1 + P * (f >= 0 ? 1.45 : 0.9) * (1 - 0.45 * Wv) * f) * (1 + (0.3 + 0.5 * Wv) * P * pulseAt(i) * (1 - 0.5 * i / N));
      tg[i] = clamp(Math.pow(e, 1 + 0.7 * K) * (1 + 0.6 * K * c) * hit, 0, 1);
    }
    VZ.avOk = true;
    if (Wv && !led) {                                       // perfil ondulado: las barras vecinas se acompañan
      const tmp = VZ.tmp;
      for (let pass = Math.max(1, Math.round(Wv * N / 40)); pass > 0; pass--) {
        for (let i = 0; i < N; i++) tmp[i] = (tg[Math.max(0, i - 1)] + 2 * tg[i] + tg[Math.min(N - 1, i + 1)]) / 4;
        tg.set(tmp.subarray(0, N));
      }
    }
  }
  /* 2 · movimiento: sube rápido, cae a ritmo constante; el tope aguanta y luego cae */
  const wv = vivo ? (o.wave == null ? 60 : o.wave) / 100 : 0;          // con ondulación, subida y caída más calmadas: menos temblor
  const kr = 1 - Math.exp(-dt * 1000 / (o.rise * (1 + 3 * wv))), drop = (20 / range) * (dt * 1000 / o.fall), pdrop = (22 / range) * dt;
  const kf = vivo ? 1 - Math.exp(-dt * 1000 / (o.fall * (0.45 + 0.9 * wv))) : 0;      // en Viva la caída arranca rápida y se frena: el golpe se recorta mejor
  const soft = o.blend || curve;
  for (let i = 0; i < N; i++) {
    const v = soft ? (tg[Math.max(0, i - 1)] + 2 * tg[i] + tg[Math.min(N - 1, i + 1)]) / 4 : tg[i];
    const p = lv[i];
    lv[i] = v > p ? p + (v - p) * kr : Math.max(v, p - Math.max(drop, (p - v) * kf));
    if (lv[i] >= pk[i]) { pk[i] = lv[i]; ph[i] = 0.55; }
    else if (ph[i] > 0) ph[i] -= dt;
    else pk[i] = Math.max(lv[i], pk[i] - pdrop);
  }

  /* 3 · zona de dibujo */
  const dbGrid = o.grid && !vivo;
  const L = (dbGrid ? 46 : 22) * dpr, R = 22 * dpr, T = (mirror ? 40 : 52) * dpr, B = ((o.info ? 62 : 14) + (o.grid ? 24 : 0)) * dpr;
  const x0 = L, cw = w - L - R, full = h - T - B;
  const rh = o.reflect && !mirror ? full * 0.15 : 0;    // hueco para el reflejo, bajo la línea de base
  const y1 = h - B - rh, chh = y1 - T, mid = T + chh / 2, amp = mirror ? chh / 2 : chh;
  const bw = cw / N, bar = Math.max(1, Math.round(bw * (led ? 0.76 : 0.7))), off = (bw - bar) / 2;

  if (o.grid) {
    g.font = `${10.5 * dpr}px Segoe UI`; g.textBaseline = 'middle';
    if (dbGrid) for (let d = 0; d <= range; d += 12) {              // líneas de nivel cada 12 dB
      const ys = mirror ? [mid - (1 - d / range) * amp, mid + (1 - d / range) * amp] : [y1 - (1 - d / range) * amp];
      g.fillStyle = d ? 'rgba(255,255,255,.055)' : 'rgba(255,255,255,.1)';
      for (const y of ys) g.fillRect(x0, Math.round(y), cw, 1);
      g.fillStyle = 'rgba(255,255,255,.34)'; g.textAlign = 'right';
      g.fillText(d ? '−' + d : '0 dB', x0 - 8 * dpr, ys[0]);
    }
    g.textAlign = 'center'; g.textBaseline = 'alphabetic';
    for (const f of VZ_TICKS) {
      const x = Math.round(vizX(f, x0, cw));
      g.fillStyle = 'rgba(255,255,255,.055)'; g.fillRect(x, T, 1, chh);
      g.fillStyle = 'rgba(255,255,255,.34)'; g.fillText(vizHz(f), x, h - B + 17 * dpr);
    }
    g.fillStyle = 'rgba(255,255,255,.2)'; g.textAlign = 'right'; g.fillText('Hz', w - R, h - B + 17 * dpr);
  }

  const gk = `${w}x${h}:${style}:${o.color}:${o.grid}:${o.info}:${o.reflect}:${o.mode}`;
  if (VZ.gradKey !== gk) {                              // el color se calcula una vez, no en cada fotograma
    VZ.gradKey = gk;
    let gr;
    if (o.color === 'nivel') {                          // verde abajo, ámbar y rojo cerca del tope, como un medidor
      gr = g.createLinearGradient(0, mirror ? T : y1, 0, mirror ? y1 : T);
      const st = mirror ? [[0, '#ff4d3d'], [0.11, '#ffc233'], [0.24, '#9bdc4b'], [0.5, '#1fd27a'], [0.76, '#9bdc4b'], [0.89, '#ffc233'], [1, '#ff4d3d']]
        : [[0, '#1fd27a'], [0.52, '#9bdc4b'], [0.78, '#ffc233'], [1, '#ff4d3d']];
      st.forEach(([p, c]) => gr.addColorStop(p, c));
    } else if (o.color === 'mono') {
      gr = g.createLinearGradient(0, mirror ? T : y1, 0, mirror ? y1 : T);
      (mirror ? [[0, '#fff'], [0.5, '#8d96a6'], [1, '#fff']] : [[0, '#8d96a6'], [1, '#fff']]).forEach(([p, c]) => gr.addColorStop(p, c));
    } else {
      gr = g.createLinearGradient(x0, 0, x0 + cw, 0);
      if (o.color === 'arco') for (let i = 0; i <= 10; i++) gr.addColorStop(i / 10, `hsl(${Math.round(i * 30)} 88% 60%)`);
      else { gr.addColorStop(0, typeof ACCENT === 'string' ? ACCENT : '#ff6a3d'); gr.addColorStop(1, '#48c7ee'); }
    }
    VZ.grad = gr;
  }

  if (curve) {
    const tp = i => { const e = Math.min(i, N - 1 - i); return e < 4 ? [0.22, 0.5, 0.78, 0.94][e] : 1; };   // los extremos bajan suaves hasta la base
    const path = (arr, sign, k, base) => {
      g.beginPath(); g.moveTo(x0, base);
      let px = x0, py = base;
      for (let i = 0; i < N; i++) {
        const x = x0 + (i + 0.5) * bw, y = base - sign * arr[i] * tp(i) * amp * k;
        g.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
        px = x; py = y;
      }
      g.quadraticCurveTo(px, py, x0 + cw, base);
    };
    path(lv, 1, 1, y1);
    g.fillStyle = VZ.grad; g.globalAlpha = 0.3; g.fill();
    g.globalAlpha = 1; g.strokeStyle = VZ.grad; g.lineWidth = 2 * dpr; g.lineJoin = 'round'; g.stroke();
    if (o.peaks) { path(pk, 1, 1, y1); g.globalAlpha = 0.4; g.lineWidth = dpr; g.stroke(); g.globalAlpha = 1; }
    if (rh) { path(lv, -1, rh / amp, y1 + 2 * dpr); g.fillStyle = VZ.grad; g.globalAlpha = 0.13; g.fill(); g.globalAlpha = 1; }
  } else {
    const seg = led ? Math.max(4 * dpr, Math.round(chh / 44)) : 0, th = Math.max(dpr, Math.round(1.5 * dpr));
    const rr = !led && bar >= 3 && g.roundRect ? Math.min(bar / 2, 4 * dpr) : 0;      // remate redondeado
    if (led) {                                          // segmentos apagados, al fondo
      g.fillStyle = 'rgba(255,255,255,.05)'; g.beginPath();
      for (let i = 0; i < N; i++) g.rect(Math.round(x0 + i * bw + off), T, bar, chh);
      g.fill();
    }
    g.fillStyle = VZ.grad; g.beginPath();
    for (let i = 0; i < N; i++) {
      const x = Math.round(x0 + i * bw + off);
      let hh = lv[i] * amp;
      if (led) hh = Math.ceil(hh / seg - 0.15) * seg; else if (hh < 1) hh = lv[i] > 0 ? 1 : 0;
      if (hh <= 0) continue;
      if (mirror) { if (rr && hh > rr) g.roundRect(x, mid - hh, bar, hh * 2, rr); else g.rect(x, mid - hh, bar, hh * 2); }
      else if (rr && hh > rr) g.roundRect(x, y1 - hh, bar, hh, [rr, rr, 0, 0]);
      else g.rect(x, y1 - hh, bar, hh);
    }
    g.fill();
    if (rh) {                                           // reflejo tenue bajo la línea de base
      g.globalAlpha = 0.14; g.beginPath();
      for (let i = 0; i < N; i++) if (lv[i] > 0) g.rect(Math.round(x0 + i * bw + off), y1 + 2 * dpr, bar, lv[i] * rh);
      g.fill(); g.globalAlpha = 1;
    }
    if (o.peaks) {
      g.fillStyle = o.color === 'mono' ? '#fff' : 'rgba(255,255,255,.85)'; g.beginPath();
      for (let i = 0; i < N; i++) {
        if (pk[i] <= 0.004) continue;
        const x = Math.round(x0 + i * bw + off);
        let ph2 = pk[i] * amp;
        if (led) ph2 = Math.ceil(ph2 / seg - 0.15) * seg;
        if (mirror) { g.rect(x, mid - ph2 - th - dpr, bar, th); g.rect(x, mid + ph2 + dpr, bar, th); }
        else g.rect(x, y1 - ph2 - (led ? 0 : th + dpr), bar, led ? seg : th);
      }
      g.fill();
    }
    if (led) {                                          // cortes entre segmentos
      g.fillStyle = '#06070a';
      const gap = Math.max(1, Math.round(1.5 * dpr));
      for (let y = y1 - seg; y > T - seg; y -= seg) g.fillRect(x0, Math.round(y), cw, gap);
    }
  }

  /* 4 · textos */
  g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  const t = Engine.cur;
  if (t && o.info) {
    g.fillStyle = 'rgba(255,255,255,.88)'; g.font = `600 ${15.5 * dpr}px Segoe UI`;
    g.fillText(t.title, w / 2, h - 34 * dpr, w * 0.8);
    g.fillStyle = 'rgba(255,255,255,.45)'; g.font = `${12.5 * dpr}px Segoe UI`;
    g.fillText(t.artist || '', w / 2, h - 15 * dpr, w * 0.8);
    g.fillStyle = 'rgba(255,255,255,.14)'; g.fillRect(0, h - 3 * dpr, w, 3 * dpr);
    g.fillStyle = '#fff'; g.fillRect(0, h - 3 * dpr, w * clamp(Engine.time / (Engine.duration || 1), 0, 1), 3 * dpr);
  }
  const age = now - VZ.t0;
  if (age < 5000) {
    g.fillStyle = `rgba(255,255,255,${0.55 * Math.min(1, (5000 - age) / 1000)})`; g.font = `${12 * dpr}px Segoe UI`;
    g.fillText(`${VZ_NAMES[style]} · doble clic: pantalla completa · Esc: salir · el estilo se cambia en Ajustes → Visualizador`, w / 2, 26 * dpr, w * 0.9);
  }
}

function initViz() {
  const cv = $('#viz');
  new ResizeObserver(() => { VZ.cw = cv.clientWidth; VZ.ch = cv.clientHeight; }).observe(cv);
  cv.addEventListener('dblclick', () => { if (document.fullscreenElement) document.exitFullscreen(); else $('#main').requestFullscreen().catch(() => {}); });
  addEventListener('pagehide', () => { if (VZ.pausedAn) navigator.sendBeacon('/api/analysis', JSON.stringify({ paused: false })); });
}
