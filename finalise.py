#!/usr/bin/env python3
"""Turns story.json into a finished wrapped. Needs only Python 3.8 or newer.

  python3 finalise.py story.json              check, then make output/wrapped.html
  python3 finalise.py story.json --link       also print a web link (the link holds the story)
  python3 finalise.py story.json --video      also make output/wrapped.mp4 (needs Chrome)
  python3 finalise.py story.json --check      only check
"""
import argparse
import base64
import datetime
import http.server
import json
import os
import re
import secrets
import shutil
import subprocess
import sys
import tempfile
import threading
import unicodedata
import urllib.parse
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parent
SITE = "https://nautvt.github.io/AnythingWrapped/"
MAX_LINK = 2000

PLACE = re.compile(r"\{([A-Za-z][A-Za-z0-9_-]*)(?:\.([0-9]+))?\}")
FORMAT = re.compile(r"(auto|integer|decimal|percent|times|date|month|currency:[A-Z]{3})")
MONTHS = "January February March April May June July August September October November December".split()
PLACES = {}
DATE = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")
ID = re.compile(r"[A-Za-z][A-Za-z0-9_-]*")
DIGITS = re.compile(r"\d+(?:[.,]\d+)*")


# ---------- checking: the same rules as src/story.ts ----------

def is_num(v):
    return isinstance(v, (int, float)) and not isinstance(v, bool) and v == v and abs(v) != float("inf")


def is_index(v):
    return isinstance(v, int) and not isinstance(v, bool) and v >= 0


def plain_number(v, fmt):
    """Roughly how long the number will be on screen. The player does the real formatting."""
    if fmt == "percent":
        s = f"{v * 100:.{1 if abs(v) < 0.1 else 0}f}"
        return (s.rstrip("0").rstrip(".") if "." in s else s) + "%"
    whole = float(v).is_integer() or abs(v) >= 1000
    if fmt and fmt.startswith("currency:"):
        return "€" + (f"{v:,.0f}" if whole else f"{v:,.2f}")
    digits = 0 if fmt == "integer" else 2 if fmt == "decimal" else 1 if fmt == "times" else (0 if whole else 1)
    s = f"{v:,.{digits}f}"
    if "." in s:
        s = s.rstrip("0").rstrip(".")
    return s + ("×" if fmt == "times" else "")


def as_day(v, fmt):
    """2026-09-20 for a date, 2026-09 for a month. None if it is no real date."""
    s = v + "-01" if fmt == "month" and isinstance(v, str) else v
    if not isinstance(s, str) or not DATE.fullmatch(s):
        return None
    try:
        return datetime.date.fromisoformat(s)
    except ValueError:
        return None


def plain_date(v, fmt):
    """In English. The player writes it in the user's own language."""
    d = as_day(v, fmt)
    return v if d is None else MONTHS[d.month - 1] + (f" {d.day}" if fmt == "date" else "")


SPOT = re.compile(r"\s*(-?[0-9]+(?:\.[0-9]+)?)\s*[,;]\s*(-?[0-9]+(?:\.[0-9]+)?)\s*")


def is_spot(s):
    m = SPOT.fullmatch(s)
    return m is not None and abs(float(m.group(1))) <= 90 and abs(float(m.group(2))) <= 180


def plain_place(s):
    """Amsterdam, AMSTERDAM and amsterdam are the same. The same steps as in src/geo/index.ts."""
    s = re.sub("[\u0300-\u036f]", "", unicodedata.normalize("NFKD", s)).lower()
    for a, b in (("ø", "o"), ("ł", "l"), ("ı", "i"), ("ß", "ss"), ("&", "and")):
        s = s.replace(a, b)
    s = re.sub(r"\bst\.? ", "saint ", s, flags=re.ASCII)
    s = re.sub(r"^(the|de|het|la|le|el|die|der) ", "", s)
    return re.sub(r"[^a-z0-9]+", "", s)


def place_book():
    """Every place the map knows by name. Read once, and only when a story has a map."""
    if not PLACES:
        d = json.loads((ROOT / "dist" / "places.json").read_text(encoding="utf-8"))
        PLACES.update(exact=set(d["names"]) | set(d["codes"]), loose={plain_place(n) for n in d["names"]} - {""})
    return PLACES


def knows(name):
    book = place_book()
    return name.strip() in book["exact"] or plain_place(name.strip()) in book["loose"]


