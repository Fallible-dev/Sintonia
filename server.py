"""Cabina: servidor local (biblioteca, análisis en segundo plano y sugerencias de mezcla).

Uso:  python cabina.py [--port 8770] [--no-browser] [--paused]
(se arranca desde cabina.py para que los procesos de análisis no carguen este módulo)
"""
import argparse
import io
import json
import os
import re
import sqlite3
import sys
import threading
import time
import webbrowser
from collections import deque
from concurrent.futures import ProcessPoolExecutor
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

import numpy as np

import analysis

# Empaquetada con PyInstaller, los archivos de la app están en la carpeta temporal _MEIPASS.
FROZEN = getattr(sys, "frozen", False)
ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
WEB = ROOT / "web"
DATA = Path(os.environ.get("CABINA_DATA", Path.home() / ".cabina"))
THUMBS = DATA / "thumbs"
AUDIO_EXT = {".mp3": "audio/mpeg", ".flac": "audio/flac", ".wav": "audio/wav",
             ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".opus": "audio/ogg", ".aac": "audio/aac"}
LIST_EXT = {".m3u", ".m3u8"}
SCAN_VERSION = 4            # al subirlo se vuelven a leer las etiquetas (sin repetir el análisis)
STATIC_TYPES = {".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
                ".css": "text/css; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png",
                ".ico": "image/x-icon", ".webmanifest": "application/manifest+json"}

# ------------------------------------------------------------------ estilos
# Cada género se agrupa en una familia de estilo. El Auto DJ no cruza familias sin afinidad.

FAMILIES = ["Metal", "Tekno y trance", "Bass", "Latina", "Reggae y dub", "Hip hop", "Rock", "Jazz",
            "Electrónica", "Soul, funk y disco", "Downtempo", "Folk y cantautor", "Pop", "Clásica"]
_RULES = [  # gana la primera que encaje
    (0, r"metal|doom|stoner|sludge|screamo|thrash|grind|hardcore punk|post-hardcore|melodic hardcore|\bemo\b|rapcore"),
    (1, r"tekno|hardcore|frenchcore|rave|hard ?trance|gabber|hardtek|hardstyle|psytrance|psy-|goa|trance"),
    (2, r"drum ?(and|&|n) ?bass|\bdnb\b|jungle|dubstep|breakbeat|breaks"),
    (3, r"reggaet|cumbia|salsa|merengue|bachata|latin|latij|ranchera|samba|brasil|mpb|bolero|urbano"),
    (4, r"reggae|\bdub\b|\bska\b|rocksteady|dancehall"),
    (5, r"hip.?hop|\brap\b|\btrap\b|g-funk"),
    (6, r"rock|punk|grunge|indie|alternativ|new wave|britpop|garage|surf|billy|ロック|shoegaze|british invasion|jam band"),
    (7, r"jazz|swing|bossa"),
    (12, r"pop|ポップス"),
    (8, r"techno|house|electr|minimal|acid|dance|new beat|\bedm\b|synth|industrial|idm"),
    (9, r"soul|funk|disco|blues|motown|afrobeat|r&b|doo wop|highlife|gospel"),
    (10, r"chill|ambient|trip.?hop|downtempo|lo-fi|easy listening|new age"),
    (11, r"flamenco|folk|singer|cantautor|songwriter|celt|country|americana|bluegrass|world|gaita|medieval|rumba|rai\b|african|copla|fado"),
    (13, r"classical|orchestral|klassik|clásica|classic$|opera|barroc"),
]
_RULES = [(f, re.compile(rx)) for f, rx in _RULES]
_AFF = np.eye(len(FAMILIES))
for _a, _b, _v in [(1, 8, .6), (8, 2, .4), (1, 2, .35), (8, 9, .4), (8, 12, .35), (8, 10, .35), (0, 6, .5),
                   (6, 12, .4), (6, 9, .4), (6, 11, .35), (4, 5, .35), (4, 10, .35), (5, 3, .4), (5, 9, .45),
                   (3, 12, .4), (11, 12, .35), (7, 9, .6), (7, 10, .35), (9, 12, .4), (11, 13, .3), (10, 13, .3),
                   (7, 11, .3), (3, 9, .3)]:
    _AFF[_a, _b] = _AFF[_b, _a] = _v
_FAM_CACHE = {}


def family_of(genre):
    g = (genre or "").lower()
    if g not in _FAM_CACHE:
        _FAM_CACHE[g] = next((f for f, rx in _RULES if rx.search(g)), -1) if g else -1
    return _FAM_CACHE[g]


# ------------------------------------------------------------------ datos

