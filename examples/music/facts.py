"""Calculates every fact in story.json from history.csv. Run it to see that the numbers are real."""
import csv
import json
from collections import Counter
from datetime import date, timedelta
from itertools import groupby
from pathlib import Path

rows = sorted(csv.DictReader(open(Path(__file__).with_name("history.csv"))), key=lambda r: r["played_at"])
day = lambda r: date.fromisoformat(r["played_at"][:10])
first, last = date(2026, 1, 1), date(2026, 11, 30)
songs = Counter(r["song"] for r in rows).most_common(5)
months = Counter(r["played_at"][:7] for r in rows).most_common(1)[0]

# The longest streak: number the days, and days in a row keep the same distance to their place in the list.
days = sorted({day(r) for r in rows})
streak = max((list(g) for _, g in groupby(enumerate(days), key=lambda p: p[1] - timedelta(p[0]))), key=len)
run = max((list(g) for _, g in groupby(rows, key=lambda r: r["song"])), key=len)
half = first + ((last - first).days + 1) // 2 * timedelta(1)
print(json.dumps({
    "hours": round(sum(int(r["seconds"]) for r in rows) / 3600), "plays": len(rows),
    "topNames": [s for s, _ in songs], "topPlays": [n for _, n in songs],
    "topArtist": next(r["artist"] for r in rows if r["song"] == songs[0][0]),
    "streak": len(streak), "streakFrom": str(streak[0][1]), "streakTo": str(streak[-1][1]),
    "firstHalf": sum(day(r) < half for r in rows), "secondHalf": sum(day(r) >= half for r in rows),
    "peakMonth": months[0], "peakPlays": months[1],
    "run": len(run), "runSong": run[0]["song"], "runDay": str(day(run[0])),
}, indent=1))
