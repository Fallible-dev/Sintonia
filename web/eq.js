/* Sintonía: ecualizador general (sobre la salida, independiente del EQ de tres bandas de cada plato).
   Modo gráfico de 10 bandas y modo paramétrico de 8 bandas arrastrables sobre el espectro en vivo.
   Usa $, $$, S, save, clamp, esc, icon y toast de app.js. */
const EQ_F = [31.5, 63, 125, 250, 500, 1000, 2000, 4000, 8000, 16000];
const EQ_TYPES = { peaking: 'Campana', lowshelf: 'Estante de graves', highshelf: 'Estante de agudos', highpass: 'Corte de graves', lowpass: 'Corte de agudos', notch: 'Ranura' };
/* qué hace cada tipo, en una línea, y su silueta */
const EQ_TYPE_HELP = { peaking: 'Sube o baja una zona concreta', lowshelf: 'Sube o baja todo lo grave', highshelf: 'Sube o baja todo lo agudo',
  highpass: 'Quita lo que hay por debajo', lowpass: 'Quita lo que hay por encima', notch: 'Quita una franja muy fina' };
const EQ_TYPE_ICON = { peaking: 'M2 15h5c4 0 3-10 6-10s2 10 6 10h5', lowshelf: 'M2 7h6c4 0 4 8 8 8h6', highshelf: 'M2 15h6c4 0 4-8 8-8h6',
  highpass: 'M2 19c5 0 5-11 9-11h11', lowpass: 'M2 8h11c4 0 4 11 9 11', notch: 'M2 8h7c2 0 2 11 3 11s1-11 3-11h7' };
const EQ_HASQ = { peaking: 1, notch: 1 };
let EQG = ['#1d212a', '#39404d', '#f0f2f5'];   // rejilla, linea de 0 dB y texto: cambian con el tema
const EQ_COL = ['#ff6a3d', '#ffb84d', '#e8e05a', '#4ad295', '#48c7ee', '#6d8cff', '#b47cff', '#ff7ab8'];
const EQ_ZONES = [[60, 'Subgraves', 'lo que se nota en el pecho'], [250, 'Graves', 'bombo y bajo'], [500, 'Medios-graves', 'cuerpo y calidez'], [2000, 'Medios', 'voces e instrumentos'],
  [4000, 'Presencia', 'claridad de la voz'], [8000, 'Brillo', 'eses y platos'], [20001, 'Aire', 'sensación de espacio']];
