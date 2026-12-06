/* Recoge el sonido que le llega y lo entrega en trozos de un segundo, entrelazado (izquierda, derecha). */
class CabinaRec extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = false; this.buf = new Float32Array(sampleRate * 2); this.n = 0;
    this.port.onmessage = e => {
      if (e.data === 'start') { this.on = true; this.n = 0; }
      else { this.on = false; this.flush(); this.port.postMessage(null); }
    };
  }
  flush() {
    if (!this.n) return;
    const b = this.buf.slice(0, this.n);
    this.port.postMessage(b, [b.buffer]);
    this.n = 0;
  }
  process(inputs) {
    if (!this.on) return true;
    const ch = inputs[0], l = ch && ch[0], r = (ch && ch[1]) || l, len = l ? l.length : 128;
    if (this.n + len * 2 > this.buf.length) this.flush();
    const b = this.buf; let n = this.n;
    if (l) for (let i = 0; i < len; i++) { b[n++] = l[i]; b[n++] = r[i]; }
    else for (let i = 0; i < len * 2; i++) b[n++] = 0;      // sin señal también cuenta: es silencio
    this.n = n;
    return true;
  }
}
registerProcessor('cabina-rec', CabinaRec);