def check_story(story, cat, strict=True):
    issues = []

    def err(code, path, message):
        issues.append({"level": "error", "code": code, "path": path, "message": message})

    def warn(code, path, message):
        issues.append({"level": "warning", "code": code, "path": path, "message": message})

    if not isinstance(story, dict):
        err("story-not-object", "", "The story must be a JSON object.")
        return issues
    if story.get("version") != 1 or isinstance(story.get("version"), bool):
        err("wrong-version", "version", "version must be 1.")
    if not isinstance(story.get("title"), str) or not story["title"].strip():
        err("missing-field", "title", "The story needs a title.")
    period = story.get("period")

    def ok_date(d):
        return isinstance(d, str) and DATE.fullmatch(d) is not None

    years = set()
    if not isinstance(period, dict) or not ok_date(period.get("from")) or not ok_date(period.get("to")):
        err("bad-period", "period", "period needs from and to, written like 2026-01-31.")
    else:
        if period["from"] > period["to"]:
            err("bad-period", "period", "period.from is after period.to.")
        a, b = int(period["from"][:4]), int(period["to"][:4])
        for y in range(a, min(b + 1, a + 199) + 1):
            years.add(str(y))
            years.add(str(y)[2:])
    bad_period = any(i["code"] == "bad-period" for i in issues)
    if "tone" in story and story["tone"] not in ("playful", "warm", "neutral"):
        err("wrong-type", "tone", "tone must be playful, warm or neutral.")
    if "music" in story and story["music"] not in cat["music"]:
        err("unknown-music", "music", f'There is no music called "{story["music"]}". Available: {", ".join(cat["music"]) or "none yet, leave music out"}.')

    facts = {}
    if not isinstance(story.get("facts"), list):
        err("missing-field", "facts", "The story needs a list of facts.")
    else:
        for i, f in enumerate(story["facts"]):
            p = f"facts[{i}]"
            if not isinstance(f, dict) or not isinstance(f.get("id"), str) or not ID.fullmatch(f["id"]):
                err("bad-fact", p, "A fact needs an id that starts with a letter.")
                continue
            fid, v = f["id"], f.get("value")
            if fid in facts:
                err("bad-fact", p, f'The fact id "{fid}" is used twice.')
            ok_list = isinstance(v, list) and len(v) > 0 and (all(is_num(x) for x in v) or all(isinstance(x, str) for x in v))
            if not (is_num(v) or isinstance(v, str) or ok_list):
                err("bad-fact", p, f'The fact "{fid}" needs a value: a number, a text, or a list of one of those.')
            if "format" in f and not (isinstance(f["format"], str) and FORMAT.fullmatch(f["format"])):
                err("bad-fact", p, f'The fact "{fid}" has an unknown format.')
            elif f.get("format") in ("date", "month") and not all(as_day(x, f["format"]) for x in (v if isinstance(v, list) else [v])):
                err("bad-fact", p, f'The fact "{fid}" must be written like {"2026-01-31" if f["format"] == "date" else "2026-01"}.')
            if strict and not all(isinstance(f.get(k), str) and f[k].strip() for k in ("how", "source")):
                err("fact-incomplete", p, f'The fact "{fid}" must say how it was calculated (how) and from which data (source).')
            facts[fid] = f

    def get_fact(fid, i, path):
        f = facts.get(fid)
        if f is None:
            err("unknown-fact", path, f'There is no fact called "{fid}".')
            return None
        v = f.get("value")
        if isinstance(v, list):
            if i is None:
                err("fact-needs-index", path, f'The fact "{fid}" is a list, so say which one: {{{fid}.0}} in text or "i": 0.')
                return None
            if i >= len(v):
                err("unknown-fact", path, f'The fact "{fid}" has no item {i}.')
                return None
            return v[i]
        if i is not None:
            err("unknown-fact", path, f'The fact "{fid}" is not a list.')
            return None
        return v

    def fill(text):
        def one(m):
            f = facts.get(m.group(1))
            if f is None:
                return m.group(0)
            v = f.get("value")
            if isinstance(v, list):
                k = int(m.group(2) or 0)
                v = v[k] if k < len(v) else None
            if is_num(v):
                return plain_number(v, f.get("format"))
            if isinstance(v, str) and f.get("format") in ("date", "month"):
                return plain_date(v, f["format"])
            return m.group(0) if v is None else str(v)
        return PLACE.sub(one, text)

    def words(v, limit, is_name, path, counts=()):
        if not isinstance(v, str):
            err("wrong-type", path, "This must be text.")
            return
        if not v.strip():
            err("missing-field", path, "This text is empty.")
            return
        if not is_name and not bad_period:
            for m in DIGITS.findall(PLACE.sub(" ", v)):
                if m not in years and m not in counts:
                    err("bare-number", path, f'"{m}" is typed by hand. Make it a fact and write {{factId}} here.')
        for m in PLACE.finditer(v):
            get_fact(m.group(1), None if m.group(2) is None else int(m.group(2)), path)
        full = fill(v)
        if len(full) > limit:
            err("too-long", path, f'"{full}" has {len(full)} characters, the limit is {limit}.')

    def field(f, v, path, counts=()):
        if v is None:
            if not f.get("optional"):
                err("missing-field", path, f"Missing: {f['about']}.")
            return
        kind = f["kind"]
        if kind in ("text", "name"):
            words(v, f["max"], kind == "name", path, counts)
        elif kind == "choice":
            if v not in f["options"]:
                err("wrong-type", path, f"Choose one of: {', '.join(f['options'])}.")
        elif kind == "number":
            if is_num(v):
                err("number-not-fact", path, f'Write {{ "fact": "id" }} instead of {v}, so the number can be traced.')
                return
            if not isinstance(v, dict) or not isinstance(v.get("fact"), str):
                err("wrong-type", path, 'This must be { "fact": "id" }.')
                return
            if "i" in v and not is_index(v["i"]):
                err("wrong-type", path, "i must be a whole number from 0.")
                return
            n = get_fact(v["fact"], v.get("i"), path)
            if n is not None and not is_num(n):
                err("wrong-type", path, f'The fact "{v["fact"]}" is not a number.')
        elif kind == "numbers":
            if not isinstance(v, dict) or not isinstance(v.get("fact"), str):
                err("wrong-type", path, 'This must be { "fact": "id" }, where the fact is a list of numbers.')
                return
            fact = facts.get(v["fact"])
            if fact is None:
                err("unknown-fact", path, f'There is no fact called "{v["fact"]}".')
                return
            val = fact.get("value")
            if not isinstance(val, list) or not val or not is_num(val[0]):
                err("wrong-type", path, f'The fact "{v["fact"]}" must be a list of numbers.')
                return
            if len(val) < f["min"]:
                err("too-few", path, f"This needs at least {f['min']} values.")
            if len(val) > f["max"]:
                err("too-many", path, f"This takes at most {f['max']} values.")
        elif kind in ("names", "list"):
            if not isinstance(v, list):
                err("wrong-type", path, "This must be a list.")
                return
            if len(v) < f["min"]:
                err("too-few", path, f"This needs at least {f['min']} items.")
            if len(v) > f["max"]:
                err("too-many", path, f"This takes at most {f['max']} items.")
            for i, item in enumerate(v):
                if kind == "names":
                    words(item, f["each"], True, f"{path}[{i}]")
                else:
                    fields(f["of"], item, f"{path}[{i}]")

    def fields(defs, data, path):
        if not isinstance(data, dict):
            err("wrong-type", path, "This must be an object.")
            return
        for k in data:
            if k not in defs:
                err("unknown-field", f"{path}.{k}", f'There is no field called "{k}". Available: {", ".join(defs)}.')
        # TOP 5 above five items is no loose number.
        counts = [str(len(data[k])) for k, f in defs.items() if f["kind"] == "list" and isinstance(data.get(k), list)]
        for k, f in defs.items():
            field(f, data.get(k), f"{path}.{k}", counts)

    def num(v):
        if not isinstance(v, dict) or not isinstance(v.get("fact"), str) or v["fact"] not in facts:
            return None
        x = facts[v["fact"]].get("value")
        if isinstance(x, list):
            x = x[v["i"]] if is_index(v.get("i")) and v["i"] < len(x) else None
        return x if is_num(x) else None

    def length(v):
        x = facts.get(v["fact"], {}).get("value") if isinstance(v, dict) and isinstance(v.get("fact"), str) else None
        return len(x) if isinstance(x, list) else None

    def shape_rules(shape, data, path):
        if not isinstance(data, dict):
            return
        n = length(data.get("values"))
        if shape == "series" and isinstance(data.get("labels"), list) and n is not None and len(data["labels"]) != n:
            err("same-length", f"{path}.labels", "labels and values must have the same length.")
        if shape == "clock" and n is not None and n != (7 if data.get("per") == "weekday" else 24):
            err("same-length", f"{path}.values", "Use 24 values for hour or 7 for weekday.")
        if shape == "ranking" and isinstance(data.get("items"), list):
            v = [num(i.get("value")) if isinstance(i, dict) else None for i in data["items"]]
            if any(a is not None and b is not None and b > a for a, b in zip(v, v[1:])):
                err("wrong-order", f"{path}.items", "Put the biggest first.")
        if shape == "share" and isinstance(data.get("parts"), list):
            v = [num(i.get("value")) if isinstance(i, dict) else None for i in data["parts"]]
            if all(x is not None for x in v) and abs(sum(v) - 1) > 0.02:
                err("not-whole", f"{path}.parts", "The parts must add up to 1. Add an Other part if needed.")
        if shape == "scale":
            if (data.get("own") is None) != (data.get("ownSize") is None):
                err("goes-together", f"{path}.own", "own and ownSize go together. Give both or none.")
            size = num(data.get("ownSize"))
            if size is not None and not size > 0:
                err("not-above-zero", f"{path}.ownSize", "ownSize must be above 0.")
        if shape == "map":
            o = data.get("outline")
            line = facts.get(o["fact"], {}).get("value") if isinstance(o, dict) and isinstance(o.get("fact"), str) else None
            if isinstance(line, list) and all(is_num(x) for x in line) and (len(line) % 2 or any(abs(x) > (180 if i % 2 else 90) for i, x in enumerate(line))):
                err("bad-outline", f"{path}.outline", "The outline must be latitude, longitude, latitude, longitude. Latitude goes from -90 to 90, longitude from -180 to 180.")
            places = data.get("places") if isinstance(data.get("places"), list) else []
            if data.get("show") == "route" and len(places) == 1 and o is None:
                err("too-few", f"{path}.places", "A route needs at least two places, or an outline.")
            for i, q in enumerate(places):
                if not isinstance(q, dict):
                    continue
                here, at, place, label = f"{path}.places[{i}]", q.get("at"), q.get("place"), q.get("label")
                if isinstance(at, str):
                    if not is_spot(fill(at)):
                        err("bad-spot", f"{here}.at", "Write at as latitude, longitude, like 52.09,5.12.")
                elif o is None and isinstance(label, str) and not any(isinstance(v, str) and knows(fill(v)) for v in (place, label)):
                    err("unknown-place", here, f'The map does not know "{fill(place if isinstance(place, str) else label)}". Write place in English, or give the spot with at, like 52.09,5.12.')
        if shape == "quiz" and isinstance(data.get("options"), list):
            a = num(data.get("answer"))
            if a is not None and not (float(a).is_integer() and 0 <= a < len(data["options"])):
                err("bad-answer", f"{path}.answer", "answer must be the position of one of the options, counting from 0.")

    by_id = {s["id"]: s for s in cat["screens"]}
    screens = story.get("screens")
    if not isinstance(screens, list) or not screens:
        err("missing-field", "screens", "The story needs screens.")
        return issues
    used = {}
    for i, s in enumerate(screens):
        p = f"screens[{i}]"
        name = s.get("screen") if isinstance(s, dict) else None
        info = by_id.get(name) if isinstance(name, str) else None
        if info is None:
            err("unknown-screen", p, f'There is no screen called "{name}".')
            continue
        used[name] = used.get(name, 0) + 1
        shape = info["shape"]
        fields(cat["shapes"][shape]["fields"], s.get("data"), f"{p}.data")
        shape_rules(shape, s.get("data"), f"{p}.data")
        if i == 0 and shape != "cover":
            err("cover-first", p, "The first screen must be a cover.")
        if i > 0 and shape == "cover":
            err("cover-first", p, "Only the first screen can be a cover.")
        if shape == "finale" and i < len(screens) - 1:
            err("finale-last", p, "A finale must be the last screen.")
    if any(s["shape"] == "finale" for s in cat["screens"]):
        last = screens[-1].get("screen") if isinstance(screens[-1], dict) else None
        info = by_id.get(last) if isinstance(last, str) else None
        if info and info["shape"] != "finale":
            warn("finale-last", "screens", "End with a finale, so people have something to share.")
    for name, n in used.items():
        if n > (2 if by_id[name]["shape"] == "scale" else 1):
            warn("same-screen-twice", "screens", f'The screen "{name}" is used {n} times. Pick another screen if you can.')
    shapes = [by_id[n]["shape"] for n in used if n in by_id]
    if len(screens) > 3 and story.get("tone") != "neutral" and "scale" not in shapes:
        warn("no-comparison", "screens", "There is no comparison. Show the total on a scale screen, such as scale-time or scale-money.")
    if len(screens) > 14:
        warn("long-story", "screens", "More than 14 screens is a lot. People stop watching.")
    return issues