DATA.mkdir(parents=True, exist_ok=True)
THUMBS.mkdir(exist_ok=True)
CONFIG_PATH = DATA / "config.json"
CONFIG = {"folders": [str(Path.home() / "Music")],
          "workers": max(1, (os.cpu_count() or 2) // 2)}
if CONFIG_PATH.exists():
    CONFIG.update(json.loads(CONFIG_PATH.read_text("utf-8")))


def save_config():
    CONFIG_PATH.write_text(json.dumps(CONFIG, indent=2, ensure_ascii=False), "utf-8")


LOCK = threading.RLock()
DB = sqlite3.connect(DATA / "cabina.db", check_same_thread=False)
DB.executescript("""
CREATE TABLE IF NOT EXISTS tracks(
  id INTEGER PRIMARY KEY, path TEXT UNIQUE, mtime REAL, size INTEGER,
  title TEXT, artist TEXT, album TEXT, genre TEXT, genre_src TEXT, year TEXT, duration REAL,
  bpm REAL, conf REAL, key TEXT, energy_raw REAL,
  start REAL, intro REAL, outro REAL, end REAL, first_beat REAL,
  feat BLOB, peaks BLOB, status INTEGER DEFAULT 0, err TEXT,
  liked INTEGER DEFAULT 0, plays INTEGER DEFAULT 0, added REAL, rev INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS lists(id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE IF NOT EXISTS list_items(list INTEGER, track INTEGER, pos INTEGER);
CREATE TABLE IF NOT EXISTS file_lists(id INTEGER PRIMARY KEY, path TEXT UNIQUE, name TEXT);
""")
for _col in ("trackno INTEGER DEFAULT 0", "last_played REAL DEFAULT 0", "albumartist TEXT DEFAULT ''",
             "family INTEGER DEFAULT -1", "family_src TEXT DEFAULT ''", "loud REAL"):
    try:
        DB.execute(f"ALTER TABLE tracks ADD COLUMN {_col}")
    except sqlite3.OperationalError:
        pass
DB.commit()
REV = [DB.execute("SELECT COALESCE(MAX(rev),0) FROM tracks").fetchone()[0]]
STYLE_REV = [0]             # cambia cuando cambia algo que afecta a las mezclas
STATE = {"scanning": False, "paused": False}


def q(sql, args=()):
    with LOCK:
        return DB.execute(sql, args).fetchall()


def run(sql, args=()):
    with LOCK:
        cur = DB.execute(sql, args)
        DB.commit()
        return cur


def bump():
    REV[0] += 1
    return REV[0]


# ------------------------------------------------------------------ escaneo

def clean_genre(g):
    g = re.split(r"[;/,|]", g or "")[0].strip()
    if len(g) > 40 or any(ord(c) < 32 for c in g):      # etiquetas corruptas
        return ""
    return g.title() if g.islower() or g.isupper() else g


def fix_text(s):
    """Arregla etiquetas UTF-8 guardadas como Latin-1 («CamarÃ³n» → «Camarón»)."""
    if "Ã" in s or "Â" in s:
        try:
            return s.encode("cp1252").decode("utf-8")
        except (UnicodeEncodeError, UnicodeDecodeError):
            pass
    return s


def _num(s):
    m = re.match(r"\s*(\d+)", s or "")
    return int(m.group(1)) if m else 0


def read_tags(path):
    t = {"title": "", "artist": "", "album": "", "genre": "", "year": "", "duration": 0.0,
         "trackno": 0, "albumartist": ""}
    try:
        import mutagen
        m = mutagen.File(path, easy=True)
        if m is not None:
            def g(k):
                try:
                    v = m.get(k)
                    return fix_text(str(v[0]).strip()) if v else ""
                except Exception:  # noqa: BLE001
                    return ""
            t.update(title=g("title"), artist=g("artist"), album=g("album"),
                     genre=clean_genre(g("genre")), year=g("date")[:4], albumartist=g("albumartist"),
                     trackno=_num(g("discnumber")) * 1000 + _num(g("tracknumber")))
            t["duration"] = float(getattr(m.info, "length", 0) or 0)
    except Exception:  # noqa: BLE001
        pass
    if not t["artist"] and " - " in t["title"]:                  # «Artista - Título» metido en el título
        t["artist"], t["title"] = (x.strip() for x in t["title"].split(" - ", 1))
    if not t["title"]:
        stem = re.sub(r"\s*\[[\w-]{11}\]$", "", Path(path).stem)   # id de YouTube
        if " - " in stem and not t["artist"]:
            t["artist"], t["title"] = (s.strip() for s in stem.split(" - ", 1))
        else:
            t["title"] = stem
    return t


def scan():
    STATE["scanning"] = True
    try:
        known = {r[0]: r[1:] for r in q("SELECT path,id,mtime,size FROM tracks")}
        force = CONFIG.get("scan_version") != SCAN_VERSION
        seen, lists, n = set(), [], 0
        for folder in CONFIG["folders"]:
            for dirpath, _dirs, files in os.walk(folder):
                for f in files:
                    ext = os.path.splitext(f)[1].lower()
                    p = os.path.join(dirpath, f)
                    if ext in LIST_EXT:
                        lists.append(p)
                        continue
                    if ext not in AUDIO_EXT:
                        continue
                    try:
                        st = os.stat(p)
                    except OSError:
                        continue
                    seen.add(p)
                    k = known.get(p)
                    same = bool(k and abs(k[1] - st.st_mtime) < 1 and k[2] == st.st_size)
                    if same and not force:
                        continue
                    t = read_tags(p)
                    fam = family_of(t["genre"])
                    keep = "tracks.genre_src='user' OR (excluded.genre='' AND tracks.genre_src='est')"
                    with LOCK:
                        # el género corregido a mano (genre_src='user') y el estimado se respetan
                        DB.execute(
                            "INSERT INTO tracks(path,mtime,size,title,artist,album,genre,genre_src,year,duration,"
                            "trackno,albumartist,family,family_src,added,rev,status)"
                            " VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0) ON CONFLICT(path) DO UPDATE SET"
                            " mtime=excluded.mtime,size=excluded.size,title=excluded.title,artist=excluded.artist,"
                            "album=excluded.album,year=excluded.year,duration=excluded.duration,"
                            "trackno=excluded.trackno,albumartist=excluded.albumartist,rev=excluded.rev,"
                            f"genre=CASE WHEN {keep} THEN tracks.genre ELSE excluded.genre END,"
                            "family=CASE WHEN tracks.genre_src='user' OR excluded.genre='' THEN tracks.family ELSE excluded.family END,"
                            "family_src=CASE WHEN tracks.genre_src='user' OR excluded.genre='' THEN tracks.family_src ELSE excluded.family_src END,"
                            f"genre_src=CASE WHEN {keep} THEN tracks.genre_src ELSE excluded.genre_src END,"
                            "status=CASE WHEN ? THEN tracks.status ELSE 0 END",
                            (p, st.st_mtime, st.st_size, t["title"], t["artist"], t["album"], t["genre"],
                             "tag" if t["genre"] else "", t["year"], t["duration"], t["trackno"], t["albumartist"],
                             fam, "tag" if fam >= 0 else "", st.st_ctime, bump(), same))
                        n += 1
                        if n % 200 == 0:
                            DB.commit()
        with LOCK:
            DB.commit()
            gone = [(known[p][0],) for p in known if p not in seen]
            if gone:
                DB.executemany("DELETE FROM tracks WHERE id=?", gone)
                bump()
            DB.execute("DELETE FROM file_lists")
            for p in lists:
                DB.execute("INSERT OR IGNORE INTO file_lists(path,name) VALUES(?,?)",
                           (p, f"{Path(p).stem}  ·  {Path(p).parent.name}"))
            DB.commit()
        LIST_GEN[0] += 1
        CONFIG["scan_version"] = SCAN_VERSION
        save_config()
        STYLE_REV[0] += 1
        estimate_genres()
    finally:
        STATE["scanning"] = False


# ------------------------------------------------------------------ análisis

class Analyzer(threading.Thread):
    daemon = True

    def __init__(self):
        super().__init__()
        self.priority = deque()
        self.inflight = {}
        self.since_genres = 0
        self.pool = None

    def run(self):
        workers = int(CONFIG["workers"])
        pool = self.pool = ProcessPoolExecutor(workers, initializer=analysis.worker_init)
        while True:
            self._collect()
            if STATE["paused"] and not self.priority and not self.inflight:
                time.sleep(0.5)
                continue
            while len(self.inflight) < workers + 2:
                job = self._next_job()
                if not job:
                    break
                self.inflight[job[0]] = pool.submit(analysis.analyze_safe, *job)
            if not self.inflight:
                if self.since_genres:
                    self.since_genres = 0
                    estimate_genres()
                time.sleep(1.0)
            else:
                time.sleep(0.1)

    def _next_job(self):
        while self.priority:
            tid = self.priority.popleft()
            r = q("SELECT id,path FROM tracks WHERE id=? AND status=0", (tid,))
            if r and tid not in self.inflight:
                return r[0]
        if STATE["paused"]:
            return None
        skip = ",".join(map(str, self.inflight)) or "0"
        # primero lo que nunca se analizó; después, lo analizado con una versión anterior (sin sonoridad)
        r = q("SELECT id,path FROM tracks WHERE (status=0 OR (status=1 AND loud IS NULL))"
              f" AND id NOT IN ({skip}) ORDER BY status,id LIMIT 1")
        return r[0] if r else None

    def _collect(self):
        for tid, fut in list(self.inflight.items()):
            if not fut.done():
                continue
            del self.inflight[tid]
            try:
                _, r, err = fut.result()
            except Exception as e:  # noqa: BLE001
                r, err = None, str(e)
            if r:
                run("UPDATE tracks SET bpm=?,conf=?,key=?,energy_raw=?,start=?,intro=?,outro=?,end=?,"
                    "first_beat=?,feat=?,peaks=?,duration=?,loud=?,status=1,err=NULL,rev=? WHERE id=?",
                    (r["bpm"], r["conf"], r["key"], r["energy_raw"], r["start"], r["intro"], r["outro"],
                     r["end"], r["first_beat"], r["feat"], r["peaks"], r["duration"], r["loud"], bump(), tid))
                STYLE_REV[0] += 1
                self.since_genres += 1
                if self.since_genres >= 300:
                    self.since_genres = 0
                    threading.Thread(target=estimate_genres, daemon=True).start()
            else:
                run("UPDATE tracks SET status=2,loud=0,err=?,rev=? WHERE id=?", (err, bump(), tid))


ANALYZER = Analyzer()

# Peso de cada dimensión de la huella sonora: 13 MFCC medios, 13 de variación y
# [brillo, variación de brillo, ruido, graves, actividad rítmica, su variación, estabilidad de tempo, BPM].
_W = np.concatenate([[0.5], np.ones(12), 0.6 * np.ones(13), [1.5, 0.8, 1.0, 1.5, 1.5, 1.0, 1.6, 0.0]]).astype(np.float32)


def _features():
    rows = q("SELECT id,genre,genre_src,feat,bpm,conf,key,energy_raw,artist,family,family_src FROM tracks WHERE status=1")
    if len(rows) < 2:
        return None
    X = np.stack([np.frombuffer(r[3], np.float32) for r in rows])
    X = (X - X.mean(0)) / (X.std(0) + 1e-6)
    return rows, np.clip(X, -4, 4) * np.sqrt(_W / _W.sum())


def _knn_vote(X, train, todo, labels, k=15):
    """Para cada pista de `todo`, etiqueta más votada entre sus k vecinas de `train` y su cuota de voto."""
    T, out = X[train], []
    for s in range(0, len(todo), 500):
        U = X[todo[s:s + 500]]
        d = (U ** 2).sum(1)[:, None] + (T ** 2).sum(1)[None] - 2 * U @ T.T
        nn = np.argsort(d, axis=1)[:, :k]
        for j, idx in enumerate(nn):
            votes = {}
            for i in idx:
                lab = labels[train[i]]
                votes[lab] = votes.get(lab, 0) + 1.0 / (0.05 + max(d[j, i], 0))
            lab, v = max(votes.items(), key=lambda kv: kv[1])
            out.append((lab, v / sum(votes.values())))
    return out


_EST_LOCK = threading.Lock()


def estimate_genres():
    """Propone género y familia de estilo para las pistas sin etiqueta, por parecido
    sonoro con las que sí la tienen."""
    with _EST_LOCK:
        f = _features()
        if not f:
            return
        rows, X = f
        updates = []
        genres = [r[1] if r[2] in ("tag", "user") else "" for r in rows]
        counts = {}
        for g in genres:
            if g:
                counts[g] = counts.get(g, 0) + 1
        train = np.array([i for i, g in enumerate(genres) if g and counts[g] >= 8], dtype=int)
        todo = np.array([i for i, r in enumerate(rows) if r[2] not in ("tag", "user")], dtype=int)
        if len(train) >= 40 and len(todo):
            for i, (g, share) in zip(todo, _knn_vote(X, train, todo, genres)):
                new = g if share >= 0.34 else ""
                if new != (rows[i][1] or ""):
                    updates.append(("UPDATE tracks SET genre=?,genre_src=?,rev=? WHERE id=?",
                                    (new, "est" if new else "", rows[i][0])))
        # familia de estilo: hay más datos por clase que con el género, así que es más fiable
        fam = [r[9] if r[10] in ("tag", "user") else -1 for r in rows]
        train = np.array([i for i, x in enumerate(fam) if x >= 0], dtype=int)
        todo = np.array([i for i, x in enumerate(fam) if x < 0], dtype=int)
        if len(train) >= 40 and len(todo):
            for i, (x, share) in zip(todo, _knn_vote(X, train, todo, fam)):
                new = int(x) if share >= 0.4 else -1
                if new != rows[i][9]:
                    updates.append(("UPDATE tracks SET family=?,family_src=?,rev=? WHERE id=?",
                                    (new, "est" if new >= 0 else "", rows[i][0])))
        with LOCK:
            for sql, args in updates:
                DB.execute(sql, (*args[:-1], bump(), args[-1]))
            DB.commit()
        STYLE_REV[0] += 1


# ------------------------------------------------------------------ sugerencias

_MATRIX = {"rev": -1, "t": 0}
_ENERGY = {"n": -1, "cuts": None}


def energy_cuts():
    n = q("SELECT COUNT(*) FROM tracks WHERE status=1")[0][0]
    if abs(n - _ENERGY["n"]) > max(20, 0.05 * n) or _ENERGY["cuts"] is None:
        v = [r[0] for r in q("SELECT energy_raw FROM tracks WHERE status=1")]
        _ENERGY["cuts"] = np.percentile(v, np.arange(10, 100, 10)) if len(v) >= 20 else np.linspace(-8, 6, 9)
        _ENERGY["n"] = n
    return _ENERGY["cuts"]


def energy_level(raw):
    return None if raw is None else int(np.searchsorted(energy_cuts(), raw)) + 1


def matrix():
    if _MATRIX["rev"] != STYLE_REV[0] and (time.time() - _MATRIX["t"] > 5 or "X" not in _MATRIX):
        f = _features()
        if not f:
            return None
        rows, X = f
        keys = [re.match(r"(\d+)([AB])", r[6] or "") for r in rows]
        _MATRIX.update(
            rev=STYLE_REV[0], t=time.time(), X=X,
            ids=np.array([r[0] for r in rows]),
            index={r[0]: i for i, r in enumerate(rows)},
            bpm=np.array([r[4] for r in rows]),
            conf=np.array([r[5] for r in rows]),
            knum=np.array([int(k.group(1)) if k else 0 for k in keys]),
            kmode=np.array([bool(k and k.group(2) == "B") for k in keys]),
            energy=np.searchsorted(energy_cuts(), np.array([r[7] for r in rows])) + 1,
            genre=np.array([r[1] or "" for r in rows]),
            fam=np.array([r[9] if r[9] is not None else -1 for r in rows]),
            artist=np.array([(r[8] or "").lower() for r in rows]))
        sig = dict(q("SELECT id, lower(title) || '|' || lower(artist) FROM tracks WHERE status=1"))
        _MATRIX["sig"] = np.array([sig.get(r[0], str(r[0])) for r in rows])
    return _MATRIX if "X" in _MATRIX else None


def mix_scores(tid, direction=0, strict=1, gated=True):
    """Puntúa toda la biblioteca por lo bien que mezcla con `tid`.

    Primero manda el estilo (familia de género y parecido sonoro) y la energía; solo
    entre lo que encaja de estilo deciden el tempo y la tonalidad. `strict`: 0 libre,
    1 normal, 2 estricto. Devuelve (matriz, puntuaciones) o None.
    """
    M = matrix()
    if not M or tid not in M["index"]:
        return None
    a = M["index"][tid]
    n = len(M["ids"])
    # --- estilo
    dist = ((M["X"] - M["X"][a]) ** 2).sum(1)
    k8 = min(n - 1, max(1, n // 12))
    ref = np.partition(dist, k8)[k8] + 1e-9
    timbre = np.exp(-dist / ref)                       # 1 = suena igual; 0,37 en el límite del 8 % más parecido
    fa = M["fam"][a]
    unknown = (M["fam"] < 0) | (fa < 0)
    aff = np.where(unknown, 0.5, _AFF[max(fa, 0)][np.maximum(M["fam"], 0)])
    style = 0.6 * timbre + 0.4 * aff
    de = np.abs(M["energy"] - np.clip(M["energy"][a] + direction, 1, 10))
    # --- tempo: mejor el tempo real cercano; doble/mitad vale, pero menos
    r = np.log2(M["bpm"] / (M["bpm"][a] * (1 + 0.025 * direction)))
    tempo = np.maximum(np.exp(-(r / 0.06) ** 2), 0.7 * np.exp(-((r - np.round(r)) / 0.06) ** 2))
    # --- tonalidad (rueda Camelot)
    dn = (M["knum"] - M["knum"][a]) % 12
    same_mode = M["kmode"] == M["kmode"][a]
    key = np.full(n, 0.1)
    key[same_mode & ((dn == 2) | (dn == 7))] = 0.5
    key[~same_mode & (dn == 0)] = 0.85
    key[same_mode & ((dn == 1) | (dn == 11))] = 0.9
    key[same_mode & (dn == 0)] = 1.0
    same_genre = (M["genre"] == M["genre"][a]) & (M["genre"] != "")
    score = 0.45 * style + 0.20 * tempo + 0.17 * key + 0.12 * (1 - de / 9) + 0.06 * same_genre
    score -= 0.05 * ((M["artist"] == M["artist"][a]) & (M["artist"] != ""))
    if M["conf"][a] >= 4:      # tempo estable: se prefieren las que permiten una mezcla sincronizada
        score += 0.10 * ((M["conf"] >= 4) & (np.abs(r - np.round(r)) <= np.log2(1.08)))
    if gated and strict > 0:
        pct = 0.25 if strict == 1 else 0.10            # fracción más parecida de la biblioteca que se admite
        kp = min(n - 1, int(n * pct))
        lim = np.partition(dist, kp)[kp] if n > 20 else np.inf
        ok = (dist <= lim) & (de <= (3 if strict == 1 else 2))
        ok &= np.where(unknown, dist <= ref, aff >= (0.3 if strict == 1 else 0.99))
        score = np.where(ok, score, score * 0.3)
    score[M["sig"] == M["sig"][a]] = -1        # ni ella misma ni sus copias en otras carpetas
    return M, score


def suggest(tid, exclude=(), direction=0, n=20, pool=None, strict=1):
    # con `pool` (lista, álbum, búsqueda…) solo se elige dentro de él, pero el estilo sigue mandando
    res = mix_scores(tid, direction, strict)
    if not res:
        return []
    M, score = res
    score = score.copy()
    if pool is not None:
        keep = np.zeros(len(score), bool)
        keep[[M["index"][p] for p in pool if p in M["index"]]] = True
        score[~keep] = -1
    for e in exclude:
        if e in M["index"]:
            score[M["index"][e]] = -1
    out = []
    for i in np.argsort(-score)[:n]:
        if score[i] < 0:
            break
        out.append({"id": int(M["ids"][i]), "score": round(float(score[i]), 3)})
    return out


# ------------------------------------------------------------------ API

COLS = ("id,title,artist,album,genre,genre_src,year,duration,bpm,conf,key,energy_raw,"
        "start,intro,outro,end,first_beat,status,liked,plays,added,trackno,last_played,albumartist,family,loud")


def tracks_json(since):
    rows = q(f"SELECT {COLS} FROM tracks WHERE rev>?", (since,))
    out, cuts = [], energy_cuts()
    for r in rows:
        r = list(r)
        r[11] = None if r[11] is None else int(np.searchsorted(cuts, r[11])) + 1
        out.append(r)
    ids = [r[0] for r in q("SELECT id FROM tracks")] if since else None
    return {"rev": REV[0], "tracks": out, "ids": ids, "families": FAMILIES}


def status_json():
    c = dict(q("SELECT status,COUNT(*) FROM tracks GROUP BY status"))
    return {"total": sum(c.values()), "analyzed": c.get(1, 0), "errors": c.get(2, 0),
            "pending": c.get(0, 0), "paused": STATE["paused"], "scanning": STATE["scanning"],
            "rev": REV[0], "folders": CONFIG["folders"]}


LIST_GEN = [0]
_LISTS = {"gen": -1, "data": []}


def _path_maps():
    by_path = {os.path.normcase(os.path.normpath(p)): i for i, p in q("SELECT id,path FROM tracks")}
    by_name = {}
    for p, i in by_path.items():
        by_name.setdefault(os.path.basename(p), i)
    return by_path, by_name


def _read_m3u(path, by_path, by_name):
    try:
        text = path.read_text("utf-8-sig", errors="replace")
    except OSError:
        return []
    ids = []
    for line in text.splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        p = line if os.path.isabs(line) else str(path.parent / line)
        p = os.path.normcase(os.path.normpath(p))
        i = by_path.get(p) or by_name.get(os.path.basename(p))
        if i:
            ids.append(i)
    return ids


def playlist_ids(pid):
    if pid.startswith("u"):
        return [r[0] for r in q("SELECT track FROM list_items WHERE list=? ORDER BY pos", (int(pid[1:]),))]
    r = q("SELECT path FROM file_lists WHERE id=?", (int(pid[1:]),))
    return _read_m3u(Path(r[0][0]), *_path_maps()) if r else []


def _four(ids):
    """Hasta cuatro pistas de álbumes distintos, para el mosaico de la tarjeta."""
    seen, out = set(), []
    albums = dict(q("SELECT id,album FROM tracks WHERE id IN (%s)" % ",".join(map(str, ids[:60])))) if ids else {}
    tried = 0
    for i in ids[:60]:
        a = albums.get(i) or i
        if a in seen:
            continue
        seen.add(a)
        tried += 1
        if cover(i, 400):                      # solo las que tienen carátula (queda en caché)
            out.append(i)
            if len(out) == 4:
                break
        if tried >= 14:
            break
    return out


def lists_index():
    """Listas propias y listas .m3u encontradas. La misma lista suele estar copiada en varias
    carpetas (MusicBee, DJUCED, móvil…): se muestra una sola por nombre, la más completa."""
    out = []
    for i, n in q("SELECT id,name FROM lists ORDER BY name"):
        ids = playlist_ids(f"u{i}")
        out.append({"id": f"u{i}", "name": n, "kind": "user", "count": len(ids), "covers": _four(ids)})
    if _LISTS["gen"] != LIST_GEN[0]:
        gen, maps, best = LIST_GEN[0], _path_maps(), {}
        for i, p in q("SELECT id,path FROM file_lists"):
            ids = _read_m3u(Path(p), *maps)
            key = Path(p).stem.strip().lower()
            if ids and (key not in best or len(ids) > best[key]["count"]):
                best[key] = {"id": f"f{i}", "name": Path(p).stem.strip(), "kind": "file", "count": len(ids), "covers": _four(ids)}
        _LISTS.update(gen=gen, data=sorted(best.values(), key=lambda x: x["name"].lower()))
    return out + _LISTS["data"]


def _cover_bytes(path):
    try:
        import mutagen
        m = mutagen.File(path)
        if m is not None:
            pics = getattr(m, "pictures", None)
            if pics:
                return pics[0].data
            if m.tags is not None:
                for k in m.tags.keys():
                    if k.startswith("APIC"):
                        return m.tags[k].data
                if "covr" in m.tags:
                    return bytes(m.tags["covr"][0])
    except Exception:  # noqa: BLE001
        pass
    folder = os.path.dirname(path)
    if os.path.normcase(folder) not in {os.path.normcase(f) for f in CONFIG["folders"]}:
        for name in ("cover.jpg", "folder.jpg", "front.jpg", "cover.png", "folder.png"):
            f = os.path.join(folder, name)
            if os.path.isfile(f):
                return Path(f).read_bytes()
    return None


def cover(tid, size):
    """Miniatura JPEG de la carátula (en caché en disco) o None."""
    size = 96 if size <= 96 else 400
    f, none = THUMBS / f"{tid}_{size}.jpg", THUMBS / f"{tid}.none"
    if f.exists():
        return f.read_bytes()
    if none.exists():
        return None
    r = q("SELECT path FROM tracks WHERE id=?", (tid,))
    data = _cover_bytes(r[0][0]) if r else None
    if not data:
        none.touch()
        return None
    try:
        from PIL import Image
        im = Image.open(io.BytesIO(data)).convert("RGB")
        im.thumbnail((size, size))
        buf = io.BytesIO()
        im.save(buf, "JPEG", quality=86)
        data = buf.getvalue()
        f.write_bytes(data)
    except Exception:  # noqa: BLE001
        none.touch()
        return None
    return data


def shutdown():
    """Cierra Cabina del todo, incluidos los procesos de análisis."""
    for p in list((getattr(ANALYZER.pool, "_processes", None) or {}).values()):
        try:
            p.terminate()
        except Exception:  # noqa: BLE001
            pass
    os._exit(0)


class Handler(BaseHTTPRequestHandler):
    protocol_version = "HTTP/1.1"

    def log_message(self, *a):
        pass

    def send(self, body, ctype="application/json; charset=utf-8", status=200, extra=None):
        if not isinstance(body, (bytes, bytearray)):
            body = json.dumps(body, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", ctype)
        self.send_header("Content-Length", str(len(body)))
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        self.end_headers()
        try:
            self.wfile.write(body)
        except OSError:
            pass

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        return json.loads(self.rfile.read(n) or b"{}")

    def do_GET(self):
        u = urlparse(self.path)
        p, qs = u.path, parse_qs(u.query)
        arg = lambda k, d="0": qs.get(k, [d])[0]  # noqa: E731
        try:
            if p.startswith("/audio/"):
                return self.audio(int(p[7:]))
            if p == "/api/tracks":
                return self.send(tracks_json(int(arg("since"))))
            if p == "/api/status":
                return self.send(status_json())
            if p.startswith("/api/peaks/"):
                r = q("SELECT peaks FROM tracks WHERE id=?", (int(p[11:]),))
                return self.send(r[0][0] if r and r[0][0] else b"", "application/octet-stream")
            if p.startswith("/api/cover/"):
                c = cover(int(p[11:]), int(arg("s", "96")))
                if not c:   # sin carátula: imagen transparente, la interfaz deja ver su icono
                    return self.send(b'<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"/>',
                                     "image/svg+xml", extra={"Cache-Control": "max-age=3600"})
                return self.send(c, "image/jpeg", extra={"Cache-Control": "max-age=604800"})
            if p == "/api/mix":
                res = mix_scores(int(arg("id")), int(arg("dir")), int(arg("strict", "1")))
                if not res:
                    return self.send({"ids": [], "scores": []})
                M, score = res
                return self.send({"ids": M["ids"].tolist(),
                                  "scores": np.clip(np.round(score * 100), 0, 100).astype(int).tolist()})
            if p == "/api/playlists":
                return self.send(lists_index())
            if p.startswith("/api/playlist/"):
                return self.send({"ids": playlist_ids(p[14:])})
            return self.static(p)
        except Exception as e:  # noqa: BLE001
            self.send({"error": str(e)}, status=500)

    def do_POST(self):
        p = urlparse(self.path).path
        try:
            b = self.body()
            if p == "/api/next":
                return self.send(suggest(b["id"], b.get("exclude", ()), b.get("dir", 0), b.get("n", 20),
                                         b.get("pool"), b.get("strict", 1)))
            if p == "/api/like":
                run("UPDATE tracks SET liked=?,rev=? WHERE id=?", (int(bool(b["liked"])), bump(), b["id"]))
            elif p == "/api/played":
                run("UPDATE tracks SET plays=plays+1,last_played=?,rev=? WHERE id=?", (time.time(), bump(), b["id"]))
            elif p == "/api/genre":
                g = clean_genre(b["genre"])
                fam = family_of(g)
                for tid in b["ids"]:
                    run("UPDATE tracks SET genre=?,genre_src=?,family=?,family_src=?,rev=? WHERE id=?",
                        (g, "user" if g else "", fam, "user" if fam >= 0 else "", bump(), tid))
                STYLE_REV[0] += 1
            elif p == "/api/prioritize":
                ANALYZER.priority.extend(b["ids"])
            elif p == "/api/quit":
                self.send({"ok": True})
                threading.Timer(0.3, shutdown).start()
                return
            elif p == "/api/analysis":
                STATE["paused"] = bool(b["paused"])
            elif p == "/api/rescan":
                if "folders" in b:
                    CONFIG["folders"] = [f for f in (x.strip() for x in b["folders"]) if os.path.isdir(f)]
                    save_config()
                if not STATE["scanning"]:
                    threading.Thread(target=scan, daemon=True).start()
                return self.send({"ok": True, "folders": CONFIG["folders"]})
            elif p == "/api/playlists":
                cur = run("INSERT INTO lists(name) VALUES(?)", (b["name"].strip()[:80],))
                return self.send({"id": f"u{cur.lastrowid}"})
            elif m := re.match(r"/api/playlist/u(\d+)/(add|remove|delete|rename)$", p):
                lid, action = int(m.group(1)), m.group(2)
                if action == "add":
                    pos = q("SELECT COALESCE(MAX(pos),0) FROM list_items WHERE list=?", (lid,))[0][0]
                    have = {r[0] for r in q("SELECT track FROM list_items WHERE list=?", (lid,))}
                    with LOCK:
                        for i, t in enumerate(x for x in b["ids"] if x not in have):
                            DB.execute("INSERT INTO list_items VALUES(?,?,?)", (lid, t, pos + 1 + i))
                        DB.commit()
                elif action == "remove":
                    with LOCK:
                        for t in b["ids"]:
                            DB.execute("DELETE FROM list_items WHERE list=? AND track=?", (lid, t))
                        DB.commit()
                elif action == "rename":
                    run("UPDATE lists SET name=? WHERE id=?", (b["name"].strip()[:80], lid))
                else:
                    run("DELETE FROM list_items WHERE list=?", (lid,))
                    run("DELETE FROM lists WHERE id=?", (lid,))
            else:
                return self.send({"error": "no existe"}, status=404)
            self.send({"ok": True})
        except Exception as e:  # noqa: BLE001
            self.send({"error": str(e)}, status=500)

    def static(self, p):
        f = (WEB / (p.lstrip("/") or "index.html")).resolve()
        if WEB not in f.parents or not f.is_file():
            return self.send(b"No encontrado", "text/plain", 404)
        self.send(f.read_bytes(), STATIC_TYPES.get(f.suffix, "application/octet-stream"),
                  extra={"Cache-Control": "no-cache"})

    def audio(self, tid):
        r = q("SELECT path FROM tracks WHERE id=?", (tid,))
        if not r or not os.path.isfile(r[0][0]):
            return self.send(b"", "text/plain", 404)
        path = r[0][0]
        size = os.path.getsize(path)
        start, end = 0, size - 1
        m = re.match(r"bytes=(\d*)-(\d*)", self.headers.get("Range") or "")
        if m and (m.group(1) or m.group(2)):
            if m.group(1):
                start = int(m.group(1))
                end = min(int(m.group(2)), size - 1) if m.group(2) else size - 1
            else:
                start = max(0, size - int(m.group(2)))
            if start > end:
                return self.send(b"", "text/plain", 416, {"Content-Range": f"bytes */{size}"})
        self.send_response(206 if m else 200)
        self.send_header("Content-Type", AUDIO_EXT.get(os.path.splitext(path)[1].lower(), "application/octet-stream"))
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(end - start + 1))
        if m:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        try:
            with open(path, "rb") as f:
                f.seek(start)
                left = end - start + 1
                while left > 0:
                    chunk = f.read(min(262144, left))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    left -= len(chunk)
        except OSError:
            pass


def main():
    ap = argparse.ArgumentParser(description="Cabina: reproductor y DJ automático")
    ap.add_argument("--port", type=int, default=8770)
    ap.add_argument("--no-browser", action="store_true")
    ap.add_argument("--paused", action="store_true", help="arranca con el análisis en pausa")
    ap.add_argument("--app", action="store_true", help="abre Cabina en una ventana propia (Edge o Chrome)")
    args = ap.parse_args()
    if FROZEN:
        args.app = True                              # el .exe siempre abre su propia ventana
    url = f"http://localhost:{args.port}"

    def open_window():
        if args.no_browser:
            return
        if args.app and os.name == "nt":             # ventana propia, sin barra de navegador
            import shutil
            import subprocess
            for exe in ("msedge", "chrome"):
                path = shutil.which(exe) or next((p for p in (
                    rf"C:\Program Files (x86)\Microsoft\Edge\Application\{exe}.exe",
                    rf"C:\Program Files\Microsoft\Edge\Application\{exe}.exe",
                    rf"C:\Program Files\Google\Chrome\Application\{exe}.exe") if os.path.isfile(p)), None)
                if path:
                    # Perfil propio: así abre siempre su ventana aunque el navegador ya esté en marcha
                    # (si no, Edge en segundo plano recibe la orden y no muestra nada).
                    subprocess.Popen([path, f"--app={url}", "--window-size=1500,920", "--no-first-run",
                                      "--no-default-browser-check", f"--user-data-dir={DATA / 'ventana'}"])
                    return
        webbrowser.open(url)

    try:                                              # ¿ya está abierta? Entonces solo se muestra la ventana
        import urllib.request
        urllib.request.urlopen(url + "/api/status", timeout=1).read()
        open_window()
        return
    except OSError:
        pass
    STATE["paused"] = args.paused
    save_config()
    threading.Thread(target=scan, daemon=True).start()
    ANALYZER.start()
    srv = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    srv.daemon_threads = True
    print(f"Cabina en {url}  (datos en {DATA})  Ctrl+C para salir")
    threading.Timer(0.8, open_window).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
