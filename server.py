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
VERSION = "0.11.1"
ROOT = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
WEB = ROOT / "web"
DATA = Path(os.environ.get("CABINA_DATA", Path.home() / ".cabina"))
THUMBS = DATA / "thumbs"
AUDIO_EXT = {".mp3": "audio/mpeg", ".flac": "audio/flac", ".wav": "audio/wav",
             ".m4a": "audio/mp4", ".ogg": "audio/ogg", ".opus": "audio/ogg", ".aac": "audio/aac"}
LIST_EXT = {".m3u", ".m3u8"}
SCAN_VERSION = 5            # al subirlo se vuelven a leer las etiquetas (sin repetir el análisis)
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
CREATE TABLE IF NOT EXISTS list_meta(key TEXT PRIMARY KEY, descr TEXT DEFAULT '', cover INTEGER DEFAULT 0);
CREATE TABLE IF NOT EXISTS smart_lists(id INTEGER PRIMARY KEY, name TEXT, rules TEXT);
CREATE TABLE IF NOT EXISTS play_log(ts REAL, track INTEGER);
CREATE INDEX IF NOT EXISTS play_log_ts ON play_log(ts);
""")
for _col in ("trackno INTEGER DEFAULT 0", "last_played REAL DEFAULT 0", "albumartist TEXT DEFAULT ''",
             "family INTEGER DEFAULT -1", "family_src TEXT DEFAULT ''", "loud REAL",
             "bitrate INTEGER DEFAULT 0", "srate INTEGER DEFAULT 0", "composer TEXT DEFAULT ''",
             "comment TEXT DEFAULT ''", "label TEXT DEFAULT ''", "rating INTEGER DEFAULT 0", "cues TEXT DEFAULT ''",
             "efeat BLOB", "sect TEXT DEFAULT ''", "energy_user INTEGER DEFAULT 0", "aver INTEGER DEFAULT 0"):
    try:
        DB.execute(f"ALTER TABLE tracks ADD COLUMN {_col}")
    except sqlite3.OperationalError:
        pass
for _t in ("lists", "smart_lists"):                       # cuándo se creó cada lista, para ordenarlas
    try:
        DB.execute(f"ALTER TABLE {_t} ADD COLUMN created REAL DEFAULT 0")
    except sqlite3.OperationalError:
        pass
for _ix in ("tracks_status ON tracks(status, aver)", "tracks_rev ON tracks(rev)", "list_items_list ON list_items(list, pos)"):
    try:                                                  # consultas que se repiten cada pocos segundos: que no recorran toda la tabla
        DB.execute("CREATE INDEX IF NOT EXISTS " + _ix)
    except sqlite3.OperationalError:
        pass
DB.execute("CREATE TABLE IF NOT EXISTS hidden_lists(name TEXT PRIMARY KEY)")   # listas .m3u quitadas de la vista (el archivo no se toca)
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


_EASY = [False]


def _easy_comment():
    """Los MP3 guardan el comentario en un marco aparte: se registra para leerlo como una etiqueta más."""
    if _EASY[0]:
        return
    _EASY[0] = True
    try:
        from mutagen.easyid3 import EasyID3
        EasyID3.RegisterKey("comment", lambda id3, _k: [str(f.text[0]) for f in id3.getall("COMM") if f.text][:1] or [""])
    except Exception:  # noqa: BLE001
        pass


def read_tags(path):
    t = {"title": "", "artist": "", "album": "", "genre": "", "year": "", "duration": 0.0,
         "trackno": 0, "albumartist": "", "bitrate": 0, "srate": 0, "composer": "", "comment": "", "label": ""}
    try:
        import mutagen
        _easy_comment()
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
            t["bitrate"] = int((getattr(m.info, "bitrate", 0) or 0) / 1000)
            t["srate"] = int(getattr(m.info, "sample_rate", 0) or 0)
            t.update(composer=g("composer"), comment=(g("comment") or g("description"))[:300],
                     label=g("organization") or g("label") or g("publisher"))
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
                            "trackno,albumartist,family,family_src,added,rev,bitrate,srate,composer,comment,label,status)"
                            " VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,0) ON CONFLICT(path) DO UPDATE SET"
                            " mtime=excluded.mtime,size=excluded.size,title=excluded.title,artist=excluded.artist,"
                            "album=excluded.album,year=excluded.year,duration=excluded.duration,"
                            "trackno=excluded.trackno,albumartist=excluded.albumartist,rev=excluded.rev,"
                            "bitrate=excluded.bitrate,srate=excluded.srate,composer=excluded.composer,"
                            "comment=excluded.comment,label=excluded.label,"
                            f"genre=CASE WHEN {keep} THEN tracks.genre ELSE excluded.genre END,"
                            "family=CASE WHEN tracks.genre_src='user' OR excluded.genre='' THEN tracks.family ELSE excluded.family END,"
                            "family_src=CASE WHEN tracks.genre_src='user' OR excluded.genre='' THEN tracks.family_src ELSE excluded.family_src END,"
                            f"genre_src=CASE WHEN {keep} THEN tracks.genre_src ELSE excluded.genre_src END,"
                            "status=CASE WHEN ? THEN tracks.status ELSE 0 END",
                            (p, st.st_mtime, st.st_size, t["title"], t["artist"], t["album"], t["genre"],
                             "tag" if t["genre"] else "", t["year"], t["duration"], t["trackno"], t["albumartist"],
                             fam, "tag" if fam >= 0 else "", st.st_ctime, bump(), t["bitrate"], t["srate"],
                             t["composer"], t["comment"], t["label"], same))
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
        self.upgrade = set()                              # trabajos que solo completan un análisis anterior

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
        if r:
            return r[0]
        # por último, lo analizado con una versión anterior: se le añaden energía y estructura sin tocar su rejilla
        r = q(f"SELECT id,path,bpm,first_beat,conf FROM tracks WHERE status=1 AND aver<? AND id NOT IN ({skip}) LIMIT 1",
              (analysis.VERSION,))
        if r:
            self.upgrade.add(r[0][0])
            return (r[0][0], r[0][1], (r[0][2], r[0][3], r[0][4] or 0))
        return None

    def _collect(self):
        for tid, fut in list(self.inflight.items()):
            if not fut.done():
                continue
            del self.inflight[tid]
            try:
                _, r, err = fut.result()
            except Exception as e:  # noqa: BLE001
                r, err = None, str(e)
            up = tid in self.upgrade
            self.upgrade.discard(tid)
            if up:
                if r:
                    run("UPDATE tracks SET efeat=?,sect=?,aver=?,rev=? WHERE id=? AND status=1",
                        (r["efeat"], json.dumps(r["sect"], separators=(",", ":")), analysis.VERSION, bump(), tid))
                else:
                    run("UPDATE tracks SET aver=? WHERE id=?", (analysis.VERSION, tid))
                continue
            if r:
                run("UPDATE tracks SET bpm=?,conf=?,key=?,energy_raw=?,start=?,intro=?,outro=?,end=?,"
                    "first_beat=?,feat=?,peaks=?,duration=?,loud=?,efeat=?,sect=?,aver=?,status=1,err=NULL,rev=? WHERE id=?",
                    (r["bpm"], r["conf"], r["key"], r["energy_raw"], r["start"], r["intro"], r["outro"],
                     r["end"], r["first_beat"], r["feat"], r["peaks"], r["duration"], r["loud"], r["efeat"],
                     json.dumps(r["sect"], separators=(",", ":")), analysis.VERSION, bump(), tid))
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


# Peso de cada rasgo de energía (analysis.energy_feats), ya comparado con el resto de la biblioteca:
# golpes por segundo, fuerza del bombo, densidad, brillo, sonoridad, peso de graves y tempo.
E_W = np.array([0.24, 0.20, 0.12, 0.12, 0.14, 0.08, 0.10])
_ELEV = {"key": None, "lv": {}, "dirty": True, "learned": 0}


def _deciles(score):
    n = len(score)
    return (np.argsort(np.argsort(score)) * 10 // max(1, n) + 1).astype(int)


def energy_levels():
    """Nivel de energía 1-10 de cada pista analizada: {id: nivel}.
    Lo que diga el usuario manda en esa pista, y además enseña: con cinco o más correcciones se reajustan
    los pesos de los rasgos (regresión contraída hacia los pesos de fábrica) para toda la biblioteca."""
    n, m = q("SELECT COUNT(*), COUNT(efeat) FROM tracks WHERE status=1")[0]
    k = _ELEV["key"]
    if not _ELEV["dirty"] and k and abs(n - k[0]) <= max(20, 0.05 * n) and abs(m - k[1]) <= max(20, 0.05 * m):
        return _ELEV["lv"]
    rows = q("SELECT id,energy_raw,efeat,energy_user FROM tracks WHERE status=1")
    lv = {}
    old = [r for r in rows if r[2] is None and r[1] is not None]
    if old:                                              # aún con el análisis anterior: se ordenan entre sí
        for r, x in zip(old, _deciles(np.array([r[1] for r in old]))):
            lv[r[0]] = int(x)
    new = [r for r in rows if r[2] is not None]
    learned = 0
    if new:
        F = np.nan_to_num(np.array([np.frombuffer(r[2], np.float32) for r in new], np.float64), posinf=0, neginf=0)
        Z = np.clip((F - F.mean(0)) / (F.std(0) + 1e-9), -3, 3)
        sc = Z @ E_W
        fixed = [(i, r[3]) for i, r in enumerate(new) if r[3]]
        if len(fixed) >= 5:
            idx = [i for i, _ in fixed]
            y = (np.array([v for _, v in fixed], np.float64) - 5.5) / 2.87 * (sc.std() + 1e-9)
            A = Z[idx]
            w = np.linalg.solve(A.T @ A + 4.0 * np.eye(len(E_W)), A.T @ y + 4.0 * E_W)
            sc = Z @ w
            learned = len(fixed)
        for r, x in zip(new, _deciles(sc)):
            lv[r[0]] = int(x)
    for r in rows:
        if r[3]:
            lv[r[0]] = int(r[3])
    _ELEV.update(key=(n, m), lv=lv, dirty=False, learned=learned)
    return lv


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
            energy=(lambda lv: np.array([lv.get(r[0], 5) for r in rows]))(energy_levels()),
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
        "start,intro,outro,end,first_beat,status,liked,plays,added,trackno,last_played,albumartist,family,loud,"
        "path,size,mtime,bitrate,srate,composer,comment,label,rating,cues,sect,energy_user")


def tracks_json(since):
    rows = q(f"SELECT {COLS} FROM tracks WHERE rev>?", (since,))
    out, lv = [], energy_levels()
    for r in rows:
        r = list(r)
        r[11] = lv.get(r[0])
        out.append(r)
    ids = [r[0] for r in q("SELECT id FROM tracks")] if since else None
    return {"rev": REV[0], "tracks": out, "ids": ids, "families": FAMILIES}


def status_json():
    c = dict(q("SELECT status,COUNT(*) FROM tracks GROUP BY status"))
    up = q("SELECT COUNT(*) FROM tracks WHERE status=1 AND aver<?", (analysis.VERSION,))[0][0]
    return {"version": VERSION, "total": sum(c.values()), "analyzed": c.get(1, 0), "errors": c.get(2, 0), "upgrading": up,
            "learned": _ELEV["learned"],
            "pending": c.get(0, 0), "paused": STATE["paused"], "scanning": STATE["scanning"],
            "rev": REV[0], "folders": CONFIG["folders"]}


LIST_GEN = [0]
_LISTS = {"gen": -1, "data": []}


_PMAPS = {"gen": -1, "n": -1, "maps": None}


def _path_maps():
    """Ruta → pista de toda la biblioteca, para leer listas .m3u. Se guarda mientras la biblioteca no cambie."""
    n = q("SELECT COUNT(*), COALESCE(MAX(id),0) FROM tracks")[0]
    if _PMAPS["gen"] != LIST_GEN[0] or _PMAPS["n"] != n:
        _PMAPS.update(gen=LIST_GEN[0], n=n, maps=_path_maps_build())
    return _PMAPS["maps"]


def _path_maps_build():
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


def library_health():
    """Posibles duplicados (mismo artista y título, duración casi igual) y pistas cuyo archivo ya no está."""
    norm = lambda x: re.sub(r"[^0-9a-záéíóúüñ]+", "", (x or "").lower())  # noqa: E731
    groups, missing = {}, []
    for tid, title, artist, dur, path in q("SELECT id,title,artist,duration,path FROM tracks"):
        if not os.path.isfile(path):
            missing.append(tid)
        k = (norm(artist), norm(title))
        if k[1]:
            groups.setdefault(k, []).append((dur or 0, tid))
    dupes = []
    for k in sorted(groups):
        g = sorted(groups[k])
        run_ = [g[0]]
        for item in g[1:] + [None]:
            if item is not None and item[0] - run_[-1][0] <= 2:
                run_.append(item)
                continue
            if len(run_) > 1:
                dupes.append([t for _, t in run_])
            run_ = [item]
    return {"dupes": dupes, "missing": missing}


def _four(ids):
    """Hasta cuatro pistas de álbumes distintos, para el mosaico de la tarjeta."""
    seen, out = set(), []
    albums = dict(q("SELECT id,album FROM tracks WHERE id IN (%s)" % ",".join("?" * len(ids[:60])), tuple(ids[:60]))) if ids else {}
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


LISTCOVERS = DATA / "listas"

# ---------------------------------------------------------------- grabación de la sesión
# La interfaz manda el sonido tal cual sale (PCM en coma flotante) y aquí se guarda sin pérdida en un FLAC
# temporal de 24 bits; al terminar se entrega ese FLAC o se convierte a WAV o MP3.
RECDIR = DATA / "rec"
REC = {}
REC_FMT = {"flac": ("FLAC", "PCM_24", "audio/flac"), "wav": ("WAV", "PCM_24", "audio/wav"),
           "mp3": ("MP3", "MPEG_LAYER_III", "audio/mpeg")}


def rec_clean():
    for r in list(REC.values()):
        try:
            r["f"].close()
        except Exception:  # noqa: BLE001
            pass
    REC.clear()
    if RECDIR.is_dir():
        for f in RECDIR.iterdir():
            try:
                f.unlink()
            except OSError:
                pass


def rec_start(sr):
    import secrets
    import soundfile as sf
    sr = int(sr)
    if not 8000 <= sr <= 384000:
        raise ValueError("frecuencia de muestreo no válida")
    rec_clean()
    RECDIR.mkdir(exist_ok=True)
    rid = secrets.token_hex(6)
    REC[rid] = {"f": sf.SoundFile(str(RECDIR / f"{rid}.flac"), "w", sr, 2, format="FLAC", subtype="PCM_24"),
                "sr": sr, "n": 0, "lock": threading.Lock(), "open": True}
    return rid


def rec_chunk(rid, data):
    r = REC[rid]
    x = np.frombuffer(data[:len(data) // 8 * 8], "<f4").reshape(-1, 2)
    with r["lock"]:
        if r["open"]:
            r["f"].write(x)
            r["n"] += len(x)


def rec_encode(rid, fmt):
    """Cierra la grabación y devuelve (archivo, tamaño) en el formato pedido."""
    import soundfile as sf
    if fmt not in REC_FMT:
        raise ValueError("formato desconocido")
    r = REC[rid]
    with r["lock"]:
        if r["open"]:
            r["f"].close()
            r["open"] = False
    src = RECDIR / f"{rid}.flac"
    if fmt == "flac":
        return src.name, src.stat().st_size
    out = RECDIR / f"{rid}.{fmt}"
    if out.is_file():
        return out.name, out.stat().st_size
    kind, sub, _ = REC_FMT[fmt]
    sr, k = r["sr"], 1
    if fmt == "wav" and r["n"] * 6 > 3.9e9:
        raise ValueError("la sesión es demasiado larga para un WAV; guárdala en FLAC, que tampoco pierde calidad")
    if fmt == "mp3" and sr > 48000:                      # el MP3 llega hasta 48 kHz
        k = next((d for d in (2, 3, 4, 6, 8) if sr % d == 0 and sr // d in (44100, 48000)), 0)
        if not k:
            raise ValueError(f"el MP3 no admite {sr} Hz; guárdala en FLAC o WAV")
    extra = {"compression_level": 0.0, "bitrate_mode": "CONSTANT"} if fmt == "mp3" else {}   # 320 kbps
    tmp = out.with_suffix(".tmp")
    try:
        with sf.SoundFile(str(src)) as fi, sf.SoundFile(str(tmp), "w", sr // k, 2, format=kind, subtype=sub, **extra) as fo:
            if k == 1:
                for blk in fi.blocks(blocksize=sr * 10, dtype="float32", always_2d=True):
                    fo.write(blk)
            else:                                          # se reduce por tramos solapados para que no haya saltos
                step, pad, pos, total = sr * 10 // k * k, 4096 * k, 0, fi.frames
                while pos < total:
                    a = max(0, pos - pad)
                    fi.seek(a)
                    blk = fi.read(min(total, pos + step + pad) - a, dtype="float32", always_2d=True)
                    y = analysis.resample_poly(blk, 1, k)
                    lo = (pos - a) // k
                    fo.write(np.clip(y[lo:lo + (min(total, pos + step) - pos + k - 1) // k], -1, 1))
                    pos += step
        os.replace(tmp, out)
    finally:
        if tmp.is_file():
            tmp.unlink()
    return out.name, out.stat().st_size


def _list_key(lid, name=None):
    """Clave estable de una lista para sus datos propios: las de archivo cambian de número, así que van por nombre."""
    if lid[:1] in ("u", "s"):                             # propias y automáticas: su número no cambia
        return lid
    if name is None:
        r = q("SELECT path FROM file_lists WHERE id=?", (int(lid[1:]),))
        name = Path(r[0][0]).stem if r else lid
    return "f:" + name.strip().lower()


def list_meta_set(lid, descr=None, cover=None):
    """Guarda la descripción o la carátula propia de una lista (cover: data URL de imagen, o '' para quitarla)."""
    import base64
    key = _list_key(lid)
    run("INSERT OR IGNORE INTO list_meta(key) VALUES(?)", (key,))
    if descr is not None:
        run("UPDATE list_meta SET descr=? WHERE key=?", (str(descr).strip()[:300], key))
    if cover is not None:
        f = LISTCOVERS / (re.sub(r"[^a-z0-9]+", "_", key) + ".jpg")
        if cover:
            head, _, data = cover.partition(",")
            if not head.startswith("data:image/"):
                raise ValueError("no es una imagen")
            raw = base64.b64decode(data)
            if len(raw) > 4_000_000:
                raise ValueError("imagen demasiado grande")
            if not (raw[:3] == b"\xff\xd8\xff" or raw[:8] == b"\x89PNG\r\n\x1a\n" or (raw[:4] == b"RIFF" and raw[8:12] == b"WEBP") or raw[:4] == b"GIF8"):
                raise ValueError("no es una imagen")              # se mira el contenido, no solo lo que dice la cabecera
            LISTCOVERS.mkdir(exist_ok=True)
            f.write_bytes(raw)
            run("UPDATE list_meta SET cover=? WHERE key=?", (int(time.time()), key))
        else:
            if f.exists():
                f.unlink()
            run("UPDATE list_meta SET cover=0 WHERE key=?", (key,))


def list_cover(lid):
    f = LISTCOVERS / (re.sub(r"[^a-z0-9]+", "_", _list_key(lid)) + ".jpg")
    return f.read_bytes() if f.is_file() else None


def lists_index():
    meta = {k: (d, c) for k, d, c in q("SELECT key,descr,cover FROM list_meta")}
    return [dict(l, descr=meta.get(_list_key(l["id"], l["name"]), ("", 0))[0], cover=meta.get(_list_key(l["id"], l["name"]), ("", 0))[1])
            for l in _lists_index()]


def _lists_index():
    """Listas propias y listas .m3u encontradas. La misma lista suele estar copiada en varias
    carpetas (MusicBee, DJUCED, móvil…): se muestra una sola por nombre, la más completa."""
    out = []
    for i, n, c in q("SELECT id,name,created FROM lists ORDER BY name"):
        ids = playlist_ids(f"u{i}")
        out.append({"id": f"u{i}", "name": n, "kind": "user", "count": len(ids), "covers": _four(ids), "created": c or i})
    for i, n, rules, c in q("SELECT id,name,rules,created FROM smart_lists ORDER BY name"):   # automáticas: las canciones las calcula la interfaz
        out.append({"id": f"s{i}", "name": n, "kind": "smart", "count": 0, "covers": [], "rules": rules, "created": c or i})
    if _LISTS["gen"] != LIST_GEN[0]:
        gen, maps, best = LIST_GEN[0], _path_maps(), {}
        for i, p in q("SELECT id,path FROM file_lists"):
            ids = _read_m3u(Path(p), *maps)
            key = Path(p).stem.strip().lower()
            if ids and (key not in best or len(ids) > best[key]["count"]):
                try:
                    made = os.path.getmtime(p)
                except OSError:
                    made = 0
                best[key] = {"id": f"f{i}", "name": Path(p).stem.strip(), "kind": "file", "count": len(ids), "covers": _four(ids), "created": made}
        _LISTS.update(gen=gen, data=sorted(best.values(), key=lambda x: x["name"].lower()))
    hid = {r[0] for r in q("SELECT name FROM hidden_lists")}
    return out + [l for l in _LISTS["data"] if l["name"].strip().lower() not in hid]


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


LYRICS = DATA / "letras"


def _text_file(f):
    raw = Path(f).read_bytes()
    for enc in ("utf-8-sig", "utf-16", "cp1252"):
        try:
            return raw.decode(enc)
        except (UnicodeError, ValueError):
            continue
    return raw.decode("latin-1", "replace")


_LRC_TIME = re.compile(r"^\s*(?:\[\d+:\d+(?:[.:]\d+)?\]\s*)+")


def _clean_lyrics(text):
    """Deja la letra lista para mostrarse: fuera cabeceras de los .lrc ([ti:], [ar:], [by:]…), marcas de voz
    (v1:, bg:) y tiempos palabra a palabra (<00:12.34>). Los tiempos de línea se conservan."""
    out, instrumental = [], False
    for ln in (text or "").replace("\r\n", "\n").replace("\r", "\n").split("\n"):
        st = ln.strip()
        m = re.fullmatch(r"\[([A-Za-z#][A-Za-z_ ]*):?(.*)\]", st)
        if m:                                             # cabecera, no letra
            instrumental = instrumental or (m.group(1).lower() == "instrumental" and m.group(2).strip().lower() != "false")
            continue
        ln = re.sub(r"<\d+:\d+(?:[.:]\d+)?>", "", ln)
        t = _LRC_TIME.match(ln)
        head, body = (t.group(0), ln[t.end():]) if t else ("", ln)
        body = re.sub(r"^\s*(?:v\d+|bg|[FMD])\s*:\s*", "", body)
        out.append((head.strip() + " " + body.strip()).strip() if head else body.rstrip())
    text = "\n".join(out).strip()
    return text if re.sub(r"\[[^\]]*\]", "", text).strip() else ("(Instrumental)" if instrumental else "")


def _lyrics_local(path):
    """Letra guardada junto a la canción (.lrc o .txt con su mismo nombre) o dentro de sus etiquetas.
    Si el archivo trae la letra con tiempos (SYLT o texto en formato LRC), se prefiere a la que no los trae."""
    base = os.path.splitext(path)[0]
    for ext in (".lrc", ".txt"):
        if os.path.isfile(base + ext):
            try:
                t = _clean_lyrics(_text_file(base + ext))
                if t:
                    return t, "archivo"
            except OSError:
                pass
    plain = sync = ""
    try:
        import mutagen
        m = mutagen.File(path)
        tags = getattr(m, "tags", None)
        if tags is not None:
            for k in list(tags.keys()):
                kl = str(k).lower()
                v = tags[k]
                if kl.startswith("sylt"):                # letra sincronizada de ID3: lista de (texto, milisegundos)
                    if getattr(v, "format", 2) != 2 or not isinstance(v.text, list) or len(v.text) < 3:
                        continue
                    t = _clean_lyrics("\n".join("[%02d:%05.2f] %s" % (ms // 60000, (ms % 60000) / 1000, str(tx).strip())
                                                for tx, ms in v.text))
                elif (kl.startswith("uslt") or kl in ("©lyr", "lyrics", "unsyncedlyrics", "unsynced lyrics", "syncedlyrics", "wm/lyrics")
                      or kl.endswith(":lyrics") or kl.endswith(":unsyncedlyrics")):
                    v = v[0] if isinstance(v, list) and v else v
                    t = _clean_lyrics(str(getattr(v, "text", v)))
                else:
                    continue
                if t and re.search(r"^\[\d+:\d+", t, re.M):
                    if len(t.splitlines()) > len(sync.splitlines()):   # de varias con tiempos, la más larga (la otra suele estar cortada)
                        sync = t
                else:
                    plain = plain or t
    except Exception:  # noqa: BLE001
        pass
    if sync:
        # Muchos archivos traen la letra con tiempos cortada a media canción y, aparte, la letra entera sin tiempos:
        # entonces vale más la entera.
        n = lambda x: sum(1 for ln in x.split("\n") if ln.strip())  # noqa: E731
        if plain and n(plain) >= 8 and n(plain) > n(sync) * 1.25:
            return plain, "etiqueta"
        return sync, "etiqueta"
    return plain, "etiqueta" if plain else ""


def lyrics(tid, online=False):
    """Letra de una canción: local, en caché o (solo si se pide) buscada en LRCLIB con artista y título."""
    r = q("SELECT path,title,artist,album,duration FROM tracks WHERE id=?", (tid,))
    if not r:
        return {"text": "", "src": ""}
    path, title, artist, album, dur = r[0]
    text, src = _lyrics_local(path)
    if text:
        return {"text": text, "src": src}
    cache = LYRICS / f"{tid}.txt"
    if cache.is_file():
        return {"text": _clean_lyrics(cache.read_text(encoding="utf-8")), "src": "internet"}
    if not online:
        return {"text": "", "src": ""}
    if not (title and artist):
        return {"text": "", "src": "", "error": "Faltan el título o el artista en las etiquetas"}
    import urllib.error
    import urllib.request
    from urllib.parse import urlencode
    head = {"User-Agent": "Sintonia (reproductor local)"}
    def get(url):
        with urllib.request.urlopen(urllib.request.Request(url, headers=head), timeout=12) as f:
            return json.loads(f.read().decode("utf-8"))
    hit = None
    try:
        try:
            hit = get("https://lrclib.net/api/get?" + urlencode(
                {"artist_name": artist, "track_name": title, "album_name": album or "", "duration": int(round(dur or 0))}))
        except urllib.error.HTTPError as e:
            if e.code != 404:
                raise
        if not hit or not hit.get("syncedLyrics"):         # sin letra, o sin tiempos: se busca otra versión que sí los traiga
            off = lambda h: abs((h.get("duration") or 0) - (dur or 0))  # noqa: E731
            found = get("https://lrclib.net/api/search?" + urlencode({"artist_name": artist, "track_name": title}))
            found = [h for h in found if h.get("syncedLyrics") or h.get("plainLyrics")]
            sync = sorted((h for h in found if h.get("syncedLyrics") and off(h) < 3), key=off)   # sincronizada: solo si dura lo mismo
            if sync:
                hit = sync[0]
            elif not hit or not hit.get("plainLyrics"):
                found.sort(key=off)
                hit = found[0] if found and off(found[0]) < 12 else None
    except Exception as e:  # noqa: BLE001
        return {"text": "", "src": "", "error": f"No se pudo consultar: {e}"}
    if not hit:
        return {"text": "", "src": "", "error": "No se encontró la letra"}
    if hit.get("instrumental") and not hit.get("plainLyrics"):
        text = "(Instrumental)"
    else:
        text = _clean_lyrics(hit.get("syncedLyrics") or hit.get("plainLyrics") or "")
    LYRICS.mkdir(exist_ok=True)
    cache.write_text(text, encoding="utf-8")
    return {"text": text, "src": "internet"}


def cover(tid, size):
    """Miniatura JPEG de la carátula (en caché en disco) o None."""
    size = 96 if size <= 96 else 400 if size <= 400 else 800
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
    """Cierra Sintonía del todo, incluidos los procesos de análisis."""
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

    def size(self, top):
        n = int(self.headers.get("Content-Length") or 0)
        if n < 0 or n > top:
            raise ValueError("petición demasiado grande")
        return n

    def body(self):
        b = json.loads(self.rfile.read(self.size(12 << 20)) or b"{}")
        if isinstance(b, dict) and isinstance(b.get("ids"), list):
            b["ids"] = [int(x) for x in b["ids"]]         # los identificadores de pista son siempre números
        return b

    def local(self, post=False):
        """Solo se atiende a la propia aplicación: ni a otra web abierta en el navegador ni a un nombre de dominio
        que apunte a este equipo. Así ninguna página puede borrar listas, relanzar el análisis o leer la biblioteca."""
        def name(v):
            return (urlparse(v if "//" in v else "//" + v).hostname or "").lower()
        ok = ("127.0.0.1", "localhost", "::1")
        if name(self.headers.get("Host") or "") not in ok:
            return False
        if (self.headers.get("Sec-Fetch-Site") or "").lower() == "cross-site":
            return False
        o = self.headers.get("Origin")
        if o and name(o) not in ok:
            return False
        return True

    def do_GET(self):
        if not self.local():
            return self.send({"error": "no permitido"}, status=403)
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
            if p == "/api/show":                          # otra copia pide traer la ventana al frente
                return self.send({"ok": show_window()})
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
            if p == "/api/filelists/hidden":
                return self.send({"n": q("SELECT COUNT(*) FROM hidden_lists")[0][0]})
            if p.startswith("/api/lyrics/"):
                return self.send(lyrics(int(p[12:]), arg("online") == "1"))
            if p == "/api/app":                           # cómo está abierta: ventana propia o navegador
                return self.send({"window": bool(WINDOW[0]), "frameless": bool(FRAME[0])})
            if p.startswith("/api/listcover/"):
                c = list_cover(p[15:])
                return self.send(c, "image/jpeg", extra={"Cache-Control": "max-age=604800"}) if c else self.send({"error": "sin carátula"}, status=404)
            if p.startswith("/api/playlist/"):
                return self.send({"ids": playlist_ids(p[14:])})
            if p == "/api/health":
                return self.send(library_health())
            if p == "/api/stats":      # todas las reproducciones con fecha (para estadísticas y listas de «lo más escuchado»)
                return self.send({"log": [[int(ts), tid] for ts, tid in q("SELECT ts,track FROM play_log ORDER BY ts")]})
            if p.startswith("/api/rec/file/"):
                return self.rec_file(p[14:])
            return self.static(p)
        except Exception as e:  # noqa: BLE001
            self.send({"error": str(e) if isinstance(e, ValueError) else "error interno"}, status=500)   # los detalles (rutas, SQL) no salen del servidor

    def do_POST(self):
        if not self.local(True):
            return self.send({"error": "no permitido"}, status=403)
        p = urlparse(self.path).path
        try:
            if p == "/api/rec/chunk":                     # audio en bruto de la grabación: no es JSON
                n = self.size(96 << 20)
                rec_chunk(parse_qs(urlparse(self.path).query)["id"][0], self.rfile.read(n))
                return self.send({"ok": True})
            b = self.body()
            if p == "/api/rec/start":
                return self.send({"id": rec_start(b["sr"])})
            if p == "/api/rec/encode":
                name, size = rec_encode(str(b["id"]), str(b["fmt"]))
                return self.send({"file": name, "size": size})
            if p == "/api/soundsettings":                 # abre los ajustes de sonido de Windows
                if os.name == "nt":
                    os.startfile("ms-settings:sound")
                return self.send({"ok": os.name == "nt"})
            if p == "/api/next":
                return self.send(suggest(b["id"], b.get("exclude", ()), b.get("dir", 0), b.get("n", 20),
                                         b.get("pool"), b.get("strict", 1)))
            if p == "/api/like":
                run("UPDATE tracks SET liked=?,rev=? WHERE id=?", (int(bool(b["liked"])), bump(), b["id"]))
            elif p == "/api/rating":
                for tid in b["ids"]:
                    run("UPDATE tracks SET rating=?,rev=? WHERE id=?", (max(0, min(5, int(b["rating"]))), bump(), tid))
            elif p == "/api/cues":                        # puntos de cue: solo en Sintonía, no en el archivo
                cues = [None if c is None else round(float(c), 3) for c in b["cues"][:8]]
                run("UPDATE tracks SET cues=?,rev=? WHERE id=?", (json.dumps(cues), bump(), b["id"]))
            elif p == "/api/grid":                        # rejilla corregida a mano: tempo y primer beat
                bpm, fb = float(b["bpm"]), float(b["fb"])
                if not 30 <= bpm <= 300:
                    return self.send({"error": "bpm fuera de rango"}, status=400)
                run("UPDATE tracks SET bpm=?,first_beat=?,conf=MAX(COALESCE(conf,0),9),aver=0,rev=? WHERE id=? AND status=1",
                    (bpm, fb, bump(), b["id"]))               # aver=0: la estructura por frases se rehace con la rejilla nueva
                STYLE_REV[0] += 1
            elif p == "/api/energy":                      # energía corregida a mano (0 = volver a la automática)
                lvl = int(b.get("level") or 0)
                if not 0 <= lvl <= 10:
                    return self.send({"error": "nivel fuera de rango"}, status=400)
                run("UPDATE tracks SET energy_user=?,rev=? WHERE id=?", (lvl, bump(), int(b["id"])))
                _ELEV["dirty"] = True
                STYLE_REV[0] += 1
            elif p == "/api/reanalyze":
                for tid in b["ids"]:
                    run("UPDATE tracks SET status=0,rev=? WHERE id=?", (bump(), tid))
                ANALYZER.priority.extend(b["ids"])
            elif p == "/api/played":
                run("UPDATE tracks SET plays=plays+1,last_played=?,rev=? WHERE id=?", (time.time(), bump(), b["id"]))
                run("INSERT INTO play_log(ts,track) VALUES(?,?)", (time.time(), b["id"]))
            elif p == "/api/genre":
                g = clean_genre(b["genre"])
                fam = family_of(g)
                for tid in b["ids"]:
                    run("UPDATE tracks SET genre=?,genre_src=?,family=?,family_src=?,rev=? WHERE id=?",
                        (g, "user" if g else "", fam, "user" if fam >= 0 else "", bump(), tid))
                STYLE_REV[0] += 1
            elif p == "/api/prioritize":
                ANALYZER.priority.extend(b["ids"])
            elif p == "/api/lyrics/forget":               # descarta una letra bajada de internet
                f = LYRICS / f"{int(b['id'])}.txt"
                if f.is_file():
                    f.unlink()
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
            elif p == "/api/listmeta":                    # descripción y carátula propias de una lista
                list_meta_set(str(b["id"]), b.get("descr"), b.get("cover"))
            elif p == "/api/smart":                       # lista automática: nombre y reglas
                rules = json.dumps(b.get("rules") or {}, ensure_ascii=False)
                name = str(b.get("name") or "Lista automática").strip()[:80] or "Lista automática"
                if b.get("id"):
                    run("UPDATE smart_lists SET name=?,rules=? WHERE id=?", (name, rules, int(str(b["id"])[1:])))
                    return self.send({"id": b["id"]})
                cur = run("INSERT INTO smart_lists(name,rules,created) VALUES(?,?,?)", (name, rules, time.time()))
                return self.send({"id": f"s{cur.lastrowid}"})
            elif p == "/api/smart/delete":
                run("DELETE FROM smart_lists WHERE id=?", (int(str(b["id"])[1:]),))
            elif p == "/api/filelist/hide":               # quitar de la vista una lista .m3u: el archivo se queda donde está
                run("INSERT OR IGNORE INTO hidden_lists(name) VALUES(?)", (_list_key(str(b["id"]))[2:],))
            elif p == "/api/filelist/restore":
                n = q("SELECT COUNT(*) FROM hidden_lists")[0][0]
                run("DELETE FROM hidden_lists")
                return self.send({"n": n})
            elif p == "/api/playlists":
                cur = run("INSERT INTO lists(name,created) VALUES(?,?)", (b["name"].strip()[:80], time.time()))
                return self.send({"id": f"u{cur.lastrowid}"})
            elif m := re.match(r"/api/playlist/u(\d+)/(add|remove|delete|rename|order)$", p):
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
                elif action == "order":                   # orden manual: se reescriben las posiciones
                    with LOCK:
                        have = {r[0] for r in DB.execute("SELECT track FROM list_items WHERE list=?", (lid,))}
                        ids = [t for t in dict.fromkeys(b["ids"]) if t in have]
                        ids += [t for t in have if t not in set(ids)]
                        DB.execute("DELETE FROM list_items WHERE list=?", (lid,))
                        DB.executemany("INSERT INTO list_items VALUES(?,?,?)", [(lid, t, i + 1) for i, t in enumerate(ids)])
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
            self.send({"error": str(e) if isinstance(e, ValueError) else "error interno"}, status=500)   # los detalles (rutas, SQL) no salen del servidor

    def rec_file(self, name):
        m = re.fullmatch(r"[0-9a-f]{12}[.](flac|wav|mp3)", name)
        f = RECDIR / name
        if not m or not f.is_file():
            return self.send(b"No encontrado", "text/plain", 404)
        self.send_response(200)
        self.send_header("Content-Type", REC_FMT[m.group(1)][2])
        self.send_header("Content-Length", str(f.stat().st_size))
        self.send_header("Content-Disposition", f'attachment; filename="sesion.{m.group(1)}"')
        self.end_headers()
        try:
            with open(f, "rb") as fh:
                while chunk := fh.read(262144):
                    self.wfile.write(chunk)
        except OSError:
            pass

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


FRAME = [False]                                       # la ventana propia va sin barra de título
WINDOW = [None]                                       # ventana propia (pywebview), si la hay
APP_ID = "CabinaDJ.App"


def window_handle():
    """Manejador de la ventana propia (no vale buscar por título: puede haber otra con el mismo)."""
    try:
        return int(WINDOW[0].native.Handle.ToInt64())
    except Exception:
        return 0


_HOOKS = {}                                           # hwnd -> (procedimiento original, nuestro callback): no debe liberarse


def _hook_frame(hwnd):
    """Quita la barra de título conservando el marco de Windows (bordes para redimensionar, sombra,
    esquinas, acoplar a los lados): la zona de cliente pasa a ocupar también el hueco de la barra."""
    import ctypes
    from ctypes import wintypes
    if hwnd in _HOOKS:
        return
    u = ctypes.windll.user32
    LRESULT = ctypes.c_ssize_t
    WNDPROC = ctypes.WINFUNCTYPE(LRESULT, wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM)
    u.CallWindowProcW.restype = LRESULT
    u.CallWindowProcW.argtypes = [ctypes.c_void_p, wintypes.HWND, wintypes.UINT, wintypes.WPARAM, wintypes.LPARAM]
    u.SetWindowLongPtrW.restype = ctypes.c_void_p
    u.SetWindowLongPtrW.argtypes = [wintypes.HWND, ctypes.c_int, ctypes.c_void_p]
    u.IsZoomed.argtypes = [wintypes.HWND]
    u.GetDpiForWindow.argtypes = [wintypes.HWND]
    u.SetWindowPos.argtypes = [wintypes.HWND, wintypes.HWND, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_int, ctypes.c_uint]
    old = [None]

    def proc(h, msg, wp, lp):
        if msg == 0x0083 and wp:                      # WM_NCCALCSIZE
            r = ctypes.cast(lp, ctypes.POINTER(wintypes.RECT))
            top = r[0].top
            u.CallWindowProcW(old[0], h, msg, wp, lp)   # Windows descuenta bordes y barra…
            extra = 0
            if u.IsZoomed(h):                         # maximizada, la ventana sobresale de la pantalla el grosor del marco
                dpi = u.GetDpiForWindow(h) or 96
                extra = u.GetSystemMetricsForDpi(33, dpi) + u.GetSystemMetricsForDpi(92, dpi)
            r[0].top = top + extra                    # …y aquí se le devuelve el hueco de la barra
            return 0
        if msg == 0x0082:                             # WM_NCDESTROY
            _HOOKS.pop(h, None)
        return u.CallWindowProcW(old[0], h, msg, wp, lp)

    cb = WNDPROC(proc)
    old[0] = u.SetWindowLongPtrW(hwnd, -4, ctypes.cast(cb, ctypes.c_void_p))      # GWLP_WNDPROC
    if not old[0]:
        raise OSError("no se pudo enganchar la ventana")
    _HOOKS[hwnd] = (old, cb)
    u.SetWindowPos(hwnd, None, 0, 0, 0, 0, 0x0027)    # NOSIZE | NOMOVE | NOZORDER | FRAMECHANGED: recalcula el marco


def _unhook_frame(hwnd):
    """Deshace _hook_frame: vuelve la barra de título de Windows."""
    import ctypes
    h = _HOOKS.pop(hwnd, None)
    if h:
        u = ctypes.windll.user32
        u.SetWindowLongPtrW(hwnd, -4, h[0][0])
        u.SetWindowPos(hwnd, None, 0, 0, 0, 0, 0x0027)


class WindowApi:
    """Lo que la interfaz puede pedirle a la ventana: sustituye a los botones de la barra de título."""

    def _cmd(self, sc):
        import ctypes
        h = window_handle()
        if h:
            u = ctypes.windll.user32
            u.PostMessageW.argtypes = [ctypes.c_void_p, ctypes.c_uint, ctypes.c_void_p, ctypes.c_void_p]
            u.PostMessageW(h, 0x0112, sc, 0)           # WM_SYSCOMMAND

    def is_max(self):
        import ctypes
        h = window_handle()
        return bool(h and ctypes.windll.user32.IsZoomed(ctypes.c_void_p(h)))

    def frameless(self):                              # la ventana lo sabe por sí misma, sin preguntar al servidor
        return bool(FRAME[0])

    def minimize(self):
        self._cmd(0xF020)

    def toggle_max(self):
        self._cmd(0xF120 if self.is_max() else 0xF030)
        return not self.is_max()

    def close(self):
        self._cmd(0xF060)

    def drag(self):
        """Reserva por si WebView2 no arrastra la ventana por sí mismo: mueve la ventana como si se cogiera la barra."""
        import ctypes
        from System import Action
        h = window_handle()
        u = ctypes.windll.user32
        u.SendMessageW.argtypes = [ctypes.c_void_p, ctypes.c_uint, ctypes.c_void_p, ctypes.c_void_p]

        def ui():
            u.ReleaseCapture()
            u.SendMessageW(h, 0x00A1, 2, 0)            # WM_NCLBUTTONDOWN, HTCAPTION
        if h and WINDOW[0]:
            WINDOW[0].native.BeginInvoke(Action(ui))


def show_window():
    w = WINDOW[0]
    if not w:
        return False
    try:
        w.restore()
        w.show()
        if os.name == "nt":
            import ctypes
            h = window_handle()
            if h:
                ctypes.windll.user32.SetForegroundWindow(ctypes.c_void_p(h))
    except Exception:
        return False
    return True


def own_window(url):
    """Ventana propia con WebView2 (pywebview): Windows la ve como Sintonía, no como Edge.
    Bloquea hasta que se cierra. Devuelve False si pywebview no está o no arranca."""
    if FROZEN and os.name == "nt":
        # Descargada de internet y descomprimida, Windows marca cada archivo («Zone.Identifier») y .NET se niega
        # a cargar las bibliotecas de la ventana: se abriría en Edge, con su barra. Se quita la marca de los
        # archivos de la propia aplicación (los del usuario no se tocan).
        try:
            base = os.path.dirname(os.path.abspath(sys.executable))
            for r, _, fs in os.walk(base):
                for f in fs:
                    try:
                        os.remove(os.path.join(r, f) + ":Zone.Identifier")
                    except OSError:
                        pass
        except Exception:
            pass
    try:
        import webview
    except ImportError:
        return False
    ico = str(ROOT / "Cabina.ico")
    if os.name == "nt":
        import ctypes
        try:                                          # identidad propia en la barra de tareas (no la de Python)
            ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID(APP_ID)
        except Exception:
            pass
        os.environ.setdefault("WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS", "--autoplay-policy=no-user-gesture-required")

    def set_icon():
        if os.name != "nt" or not os.path.isfile(ico):
            return
        import ctypes
        u = ctypes.windll.user32
        u.LoadImageW.restype = ctypes.c_void_p
        u.SendMessageW.argtypes = [ctypes.c_void_p, ctypes.c_uint, ctypes.c_void_p, ctypes.c_void_p]
        h = window_handle()
        if not h:
            return
        try:                                          # barra de título fundida con la interfaz
            d = ctypes.windll.dwmapi
            hw = ctypes.c_void_p(h)
            for attr, val in ((20, 1), (35, 0x00181412), (36, 0x00181412), (34, 0x00322925)):   # oscuro, fondo, texto, borde (BGR)
                v = ctypes.c_int(val)
                d.DwmSetWindowAttribute(hw, attr, ctypes.byref(v), 4)
        except Exception:
            pass
        for which, size in ((0, 16), (1, 32)):        # ICON_SMALL, ICON_BIG
            hi = u.LoadImageW(None, ico, 1, size, size, 0x10)      # IMAGE_ICON, LR_LOADFROMFILE
            if hi:
                u.SendMessageW(h, 0x80, which, hi)    # WM_SETICON

    try:
        webview.settings["ALLOW_DOWNLOADS"] = True    # guardar la sesión grabada y los ajustes del ecualizador
        w = webview.create_window("Sintonía", url, width=1500, height=920, min_size=(480, 360),
                                  background_color="#0e1014", js_api=WindowApi() if os.name == "nt" else None)
        WINDOW[0] = w
        w.events.shown += set_icon
        allowed = []

        def early_frame():
            """Justo antes de mostrarse por primera vez, la ventana pierde la barra de título: así nunca llega a verse.
            (Se ejecuta en el hilo de la ventana.) Si luego WebView2 no dejara arrastrarla desde la página, se repone."""
            if os.name != "nt" or FRAME[0] or os.environ.get("CABINA_BARRA"):
                return
            try:
                _hook_frame(int(w.native.Handle.ToInt64()))
                FRAME[0] = True
            except Exception as e:
                print("Se mantiene la barra de título:", e)
        w.events.before_show += early_frame

        def allow():
            """Permisos de la propia página concedidos de antemano, sin avisos: ver los nombres de las salidas de
            audio (WebView2 lo ata al permiso de micrófono; Sintonía no lo abre ni graba nada) y usar controladoras MIDI.
            También deshace un «Bloquear» anterior."""
            if os.name != "nt" or allowed:
                return
            allowed.append(1)
            try:
                from System import Action
                from Microsoft.Web.WebView2.Core import CoreWebView2PermissionKind as PK, CoreWebView2PermissionState as PS
                form = w.native
                u = urlparse(url)
                origin = f"{u.scheme}://{u.netloc}"

                def ui():
                    try:
                        prof = form.browser.webview.CoreWebView2.Profile
                        for kind in (PK.Microphone, PK.MidiSystemExclusiveMessages):
                            prof.SetPermissionStateAsync(kind, origin, PS.Allow)
                    except Exception as e:
                        print("Permisos de la ventana:", e)
                form.Invoke(Action(ui))
            except Exception as e:
                print("Permisos de la ventana:", e)
        w.events.loaded += allow
        ncr = []

        def unframe():
            """Con la barra ya quitada, falta que WebView2 deje arrastrar la ventana desde la página (app-region).
            Vale desde la siguiente carga, así que se recarga una vez. Si falla, vuelve la barra normal de Windows."""
            if os.name != "nt" or ncr or not FRAME[0]:
                return
            ncr.append(1)
            done = []
            try:
                from System import Action
                form = w.native

                def ui():
                    try:
                        form.browser.webview.CoreWebView2.Settings.IsNonClientRegionSupportEnabled = True
                        done.append(1)
                    except Exception as e:
                        print("Se mantiene la barra de título:", e)
                        _unhook_frame(int(form.Handle.ToInt64()))
                form.Invoke(Action(ui))
            except Exception as e:
                print("Se mantiene la barra de título:", e)
            if not done:
                FRAME[0] = False
            try:
                w.evaluate_js("location.reload()")
            except Exception:
                pass
        w.events.loaded += unframe
        webview.start(private_mode=False, storage_path=str(DATA / "ventana-app"))
    except Exception as e:
        print("No se pudo abrir la ventana propia:", e)
        WINDOW[0] = None
        return False
    WINDOW[0] = None
    return True


def main():
    ap = argparse.ArgumentParser(description="Sintonía: reproductor y DJ automático")
    ap.add_argument("--port", type=int, default=8770)
    ap.add_argument("--no-browser", action="store_true")
    ap.add_argument("--paused", action="store_true", help="arranca con el análisis en pausa")
    ap.add_argument("--app", action="store_true", help="abre Sintonía en una ventana propia (Edge o Chrome)")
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
        st = json.loads(urllib.request.urlopen(url + "/api/status", timeout=1).read())
        running = True
    except (OSError, ValueError):
        running, st = False, {}
    if running and st.get("version") != VERSION:      # hay un Sintonía de otra versión en ese puerto: se le releva
        try:
            urllib.request.urlopen(urllib.request.Request(url + "/api/quit", data=b"{}", headers={"Content-Type": "application/json"}), timeout=3).read()
        except (OSError, ValueError):
            pass
        for _ in range(40):                           # hasta 10 s a que suelte el puerto
            time.sleep(0.25)
            try:
                urllib.request.urlopen(url + "/api/status", timeout=0.5).read()
            except OSError:
                running = False
                break
    if running:
        try:                                          # si la otra copia tiene ventana, basta con traerla al frente
            if json.loads(urllib.request.urlopen(url + "/api/show", timeout=2).read()).get("ok"):
                return
        except (OSError, ValueError):
            pass
        if not (args.app and not args.no_browser and own_window(url)):
            open_window()
        return
    STATE["paused"] = args.paused
    save_config()
    threading.Thread(target=scan, daemon=True).start()
    ANALYZER.start()
    srv = ThreadingHTTPServer(("127.0.0.1", args.port), Handler)
    srv.daemon_threads = True
    print(f"Sintonía en {url}  (datos en {DATA})  Ctrl+C para salir")
    if args.app and not args.no_browser:              # ventana propia: al cerrarla se cierra Sintonía
        threading.Thread(target=srv.serve_forever, daemon=True).start()
        if own_window(url):
            shutdown()
        open_window()                                 # sin pywebview: ventana de Edge o Chrome, como antes
        try:
            while True:
                time.sleep(3600)
        except KeyboardInterrupt:
            return
    threading.Timer(0.8, open_window).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        pass