# ---------- building ----------

def slim(story):
    """What ends up in the file: no formulas, no source names, no unused facts."""
    used = {m.group(1) for m in PLACE.finditer(json.dumps(story["screens"], ensure_ascii=False))}

    def walk(v):
        if isinstance(v, dict):
            if isinstance(v.get("fact"), str):
                used.add(v["fact"])
            for x in v.values():
                walk(x)
        elif isinstance(v, list):
            for x in v:
                walk(x)
    walk(story["screens"])
    out = {k: story[k] for k in ("version", "title", "locale", "period", "tone", "music") if k in story}
    out["facts"] = [{k: f[k] for k in ("id", "value", "format") if k in f} for f in story["facts"] if f["id"] in used]
    out["screens"] = [{"screen": s["screen"], "data": s["data"]} for s in story["screens"]]
    return short(out)


def short(story):
    """The same story with facts called a, b, c. That makes the link shorter."""
    ids = {}
    for n, f in enumerate(story["facts"]):
        ids[f["id"]] = ("" if n < 26 else chr(96 + n // 26)) + chr(97 + n % 26)

    def walk(v):
        if isinstance(v, dict):
            return {k: ids[x] if k == "fact" and isinstance(x, str) else walk(x) for k, x in v.items()}
        if isinstance(v, list):
            return [walk(x) for x in v]
        if isinstance(v, str):
            return PLACE.sub(lambda m: "{" + ids[m.group(1)] + ("" if m.group(2) is None else "." + m.group(2)) + "}", v)
        return v
    return dict(story, facts=[dict(f, id=ids[f["id"]]) for f in story["facts"]], screens=walk(story["screens"]))


def inline(v):
    """JSON that is safe inside a script tag."""
    s = json.dumps(v, ensure_ascii=False, separators=(",", ":"))
    return s.replace("<", "\\u003c").replace("\u2028", "\\u2028").replace("\u2029", "\\u2029")


def fill_page(template, story):
    page = template.read_text(encoding="utf-8")
    slot = '<script type="application/json" id="aw-story">null</script>'
    if page.count(slot) != 1:
        sys.exit(f"{template} is damaged. Download the repo again.")
    page = page.replace(slot, slot.replace("null", inline(story)))
    if story.get("music"):
        track = ROOT / "dist" / "site" / "music" / (story["music"] + ".mp3")
        m = re.search(r'(<script type="application/json" id="aw-media">)(.*?)(</script>)', page, re.S)
        media = json.loads(m.group(2))
        media["music"] = base64.b64encode(track.read_bytes()).decode()
        page = page[:m.start()] + m.group(1) + inline(media) + m.group(3) + page[m.end():]
    return page


def make_link(story):
    c = zlib.compressobj(9, zlib.DEFLATED, -15)
    raw = c.compress(json.dumps(story, ensure_ascii=False, separators=(",", ":")).encode()) + c.flush()
    return SITE + "#s=" + base64.urlsafe_b64encode(raw).decode().rstrip("=")


def find_chrome():
    names = ["google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome", "msedge", "microsoft-edge"]
    paths = [
        "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
        "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
        "/Applications/Chromium.app/Contents/MacOS/Chromium",
        os.path.expandvars(r"%ProgramFiles%\Google\Chrome\Application\chrome.exe"),
        os.path.expandvars(r"%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"),
        os.path.expandvars(r"%LocalAppData%\Google\Chrome\Application\chrome.exe"),
        os.path.expandvars(r"%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"),
    ]
    for n in names:
        if shutil.which(n):
            return shutil.which(n)
    return next((p for p in paths if os.path.exists(p)), None)


def make_video(story, target):
    chrome = find_chrome()
    if not chrome:
        return "Chrome was not found. Open wrapped.html and press SAVE to make the video."
    page = fill_page(ROOT / "dist" / "site" / "index.html", story).encode()
    token, done, result = secrets.token_hex(12), threading.Event(), {}

    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self, *a):
            pass

        def do_GET(self):
            ok = self.path == "/" + token + "/"
            self.send_response(200 if ok else 404)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.end_headers()
            if ok:
                self.wfile.write(page)

        def do_POST(self):
            url = urllib.parse.urlparse(self.path)
            if url.path != "/" + token:
                self.send_response(404)
                self.end_headers()
                return
            q = urllib.parse.parse_qs(url.query)
            result["body"] = self.rfile.read(int(self.headers.get("Content-Length", 0)))
            result["error"] = q.get("error", [""])[0]
            result["silent"] = "silent" in q
            self.send_response(204)
            self.end_headers()
            done.set()

    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}/{token}/#autoexport=/{token}"
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) if sys.version_info >= (3, 10) else tempfile.TemporaryDirectory() as profile:
        proc = subprocess.Popen([chrome, "--headless=new", "--no-first-run", "--no-default-browser-check", "--disable-extensions", "--mute-audio",
                                 "--disable-background-timer-throttling", f"--user-data-dir={profile}", url],
                                stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            for _ in range(600):
                if done.wait(1) or proc.poll() is not None:
                    break
        finally:
            proc.terminate()
            try:
                proc.wait(10)
            except subprocess.TimeoutExpired:
                proc.kill()
            server.shutdown()
    if result.get("body"):
        target.write_bytes(result["body"])
        return "ok, without sound" if result["silent"] else "ok"
    return (result.get("error") or "Chrome did not finish.") + " Open wrapped.html and press SAVE to make the video."


def main():
    ap = argparse.ArgumentParser(description="Turn story.json into a finished wrapped.")
    ap.add_argument("story")
    ap.add_argument("-o", "--out", default="output", help="folder for the result (default: output)")
    ap.add_argument("--link", action="store_true", help="also make a web link")
    ap.add_argument("--video", action="store_true", help="also make an MP4")
    ap.add_argument("--check", action="store_true", help="only check the story")
    ap.add_argument("--json", action="store_true", help="print the check result as JSON")
    args = ap.parse_args()

    catalogue = ROOT / "dist" / "catalogue.json"
    if not catalogue.exists():
        sys.exit("dist/ is missing. Download the whole repo.")
    cat = json.loads(catalogue.read_text(encoding="utf-8"))
    try:
        story = json.loads(Path(args.story).read_text(encoding="utf-8-sig"))
    except FileNotFoundError:
        sys.exit(f"There is no file {args.story}.")
    except json.JSONDecodeError as e:
        sys.exit(f"{args.story} is not valid JSON: {e}")

    issues = check_story(story, cat)
    errors = [i for i in issues if i["level"] == "error"]
    if args.json:
        print(json.dumps(issues, ensure_ascii=False))
        sys.exit(1 if errors else 0)
    for i in issues:
        print(f"{i['level'].upper():8} {i['path'] or 'story'}: {i['message']}")
    if errors:
        print(f"\n{len(errors)} to fix. Nothing was made.")
        sys.exit(1)
    print("The story is correct.")
    if args.check:
        return

    small, out = slim(story), Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    html = out / "wrapped.html"
    html.write_text(fill_page(ROOT / "dist" / "player.html", small), encoding="utf-8")
    print(f"File:  {html}  ({html.stat().st_size // 1024} KB). Opens on computers and Android, also offline.")
    if args.link:
        link = make_link(small)
        if len(link) > MAX_LINK:
            print(f"Link:  not made, it would be {len(link)} characters and chat apps cut off after {MAX_LINK}. Leave out about {max(1, round((len(link) - MAX_LINK) / 130 + 0.4))} of the screens with the most text, or share the file or the video.")
        else:
            print(f"Link:  {link}\n       Anyone with this link can see the story. The story is inside the link, not on a server.")
    if args.video:
        print("Video: working, this takes about a minute...", flush=True)
        target = out / "wrapped.mp4"
        r = make_video(small, target)
        print(f"Video: {target} ({target.stat().st_size // 1024} KB)" + (" without sound" if "without" in r else "") if r.startswith("ok") else f"Video: not made. {r}")


if __name__ == "__main__":
    main()
