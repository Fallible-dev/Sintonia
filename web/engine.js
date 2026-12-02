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

  let ctx = null, master = null, decks = [], act = 0;
  let nxt = null, plan = null, mixing = null, glide = null, lastPlan = 0, lastBass = 0;
  let autoDJ = false, fadeSec = 0, volume = 0.9, muted = false, normalize = true;
  let autoSync = true, autoBass = true, xf = 0, curve = 'wide', bassSide = 0, mixBeats = 64, bassEnd = true, analyser = null;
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
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -2; limiter.knee.value = 0; limiter.ratio.value = 20;
    limiter.attack.value = 0.003; limiter.release.value = 0.15;
    master = ctx.createGain();
    master.gain.value = muted ? 0 : volume;
    master.connect(limiter).connect(ctx.destination);
    analyser = ctx.createAnalyser();                  // para el visualizador de espectro
    analyser.fftSize = 4096;
    analyser.smoothingTimeConstant = 0.7;
    const bus = ctx.createGain();                     // suma de los platos antes del volumen general
    bus.connect(master);
    bus.connect(analyser);                            // así el espectro no depende del volumen
    decks = [0, 1].map(i => {
      const el = new Audio();
      el.preload = 'auto';
      const mk = (type, f) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; return n; };
      const d = { i, el, low: mk('lowshelf', 200), mid: mk('peaking', 1000), high: mk('highshelf', 4000),
        norm: ctx.createGain(), fader: ctx.createGain(), xfg: ctx.createGain(),
        track: null, sync: false, base: 1, eq: { low: 0, mid: 0, high: 0 }, vol: 1, autoLow: 0, err: 0, lastPll: 0 };
      d.mid.Q.value = 0.7;
      ctx.createMediaElementSource(el).connect(d.low).connect(d.mid).connect(d.high)
        .connect(d.norm).connect(d.fader).connect(d.xfg).connect(bus);
      el.addEventListener('ended', () => onEnded(d));
      el.addEventListener('error', () => { if (d.track && el.src) emit('error', d); });
      return d;
    });
    applyXf();
    setInterval(tick, 25);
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
    if (!d.track || d.track.id !== track.id) { d.el.src = '/audio/' + track.id; }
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
      const pos = snap(S.el.currentTime, S.track.fb, pb) + frac((M.el.currentTime - M.track.fb) / pa) * pb;
      seekEl(S.el, Math.max(0, pos));
    }
    return true;
  }
  function pll() {
    const M = decks[act], S = decks[1 - act];
    if (!S.sync || !playing(S) || !playing(M) || !canSync(M, S)) return;
    const now = performance.now();
    if (now - S.lastPll < 150 || S.el.seeking || S.el.readyState < 3) return;
    S.lastPll = now;
    const r = ratioFor(M, S), pa = 60 / M.track.bpm, pb = pa * r;
    S.base = M.el.playbackRate * r;
    let e = frac((S.el.currentTime - S.track.fb) / pb) - frac((M.el.currentTime - M.track.fb) / pa);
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
    if (mixing && mixing.p.sync) bassSide = (mixing.x || 0) < (bassEnd ? 0.92 : (mixing.p.swap || 0.5)) ? mixing.from : mixing.to;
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
    if (!autoDJ) return fadeSec > 0 ? { sync: false, aStart: Math.max(0, aEnd - fadeSec), fade: fadeSec, bStart: analyzed(b) ? b.start : 0 } : null;
    if (!analyzed(a) || !analyzed(b)) {
      return { sync: false, aStart: Math.max(0, aEnd - 6), fade: 6, bStart: analyzed(b) ? b.start : 0 };
    }
    const rate = foldRatio(a.bpm / b.bpm);
    if (a.conf < CONF_SYNC || b.conf < CONF_SYNC || Math.abs(rate - 1) > AUTO_STRETCH) {
      const fade = clamp(a.end - a.outro, 5, 10);       // fundido simple sobre la outro
      return { sync: false, aStart: a.end - fade, fade, bStart: b.start };
    }
    const pa = 60 / a.bpm, pb = pa * rate;              // periodo de beat de cada pista (en su propio tiempo)
    const outroBeats = (a.end - a.outro) / pa, introBeats = (b.intro - b.start) / pb;
    // Mezcla larga: las dos pistas suenan a la vez durante `beats` beats.
    // Si las tonalidades chocan se acorta a la mitad; nunca ocupa más de un 40 % de ninguna de las dos.
    let beats = harmonic(a.key, b.key) ? mixBeats : Math.max(16, mixBeats / 2);
    const room = Math.min((a.end - Math.max(a.start, a.intro)) / pa, (b.end - b.start) / pb) * 0.4;
    beats = Math.max(16, Math.min(beats, Math.floor(room / 16) * 16));
    let aStart;
    if (outroBeats >= beats) aStart = a.outro;                     // outro larga: basta con ella
    else if (outroBeats >= 8) {                                    // empieza antes de la outro, en múltiplos de 16 beats (frase)
      const k = Math.ceil((beats - outroBeats) / 16);
      aStart = a.outro - k * 16 * pa;
      beats = Math.round((a.end - aStart) / pa);
    } else aStart = a.end - beats * pa;
    aStart = Math.max(a.start, snap(aStart, a.fb, pa));
    // B entra desde su principio; si su intro es más larga que la mezcla, se recorta para que su subida caiga al final
    let bStart = introBeats > beats ? b.intro - beats * pb : b.start;
    bStart = Math.max(0, snap(bStart, b.fb, pb));
    // El cambio de graves cae donde termina la intro de B si queda dentro de la mezcla; si no, a mitad, en frase
    const introIn = (b.intro - bStart) / pb;
    const swapBeat = introIn >= 16 && introIn <= beats - 16 ? Math.round(introIn / 8) * 8 : (Math.round(beats / 32) * 16 || beats / 2);
    return { sync: true, aStart, fade: beats * pa, beats, bStart, rate, swap: clamp(swapBeat / beats, 0.25, 0.75) };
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
    const fade = Math.max(1, Math.min(p.fade, trackEnd(A) - t));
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
    if (!d) return { i, track: null, time: 0, duration: 0, paused: true, rate: 1, sync: false, eq: { low: 0, mid: 0, high: 0 }, vol: 1, master: i === act, err: 0, bassCut: false };
    return { i, track: d.track, time: d.track ? d.el.currentTime : 0, duration: d.track ? (d.el.duration || d.track.dur || 0) : 0,
      paused: !playing(d), rate: d.el.playbackRate, sync: d.sync, eq: d.eq, vol: d.vol, master: i === act, err: d.err, bassCut: d.autoLow < 0 };
  }
  /* Desfase entre platos en beats (−0,5…0,5) o null si no se puede medir. */
  function phase() {
    if (!ctx) return null;
    const M = decks[act], S = decks[1 - act];
    if (!playing(M) || !playing(S) || !canSync(M, S)) return null;
    const pa = 60 / M.track.bpm, pb = pa * ratioFor(M, S);
    let e = frac((S.el.currentTime - S.track.fb) / pb) - frac((M.el.currentTime - M.track.fb) / pa);
    return e - Math.round(e);
  }

  return {
    on(ev, f) { (handlers[ev] = handlers[ev] || []).push(f); },
    play, cue, setNext, next, toggle, seek,
    loadDeck, toggleDeck, cueDeck, seekDeck, jumpDeck, setSync, resetTempo, setEq, setVol, setXf, deck: deckInfo, phase,
    setAuto(v) { autoDJ = v; plan = null; },
    setFade(s) { fadeSec = s; plan = null; },
    setMixLen(b) { mixBeats = b; plan = null; },
    setBassSwap(mode) { bassEnd = mode !== 'mid'; },
    spectrum(arr) { if (!analyser) return 0; analyser.getByteFrequencyData(arr); return ctx.sampleRate; },
    setVolume(v) { volume = v; if (master) master.gain.value = muted ? 0 : v; },
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : volume; },
    setNormalize(v) { normalize = v; decks.forEach(applyNorm); },
    setAutoSync(v) { autoSync = v; },
    setAutoBass(v) { autoBass = v; },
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
