"""Makes the made-up listening history in history.csv. Not real data about anyone."""
import csv
import random
from datetime import datetime, timedelta
from pathlib import Path

random.seed(26)
songs = [("Night Swim", "Tidal Hum", 9), ("Velvet Static", "Paper Moons", 7), ("Lemon Hour", "Citrus Club", 6.5), ("Slow Orbit", "Tidal Hum", 5.5),
         ("Neon Garden", "Glasshouse", 4.5), ("Paper Planes Again", "Paper Moons", 4), ("Rooftop", "Citrus Club", 3.5), ("Afterparty", "Glasshouse", 3)]
month = [4, 5, 10, 6, 4, 6, 5, 3, 7, 6, 6]
rows, day = [], datetime(2026, 1, 1)
while day < datetime(2026, 12, 1):
    for _ in range(random.randint(0, 2 * month[day.month - 1])):
        s = random.choices(songs, [w for *_, w in songs])[0]
        hour = random.choices(range(24), [8, 4, 2, 1, 0, 0, 1, 3, 5, 4, 4, 5, 6, 5, 4, 5, 6, 8, 9, 11, 14, 18, 22, 26])[0]
        rows.append([(day + timedelta(hours=hour, minutes=random.randint(0, 59))).isoformat(timespec="minutes"), s[0], s[1], random.randint(120, 290)])
    day += timedelta(days=1)
for m in range(31):  # one strange evening
    rows.append([datetime(2026, 3, 14, 20 + m // 20, (m * 3) % 60).isoformat(timespec="minutes"), "Night Swim", "Tidal Hum", 201])
rows.sort()
with open(Path(__file__).with_name("history.csv"), "w", newline="") as f:
    csv.writer(f).writerows([["played_at", "song", "artist", "seconds"], *rows])
