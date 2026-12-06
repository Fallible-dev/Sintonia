"""Análisis de audio de Cabina: BPM, rejilla de beats, tonalidad, energía,
puntos de corte (intro / outro), sonoridad, huella tímbrica y forma de onda.

Solo depende de numpy y ffmpeg (para decodificar).
"""
import os
import shutil
import subprocess
import sys

# Un hilo por proceso: el paralelismo lo ponen los procesos de trabajo.
for _v in ("OMP_NUM_THREADS", "OPENBLAS_NUM_THREADS", "MKL_NUM_THREADS"):
    os.environ.setdefault(_v, "1")

import numpy as np  # noqa: E402

rfft = np.fft.rfft


def uniform_filter1d(x, size):
    """Media móvil centrada con los bordes reflejados (como scipy.ndimage.uniform_filter1d), solo con numpy."""
    x = np.asarray(x)
    size = int(size)
    if size <= 1 or not len(x):
        return x.copy()
    left = size // 2
    xp = np.pad(x.astype(np.float64), (left, size - 1 - left), mode="symmetric")
    c = np.concatenate(([0.0], np.cumsum(xp)))
    return ((c[size:] - c[:-size]) / size).astype(x.dtype if x.dtype.kind == "f" else np.float64)


def dct(x, type=2, norm="ortho", axis=1):  # noqa: A002
    """DCT-II ortonormal a lo largo de las columnas (la que usaba de scipy.fft)."""
    x = np.asarray(x)
    n = x.shape[1]
    k = np.arange(n)[:, None]
    m = np.cos(np.pi * (2 * np.arange(n)[None, :] + 1) * k / (2 * n)) * np.sqrt(2.0 / n)
    m[0] *= np.sqrt(0.5)
    return (x.astype(np.float64) @ m.T).astype(x.dtype if x.dtype.kind == "f" else np.float64)


SR = 11025
HOP = 128
NFFT = 1024
FR = SR / HOP          # fotogramas por segundo (~86)
NMEL = 40
MAX_SECONDS = 20 * 60  # las pistas más largas no se analizan
PEAKS = 1000

_NO_WINDOW = 0x08000000 if sys.platform == "win32" else 0


def _mel_filterbank():
    def hz2mel(f):
        return 2595 * np.log10(1 + f / 700)

    def mel2hz(m):
        return 700 * (10 ** (m / 2595) - 1)

    freqs = np.fft.rfftfreq(NFFT, 1 / SR)
    pts = mel2hz(np.linspace(hz2mel(30), hz2mel(SR / 2), NMEL + 2))
    fb = np.zeros((NMEL, len(freqs)), np.float32)
    for i in range(NMEL):
        lo, c, hi = pts[i:i + 3]
        fb[i] = np.clip(np.minimum((freqs - lo) / (c - lo), (hi - freqs) / (hi - c)), 0, None)
    return fb, pts[1:-1]


FB, MEL_HZ = _mel_filterbank()
N_BASS = int(np.searchsorted(MEL_HZ, 160))  # bandas por debajo de ~160 Hz


FFMPEG = shutil.which("ffmpeg")


def _decode_ffmpeg(path):
    cmd = [FFMPEG, "-v", "error", "-nostdin", "-threads", "1", "-i", path, "-vn", "-ac", "1",
           "-ar", str(SR), "-f", "s16le", "-"]
    p = subprocess.run(cmd, capture_output=True, creationflags=_NO_WINDOW)
    return np.frombuffer(p.stdout, np.int16).astype(np.float32) / 32768.0


