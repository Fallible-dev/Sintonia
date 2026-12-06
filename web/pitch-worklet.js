/* Cambio de tono sin tocar el tempo, en directo.
   El audio se reconstruye con granos cortos (46 ms) que se solapan a la mitad. Cada grano lee lo que entra un
   poco más deprisa (o más despacio) de lo que llega, y por eso suena más agudo (o más grave) sin acelerarse.
   Como un grano que lee más deprisa acabaría alcanzando al presente, cada cierto tiempo hay que saltar atrás
   (o adelante): el salto se hace al punto que más se parece al que se estaba leyendo, para que no se note.
   Retraso medio: unos 16–23 ms, que el motor descuenta al sincronizar. */
class CabinaPitch extends AudioWorkletProcessor {
  static get parameterDescriptors() { return [{ name: 'ratio', defaultValue: 1, minValue: 0.5, maxValue: 2, automationRate: 'k-rate' }]; }
  constructor() {
    super();
    this.N = 16384; this.M = this.N - 1;
    this.b0 = new Float32Array(this.N); this.b1 = new Float32Array(this.N); this.bm = new Float32Array(this.N);
    this.G = 2048; this.H = 1024; this.S = 512; this.L = 512;
    this.win = new Float32Array(this.G);
    for (let i = 0; i < this.G; i++) this.win[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / this.G);
    this.w = 0; this.hop = 0; this.k = 0;
    this.gp = [0, 0]; this.ga = [this.G, this.G];
  }
  start(ratio) {
    const M = this.M, S = this.S, L = this.L, bm = this.bm, G = this.G;
    const nom = this.w - (S + Math.max(0, (ratio - 1) * G) + 64), o = this.k, n = 1 - o;
    let p = nom;
    if (this.ga[o] < G) {
      const cont = this.gp[o] + this.ga[o] * ratio;      // por dónde va leyendo el grano anterior
      if (Math.abs(cont - nom) <= S) p = cont;           // aún hay margen: se sigue sin costura
      else {
        const lo = ratio > 1 ? nom - S : nom, c0 = Math.floor(cont);
        let best = -Infinity, bp = Math.floor(nom);
        for (let c = 0; c <= S; c += 2) {
          const q = Math.floor(lo + c);
          let s = 0, en = 1e-9;
          for (let j = 0; j < L; j += 2) { const y = bm[(q - j) & M]; s += y * bm[(c0 - j) & M]; en += y * y; }
          const sc = s / Math.sqrt(en);
          if (sc > best) { best = sc; bp = q; }
        }
        p = bp + (cont - c0);
      }
    }
    this.gp[n] = p; this.ga[n] = 0; this.k = n;
  }
  process(inputs, outputs, params) {
    const inp = inputs[0], out = outputs[0], M = this.M, G = this.G, H = this.H, b0 = this.b0, b1 = this.b1, bm = this.bm, win = this.win;
    const ratio = params.ratio[0], n = out[0].length, o0 = out[0], o1 = out[1] || out[0], x0 = inp[0], x1 = inp[1] || inp[0];
    const gp = this.gp, ga = this.ga;
    for (let i = 0; i < n; i++) {
      const wi = this.w & M, l0 = x0 ? x0[i] : 0, r0 = x1 ? x1[i] : 0;
      b0[wi] = l0; b1[wi] = r0; bm[wi] = (l0 + r0) * 0.5;
      if (this.hop === 0) this.start(ratio);
      let l = 0, r = 0;
      for (let g = 0; g < 2; g++) {
        const a = ga[g];
        if (a >= G) continue;
        const pos = gp[g] + a * ratio, i0 = Math.floor(pos), f = pos - i0, p = i0 & M, q = (i0 + 1) & M, wn = win[a];
        l += wn * (b0[p] + (b0[q] - b0[p]) * f);
        r += wn * (b1[p] + (b1[q] - b1[p]) * f);
        ga[g] = a + 1;
      }
      o0[i] = l; o1[i] = r;
      this.hop = this.hop + 1 === H ? 0 : this.hop + 1;
      this.w++;
    }
    return true;
  }
}
registerProcessor('cabina-pitch', CabinaPitch);
