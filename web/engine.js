/* Motor de audio de Cabina.
   Dos platos simétricos (A = 0, B = 1) con EQ de tres bandas, fader y crossfader.
   - Sync: el plato que no manda iguala su tempo al que manda (sin cambiar el tono) y un
     bucle de enganche de fase lo mantiene sobre el beat, así dos pistas pueden sonar encima.
   - Graves automáticos: si suenan los dos, solo conserva bajos el que domina el crossfader.
   - Las transiciones automáticas mueven esos mismos controles. */
const Engine = (() => {
  const CONF_SYNC = 4;        // estabilidad de tempo mínima para que el Auto DJ sincronice
  const AUTO_STRETCH = 0.08;  // cambio de tempo máximo en transiciones automáticas
  const MAX_STRETCH = 0.12;   // y en sync manual
  const BASS_CUT = -26;       // dB

  let keylock = true;
  let ctx = null, master = null, decks = [], act = 0;
  let nxt = null, plan = null, mixing = null, glide = null, lastPlan = 0, lastBass = 0, bassHold = null, bassHoldXf = 0;
  let gapless = true, autoDJ = false, fadeSec = 0, volume = 0.9, muted = false, normalize = true;
  let autoSync = true, autoBass = true, xf = 0, curve = 'wide', bassSide = 0, mixBeats = 64, bassEnd = true, analyser = null;
  let limiter = null, eqIn = null, eqOut = null, eqNodes = [], eqConf = { on: false, preamp: 0, bands: [] }, smoothing = 0.7;
  let respNodes = [], respMag = null, respPh = null, tbuf = null;
  let recDest = null, recorder = null, recChunks = [], recT0 = 0, recLim = null, recNode = null, recPcm = null, sinkId = '';
  const handlers = {};
  const emit = (ev, arg) => (handlers[ev] || []).forEach(f => f(arg));
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const frac = x => x - Math.floor(x);
  const snap = (t, first, period) => first + Math.round((t - first) / period) * period;
  const foldRatio = r => { while (r > 1.42) r /= 2; while (r < 0.71) r *= 2; return r; };
  const analyzed = t => t && t.status === 1;
  const playing = d => d.track && !d.el.paused && !d.el.ended;

  function init() {
    if (ctx) return;
    ctx = new AudioContext({ latencyHint: 'playback' });
    limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2; limiter.knee.value = 0; limiter.ratio.value = 20;
    limiter.attack.value = 0.003; limiter.release.value = 0.15;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(limiter).connect(ctx.destination);
    if (sinkId && ctx.setSinkId) ctx.setSinkId(sinkId).catch(() => { sinkId = ''; emit('sinkfail'); });
    analyser = ctx.createAnalyser();                  // para el visualizador de espectro
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = smoothing;
    const bus = ctx.createGain();                     // suma de los platos antes del volumen general
    eqIn = ctx.createGain();                          // ecualizador general: bus → previo → bandas → salida
    eqOut = ctx.createGain();
    bus.connect(eqIn);
    eqOut.connect(master);
    eqOut.connect(analyser);                          // el espectro ve lo ecualizado, pero no depende del volumen
    buildEq();
    decks = [0, 1].map(i => {
      const el = new Audio();
      el.preload = 'auto';
      el.preservesPitch = keylock;
      const mk = (type, f) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; return n; };
      const d = { i, el, low: mk('lowshelf', 200), mid: mk('peaking', 1000), high: mk('highshelf', 4000),
        norm: ctx.createGain(), fader: ctx.createGain(), xfg: ctx.createGain(),
        filt: mk('peaking', 1000), pre: ctx.createGain(), echoSend: ctx.createGain(), delay: ctx.createDelay(2), damp: mk('lowpass', 3500),
        fb: ctx.createGain(), revSend: ctx.createGain(), fx: { filter: 0, echo: 0, reverb: 0, pitch: 0 }, cue: false, lat: 0,
        track: null, sync: false, base: 1, eq: { low: 0, mid: 0, high: 0 }, vol: 1, autoLow: 0, err: 0, lastPll: 0 };
      d.mid.Q.value = 0.7;
      d.src = ctx.createMediaElementSource(el);
      // fuente → (cambio de tono, si está puesto) → EQ → filtro → nivel → fader → crossfader
      d.src.connect(d.pre).connect(d.low).connect(d.mid).connect(d.high).connect(d.filt)
        .connect(d.norm).connect(d.fader).connect(d.xfg).connect(bus);
      // eco y reverb: envíos tomados después del fader, para que la cola siga sonando al bajarlo
      d.echoSend.gain.value = 0; d.fb.gain.value = 0.4; d.revSend.gain.value = 0;
      d.fader.connect(d.echoSend).connect(d.delay).connect(d.damp).connect(d.xfg);
      d.damp.connect(d.fb).connect(d.delay);
      d.fader.connect(d.revSend);
      el.addEventListener('ended', () => onEnded(d));
      el.addEventListener('error', () => { if (d.track && el.src) emit('error', d); });
      return d;
    });
    applyXf();
    setInterval(tick, 25);
  }

  /* ---------------------------------------------------------------- ecualizador general */
  function buildEq() {
    if (!ctx) return;
    const bands = eqConf.on ? eqConf.bands : [];
    const fresh = !(bands.length === eqNodes.length && bands.every((b, i) => eqNodes[i].type === b.type)) || !eqNodes.length;
    if (fresh) {
      eqIn.disconnect();
      eqNodes.forEach(n => n.disconnect());
      eqNodes = bands.map(b => { const n = ctx.createBiquadFilter(); n.type = b.type; return n; });
      let p = eqIn;
      eqNodes.forEach(n => { p.connect(n); p = n; });
      p.connect(eqOut);
    }
    const now = ctx.currentTime;
    bands.forEach((b, i) => {
      const n = eqNodes[i], set = (prm, v) => { if (fresh) prm.value = v; else prm.setTargetAtTime(v, now, 0.02); };
      set(n.frequency, b.f); set(n.gain, b.g || 0); set(n.Q, b.q || 1);
    });
    eqIn.gain.setTargetAtTime(eqConf.on ? 10 ** ((eqConf.preamp || 0) / 20) : 1, now, 0.02);
  }
  /* Curva de respuesta (dB) de un conjunto de bandas en las frecuencias dadas. */
  function eqResponse(bands, freqs) {
    init();
    const out = new Float32Array(freqs.length);
    if (!respMag || respMag.length !== freqs.length) { respMag = new Float32Array(freqs.length); respPh = new Float32Array(freqs.length); }
    while (respNodes.length < bands.length) respNodes.push(ctx.createBiquadFilter());
    bands.forEach((b, i) => {
      const n = respNodes[i];
      n.type = b.type; n.frequency.value = b.f; n.gain.value = b.g || 0; n.Q.value = b.q || 1;
      n.getFrequencyResponse(freqs, respMag, respPh);
      for (let k = 0; k < out.length; k++) out[k] += 20 * Math.log10(Math.max(1e-6, respMag[k]));
    });
    return out;
  }

  /* ---------------------------------------------------------------- controles básicos */
  function applyXf() {
    if (!ctx) return;
    const g = curve === 'wide'
      ? [xf <= 0.5 ? 1 : Math.cos((xf - 0.5) * Math.PI), xf >= 0.5 ? 1 : Math.sin(xf * Math.PI)]   // centro: los dos al 100 %
      : [Math.cos(xf * Math.PI / 2), Math.sin(xf * Math.PI / 2)];                                    // potencia constante
    decks[0].xfg.gain.value = g[0];
    decks[1].xfg.gain.value = g[1];
  }
  function applyLow(d) { d.low.gain.setTargetAtTime(d.eq.low + d.autoLow, ctx.currentTime, 0.08); }
  function applyNorm(d) {
    const t = d.track;
    d.norm.gain.value = normalize && t && t.loud ? clamp(10 ** ((-14 - t.loud) / 20), 0.35, 1.6) : (normalize ? 0.7 : 1);
  }
  function load(d, track) {
    if (!d.track || d.track.id !== track.id) { d.el.src = '/audio/' + track.id; d.loop = null; if (d.fx.pitch) setPitch(d.i, 0); }   // el cambio de tono es de cada canción
    d.track = track;
    applyNorm(d);
  }
  function seekEl(el, t) {
    if (el.readyState >= 1) el.currentTime = t;
    else el.addEventListener('loadedmetadata', () => { el.currentTime = t; }, { once: true });
  }
  const trackEnd = d => (analyzed(d.track) ? d.track.end : (d.el.duration || d.track.dur || 0));

  /* ---------------------------------------------------------------- sync */
  function ratioFor(M, S) { return foldRatio(M.track.bpm / S.track.bpm); }
  function canSync(M, S) {
    return analyzed(M.track) && analyzed(S.track) && Math.abs(ratioFor(M, S) - 1) <= MAX_STRETCH;
  }
  /* Coloca al plato S en la misma fase de beat que M y le iguala el tempo. */
  function engage(S) {
    const M = decks[1 - S.i];
    if (!canSync(M, S)) { S.sync = false; return false; }
    const r = ratioFor(M, S), pa = 60 / M.track.bpm, pb = pa * r;
    S.base = M.el.playbackRate * r;
    S.el.playbackRate = S.base;
    S.err = 0;
    S.sync = true;
    if (playing(M)) {
      const pos = snap(S.el.currentTime, S.track.fb, pb) + frac((heard(M) - M.track.fb) / pa) * pb + (S.lat || 0) * S.base;
      seekEl(S.el, Math.max(0, pos));
    }
    return true;
  }
  function pll() {
    const M = decks[act], S = decks[1 - act];
    if (S.nudge || !S.sync || !playing(S) || !playing(M) || !canSync(M, S)) return;
    const now = performance.now();
    if (now - S.lastPll < 150 || S.el.seeking || S.el.readyState < 3) return;
    S.lastPll = now;
    const r = ratioFor(M, S), pa = 60 / M.track.bpm, pb = pa * r;
    S.base = M.el.playbackRate * r;
    let e = frac((heard(S) - S.track.fb) / pb) - frac((heard(M) - M.track.fb) / pa);
    e -= Math.round(e);
    S.err = 0.6 * S.err + 0.4 * e;
    const rate = S.base * (1 + clamp(-S.err * pa / 1.2, -0.03, 0.03));
    if (Math.abs(rate - S.el.playbackRate) > 0.0015) S.el.playbackRate = rate;
  }
  function bass() {
    const now = performance.now();
    if (now - lastBass < 80) return;
    lastBass = now;
    const both = playing(decks[0]) && playing(decks[1]);
    const on = both && (mixing ? mixing.p.sync : autoBass) && decks[0].xfg.gain.value > 0.12 && decks[1].xfg.gain.value > 0.12;
    // Por defecto la pista que suena conserva sus graves hasta el final de la mezcla (las intros no suelen
    // traer bombo ni bajo); los de la entrante llegan en el último tramo.
    if (!on || (!mixing && Math.abs(xf - bassHoldXf) > 0.25)) bassHold = null;   // la elección a mano vale mientras suenen los dos y no se mueva el crossfader
    if (bassHold != null) bassSide = bassHold;
    else if (mixing && mixing.p.sync) bassSide = (mixing.x || 0) < (bassEnd ? 0.92 : (mixing.p.swap || 0.5)) ? mixing.from : mixing.to;
    else if (on) { if (xf < 0.47) bassSide = 0; else if (xf > 0.53) bassSide = 1; else bassSide = act; }
    decks.forEach(d => {
      const v = on && d.i !== bassSide ? BASS_CUT : 0;
      if (v !== d.autoLow) { d.autoLow = v; applyLow(d); }
    });
  }

  /* ---------------------------------------------------------------- reproducción normal */
  function setMaster(i) {
    if (act === i) return;
    act = i;
    decks[i].sync = false;
    if (!playing(decks[1 - i])) bassSide = i;
    emit('track', decks[i].track);
  }
  function play(track, pos = 0) {
    init();
    ctx.resume();
    cancelMix(false);
    glide = null;
    const d = decks[act], o = decks[1 - act];
    o.el.pause();
    o.sync = false;
    load(d, track);
    d.sync = false;
    d.el.playbackRate = d.base = 1;
    xf = act; curve = 'wide'; bassSide = act; applyXf();
    seekEl(d.el, pos);
    d.el.play().catch(() => {});
    plan = null;
    if (nxt && nxt.id === track.id) nxt = null;
    emit('track', track);
    emit('state');
  }
  function cue(track, pos = 0) {             // carga en pausa (para restaurar la sesión)
    init();
    const d = decks[act];
    load(d, track);
    xf = act; applyXf();
    seekEl(d.el, pos);
    emit('track', track);
    emit('state');
  }
  function setNext(track) {
    if (mixing) return;
    if (!ctx) { nxt = null; return; }
    const cur = decks[act].track;
    nxt = track && cur && track.id !== cur.id ? track : null;
    plan = null;
    const o = decks[1 - act];
    if (nxt && ctx && !playing(o)) { o.sync = false; load(o, nxt); }
  }

  /* Decide cómo pasar de `a` a `b` usando solo los datos del análisis. */
  function makePlan(a, b) {
    const aEnd = analyzed(a) ? a.end : a.dur;
    if (!aEnd) return null;
    if (!autoDJ) {
      if (fadeSec > 0) return { sync: false, aStart: Math.max(0, aEnd - fadeSec), fade: fadeSec, bStart: analyzed(b) ? b.start : 0 };
      // Sin huecos: dos pistas seguidas del mismo álbum se encadenan en el último instante del archivo,
      // con la siguiente ya cargada, para que un disco continuo no tenga cortes.
      if (gapless && a.album && a.album === b.album && b.trackno === a.trackno + 1) {
        const D = decks[act], real = D && D.track === a && isFinite(D.el.duration) && D.el.duration > 1 ? D.el.duration : a.dur;
        if (real > 2) return { sync: false, gapless: true, aStart: real - 0.11, fade: 0.09, bStart: 0 };
      }
      return null;
    }
    if (!analyzed(a) || !analyzed(b)) {
      return { sync: false, aStart: Math.max(0, aEnd - 6), fade: 6, bStart: analyzed(b) ? b.start : 0 };
    }
    const rate = foldRatio(a.bpm / b.bpm);
    if (a.conf < CONF_SYNC || b.conf < CONF_SYNC || Math.abs(rate - 1) > AUTO_STRETCH) {
      // Sin pulso estable o con tempos lejanos no se puede cuadrar: fundido simple, pero empezando donde la
      // música baja (fin de un tramo) si eso ocurre cerca del final.
      let from = a.end - clamp(a.end - a.outro, 5, 10);
      const d = dropNear(a, a.end - 14, a.end - 4);
      if (d != null) from = d;
      return { sync: false, aStart: from, fade: clamp(a.end - from, 4, 12), bStart: b.start };
    }
    const pa = 60 / a.bpm, pb = pa * rate;              // periodo de beat de cada pista (en su propio tiempo)
    const outroBeats = (a.end - a.outro) / pa, introBeats = (b.intro - b.start) / pb;
    // Mezcla larga: las dos pistas suenan a la vez durante `beats` beats.
    // Si las tonalidades chocan se acorta a la mitad; nunca ocupa más de un 40 % de ninguna de las dos.
    let beats = harmonic(a.key, b.key) ? mixBeats : Math.max(16, mixBeats / 2);
    const room = Math.min((a.end - Math.max(a.start, a.intro)) / pa, (b.end - b.start) / pb) * 0.4;
    beats = Math.max(16, Math.min(beats, Math.floor(room / 16) * 16));
    let aStart, why = 'outro';
    // 1 · Lo ideal: B entra justo cuando A termina su último tramo alto (un estribillo, un drop), en frase.
    const hi = lastHighEnd(a, pa);
    if (hi != null) {
      const left = Math.floor((a.end - hi) / pa / 16) * 16;
      if (left >= 16) { aStart = hi; beats = Math.min(beats, left); why = 'frase'; }
    }
    if (aStart == null) {
      if (outroBeats >= beats) aStart = a.outro;                     // outro larga: basta con ella
      else if (outroBeats >= 8) {                                    // empieza antes de la outro, en múltiplos de 16 beats (frase)
        const k = Math.ceil((beats - outroBeats) / 16);
        aStart = a.outro - k * 16 * pa;
        beats = Math.round((a.end - aStart) / pa);
      } else aStart = a.end - beats * pa;
      if (a.sect && a.sect.ph != null) aStart = snap(aStart, a.sect.ph, 16 * pa);   // al principio de una frase
    }
    aStart = Math.max(a.start, snap(aStart, a.fb, pa));
    beats = Math.max(8, Math.min(beats, Math.floor((a.end - aStart) / pa)));
    // 2 · B entra desde su principio; si su primer tramo alto (o el fin de su intro) queda más lejos que la mezcla,
    //     se recorta para que esa subida caiga justo al terminar la mezcla.
    const bHigh = firstHigh(b), bUp = bHigh != null ? bHigh : b.intro;
    let bStart = (bUp - b.start) / pb > beats ? bUp - beats * pb : b.start;
    bStart = Math.max(0, snap(bStart, b.fb, pb));
    // 3 · El cambio de graves cae donde sube B si queda dentro de la mezcla; si no, a mitad, en frase.
    const upIn = (bUp - bStart) / pb;
    const swapBeat = upIn >= 8 && upIn <= beats ? Math.round(upIn / 8) * 8 : (Math.round(beats / 32) * 16 || beats / 2);
    return { sync: true, aStart, fade: beats * pa, beats, bStart, rate, swap: clamp(swapBeat / beats, 0.25, 0.92), why };
  }
  /* Estructura por tramos (análisis): t.sect = { ph: inicio de una frase, s: [[segundo, 0 bajo · 1 medio · 2 alto], …] } */
  function lastHighEnd(t, p) {                           // dónde termina el último tramo alto, si no queda lejos del final
    const s = t.sect && t.sect.s;
    if (!s || t.sect.ph == null) return null;
    const lo = Math.max(t.start + 0.5 * (t.end - t.start), t.outro - 64 * p);
    for (let i = s.length - 2; i >= 0; i--) {
      const at = s[i + 1][0];
      if (s[i][1] === 2 && s[i + 1][1] < 2 && at >= lo && t.end - at >= 16 * p) return at;
    }
    return null;
  }
  function firstHigh(t) {                                // dónde empieza el primer tramo alto
    const s = t.sect && t.sect.s;
    if (!s || t.sect.ph == null) return null;
    for (const x of s) if (x[1] === 2 && x[0] > t.start + 1 && x[0] < t.start + 0.5 * (t.end - t.start)) return x[0];
    return null;
  }
  function dropNear(t, from, to) {                       // último punto entre from y to donde la música baja de tramo
    const s = t.sect && t.sect.s;
    if (!s) return null;
    for (let i = s.length - 1; i > 0; i--) if (s[i][1] < s[i - 1][1] && s[i][0] >= from && s[i][0] <= to) return s[i][0];
    return null;
  }
  /* Tonalidades que suenan bien juntas en la rueda Camelot. */
  function harmonic(ka, kb) {
    const x = /^([0-9]+)([AB])$/.exec(ka || ''), y = /^([0-9]+)([AB])$/.exec(kb || '');
    if (!x || !y) return false;
    const d = (+y[1] - +x[1] + 12) % 12;
    return x[2] === y[2] ? (d === 0 || d === 1 || d === 11) : d === 0;
  }

  function startMix(p, t) {
    const A = decks[act], B = decks[1 - act];
    if (playing(B) && (!B.track || B.track.id !== nxt.id)) B.el.pause();
    load(B, nxt);
    const fade = p.gapless ? p.fade : Math.max(1, Math.min(p.fade, trackEnd(A) - t));
    glide = null;
    seekEl(B.el, p.bStart);
    B.sync = false;
    B.el.playbackRate = B.base = 1;
    if (p.sync) engage(B);
    curve = p.sync ? 'wide' : 'power';
    bassSide = act;
    B.el.play().catch(() => {});
    mixing = { p, t0: t, fade, A, B, a: A.track, b: nxt, from: act, to: 1 - act };
    emit('mix', mixing);
  }
  function stepMix(t) {
    const m = mixing, x = clamp((t - m.t0) / m.fade, 0, 1);
    m.x = x;
    let y = x;
    if (m.p.sync) {
      // Tres tramos: B entra (sin graves) · las dos a tope, con el cambio de graves en `swap` · A se va apagando
      const s = m.p.swap || 0.5, inEnd = Math.min(0.22, s * 0.6), outStart = Math.max(0.72, s + (1 - s) * 0.4);
      y = x < inEnd ? 0.5 * x / inEnd : x < outStart ? 0.5 : 0.5 + 0.5 * (x - outStart) / (1 - outStart);
      const now = performance.now();
      if (now - (m.lastEq || 0) > 120) {                 // A pierde brillo poco a poco tras ceder los graves
        m.lastEq = now;
        const c0 = bassEnd ? outStart : s, cut = x > c0 ? -12 * (x - c0) / (1 - c0) : 0;
        m.A.high.gain.setTargetAtTime(m.A.eq.high + cut, ctx.currentTime, 0.15);
      }
    }
    xf = m.from + (m.to - m.from) * y;
    applyXf();
    if (x >= 1) finishMix();
  }
  function finishMix() {
    const m = mixing;
    if (!m) return;
    mixing = null;
    m.A.el.pause();
    m.A.sync = false;
    m.A.high.gain.setTargetAtTime(m.A.eq.high, ctx.currentTime, 0.05);
    xf = m.to; curve = 'wide'; bassSide = m.to; applyXf();
    act = m.to;
    m.B.sync = false;
    nxt = null; plan = null;
    const r = m.B.el.playbackRate;
    if (Math.abs(r - 1) > 0.002) glide = { from: r, t0: performance.now(), dur: 20000, last: 0 };
    emit('mix', null);
    emit('track', m.b);
  }
  /* Interrumpe una transición automática. keep: los dos platos siguen sonando (control manual). */
  function cancelMix(keep) {
    if (!mixing) return;
    const m = mixing;
    mixing = null;
    curve = 'wide';
    m.A.high.gain.setTargetAtTime(m.A.eq.high, ctx.currentTime, 0.05);
    if (!keep) { m.B.el.pause(); m.B.sync = false; xf = m.from; applyXf(); }
    emit('mix', null);
  }

  function onEnded(d) {
    if (mixing) { if (d === mixing.A) finishMix(); return; }
    const o = decks[1 - d.i];
    if (d.i !== act) { d.sync = false; emit('state'); return; }
    if (playing(o)) { xf = o.i; applyXf(); setMaster(o.i); emit('state'); return; }
    if (nxt) play(nxt, analyzed(nxt) && autoDJ ? nxt.start : 0);
    else { emit('state'); emit('ended'); }
  }

  function tick() {
    fxTick();
    const A = decks[act];
    if (!A.track) return;
    const t = A.el.currentTime;
    if (mixing) stepMix(t);
    else {
      const B = decks[1 - act];
      if (glide && !playing(B)) {                         // vuelve poco a poco al tempo original
        const now = performance.now(), x = (now - glide.t0) / glide.dur;
        if (x >= 1) { A.el.playbackRate = 1; glide = null; }
        else if (now - glide.last > 500) { glide.last = now; A.el.playbackRate = glide.from + (1 - glide.from) * x; }
      }
      if (nxt) {
        const now = performance.now();
        if (!plan || now - lastPlan > 1000) {
          lastPlan = now;
          plan = makePlan(A.track, nxt);
          if (plan && !playing(B) && B.track && B.track.id === nxt.id && B.el.readyState >= 1
            && Math.abs(B.el.currentTime - plan.bStart) > 0.3) B.el.currentTime = plan.bStart;
        }
        if (plan && playing(A) && t >= plan.aStart) startMix(plan, t);
      } else if (playing(A) && playing(B)) {              // dos platos a mano: manda el lado del crossfader
        if (xf > 0.8 && act === 0) setMaster(1); else if (xf < 0.2 && act === 1) setMaster(0);
      } else if (!playing(A) && playing(B)) setMaster(B.i);
    }
    pll();
    bass();
    loops();
  }
  /* Bucles: al llegar al final del tramo se vuelve a su principio. Con elementos de audio el salto
     no es exacto a la muestra; el enganche de fase lo corrige si el plato va sincronizado. */
  function loops() {
    for (const d of decks) {
      const l = d.loop;
      if (!l || !playing(d) || d.el.seeking) continue;
      const t = d.el.currentTime;
      if (t > l.b + 0.25 || t < l.a - 0.5) d.loop = null;    // se saltó a otra parte: el bucle se suelta
      else if (t >= l.b - 0.012) d.el.currentTime = l.a + Math.max(0, t - l.b);
    }
  }
  function beatPeriod(d) { return analyzed(d.track) ? 60 / d.track.bpm : 0.5; }
  /* Activa un bucle de `beats` beats desde la posición actual (ajustada al beat si quant) o lo suelta (null). */
  function setLoop(i, beats, quant) {
    const d = decks[i];
    if (!d || !d.track) return null;
    if (!beats) { d.loop = null; emit('state'); return null; }
    const p = beatPeriod(d);
    let a = d.loop ? d.loop.a : d.el.currentTime;
    if (!d.loop && quant && analyzed(d.track)) a = d.track.fb + Math.floor((a - d.track.fb) / p + 0.25) * p;
    a = Math.max(0, a);
    d.loop = { a, b: a + beats * p, beats };
    if (d.el.currentTime >= d.loop.b) d.el.currentTime = a;
    emit('state');
    return d.loop;
  }

  /* Mezcla inmediata con la siguiente (botón «siguiente» / «Mezclar ahora»). */
  function next(force) {
    const A = decks[act], dj = autoDJ || force;
    if (!nxt || !A.track) return false;
    if (mixing) { finishMix(); return true; }
    if (!playing(A) || (!dj && fadeSec === 0)) { play(nxt, 0); return true; }
    const t = A.el.currentTime, a = A.track, b = nxt, n = force ? 32 : 16;
    const rate = analyzed(a) && analyzed(b) ? foldRatio(a.bpm / b.bpm) : 9;
    const sync = dj && rate !== 9 && a.conf >= CONF_SYNC && b.conf >= CONF_SYNC && Math.abs(rate - 1) <= AUTO_STRETCH;
    const pb = sync ? 60 / a.bpm * rate : 0;
    const p = sync ? { sync, aStart: t, fade: n * 60 / a.bpm, beats: n, bStart: Math.max(0, snap(b.intro > b.start + n * pb ? b.intro - n * pb : b.start, b.fb, pb)), rate }
      : { sync: false, aStart: t, fade: 3, bStart: analyzed(b) ? b.start : 0 };
    plan = p;
    startMix(p, t);
    return true;
  }

  function toggle() {
    const A = decks[act];
    if (!A.track) return;
    ctx.resume();
    const other = decks[1 - act];
    if (A.el.paused) { A.el.play().catch(() => {}); if (mixing) other.el.play().catch(() => {}); }
    else { A.el.pause(); if (mixing) other.el.pause(); }
    emit('state');
  }
  function seek(t) {
    if (!decks[act] || !decks[act].track) return;
    if (mixing) finishMix();
    decks[act].el.currentTime = clamp(t, 0, (decks[act].el.duration || 1e9) - 0.2);
  }

  /* ---------------------------------------------------------------- platos a mano (modo Cabina) */
  function loadDeck(i, track) {
    init();
    const d = decks[i];
    if (mixing) cancelMix(true);
    d.el.pause();
    d.sync = false;
    d.el.playbackRate = d.base = 1;
    load(d, track);
    seekEl(d.el, analyzed(track) ? track.start : 0);
    if (nxt && i !== act) { nxt = null; plan = null; }
    if (!playing(decks[1 - i])) { act = i; emit('track', track); }     // nada más suena: este plato manda
    emit('state');
  }
  function toggleDeck(i) {
    init();
    ctx.resume();
    const d = decks[i], o = decks[1 - i];
    if (!d.track) return;
    if (mixing) cancelMix(true);
    if (playing(d)) { d.el.pause(); if (i === act && playing(o)) setMaster(o.i); }
    else {
      if (d.el.ended) d.el.currentTime = 0;
      if (playing(o)) { if (autoSync || d.sync) engage(d); }       // entra encima de lo que suena, ya sincronizado
      else { d.sync = false; bassSide = i; setMaster(i); if (Math.abs(xf - i) > 0.5) { xf = i; applyXf(); } }
      d.el.play().catch(() => {});
    }
    emit('state');
  }
  function cueDeck(i) {
    const d = decks[i];
    if (!d.track) return;
    d.el.pause();
    seekEl(d.el, analyzed(d.track) ? d.track.start : 0);
    emit('state');
  }
  function seekDeck(i, t) {
    const d = decks[i];
    if (!d.track) return;
    if (mixing) cancelMix(true);
    d.el.currentTime = clamp(t, 0, (d.el.duration || 1e9) - 0.2);
    if (d.sync && i !== act && playing(decks[act])) engage(d);
  }
  function jumpDeck(i, beats) {
    const d = decks[i];
    if (!d.track) return;
    const p = analyzed(d.track) ? 60 / d.track.bpm : 0.5;
    seekDeck(i, d.el.currentTime + beats * p);
  }
  function setSync(i, on) {
    const d = decks[i], o = decks[1 - i];
    if (!d.track) return false;
    if (!on) { d.sync = false; emit('state'); return true; }
    if (i === act && playing(o) && playing(d)) { emit('state'); return false; }   // el que manda no sigue a nadie
    if (i === act) { setMaster(o.i); }
    const ok = engage(d);
    emit('state');
    return ok;
  }
  function resetTempo(i) {
    const d = decks[i];
    d.sync = false;
    d.el.playbackRate = d.base = 1;
    if (i === act) glide = null;
    emit('state');
  }
  /* Fader de tempo a mano: rate 1 = velocidad original. Suelta el sync de ese plato. */
  function setTempo(i, rate) {
    init();
    const d = decks[i];
    d.sync = false;
    d.base = clamp(rate, 0.5, 1.5);
    d.el.playbackRate = d.base * (1 + (d.nudge || 0));
    if (i === act) glide = null;
    emit('state');
  }
  /* Empujón: mientras se mantiene, el plato va un poco más rápido o más lento. */
  function nudge(i, k) {
    if (!decks.length) return;
    const d = decks[i];
    d.nudge = k;
    d.el.playbackRate = (d.base || 1) * (1 + k);
  }
  /* ---------------------------------------------------------------- efectos por plato */
  const heard = d => d.el.currentTime - (d.lat || 0) * d.el.playbackRate;   // con el cambio de tono puesto, lo que se oye va un pelo por detrás
  /* Un solo mando: a la izquierda quita agudos (paso bajo), a la derecha quita graves (paso alto), en el centro no hace nada. */
  function applyFilter(d) {
    const v = d.fx.filter, f = d.filt, t = ctx.currentTime, type = v < -0.04 ? 'lowpass' : v > 0.04 ? 'highpass' : 'peaking';
    const x = (Math.abs(v) - 0.04) / 0.96, hz = type === 'lowpass' ? 18000 * Math.pow(150 / 18000, x) : type === 'highpass' ? 25 * Math.pow(7000 / 25, x) : 1000;
    if (f.type !== type) { f.frequency.cancelScheduledValues(t); f.frequency.value = hz; f.type = type; f.Q.value = type === 'peaking' ? 0.7 : 1.1; f.gain.value = 0; }
    else f.frequency.setTargetAtTime(hz, t, 0.02);
  }
  let impulse = null;
  function reverbOf(d) {
    if (d.conv) return;
    if (!impulse) {                                     // sala sintética: ruido que se apaga en unos dos segundos
      const n = Math.round(ctx.sampleRate * 2.4);
      impulse = ctx.createBuffer(2, n, ctx.sampleRate);
      for (let c = 0; c < 2; c++) { const a = impulse.getChannelData(c); for (let k = 0; k < n; k++) a[k] = (Math.random() * 2 - 1) * Math.pow(1 - k / n, 3); }
    }
    d.conv = ctx.createConvolver();
    d.conv.buffer = impulse;
    d.revSend.connect(d.conv).connect(d.xfg);
  }
  const echoTime = d => clamp(analyzed(d.track) ? 30 / d.track.bpm / (d.el.playbackRate || 1) : 0.33, 0.08, 1.8);   // medio beat
  function setFx(i, k, v) {
    init();
    const d = decks[i], t = ctx.currentTime;
    if (k === 'filter') { d.fx.filter = clamp(v, -1, 1); applyFilter(d); }
    else if (k === 'echo') {
      v = clamp(v, 0, 1);
      if (v > 0 && !d.fx.echo) d.delay.delayTime.value = echoTime(d);
      d.fx.echo = v;
      d.echoSend.gain.setTargetAtTime(v * 0.8, t, 0.02);
      d.fb.gain.setTargetAtTime(0.3 + 0.35 * v, t, 0.05);
    } else if (k === 'reverb') {
      v = clamp(v, 0, 1);
      if (v > 0) reverbOf(d);
      d.fx.reverb = v;
      d.revSend.gain.setTargetAtTime(v * 0.7, t, 0.03);
    }
  }
  let lastFx = 0;
  function fxTick() {                                    // el eco sigue al tempo del plato
    const now = performance.now();
    if (now - lastFx < 300) return;
    lastFx = now;
    decks.forEach(d => {
      if (!d.fx.echo) return;
      const want = echoTime(d), cur = d.delay.delayTime.value;
      if (Math.abs(want - cur) / want > 0.01) d.delay.delayTime.setTargetAtTime(want, ctx.currentTime, 0.08);
    });
  }
  /* Cambio de tono en semitonos, sin tocar el tempo. Devuelve una promesa: false si no se pudo activar. */
  let pitchReady = null;
  function setPitch(i, semis) {
    init();
    const d = decks[i];
    semis = clamp(Math.round(semis), -6, 6);
    d.fx.pitch = semis;
    if (!semis) {
      if (d.pitchOn) { d.src.disconnect(); d.src.connect(d.pre); d.pitchNode.disconnect(); d.pitchOn = false; }
      d.lat = 0;
      return Promise.resolve(true);
    }
    pitchReady = pitchReady || ctx.audioWorklet.addModule('pitch-worklet.js');
    return pitchReady.then(() => {
      if (d.fx.pitch !== semis) return true;
      if (!d.pitchNode) d.pitchNode = new AudioWorkletNode(ctx, 'cabina-pitch', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [2], channelCount: 2, channelCountMode: 'explicit' });
      d.pitchNode.parameters.get('ratio').setValueAtTime(Math.pow(2, semis / 12), ctx.currentTime);
      if (!d.pitchOn) { d.src.disconnect(); d.src.connect(d.pitchNode); d.pitchNode.connect(d.pre); d.pitchOn = true; }
      d.lat = (576 + Math.abs(Math.pow(2, semis / 12) - 1) * 1024) / ctx.sampleRate;   // retraso medio del cambio de tono
      return true;
    }).catch(() => { pitchReady = null; d.fx.pitch = 0; return false; });
  }
  /* Preescucha: lo que se marca suena por una segunda salida (los auriculares), tomado antes del fader. */
  let cueBus = null, cueEl = null, cueSink = '';
  function cueInit() {
    if (cueBus) return;
    cueBus = ctx.createGain();
    const dest = ctx.createMediaStreamDestination();
    cueBus.connect(dest);
    cueEl = new Audio();
    cueEl.srcObject = dest.stream;
    if (cueSink && cueEl.setSinkId) cueEl.setSinkId(cueSink).catch(() => { cueSink = ''; emit('cuefail'); });
    decks.forEach(d => { d.pfl = ctx.createGain(); d.pfl.gain.value = 0; d.norm.connect(d.pfl).connect(cueBus); });
  }
  function setCue(i, on) {
    if (!on && !cueBus) return;
    init(); cueInit();
    const d = decks[i];
    d.cue = !!on;
    d.pfl.gain.setTargetAtTime(on ? 1 : 0, ctx.currentTime, 0.01);
    if (decks.some(x => x.cue)) cueEl.play().catch(() => {}); else cueEl.pause();
  }
  function setCueSink(id) {
    cueSink = id || '';
    return cueEl && cueEl.setSinkId ? cueEl.setSinkId(cueSink) : Promise.resolve();
  }
  function fxOff() {                                     // al salir de la cabina no debe quedar nada puesto
    if (!ctx) return;
    decks.forEach(d => {
      ['filter', 'echo', 'reverb'].forEach(k => { if (d.fx[k]) setFx(d.i, k, 0); });
      if (d.fx.pitch) setPitch(d.i, 0);
      if (d.cue) setCue(d.i, false);
    });
  }
  function setKeylock(on) {
    keylock = !!on;
    decks.forEach(d => { d.el.preservesPitch = keylock; });
  }
  function setEq(i, band, db) {
    init();
    const d = decks[i];
    d.eq[band] = db;
    if (band === 'low') applyLow(d); else d[band].gain.setTargetAtTime(db, ctx.currentTime, 0.03);
  }
  function setVol(i, v) { init(); decks[i].vol = v; decks[i].fader.gain.setTargetAtTime(v * v, ctx.currentTime, 0.02); }
  function setXf(v) {
    init();
    if (mixing) cancelMix(true);
    xf = clamp(v, 0, 1);
    applyXf();
  }
  function deckInfo(i) {
    const d = decks[i];
    if (!d) return { i, track: null, time: 0, duration: 0, paused: true, rate: 1, base: 1, sync: false, eq: { low: 0, mid: 0, high: 0 }, vol: 1, master: i === act, err: 0, bassCut: false, fx: { filter: 0, echo: 0, reverb: 0, pitch: 0 }, cue: false };
    return { i, track: d.track, time: d.track ? d.el.currentTime : 0, duration: d.track ? (d.el.duration || d.track.dur || 0) : 0,
      paused: !playing(d), rate: d.el.playbackRate, base: d.base || 1, sync: d.sync, eq: d.eq, vol: d.vol, master: i === act, err: d.err, bassCut: d.autoLow < 0, loop: d.loop, fx: d.fx, cue: !!d.cue };
  }
  /* Desfase entre platos en beats (−0,5…0,5) o null si no se puede medir. */
  function phase() {
    if (!ctx) return null;
    const M = decks[act], S = decks[1 - act];
    if (!playing(M) || !playing(S) || !canSync(M, S)) return null;
    const pa = 60 / M.track.bpm, pb = pa * ratioFor(M, S);
    let e = frac((heard(S) - S.track.fb) / pb) - frac((heard(M) - M.track.fb) / pa);
    return e - Math.round(e);
  }

  return {
    on(ev, f) { (handlers[ev] = handlers[ev] || []).push(f); },
    play, cue, setNext, next, toggle, seek,
    loadDeck, toggleDeck, cueDeck, seekDeck, jumpDeck, setSync, resetTempo, setTempo, nudge, setKeylock, setEq, setVol, setXf, deck: deckInfo, phase,
    setFx, setPitch, setCue, setCueSink, fxOff,
    get canCue() { return 'setSinkId' in HTMLMediaElement.prototype; },
    setAuto(v) { autoDJ = v; plan = null; },
    setFade(s) { fadeSec = s; plan = null; },
    setGapless(v) { gapless = !!v; plan = null; },
    setMixLen(b) { mixBeats = b; plan = null; },
    setBassSwap(mode) { bassEnd = mode !== 'mid'; },
    spectrum(arr) { if (!analyser) return 0; analyser.getByteFrequencyData(arr); return ctx.sampleRate; },
    spectrumDb(arr) { if (!analyser) return 0; analyser.getFloatFrequencyData(arr); return ctx.sampleRate; },   // en dB reales, sin recortar
    setLoop,
    replan() { plan = null; },
    /* Graba lo que suena (ya ecualizado, sin depender del volumen ni del silencio). */
    /* Graba en PCM sin pérdida: un worklet recoge lo que suena y se lo va mandando al servidor, que lo
       guarda. Si eso no es posible, graba con el grabador del navegador (WebM/Opus). */
    async recStart() {
      init();
      if (recorder || recPcm) return false;
      if (!recLim) {
        recLim = ctx.createDynamicsCompressor();
        recLim.threshold.value = -2; recLim.knee.value = 0; recLim.ratio.value = 20; recLim.attack.value = 0.003; recLim.release.value = 0.15;
        eqOut.connect(recLim);
      }
      try {
        if (!recNode) {
          await ctx.audioWorklet.addModule('rec-worklet.js');
          recNode = new AudioWorkletNode(ctx, 'cabina-rec', { numberOfInputs: 1, numberOfOutputs: 0, channelCount: 2, channelCountMode: 'explicit' });
          recLim.connect(recNode);
          recNode.port.onmessage = ev => { if (recPcm) recPcm.got(ev.data); };
        }
        const r = await fetch('/api/rec/start', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ sr: ctx.sampleRate }) }).then(x => x.json());
        if (!r.id) throw new Error(r.error || 'sin grabación');
        const p = { id: r.id, q: Promise.resolve(), err: null, end: null,
          got(buf) {
            if (!buf) return this.end && this.end();
            this.q = this.q.then(() => fetch('/api/rec/chunk?id=' + this.id, { method: 'POST', body: buf })).then(x => { if (!x.ok) throw new Error('el servidor no guardó el audio'); }).catch(er => { this.err = this.err || er; });
          } };
        recPcm = p;
        recNode.port.postMessage('start');
      } catch (er) {
        console.warn('Grabación sin pérdida no disponible:', er);
        if (!recDest) { recDest = ctx.createMediaStreamDestination(); recLim.connect(recDest); }
        const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'].find(t => MediaRecorder.isTypeSupported(t)) || '';
        recorder = new MediaRecorder(recDest.stream, type ? { mimeType: type, audioBitsPerSecond: 256000 } : undefined);
        recChunks = [];
        recorder.ondataavailable = ev => { if (ev.data.size) recChunks.push(ev.data); };
        recorder.start(1000);
      }
      recT0 = performance.now();
      return true;
    },
    /* Devuelve { id } si se grabó sin pérdida (el servidor tiene el audio) o { blob } si fue con el navegador. */
    recStop() {
      return new Promise(res => {
        if (recPcm) {
          const p = recPcm;
          p.end = () => { recPcm = null; p.q.then(() => res(p.err ? { error: p.err } : { id: p.id })); };
          recNode.port.postMessage('stop');
          return;
        }
        if (!recorder) return res(null);
        const r = recorder;
        r.onstop = () => { const blob = new Blob(recChunks, { type: r.mimeType || 'audio/webm' }); recChunks = []; res({ blob }); };
        recorder = null;
        r.stop();
      });
    },
    /* Salida de audio: '' es la predeterminada del sistema. */
    setSink(id) {
      sinkId = id || '';
      if (!ctx) return Promise.resolve();
      return ctx.setSinkId ? ctx.setSinkId(sinkId) : Promise.reject(new Error('no disponible'));
    },
    get canSink() { return 'setSinkId' in AudioContext.prototype; },
    get recording() { return !!(recorder || recPcm); },
    get recTime() { return recorder || recPcm ? (performance.now() - recT0) / 1000 : 0; },
    setSmoothing(v) { smoothing = v; if (analyser) analyser.smoothingTimeConstant = v; },
    setMasterEq(conf) { eqConf = conf; buildEq(); },
    eqResponse,
    /* pico de la señal ya ecualizada (antes del volumen) y dB que está recortando el limitador */
    peak() {
      if (!analyser) return 0;
      if (!tbuf) tbuf = new Float32Array(analyser.fftSize);
      analyser.getFloatTimeDomainData(tbuf);
      let m = 0;
      for (let i = 0; i < tbuf.length; i += 2) { const v = Math.abs(tbuf[i]); if (v > m) m = v; }
      return m;
    },
    get limiting() { return limiter ? limiter.reduction : 0; },
    setVolume(v) { volume = v; if (master) master.gain.value = muted ? 0 : v; },
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : volume; },
    setNormalize(v) { normalize = v; decks.forEach(applyNorm); },
    setAutoSync(v) { autoSync = v; },
    setAutoBass(v) { autoBass = v; },
    /* Pasa los graves al otro plato (solo si ahora mismo uno los tiene cortados). */
    swapBass() {
      if (!ctx || !decks.some(d => d.autoLow < 0)) return false;
      bassHold = 1 - bassSide; bassHoldXf = xf; lastBass = 0;
      return true;
    },
    canSyncDecks() { return !!ctx && !!decks[0].track && !!decks[1].track && canSync(decks[act], decks[1 - act]); },
    get xf() { return xf; },
    get act() { return act; },
    get cur() { return decks.length ? decks[act].track : null; },
    get next_() { return nxt; },
    get plan() { return plan; },
    get mixing() { return mixing; },
    get paused() { return !decks.length || !playing(decks[act]); },
    get time() { return decks.length && decks[act].track ? decks[act].el.currentTime : 0; },
    get duration() { return decks.length && decks[act].track ? (decks[act].el.duration || decks[act].track.dur || 0) : 0; },
    get rate() { return decks.length ? decks[act].el.playbackRate : 1; },
  };
})();