const eqZone = f => EQ_ZONES.find(z => f < z[0]);
const EQ_HASGAIN = { peaking: 1, lowshelf: 1, highshelf: 1 };
const EQ_PRESETS = {
  'Plano': [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  'Más graves': [6, 5, 4, 2, 0, 0, 0, 0, 0, 0],
  'Más agudos': [0, 0, 0, 0, 0, 0, 2, 3, 5, 6],
  'Graves y agudos': [5, 4, 2, 0, -1, -1, 0, 2, 4, 5],
  'Voz': [-3, -2, 0, 2, 4, 4, 3, 1, 0, -1],
  'Rock': [4, 3, 2, 0, -1, -1, 1, 3, 4, 4],
  'Electrónica': [5, 4, 1, 0, -2, 1, 0, 2, 4, 5],
  'Acústica': [3, 3, 2, 1, 1, 1, 2, 3, 3, 2],
  'Volumen bajo': [6, 4, 1, 0, -1, -1, 0, 1, 3, 5],
  'Altavoces pequeños': [5, 5, 3, 1, 0, 0, 0, 1, 2, 2],
};
const eqParamDef = () => [
  { type: 'highpass', f: 25, g: 0, q: 0.7, on: false }, { type: 'lowshelf', f: 80, g: 0, q: 0.7, on: true },
  { type: 'peaking', f: 200, g: 0, q: 1, on: true }, { type: 'peaking', f: 500, g: 0, q: 1, on: true },
  { type: 'peaking', f: 1200, g: 0, q: 1, on: true }, { type: 'peaking', f: 3000, g: 0, q: 1, on: true },
  { type: 'peaking', f: 6500, g: 0, q: 1, on: true }, { type: 'highshelf', f: 10000, g: 0, q: 0.7, on: true }];
const eqDef = () => ({ on: true, mode: 'graphic', pre: 0, auto: true, bass: 0, treble: 0, g: EQ_PRESETS.Plano.slice(), p: eqParamDef(), preset: 'Plano', user: {} });

const EQ = { n: 180, fr: null, curve: null, one: null, oneKey: '', sel: 1, auto: 0, cw: 0, ch: 0, drag: -1, hov: -1, buf: new Uint8Array(2048), pw: new Float64Array(2049), sp: new Float32Array(180), raw: new Float32Array(180), pk: 0, last: 0 };
const EQ_DB = 15, EQ_LO = 20, EQ_HI = 20000;

/* bandas efectivas que se mandan al motor */
function eqBands() {
  const e = S.eq, out = [{ type: 'lowshelf', f: 90, g: e.bass, q: 0.7 }, { type: 'highshelf', f: 10000, g: e.treble, q: 0.7 }];
  if (e.mode === 'graphic') EQ_F.forEach((f, i) => out.push({ type: 'peaking', f, g: e.g[i], q: 1.41 }));
  else e.p.forEach(b => { if (b.on) out.push({ type: b.type, f: b.f, g: EQ_HASGAIN[b.type] ? b.g : 0, q: b.q }); });
  return out;
}
function applyEq() {
  const e = S.eq, bands = eqBands();
  if (!EQ.fr) { EQ.fr = new Float32Array(EQ.n); for (let i = 0; i < EQ.n; i++) EQ.fr[i] = EQ_LO * (EQ_HI / EQ_LO) ** (i / (EQ.n - 1)); }
  let mx = 0;
  try {
    EQ.curve = Engine.eqResponse(bands, EQ.fr);
    for (let i = 0; i < EQ.n; i++) if (EQ.curve[i] > mx) mx = EQ.curve[i];
  } catch (err) { EQ.curve = null; }
  EQ.auto = e.auto ? -mx : 0;                           // baja el nivel lo que suba la curva: así no satura
  Engine.setMasterEq({ on: e.on, preamp: e.pre + EQ.auto, bands });
}

/* ------------------------------------------------------------ interfaz */
const eqDb = v => (v > 0 ? '+' : '') + (Math.round(v * 10) / 10).toFixed(1);
const eqHz = f => (f >= 1000 ? (f / 1000).toFixed(f >= 10000 ? 0 : 1).replace('.0', '') + ' k' : String(Math.round(f)));
function renderEq() {
  const e = S.eq, names = [...Object.keys(EQ_PRESETS), ...Object.keys(e.user)];
  const opt = names.map(n => `<option value="${esc(n)}" ${n === e.preset ? 'selected' : ''}>${esc(n)}${e.user[n] ? ' (tuyo)' : ''}</option>`).join('');
  const slider = (k, label, min, max, v) => `<label class="eq-k"><span>${label}</span><input type="range" data-e="${k}" min="${min}" max="${max}" step="0.5" value="${v}" data-snap="0"><output data-eo="${k}">${eqDb(v)} dB</output></label>`;
  let bands;
  if (e.mode === 'graphic') {
    bands = '<div class="eq-g">' + EQ_F.map((f, i) => `<label><output data-eo="g${i}">${eqDb(e.g[i])}</output><input type="range" class="vert" data-e="g" data-i="${i}" min="-12" max="12" step="0.5" value="${e.g[i]}" data-snap="0"><span>${eqHz(f)}</span></label>`).join('') + '</div>';
  } else {
    bands = '<div class="eq-p2" id="eqBandBox"></div>';
  }
  $('#eqPage').innerHTML = `
    <div class="eq-top">
      <h1>Ecualizador</h1>
      <label class="eq-on"><input type="checkbox" class="sw" data-e="on" ${e.on ? 'checked' : ''}><span>${e.on ? 'Activado' : 'Desactivado'}</span></label>
      <div class="seg small"><button type="button" data-e="mode" data-v="graphic" class="${e.mode === 'graphic' ? 'on' : ''}">Gráfico · 10 bandas</button><button type="button" data-e="mode" data-v="param" class="${e.mode === 'param' ? 'on' : ''}">Paramétrico</button></div>
      <span class="eq-gap"></span>
      <select data-e="preset" aria-label="Ajustes guardados">${e.preset ? '' : '<option value="" selected>Personalizado</option>'}${opt}</select>
      <button type="button" class="btn" data-e="save">Guardar…</button>
      ${e.user[e.preset] ? '<button type="button" class="btn" data-e="del">Borrar</button>' : ''}
      <button type="button" class="btn" data-e="import">Importar</button><button type="button" class="btn" data-e="export">Exportar</button>
      <button type="button" class="btn" data-e="flat">Plano</button>
    </div>
    <div class="eq-main ${e.on ? '' : 'bypass'}">
      <div class="eq-graph"><canvas id="eqCv"></canvas></div>
      <div class="eq-side">
        ${slider('pre', 'Previo', -12, 12, e.pre)}
        <label class="row">Nivel automático<input type="checkbox" class="sw" data-e="auto" ${e.auto ? 'checked' : ''}></label>
        <div class="hint" id="eqAuto"></div>
        ${slider('bass', 'Graves', -12, 12, e.bass)}
        ${slider('treble', 'Agudos', -12, 12, e.treble)}
        <div class="eq-meter"><i id="eqPeak"></i><b id="eqHold"></b></div>
        <div class="eq-leds"><span id="eqClip">PICO</span><span id="eqLim">LIMITADOR</span><output id="eqDbfs"></output></div>
      </div>
    </div>
    ${bands}
    `;
  const cv = $('#eqCv');
  new ResizeObserver(() => { EQ.cw = cv.clientWidth; EQ.ch = cv.clientHeight; }).observe(cv);
  EQ.cw = cv.clientWidth; EQ.ch = cv.clientHeight;
  eqGraphEvents(cv);
  eqLabels();
  eqBandFill();
  const how = $('#eqPage .eq-how');
  if (how) how.addEventListener('toggle', () => { S.eq.how = how.open; save(); });
}
/* ---- panel de la banda seleccionada (modo paramétrico) */
const eqQWord = q => (q >= 5 ? 'Muy estrecha' : q >= 2.2 ? 'Estrecha' : q >= 0.8 ? 'Media' : q >= 0.4 ? 'Ancha' : 'Muy ancha');
const eqF2S = f => Math.round(Math.log(f / 20) / Math.log(1000) * 1000), eqS2F = v => Math.round(20 * 1000 ** (v / 1000));
const eqQ2S = q => Math.round(Math.log(12 / q) / Math.log(120) * 100), eqS2Q = v => Math.round(12 / 120 ** (v / 100) * 100) / 100;
function eqSay(b) {
  const f = eqHz(b.f) + 'Hz', z = eqZone(b.f), where = `${z[1].toLowerCase()} (${z[2]})`, amt = Math.abs(b.g) + ' dB';
  let t;
  if (b.type === 'peaking') t = b.g ? `${b.g > 0 ? 'Sube' : 'Baja'} ${amt} alrededor de ${f}: ${where}. Anchura ${eqQWord(b.q).toLowerCase()}.` : `Ahora mismo no cambia nada: sube o baja la ganancia para actuar alrededor de ${f} (${z[1].toLowerCase()}).`;
  else if (b.type === 'lowshelf') t = b.g ? `${b.g > 0 ? 'Sube' : 'Baja'} ${amt} todo lo que queda por debajo de ${f}.` : `Ahora mismo no cambia nada: con ganancia, subiría o bajaría todo lo que queda por debajo de ${f}.`;
  else if (b.type === 'highshelf') t = b.g ? `${b.g > 0 ? 'Sube' : 'Baja'} ${amt} todo lo que queda por encima de ${f}.` : `Ahora mismo no cambia nada: con ganancia, subiría o bajaría todo lo que queda por encima de ${f}.`;
  else if (b.type === 'highpass') t = `Quita progresivamente lo que queda por debajo de ${f} (retumbes y ruido muy grave).`;
  else if (b.type === 'lowpass') t = `Quita progresivamente lo que queda por encima de ${f} (apaga el sonido).`;
  else t = `Elimina una franja ${eqQWord(b.q).toLowerCase()} en ${f}: sirve para quitar un zumbido o un pitido concreto.`;
  return (b.on ? '' : 'Banda apagada. ') + t;
}
const eqChipText = b => `<span>${eqHz(b.f)}Hz</span><small>${EQ_HASGAIN[b.type] ? eqDb(b.g) + ' dB' : EQ_TYPES[b.type]}</small>`;
function eqBandFill() {
  const box = $('#eqBandBox'), e = S.eq;
  if (!box || e.mode !== 'param') return;
  EQ.sel = clamp(EQ.sel, 0, e.p.length - 1);
  const b = e.p[EQ.sel], z = eqZone(b.f);
  box.innerHTML = `<div class="eq-chips">${e.p.map((x, i) => `<button type="button" class="eq-chip ${x.on ? '' : 'off'} ${i === EQ.sel ? 'sel' : ''}" data-e="psel" data-i="${i}" style="--c:${EQ_COL[i]}" aria-label="Banda ${i + 1}: ${EQ_TYPES[x.type]}"><b>${i + 1}</b>${eqChipText(x)}</button>`).join('')}</div>
    <div class="eq-band ${b.on ? '' : 'off'}" style="--c:${EQ_COL[EQ.sel]}">
      <div class="eq-band-h"><b class="eq-n">${EQ.sel + 1}</b><span id="eqSay">${eqSay(b)}</span><label class="row">Activa<input type="checkbox" class="sw" data-e="pon" ${b.on ? 'checked' : ''}></label></div>
      <div class="eq-types">${Object.keys(EQ_TYPES).map(k => `<button type="button" data-e="ptype" data-v="${k}" class="${k === b.type && b.on !== false ? 'on' : ''}"><svg viewBox="0 0 24 24"><path d="${EQ_TYPE_ICON[k]}"/></svg><b>${EQ_TYPES[k]}</b><small>${EQ_TYPE_HELP[k]}</small></button>`).join('')}</div>
      <div class="eq-sl">
        <label><span>Frecuencia<small>dónde actúa</small></span><input type="range" data-e="pfs" min="0" max="1000" step="1" value="${eqF2S(b.f)}"><output data-po="f">${eqHz(b.f)}Hz · ${z[1]}</output></label>
        <label class="${EQ_HASGAIN[b.type] ? '' : 'na'}"><span>Ganancia<small>cuánto sube o baja</small></span><input type="range" data-e="pg" min="-15" max="15" step="0.5" value="${b.g}" data-snap="0"><output data-po="g">${eqDb(b.g)} dB</output></label>
        <label class="${EQ_HASQ[b.type] ? '' : 'na'}"><span>Anchura<small>a cuánto alrededor afecta</small></span><input type="range" data-e="pqs" min="0" max="100" step="1" value="${eqQ2S(b.q)}"><output data-po="q">${eqQWord(b.q)} · Q ${b.q}</output></label>
      </div>
    </div>`;
}
function eqBandText() {                                // solo los textos: no interrumpe el deslizador que se está moviendo
  const box = $('#eqBandBox'), e = S.eq;
  if (!box || e.mode !== 'param') return;
  const b = e.p[EQ.sel], z = eqZone(b.f), set = (k, t) => { const o = $(`[data-po=${k}]`, box); if (o) o.textContent = t; };
  set('f', `${eqHz(b.f)}Hz · ${z[1]}`); set('g', eqDb(b.g) + ' dB'); set('q', `${eqQWord(b.q)} · Q ${b.q}`);
  $('#eqSay').textContent = eqSay(b);
  const chip = $(`.eq-chip[data-i="${EQ.sel}"]`, box);
  if (chip) chip.innerHTML = `<b>${EQ.sel + 1}</b>${eqChipText(b)}`;
}
function eqLabels() {
  const e = S.eq, a = $('#eqAuto');
  if (a) a.textContent = e.auto ? (EQ.auto < -0.05 ? `Baja ${eqDb(EQ.auto)} dB para compensar lo que sube la curva.` : 'La curva no sube el nivel: no hace falta compensar.') : 'Sin compensar: si subes bandas puede saturar.';
}
function eqChanged(custom) {
  if (custom) {
    const was = S.eq.preset;
    S.eq.preset = '';
    const sel = $('#eqPage [data-e=preset]');
    if (was && sel) { sel.insertAdjacentHTML('afterbegin', '<option value="">Personalizado</option>'); sel.value = ''; }
  }
  applyEq(); eqLabels(); save();
}
function eqSnapshot() { const e = S.eq; return { mode: e.mode, pre: e.pre, bass: e.bass, treble: e.treble, g: e.g.slice(), p: e.p.map(b => ({ ...b })) }; }
function eqLoad(d, name) {
  const e = S.eq, num = (v, a, b, def) => (Number.isFinite(+v) ? clamp(+v, a, b) : def);
  e.mode = d.mode === 'param' ? 'param' : 'graphic';
  e.pre = num(d.pre, -12, 12, 0); e.bass = num(d.bass, -12, 12, 0); e.treble = num(d.treble, -12, 12, 0);
  if (Array.isArray(d.g) && d.g.length === 10) e.g = d.g.map(v => num(v, -12, 12, 0));
  if (Array.isArray(d.p) && d.p.length) e.p = d.p.slice(0, 8).map(b => ({ type: EQ_TYPES[b.type] ? b.type : 'peaking', f: num(b.f, 20, 20000, 1000), g: num(b.g, -15, 15, 0), q: num(b.q, 0.1, 12, 1), on: b.on !== false }));
  e.preset = name || '';
  applyEq(); save(); renderEq();
}

function initEq() {
  const page = $('#eqPage');
  page.addEventListener('input', ev => {
    const el = ev.target, k = el.dataset.e, e = S.eq;
    if (!k) return;
    const row = el.closest('.eq-row'), b = row ? e.p[+row.dataset.i] : null;
    if (k === 'on') { e.on = el.checked; applyEq(); save(); return renderEq(); }
    if (k === 'pon') { e.p[EQ.sel].on = el.checked; eqChanged(true); return eqBandFill(); }
    if (k === 'pfs' || k === 'pg' || k === 'pqs') {
      const pb = e.p[EQ.sel];
      if (k === 'pfs') pb.f = clamp(eqS2F(+el.value), 20, 20000); else if (k === 'pg') pb.g = +el.value; else pb.q = clamp(eqS2Q(+el.value), 0.1, 12);
      eqChanged(true); return eqBandText();
    }
    if (k === 'auto') { e.auto = el.checked; return eqChanged(false); }
    if (k === 'preset') {
      const n = el.value;
      if (e.user[n]) return eqLoad(e.user[n], n);
      if (EQ_PRESETS[n]) return eqLoad({ mode: 'graphic', pre: 0, bass: 0, treble: 0, g: EQ_PRESETS[n] }, n);
      return;
    }
    if (k === 'pre' || k === 'bass' || k === 'treble') { e[k] = +el.value; $(`[data-eo=${k}]`, page).textContent = eqDb(e[k]) + ' dB'; return eqChanged(true); }
    if (k === 'g') { const i = +el.dataset.i; e.g[i] = +el.value; $(`[data-eo=g${i}]`, page).textContent = eqDb(e.g[i]); return eqChanged(true); }
    if (!b) return;
  });
  page.addEventListener('dblclick', ev => {
    const el = ev.target;
    if (el.type === 'range' && el.dataset.e && !['pfs', 'pqs'].includes(el.dataset.e)) { el.value = 0; el.dispatchEvent(new Event('input', { bubbles: true })); }
  });
  page.addEventListener('click', ev => {
    const el = ev.target.closest('button[data-e]'), e = S.eq;
    if (!el) return;
    const k = el.dataset.e;
    if (k === 'mode') { e.mode = el.dataset.v; e.preset = ''; applyEq(); save(); renderEq(); }
    else if (k === 'psel') { EQ.sel = +el.dataset.i; eqBandFill(); }
    else if (k === 'ptype') { const b = e.p[EQ.sel]; if (b.type === el.dataset.v && b.on !== false) { b.on = false; eqChanged(true); eqBandFill(); return; }   // pulsar el tipo activo apaga la banda
      b.type = el.dataset.v; b.on = true; if (!EQ_HASQ[b.type]) b.q = 0.7; else if (b.q === 0.7) b.q = 1; eqChanged(true); eqBandFill(); }
    else if (k === 'flat') eqLoad({ mode: e.mode, pre: 0, bass: 0, treble: 0, g: EQ_PRESETS.Plano, p: eqParamDef() }, e.mode === 'graphic' ? 'Plano' : '');
    else if (k === 'save') {
      askText('Nombre para este ajuste', e.user[e.preset] ? e.preset : '', 'Guardar').then(v => {
        const n = (v || '').trim().slice(0, 40);
        if (!n) return;
        if (EQ_PRESETS[n]) return toast('Ese nombre es de un ajuste de fábrica');
        e.user[n] = eqSnapshot(); e.preset = n; save(); renderEq(); toast('Ajuste guardado');
      });
    } else if (k === 'del') { askOk(`¿Borrar el ajuste «${e.preset}»?`, 'Borrar', true).then(y => { if (y) { delete e.user[e.preset]; e.preset = ''; save(); renderEq(); } }); }
    else if (k === 'export') {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([JSON.stringify({ cabinaEq: 1, name: e.preset || 'Personalizado', ...eqSnapshot() }, null, 2)], { type: 'application/json' }));
      a.download = `Sintonía - EQ ${e.preset || 'personalizado'}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    } else if (k === 'import') $('#eqFile').click();
  });
  $('#eqFile').addEventListener('change', async ev => {
    const f = ev.target.files[0];
    ev.target.value = '';
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!d || typeof d !== 'object' || (!Array.isArray(d.g) && !Array.isArray(d.p))) throw new Error('formato');
      const n = String(d.name || f.name.replace(/\.json$/i, '')).trim().slice(0, 40) || 'Importado';
      const name = EQ_PRESETS[n] ? n + ' (importado)' : n;
      eqLoad(d, name);
      S.eq.user[name] = eqSnapshot(); save(); renderEq(); toast('Ajuste importado');
    } catch (err) { toast('Ese archivo no es un ajuste de ecualizador'); }
  });
}

/* ------------------------------------------------------------ gráfica */
const EQ_PAD = { l: 34, r: 12, t: 12, b: 22 };
const eqX = f => EQ_PAD.l + Math.log(f / EQ_LO) / Math.log(EQ_HI / EQ_LO) * (EQ.cw - EQ_PAD.l - EQ_PAD.r);
const eqY = db => EQ_PAD.t + (1 - (db + EQ_DB) / (2 * EQ_DB)) * (EQ.ch - EQ_PAD.t - EQ_PAD.b);
const eqFx = x => EQ_LO * (EQ_HI / EQ_LO) ** clamp((x - EQ_PAD.l) / (EQ.cw - EQ_PAD.l - EQ_PAD.r), 0, 1);
const eqDy = y => clamp((1 - (y - EQ_PAD.t) / (EQ.ch - EQ_PAD.t - EQ_PAD.b)) * 2 * EQ_DB - EQ_DB, -EQ_DB, EQ_DB);
function eqNodes() {
  const e = S.eq;
  return e.mode === 'graphic' ? EQ_F.map((f, i) => ({ i, f, g: e.g[i], on: true, gain: true }))
    : e.p.map((b, i) => ({ i, f: b.f, g: EQ_HASGAIN[b.type] ? b.g : 0, on: b.on, gain: !!EQ_HASGAIN[b.type] }));
}
function eqHit(x, y) {
  let best = -1, bd = 16 * 16;
  for (const n of eqNodes()) { const d = (eqX(n.f) - x) ** 2 + (eqY(n.g) - y) ** 2; if (d < bd) { bd = d; best = n.i; } }
  return best;
}
function eqGraphEvents(cv) {
  const sync = i => {                                   // refleja en los controles lo que se arrastra en la curva
    const e = S.eq, page = $('#eqPage');
    if (e.mode === 'graphic') { const el = $(`[data-e=g][data-i="${i}"]`, page); if (el) el.value = e.g[i]; const o = $(`[data-eo=g${i}]`, page); if (o) o.textContent = eqDb(e.g[i]); }
    else eqBandFill();
  };
  cv.addEventListener('pointerdown', ev => {
    const i = eqHit(ev.offsetX, ev.offsetY);
    if (i < 0) return;
    EQ.drag = i; cv.setPointerCapture(ev.pointerId);
    if (S.eq.mode === 'param' && EQ.sel !== i) { EQ.sel = i; eqBandFill(); }
  });
  cv.addEventListener('pointermove', ev => {
    const e = S.eq;
    if (EQ.drag < 0) { EQ.hov = eqHit(ev.offsetX, ev.offsetY); cv.style.cursor = EQ.hov >= 0 ? 'grab' : 'default'; return; }
    const db = Math.round(eqDy(ev.offsetY) * 2) / 2;
    if (e.mode === 'graphic') e.g[EQ.drag] = clamp(db, -12, 12);
    else { const b = e.p[EQ.drag]; b.f = Math.round(eqFx(ev.offsetX)); if (EQ_HASGAIN[b.type]) b.g = db; b.on = true; }
    sync(EQ.drag); eqChanged(true);
  });
  const end = () => { if (EQ.drag >= 0 && S.eq.mode === 'param') $$('#eqPage .eq-row').forEach((r, i) => r.classList.toggle('off', !S.eq.p[i].on)); EQ.drag = -1; };
  cv.addEventListener('pointerup', end);
  cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', () => { if (EQ.drag < 0) EQ.hov = -1; });
  cv.addEventListener('wheel', ev => {
    if (S.eq.mode !== 'param') return;
    const i = eqHit(ev.offsetX, ev.offsetY);
    if (i < 0) return;
    ev.preventDefault();
    const b = S.eq.p[i];
    if (!EQ_HASQ[b.type]) return;
    EQ.sel = i;
    b.q = Math.round(clamp(b.q * (ev.deltaY < 0 ? 1.15 : 1 / 1.15), 0.1, 12) * 100) / 100;
    sync(i); eqChanged(true);
  }, { passive: false });
  cv.addEventListener('dblclick', ev => {
    const i = eqHit(ev.offsetX, ev.offsetY), e = S.eq;
    if (i < 0) return;
    if (e.mode === 'graphic') { e.g[i] = 0; sync(i); eqChanged(true); }
    else { e.p[i].on = !e.p[i].on; EQ.sel = i; eqChanged(true); eqBandFill(); }
  });
}

function drawEq(now) {
  const cv = $('#eqCv');
  if (!cv || !EQ.cw || !EQ.ch) return;
  const dpr = Math.min(devicePixelRatio || 1, 2), w = Math.round(EQ.cw * dpr), h = Math.round(EQ.ch * dpr);
  if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const g = cv.getContext('2d'), e = S.eq, dt = EQ.last ? Math.min(0.1, (now - EQ.last) / 1000) : 0.016;
  EQ.last = now;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.clearRect(0, 0, EQ.cw, EQ.ch);
  const x0 = EQ_PAD.l, x1 = EQ.cw - EQ_PAD.r, y0 = eqY(0);
  g.font = '10.5px Segoe UI'; g.lineWidth = 1;
  for (const db of [-12, -6, 0, 6, 12]) {
    g.strokeStyle = db ? EQG[0] : EQG[1]; g.beginPath(); g.moveTo(x0, eqY(db) + 0.5); g.lineTo(x1, eqY(db) + 0.5); g.stroke();
    g.fillStyle = '#646d7c'; g.textAlign = 'right'; g.fillText((db > 0 ? '+' : '') + db, x0 - 6, eqY(db) + 3.5);
  }
  g.textAlign = 'center';
  for (const f of [20, 50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]) {
    const x = Math.round(eqX(f)) + 0.5;
    g.strokeStyle = EQG[0]; g.beginPath(); g.moveTo(x, EQ_PAD.t); g.lineTo(x, EQ.ch - EQ_PAD.b); g.stroke();
    g.fillStyle = '#646d7c'; g.fillText(eqHz(f).replace(' ', ''), clamp(x, x0 + 8, x1 - 10), EQ.ch - 7);
  }
  g.font = '10px Segoe UI'; g.fillStyle = '#4b5361';       // nombres de las zonas del espectro
  let zf = EQ_LO;
  for (const z of EQ_ZONES) {
    const xa = eqX(zf), xb = eqX(Math.min(EQ_HI, z[0]));
    const zn = I18N.tr(z[1]);                             // lo dibujado en el lienzo no pasa por la capa de idiomas: se traduce aquí
    if (xb - xa > g.measureText(zn).width + 8) g.fillText(zn, (xa + xb) / 2, EQ_PAD.t + 11);
    zf = z[0];
  }
  /* espectro en vivo, de fondo */
  const sr = Engine.spectrum(EQ.buf), bot = EQ.ch - EQ_PAD.b;
  if (sr) {
    /* El espectro tal cual suena, con los mismos valores y picos de siempre; lo único distinto es el trazo:
       pasa en curva por los puntos en vez de unirlos con rectas, y así las puntas no salen afiladas. */
    const binHz = sr / 4096, kf = Math.exp(-dt / 0.2), live = !Engine.paused, n = EQ.n, raw = EQ.raw;
    for (let i = 0; i < n; i++) {
      const c = EQ.fr[i] / binHz, i0 = Math.min(2046, Math.floor(c)), fr = c - i0;
      raw[i] = live ? ((EQ.buf[i0] * (1 - fr) + EQ.buf[i0 + 1] * fr) / 255) ** 1.5 : 0;
    }
    g.beginPath(); g.moveTo(x0, bot);
    let px = x0, py = bot;
    for (let i = 0; i < n; i++) {
      const v = (raw[Math.max(0, i - 1)] + 6 * raw[i] + raw[Math.min(n - 1, i + 1)]) / 8;
      EQ.sp[i] = v > EQ.sp[i] ? EQ.sp[i] + (v - EQ.sp[i]) * 0.5 : Math.max(v, EQ.sp[i] * kf);
      const x = eqX(EQ.fr[i]), y = bot - EQ.sp[i] * (bot - EQ_PAD.t) * 0.92;
      g.quadraticCurveTo(px, py, (px + x) / 2, (py + y) / 2);
      px = x; py = y;
    }
    g.lineTo(px, py); g.lineTo(x1, bot); g.closePath();
    g.fillStyle = 'rgba(72,199,238,.13)'; g.fill();
  }
  /* curva de respuesta */
  if (EQ.curve) {
    const col = e.on ? ACCENT : '#646d7c';
    g.beginPath();
    for (let i = 0; i < EQ.n; i++) { const x = eqX(EQ.fr[i]), y = eqY(clamp(EQ.curve[i], -EQ_DB - 3, EQ_DB + 3)); if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.strokeStyle = col; g.lineWidth = 2; g.lineJoin = 'round'; g.stroke();
    g.lineTo(x1, y0); g.lineTo(x0, y0); g.closePath();
    g.fillStyle = e.on ? accA(0.12) : 'rgba(100,109,124,.1)'; g.fill();
  }
  const par = e.mode === 'param';
  if (par && e.on && e.p[EQ.sel] && e.p[EQ.sel].on) {      // lo que aporta la banda seleccionada, en su color
    const b = e.p[EQ.sel], key = JSON.stringify(b);
    if (EQ.oneKey !== key) { EQ.oneKey = key; try { EQ.one = Engine.eqResponse([{ type: b.type, f: b.f, g: EQ_HASGAIN[b.type] ? b.g : 0, q: b.q }], EQ.fr); } catch (err) { EQ.one = null; } }
    if (EQ.one) {
      g.beginPath(); g.moveTo(x0, y0);
      for (let i = 0; i < EQ.n; i++) g.lineTo(eqX(EQ.fr[i]), eqY(clamp(EQ.one[i], -EQ_DB - 3, EQ_DB + 3)));
      g.lineTo(x1, y0); g.closePath();
      g.globalAlpha = 0.22; g.fillStyle = EQ_COL[EQ.sel]; g.fill(); g.globalAlpha = 1;
    }
  }
  for (const n of eqNodes()) {
    const x = eqX(n.f), y = eqY(n.g), hot = n.i === EQ.drag || n.i === EQ.hov, col = par ? EQ_COL[n.i] : ACCENT, seld = par && n.i === EQ.sel;
    g.beginPath(); g.arc(x, y, hot ? 9 : 7, 0, 6.2832);
    g.fillStyle = n.on && e.on ? (par ? col : hot ? '#fff' : '#f0f2f5') : '#191c22'; g.fill();
    g.strokeStyle = n.on ? (seld ? '#fff' : col) : '#646d7c'; g.lineWidth = seld ? 2.5 : 2; g.stroke();
    if (par) { g.fillStyle = n.on && e.on ? '#111317' : '#a0a8b6'; g.font = '700 9.5px Segoe UI'; g.textAlign = 'center'; g.fillText(n.i + 1, x, y + 3.5); }
    if (hot) {
      const txt = `${eqHz(n.f)}Hz${n.gain ? ' · ' + eqDb(n.g) + ' dB' : ''}${par && EQ_HASQ[e.p[n.i].type] ? ' · ' + I18N.tr(eqQWord(e.p[n.i].q)).toLowerCase() : ''}`;
      g.font = '600 11.5px Segoe UI'; g.textAlign = 'center'; g.fillStyle = EQG[2];
      g.fillText(txt, clamp(x, x0 + 60, x1 - 60), y < 40 ? y + 26 : y - 15);
    }
  }
  /* medidor de pico e indicadores */
  const pk = Engine.peak(), pe = $('#eqPeak');
  if (pe) {
    EQ.pk = Math.max(pk, EQ.pk * Math.exp(-dt / 0.9));
    const pos = v => clamp((20 * Math.log10(Math.max(1e-4, v)) + 48) / 54, 0, 1) * 100;       // −48…+6 dB
    pe.style.clipPath = `inset(0 ${100 - pos(pk)}% 0 0)`;
    $('#eqHold').style.left = pos(EQ.pk) + '%';
    $('#eqClip').classList.toggle('on', EQ.pk >= 1);
    $('#eqLim').classList.toggle('on', Engine.limiting < -0.5);
    $('#eqDbfs').textContent = EQ.pk > 1e-4 ? eqDb(20 * Math.log10(EQ.pk)) + ' dB' : '';
  }
}
