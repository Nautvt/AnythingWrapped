"""Calculates every fact in story.json from year.csv. Run it to see that the numbers are real."""
import csv
import json
from collections import Counter
from pathlib import Path

rows = list(csv.DictReader(open(Path(__file__).with_name("year.csv"))))
for r in rows:
    r["count"], r["amount"] = int(r["count"]), float(r["amount"])
of = lambda kind, name=None: [r for r in rows if r["kind"] == kind and name in (None, r["name"])]


def total(part, field="amount", key=lambda r: r["name"]):
    c = Counter()
    for r in part:
        c[key(r)] += r[field]
    return c


month = lambda r: r["date"][5:7]
months = [f"{m:02d}" for m in range(1, 12)]
chats = total(of("chat"), "count").most_common(5)
spent = total(of("bank")).most_common()
everything = sum(v for _, v in spent)
listened, coffees = total(of("podcast"), "amount", month), total(of("bank", "Coffee"), "count", month)
print(json.dumps({
    "messages": sum(r["count"] for r in of("chat")),
    "words": round(sum(r["amount"] for r in of("chat"))),
    "chatNames": [n for n, _ in chats], "chatMessages": [v for _, v in chats],
    "listenHours": round(sum(listened.values()) / 60),
    "listenPerMonth": [round(listened[m] / 60, 1) for m in months],
    "listenPeak": "2026-" + max(months, key=lambda m: listened[m]),
    "km": round(sum(r["amount"] for r in of("ride"))), "rides": len(of("ride")),
    "stops": [r["name"] for r in of("trip")], "nights": sum(r["count"] for r in of("trip")), "cities": sum(r["count"] > 0 for r in of("trip")),
    "spentNames": [n for n, _ in spent], "spentShares": [round(v / everything, 4) for _, v in spent],
    "coffeeMoney": round(total(of("bank"))["Coffee"], 2),
    "coffeesPerMonth": [coffees[m] for m in months], "coffeePeak": "2026-" + max(months, key=lambda m: coffees[m]),
}, indent=1))