def resample_poly(x, up, down, axis=0):
    """Remuestreo polifásico (filtro FIR con ventana de Kaiser), equivalente a scipy.signal.resample_poly
    pero solo con numpy: así el programa no tiene que cargar con scipy (70 MB)."""
    from math import gcd
    x = np.asarray(x, np.float32)
    if axis != 0:
        raise ValueError("solo a lo largo del primer eje")
    g = gcd(int(up), int(down))
    up, down = int(up) // g, int(down) // g
    if up == 1 and down == 1:
        return x.copy()
    half = 10 * max(up, down)
    k = np.arange(-half, half + 1)
    h = np.sinc(k / max(up, down)) * np.kaiser(2 * half + 1, 5.0)
    h = (h / h.sum() * up).astype(np.float32)
    n_in = x.shape[0]
    n_out = -(-n_in * up // down)
    taps_max = 2 * half // up + 1
    pad = taps_max + 1
    z = np.zeros((pad + down + 2,) + x.shape[1:], np.float32)
    xp = np.concatenate([z[:pad], x, z])
    y = np.zeros((n_out,) + x.shape[1:], np.float32)
    for n0 in range(min(up, n_out)):                      # una fase del filtro por cada resto de la división
        c0 = n0 * down + half
        acc = y[n0::up]
        last = (len(acc) - 1) * down + 1
        for j, hj in enumerate(h[c0 % up::up]):
            a = c0 // up - j + pad
            acc += hj * xp[a:a + last:down]
    return y


def _decode_sndfile(path):
    """Decodifica con libsndfile (MP3, FLAC, WAV, OGG) y remuestrea. No necesita ffmpeg."""
    from math import gcd

    import soundfile as sf
    y, sr = sf.read(path, dtype="float32", always_2d=True)
    y = y.mean(1)
    if sr != SR:
        g = gcd(int(sr), SR)
        y = resample_poly(y, SR // g, int(sr) // g).astype(np.float32)
    return y


def decode(path):
    """Audio mono a 11 kHz. Usa ffmpeg si está instalado (admite más formatos); si no, libsndfile."""
    y = np.zeros(0, np.float32)
    if FFMPEG:
        y = _decode_ffmpeg(path)
    if len(y) < SR * 15:
        try:
            y = _decode_sndfile(path)
        except Exception:  # noqa: BLE001
            pass
    if len(y) < SR * 15:
        raise ValueError("audio demasiado corto o ilegible")
    return y


def melspec(y):
    pad = NFFT // 2
    yp = np.pad(y, (pad, pad))
    frames = np.lib.stride_tricks.sliding_window_view(yp, NFFT)[::HOP]
    n = len(frames)
    win = np.hanning(NFFT).astype(np.float32)
    out = np.empty((n, NMEL), np.float32)
    for s in range(0, n, 2048):
        X = rfft(frames[s:s + 2048] * win, axis=1)
        out[s:s + 2048] = (X.real ** 2 + X.imag ** 2) @ FB.T
    return out


# ---------------------------------------------------------------- tempo

def _fold(o, bpm, nb):
    """Histograma de la envolvente de ataques plegada sobre el periodo del beat."""
    period = 60 * FR / bpm
    idx = ((np.arange(len(o)) % period) * (nb / period)).astype(np.int32) % nb
    h = np.bincount(idx, weights=o, minlength=nb)
    return (h + np.roll(h, 1) + np.roll(h, -1)) / 3


def _fold_score(o, bpm):
    h = _fold(o, bpm, 48)
    return h.max() / (h.mean() + 1e-9)


def tempo(o):
    """Devuelve (bpm, confianza, primer_beat_en_segundos)."""
    n = len(o)
    x = o - o.mean()
    nf = 1 << int(np.ceil(np.log2(2 * n)))
    F = np.fft.rfft(x, nf)
    ac = np.fft.irfft(F * np.conj(F))[: n // 2]
    ac = ac / (ac[0] + 1e-9)
    lag_axis = np.arange(len(ac))
    bpms = np.arange(60, 200.01, 0.25)
    lags = 60 * FR / bpms
    s = sum(np.interp(m * lags, lag_axis, ac) / m for m in (1, 2, 3, 4))
    prior = np.exp(-0.5 * (np.log2(bpms / 122) / 0.7) ** 2)
    coarse = bpms[np.argmax(s * prior)]

    cands = np.arange(coarse - 2, coarse + 2.001, 0.05)
    sc = [_fold_score(o, b) for b in cands]
    b1 = cands[int(np.argmax(sc))]
    cands = np.arange(b1 - 0.06, b1 + 0.0601, 0.004)
    sc = [_fold_score(o, b) for b in cands]
    best = cands[int(np.argmax(sc))]
    conf = max(sc)
    # La música producida suele ir a BPM enteros: si encaja, lo preferimos.
    for step in (1.0, 0.5):
        r = round(best / step) * step
        if abs(r - best) < 0.06 and _fold_score(o, r) >= 0.97 * conf:
            best = r
            break
    nb = 64
    h = _fold(o, best, nb)
    k = int(np.argmax(h))
    a, b, c = h[(k - 1) % nb], h[k], h[(k + 1) % nb]
    off = 0.5 * (a - c) / (a - 2 * b + c) if (a - 2 * b + c) != 0 else 0.0
    period = 60 * FR / best
    first = ((k + 0.5 + off) / nb * period) / FR
    return float(best), float(conf), float(first % (60 / best))


# ---------------------------------------------------------------- tonalidad

_MAJ = np.array([6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88])
_MIN = np.array([6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17])


def key(y):
    """Tonalidad en notación Camelot (p. ej. '8A') y confianza."""
    N, hop = 8192, 4096
    frames = np.lib.stride_tricks.sliding_window_view(y, N)[::hop]
    win = np.hanning(N).astype(np.float32)
    S = np.zeros(N // 2 + 1, np.float64)
    for s in range(0, len(frames), 128):
        S += np.abs(rfft(frames[s:s + 128] * win, axis=1)).sum(0)
    freqs = np.fft.rfftfreq(N, 1 / SR)
    sel = (freqs >= 65) & (freqs <= 2000)
    S, f = S[sel], freqs[sel]
    S = S / (uniform_filter1d(S, 301) + 1e-9)          # blanqueo espectral
    S = np.maximum(S - 1.0, 0)                          # solo picos
    midi = 69 + 12 * np.log2(f / 440)
    best_d, best_e = 0.0, -1.0
    for d in np.arange(-0.5, 0.5, 0.05):                # afinación
        dev = midi - d - np.round(midi - d)
        e = float((S * np.cos(np.pi * dev) ** 6).sum())
        if e > best_e:
            best_d, best_e = d, e
    m = midi - best_d
    pc = np.round(m).astype(int) % 12
    w = S * np.cos(np.pi * (m - np.round(m))) ** 6
    chroma = np.bincount(pc, weights=w, minlength=12)
    chroma = chroma / (chroma.sum() + 1e-9)
    scores = []
    for tonic in range(12):
        c = np.roll(chroma, -tonic)
        scores.append((np.corrcoef(c, _MAJ)[0, 1], tonic, "B"))
        scores.append((np.corrcoef(c, _MIN)[0, 1], tonic, "A"))
    scores.sort(reverse=True)
    top, tonic, mode = scores[0]
    num = (tonic * 7 + (8 if mode == "B" else 5)) % 12 or 12
    return f"{num}{mode}", float(top - scores[1][0])


# ---------------------------------------------------------------- cortes

def cues(mel, bpm, first_beat):
    """Inicio y fin del sonido, final de la intro y comienzo de la outro (segundos)."""
    rms = np.sqrt(mel.sum(1))
    bass = np.sqrt(mel[:, :N_BASS].sum(1))
    w = int(FR * 2)
    sm, smb = uniform_filter1d(rms, w), uniform_filter1d(bass, w)
    ref, refb = np.percentile(sm, 80) + 1e-9, np.percentile(smb, 80) + 1e-9
    audible = np.nonzero(uniform_filter1d(rms, int(FR * 0.1)) > 0.04 * ref)[0]
    start, end = int(audible[0]), int(audible[-1])
    lvl_raw = 0.5 * rms / ref + 0.5 * bass / refb
    lvl = 0.5 * sm / ref + 0.5 * smb / refb
    hi = (lvl >= 0.7).astype(np.float32)
    W = int(FR * 8)
    dens = uniform_filter1d(hi, W)                       # centrado en ±4 s
    n = len(hi)
    half = int(FR * 0.5)
    cs = np.concatenate([[0], np.cumsum(lvl_raw)])

    def step(f):                                         # salto de nivel alrededor de f
        a, b, c = max(0, f - half), f, min(n, f + half)
        return (cs[c] - cs[b]) / max(1, c - b) - (cs[b] - cs[a]) / max(1, b - a)

    def refine(f, sign):
        lo, hi_ = max(start, f - int(FR * 2)), min(end, f + int(FR * 2))
        if hi_ <= lo:
            return f
        return max(range(lo, hi_, 4), key=lambda g: sign * step(g))

    intro = start
    ahead = np.nonzero(dens[min(n - 1, start + W // 2):] >= 0.8)[0]
    if len(ahead):
        cand = start + int(ahead[0])
        if cand - start > FR * 3 and cand < start + 0.4 * (end - start):
            intro = refine(cand, +1)
    outro = end
    behind = np.nonzero(dens[:max(1, end - W // 2)] >= 0.8)[0]
    if len(behind):
        cand = int(behind[-1]) + W // 2
        if end - cand > FR * 3 and cand > start + 0.55 * (end - start):
            outro = refine(cand, -1)

    period = 60 / bpm

    def snap(fr):
        t = fr / FR
        return first_beat + round((t - first_beat) / period) * period

    return (max(0.0, snap(start)) if start > FR * 0.3 else max(0.0, first_beat - period * round(first_beat / period)),
            max(0.0, snap(intro)), min(snap(outro), end / FR), end / FR)


# ---------------------------------------------------------------- energía y estructura

VERSION = 2            # versión del análisis: al subirla, lo ya analizado se completa en segundo plano


def energy_feats(mel, flux, o, a, b, bpm, loud_db):
    """Rasgos de los que sale la energía percibida. No se combinan aquí: el servidor los compara
    con los del resto de la biblioteca y los pesa (y aprende de las correcciones a mano).
    [golpes por segundo, fuerza del bombo, densidad, brillo, sonoridad, peso de graves, tempo]"""
    body = mel[a:b]
    ob = o[a:b]
    thr = 0.3 * np.percentile(ob, 95) + 1e-9
    pk = (ob[1:-1] > ob[:-2]) & (ob[1:-1] >= ob[2:]) & (ob[1:-1] > thr)
    rate = pk.sum() / max(1.0, (b - a) / FR)                       # golpes claros por segundo
    tot = body.sum(1)
    lb = np.log(body[:, :N_BASS].sum(1) + 0.05 * np.median(tot) + 1e-12)   # relativo al nivel de la propia pista
    kick = np.maximum(0, np.diff(lb)).mean() * FR                    # cuánto y cuán a menudo golpean los graves
    rms = np.sqrt(body.sum(1))
    dens = np.median(rms) / (np.percentile(rms, 95) + 1e-9)          # 1 = siempre lleno; bajo = con muchos huecos
    total = body.sum(1) + 1e-9
    bright = np.log((body * MEL_HZ).sum() / total.sum())
    bass = (body[:, :N_BASS].sum(1) / total).mean()
    t = bpm
    while t < 85:
        t *= 2
    while t >= 170:
        t /= 2
    return np.array([rate, kick, dens, bright, loud_db, bass, np.log2(t)], np.float32)


def structure(mel, bpm, first_beat, start, end, steady):
    """Divide la pista en tramos altos, medios y bajos alineados con las frases (16 beats).
    Devuelve {"ph": inicio de una frase, "s": [[segundo, nivel 0-2], …]}; sin pulso estable, bloques de 4 s."""
    rms = np.sqrt(mel.sum(1))
    bass = np.sqrt(mel[:, :N_BASS].sum(1))
    period = 60.0 / bpm if steady else 0.5
    nb = int((end - first_beat) / period)
    k0 = int(np.ceil((start - first_beat) / period))
    if nb - k0 < 48:
        return {"ph": None, "s": []}
    edges = np.clip(((first_beat + np.arange(k0, nb + 1) * period) * FR).astype(int), 0, len(rms) - 1)
    cr, cb = np.concatenate([[0], np.cumsum(rms)]), np.concatenate([[0], np.cumsum(bass)])
    w = np.maximum(1, np.diff(edges))
    L, B = (cr[edges[1:]] - cr[edges[:-1]]) / w, (cb[edges[1:]] - cb[edges[:-1]]) / w      # nivel y graves por beat
    L, B = L / (np.percentile(L, 90) + 1e-9), B / (np.percentile(B, 90) + 1e-9)
    n = len(L)
    cl, cbb = np.concatenate([[0], np.cumsum(L)]), np.concatenate([[0], np.cumsum(B)])
    blk = 16 if steady else 8

    def mean(c, i, j):
        i, j = max(0, i), min(n, j)
        return (c[j] - c[i]) / max(1, j - i)
    off = 0
    if steady:                                           # la frase empieza donde más cambia la música cada 16 beats
        nov = np.array([abs(mean(cl, i, i + 8) - mean(cl, i - 8, i)) + abs(mean(cbb, i, i + 8) - mean(cbb, i - 8, i)) for i in range(n)])
        off = int(np.argmax([nov[k::16].sum() for k in range(16)]))
    out, prev = [], None
    i = off - blk if off else 0
    while i < n:
        j = i + blk
        if j > 0 and min(n, j) - max(0, i) >= blk // 2:
            lv, bs = mean(cl, i, j), mean(cbb, i, j)
            if prev == 2 and lv >= 0.62 and bs >= 0.5:     # con histéresis: un tramo alto no se corta por poco
                c = 2
            elif prev == 0 and (bs < 0.42 or lv < 0.52):
                c = 0
            else:
                c = 2 if (lv >= 0.72 and bs >= 0.6) else 0 if (bs < 0.35 or lv < 0.45) else 1
            if c != prev:
                out.append([round(first_beat + (k0 + max(0, i)) * period, 3), c])
                prev = c
        i = j
    ph = first_beat + (k0 + off) * period if steady else None
    return {"ph": None if ph is None else round(ph, 4), "s": out}


# ---------------------------------------------------------------- todo junto

def analyze(path, grid=None):
    y = decode(path)
    duration = len(y) / SR
    if duration > MAX_SECONDS:
        raise ValueError("pista demasiado larga para analizar")
    mel = melspec(y)
    logmel = np.log1p(mel)
    flux = np.maximum(0, np.diff(logmel, axis=0, prepend=logmel[:1])).sum(1)
    o = np.maximum(0, flux - uniform_filter1d(flux, int(FR * 0.4) | 1))

    bpm, conf, first_beat = tempo(o)
    if grid:                                             # rejilla ya fijada (quizá corregida a mano): se respeta
        bpm, first_beat, conf = float(grid[0]), float(grid[1]), float(grid[2])
    keycode, key_conf = key(y)
    start, intro, outro, end = cues(mel, bpm, first_beat)

    a, b = int(start * FR), max(int(start * FR) + 10, int(end * FR))
    body, body_mel = slice(a, b), mel[a:b]
    total = body_mel.sum(1) + 1e-9
    centroid = (body_mel * MEL_HZ).sum(1) / total
    bass_ratio = body_mel[:, :N_BASS].sum(1) / total
    geo = np.exp(np.log(body_mel + 1e-9).mean(1))
    flat = geo / (body_mel.mean(1) + 1e-9)
    mfcc = dct(np.log(body_mel + 1e-6), type=2, norm="ortho", axis=1)[:, :13]
    loud_db = 20 * np.log10(np.sqrt(np.mean(y[int(start * SR):int(end * SR)] ** 2)) + 1e-6)
    fl = flux[body]
    feat = np.concatenate([
        mfcc.mean(0), mfcc.std(0),
        [np.log(centroid.mean()), centroid.std() / centroid.mean(), flat.mean(),
         bass_ratio.mean(), fl.mean(), fl.std() / (fl.mean() + 1e-9),
         np.log(conf), np.log2(bpm)],
    ]).astype(np.float32)
    efeat = energy_feats(mel, flux, o, a, b, bpm, loud_db)
    sect = structure(mel, bpm, first_beat, start, end, conf >= 4.0)
    energy_raw = 0.6 * loud_db + 8 * np.log10(fl.mean() + 1e-3) + 0.004 * centroid.mean()

    # forma de onda: amplitud y proporción de graves por segmento
    seg = len(y) // PEAKS
    amp = np.abs(y[: seg * PEAKS]).reshape(PEAKS, seg).max(1)
    amp = np.clip(amp / (amp.max() + 1e-9) * 255, 0, 255).astype(np.uint8)
    fseg = np.linspace(0, len(mel), PEAKS + 1).astype(int)
    cb = np.concatenate([[0], np.cumsum(mel[:, :N_BASS].sum(1))])
    ct = np.concatenate([[0], np.cumsum(mel.sum(1))])
    ratio = (cb[fseg[1:]] - cb[fseg[:-1]]) / (ct[fseg[1:]] - ct[fseg[:-1]] + 1e-9)
    col = np.clip(ratio * 255, 0, 255).astype(np.uint8)

    return {
        "duration": duration, "bpm": round(bpm, 3), "conf": round(conf, 3),
        "first_beat": round(first_beat, 4), "key": keycode, "key_conf": round(key_conf, 3),
        "start": round(start, 3), "intro": round(intro, 3), "outro": round(outro, 3),
        "end": round(end, 3), "energy_raw": float(energy_raw), "loud": round(float(loud_db), 2),
        "feat": feat.tobytes(), "peaks": amp.tobytes() + col.tobytes(),
        "efeat": efeat.tobytes(), "sect": sect,
    }


def analyze_safe(tid, path, grid=None):
    """Punto de entrada para los procesos de trabajo."""
    try:
        return tid, analyze(path, grid), None
    except Exception as e:  # noqa: BLE001
        return tid, None, f"{type(e).__name__}: {e}"


def worker_init():
    """Baja la prioridad del proceso para no molestar a la reproducción."""
    if sys.platform == "win32":
        try:
            import ctypes
            k = ctypes.windll.kernel32
            k.SetPriorityClass(k.GetCurrentProcess(), 0x00004000)
        except Exception:  # noqa: BLE001
            pass
