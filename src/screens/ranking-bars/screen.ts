import { defineScreen } from "../../contract";

// A race of bars. They overtake each other on the way and stop in the right order.
const TIMING = { intro: 4200, loop: 6000 } as const;
const AT = { title: 80, rows: 500, race: 900, raceMs: 2000, win: 2950, badge: 3200 } as const;
const X = 72, WIDTH = 936;

export default defineScreen({
  id: "ranking-bars",
  shape: "ranking",
  about: "A top 3 to 5 as a race of bars. They overtake each other and finish in the right order. Tap a bar and it revs up.",
  goodFor: ["time", "distance", "money", "count", "messages"],
  timing: TIMING,

  prepare(data, kit) {
    const n = data.items.length, values = data.items.map((i) => i.value.value), high = Math.max(...values.map(Math.abs), 0) || 1;
    const title = kit.fit(data.title, { font: "display", size: 122, min: 60, maxW: 900, maxLines: 2, maxH: 236 });
    const subtitle = data.subtitle ? kit.fit(data.subtitle, { font: "label", size: 36, min: 28, maxW: 900 }) : null;
    const badge = kit.fit(data.badge, { font: "display", size: 42, min: 26, maxW: 164, maxLines: 2, maxH: 92 });
    const titleY = 186 + title.h / 2, subY = titleY + title.h / 2 + 46, top = (subtitle ? subY + 40 : titleY + title.h / 2 + 24) + 164, step = Math.min(250, (1716 - top) / n), barH = Math.min(104, step * 0.46);
    const rows = data.items.map((item, i) => {
      const y = top + step * (i + 0.5), number = `${item.value.text} ${data.unit}`, w = Math.max(96, WIDTH * Math.max(0.1, Math.abs(values[i]) / high));
      // The number stands in its bar, or else next to it. No room for either? Then it shrinks into the biggest of the two.
      const size = Math.min(46, barH * 0.46), room = w - 150, beside = WIDTH - w - 30, free = kit.fit(number, { font: "display", size, min: 27, maxW: 720 }), fits = free.w < room || (free.w > beside && room > beside);
      const inside = free.w < room || free.w <= beside ? free : kit.fit(number, { font: "display", size, min: 26, maxW: Math.max(room, beside), maxLines: 2, maxH: barH * 0.84 });
      const name = kit.fit(item.label, { font: "display", size: i === 0 ? 54 : 46, min: 28, maxW: item.note ? 560 : WIDTH - 20 });
      const note = item.note ? kit.fit(item.note, { font: "body", size: 36, min: 27, maxW: WIDTH - name.w - 34 }) : null;
      return { i, y, w, name, note, number: inside, fits, rank: kit.fit(String(i + 1), { font: "display", size: barH * 0.5, min: 30, maxW: 80 }), label: item.label, seed: kit.rng(i * 31 + 7)() };
    });
    return { title, titleY, subtitle, subY, badge, rows, barH, step, n };
  },

  draw(kit, s, f) {
    kit.pattern("tangerine", "checker", f.phase);
    const p = kit.snap(f.t, AT.title);
    kit.at({ x: 540, y: s.titleY, scale: 0.5 + 0.5 * p, alpha: p * 3 }, () => kit.text(s.title, { x: 0, y: 0, color: "cream", echo: "tangerine" }));
    if (s.subtitle) { const q = kit.snap(f.t, 350); kit.at({ x: 540, y: s.subY + 40 * (1 - q), alpha: q * 2 }, () => kit.text(s.subtitle!, { x: 0, y: 0, color: "ink" })); }

    const race = kit.progress(f.t, AT.race, AT.raceMs);
    for (const r of s.rows) {
      const come = kit.snap(f.t, AT.rows + r.i * 110);
      if (come <= 0) continue;
      const first = r.i === 0, rev = kit.bounce(f.since("row" + r.i), 900, 4), won = first ? kit.bounce(f.t - AT.win, 900, 3) : 0;
      // All start at about the same speed, some a bit faster for a while. Everybody stops at the exact length.
      const pace = 96 + (WIDTH - 96) * kit.easeOut(race) * (1 + (1 - race) * 0.42 * Math.sin(race * 8 + r.seed * 12)), w = Math.max(96, (race >= 1 ? r.w : Math.min(r.w, pace)) * (1 + 0.05 * rev)), h = s.barH, y = r.y + s.step * 0.16;
      kit.at({ x: X - 1200 * (1 - come), y }, () => {
        kit.text(r.name, { x: 4, y: -h / 2 - 12 - r.name.h * 0.52, align: "left", color: "ink" });
        if (r.note) kit.text(r.note, { x: 4 + r.name.w + 26, y: -h / 2 - 12 - r.name.h * 0.46, align: "left", color: "ink" });
        const up = -h / 2 - 8 * Math.abs(won);
        kit.panel({ x: 0, y: up, w, h, fill: first ? "bubblegum" : "cream", shadows: first && race >= 1 ? ["cobalt", "ink"] : ["ink"] });
        // Speed stripes that run to the right.
        kit.clip(h + 8, up + 8, Math.max(0, w - h - 16), h - 16, () => {
          for (let x = -160 + ((f.phase * 4) % 1) * 120; x < w + 160; x += 120) kit.path([{ points: [{ x, y: up + h }, { x: x + 34, y: up + h }, { x: x + 34 + h * 0.7, y: up }, { x: x + h * 0.7, y: up }], closed: true }], { fill: first ? "bubblegum" : "cream", shade: true });
        });
        kit.rect(0, up, h, h, "ink");
        kit.text(r.rank, { x: h / 2, y: up + h / 2, color: first ? "bubblegum" : "cream" });
        const q = kit.snap(f.t, AT.win - 150 + r.i * 70);
        if (q > 0) kit.at({ x: r.fits ? w - 30 : w + 34, y: up + h / 2, scale: q }, () => kit.text(r.number, { x: 0, y: 0, align: r.fits ? "right" : "left", color: "ink" }));
        // The winner's star.
        if (first && race > 0 && w > 160 && !(r.fits && q > 0.02 && race >= 1)) kit.at({ x: w, y: up + h / 2, rotate: f.phase * 720 }, () => { kit.star(0, 0, 60, "ink", 6, 0.54); kit.star(0, 0, 41, "bubblegum", 6, 0.5); });
      });
      kit.confetti(kit.progress(f.since("row" + r.i), 0, 1300), { x: X + r.w * 0.8, y, seed: r.i + 1, count: 26, power: 700 });
    }
    kit.confetti(kit.progress(f.t, AT.win, 1150), { x: X + s.rows[0].w * 0.86, y: s.rows[0].y, seed: 9, count: 46 });

    // The badge: a burst that rocks on the corner.
    const b = kit.snap(f.t, AT.badge, 600);
    if (b > 0) kit.at({ x: 912, y: s.rows[0].y - s.step * 0.5 - 62, scale: b, rotate: 10 + 7 * Math.sin(f.turn(2)) }, () => {
      kit.at({ x: 9, y: 9, rotate: f.phase * 24 }, () => kit.star(0, 0, 106, "ink", 15, 0.84));
      kit.at({ rotate: f.phase * 24 }, () => { kit.star(0, 0, 106, "ink", 15, 0.84); kit.star(0, 0, 96, "cobalt", 15, 0.83); });
      kit.text(s.badge, { x: 0, y: 0, color: "cream" });
    });
  },

  hits: (_kit, s) => s.rows.map((r) => ({ id: "row" + r.i, x: X, y: r.y - Math.max(110, s.step) / 2, w: WIDTH, h: Math.max(110, s.step), label: r.label })),
  sounds: (s) => [
    { at: AT.rows, play: "whoosh" }, ...s.rows.map((_, i) => ({ at: AT.rows + i * 110, play: "tick" as const })),
    { at: AT.race, play: "drumroll", ms: AT.win - AT.race }, { at: AT.win, play: "slam" }, { at: AT.win + 140, play: "ding" }, { at: AT.badge, play: "pop" },
    ...s.rows.map((_, i) => ({ onTap: "row" + i, play: "pop" as const })),
  ],
  describe: (d) => `${d.title}. ${d.subtitle ?? ""} ${d.items.map((it, i) => `${i + 1}. ${it.label}, ${it.value.text} ${d.unit}${it.note ? `, ${it.note}` : ""}`).join(". ")}. ${d.badge}`.replace(/\s+/g, " "),
});
