"""Makes the made-up year in year.csv. Not real data about anyone."""
import csv
import random
from datetime import date, timedelta
from pathlib import Path

random.seed(26)
people = [("Noor", 9), ("Sam", 7.5), ("Mila", 6.5), ("Dad", 4), ("Jesse", 3), ("Landlord", 0.3)]
listening = [5, 4, 6, 7, 5, 8, 14, 12, 6, 5, 4]        # podcasts, in hours per week, per month
coffees = [6, 6, 7, 5, 6, 4, 3, 4, 9, 8, 7]            # per week, per month
trip = [("2026-07-18", "Utrecht", 0), ("2026-07-18", "Lisbon", 6), ("2026-07-24", "Rome", 5), ("2026-07-29", "Athens", 7), ("2026-08-05", "Utrecht", 0)]
rows, day = [], date(2026, 1, 1)
while day < date(2026, 12, 1):
    m, d = day.month - 1, day.isoformat()
    for name, w in people:
        n = random.randint(0, round(w * 5)) if random.random() < min(0.95, w / 8 + 0.2) else 0
        if n:
            rows.append([d, "chat", name, n, sum(random.randint(1, 14) for _ in range(n))])
    if random.random() < coffees[m] / 8:
        rows.append([d, "bank", "Coffee", 1, random.choice([3.2, 3.4, 3.6, 3.9, 4.25])])
    if day.day == 1:
        rows.append([d, "bank", "Rent", 1, 890])
    if day.weekday() in (1, 5):
        rows.append([d, "bank", "Groceries", 1, round(random.uniform(22, 61), 2)])
    if random.random() < 0.14:
        rows.append([d, "bank", "Going out", 1, round(random.uniform(9, 44), 2)])
    if random.random() < 0.05:
        rows.append([d, "bank", "Clothes", 1, round(random.uniform(15, 95), 2)])
    if random.random() < 0.62:
        rows.append([d, "ride", "", 1, round(random.uniform(3.2, 21.5), 1)])
    if random.random() < 0.8:
        rows.append([d, "podcast", "", 1, round(listening[m] * 60 / 7 / 0.8 * random.uniform(0.5, 1.5))])
    day += timedelta(days=1)
rows += [[d, "trip", name, nights, 0] for d, name, nights in trip]
rows += [[d, "bank", "Travel", 1, cost] for d, cost in (("2026-01-20", 312.4), ("2026-03-28", 268.1), ("2026-05-30", 741.9), ("2026-09-04", 205.75))]
rows.sort(key=lambda r: r[0])
with open(Path(__file__).with_name("year.csv"), "w", newline="") as f:
    csv.writer(f).writerows([["date", "kind", "name", "count", "amount"], *rows])
