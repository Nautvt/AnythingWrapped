import { defineScreen, type Frame } from "../../contract";
import type { Color, Kit } from "../../compare";

// A comic page: the title and every fact get a panel of their own, with slanted edges. Made to be saved and shared.
const TIMING = { intro: 4300, loop: 8000 } as const;
const AT = { title: 80, word: 420, tiles: 850, foot: 220, tag: 380 } as const;
const LINE = 16, SAFE = 1716;
/** Which rows the panels can stand in. The one with the biggest text wins. */
const ROWS: Readonly<Record<number, readonly (readonly number[])[]>> = { 2: [[1, 1]], 3: [[1, 2], [2, 1]], 4: [[2, 2], [1, 2, 1], [2, 1, 1], [1, 1, 2]], 5: [[1, 2, 2], [2, 1, 2], [2, 2, 1]] };
const CUTS = [0.5, 0.46, 0.54, 0.42, 0.58] as const;
const SKIN: readonly { color: Color; kind: "stripe" | "halftone" | "checker"; note: Color }[] = [
  { color: "tangerine", kind: "stripe", note: "cream" }, { color: "cream", kind: "halftone", note: "bubblegum" }, { color: "bubblegum", kind: "checker", note: "cream" },
  { color: "cobalt", kind: "stripe", note: "bubblegum" }, { color: "tangerine", kind: "halftone", note: "cream" },
];

export default defineScreen({
  id: "share-poster",
  shape: "finale",
  about: "The closing poster: a comic page with the title on top and a colourful panel for every fact. Made to be saved and shared. Tap a panel and it pops.",
  goodFor: ["time", "distance", "money", "count", "messages"],
  timing: TIMING,

  prepare(data, kit) {
    const n = data.stats.length;
    const title = kit.fit(data.title, { font: "display", size: 240, min: 56, maxW: 880, maxLines: 2, maxH: [452, 452, 452, 400, 330][n - 1] ?? 330 });
    const line = data.line ? kit.fit(data.line, { font: "display", size: 66, min: 34, maxW: 900, maxLines: 2, maxH: 130 }) : null;
    const tag = data.tag ? kit.fit(data.tag, { font: "display", size: 52, min: 30, maxW: 760 }) : null;
    const tagH = tag ? tag.size * 1.8 : 0, footH = (line?.h ?? 0) + (tag ? tagH + (line ? 32 : 0) : 0);
    const y1 = Math.max(n === 2 ? 640 : 560, 196 + title.h + 104), y2 = footH ? SAFE - footH - 78 : 1960, titleY = (192 + y1 - 56) / 2;
    let best: Panel[] = [], score = -1;
    for (const rows of ROWS[n] ?? [Array.from({ length: n }, () => 1)]) for (const cut of CUTS) {
      const list = panels(kit, data.stats, rows, cut, y1, y2), s = list.some((p) => p.value.cut || p.label.cut) ? 0 : Math.min(...list.map((p) => p.value.size)) + 0.12 * list.reduce((a, p) => a + p.value.size, 0) / n;
      if (s > score * 1.03) { best = list; score = s; }
    }
    // Stars on the corners of the title.
    const a = Math.min(462, title.w / 2 + 92), b = Math.min(y1 - 70 - titleY, Math.max(150, title.h / 2 + 18));
    const stars = STARS.map((s) => ({ ...s, x: 540 + s.sx * a, y: Math.max(150, titleY + s.sy * b) }));
    return { title, titleY, line, lineY: y2 + 72 + (line?.h ?? 0) / 2, tag, tagH, tagY: y2 + 72 + (line ? line.h + 32 : 0) + tagH / 2, y1, y2, panels: best, stars, n, each: Math.min(280, 1120 / n), tape: kit.fit(data.title, { font: "display", size: 50, min: 40, maxW: 1600 }) };
  },

  draw(kit, s, f) {
    kit.ground("ink");
    const foot = AT.tiles + s.n * s.each + AT.foot, beat = 1 + 0.012 * Math.sin(f.turn(4));

    // The title panel drops in from above.
    const p = kit.snap(f.t, AT.title, 560), head = [{ x: -60, y: -400 }, { x: 1140, y: -400 }, { x: 1140, y: slope(s.y1, TOP, 1140) }, { x: -60, y: slope(s.y1, TOP, -60) }];
    kit.at({ y: -1100 * (1 - p) }, () => kit.clipPath({ points: head, closed: true }, () => {
      kit.path({ points: head, closed: true }, { fill: "cobalt" });
      rays(kit, 540, s.titleY, f.phase);
    }));
    s.stars.forEach((b, i) => {
      const q = kit.snap(f.t, AT.word + 180 + i * 80);
      if (q > 0) kit.at({ x: b.x, y: b.y, rotate: (b.sx * 10) + 12 * Math.sin(f.turn(1) + i * 2), scale: q * (0.9 + 0.12 * Math.sin(f.turn(3) + i * 1.9)) }, () => {
        kit.star(8, 8, b.r + 10, "ink", b.n, b.k); kit.star(0, 0, b.r + 10, "ink", b.n, b.k); kit.star(0, 0, b.r - 2, b.c, b.n, b.k);
      });
    });
    const w = kit.snap(f.t, AT.word);
    if (w > 0) kit.at({ x: 540, y: s.titleY, scale: (2.2 - 1.2 * w) * beat, rotate: -3 * w, alpha: w * 2 }, () => kit.text(s.title, { x: -s.title.size * 0.07, y: -s.title.size * 0.05, color: "cream", echo: "cobalt" }));

    // The panels pop open. Then one after the other jumps forward, once per loop. The one in front is drawn last.
    const live = s.panels.map((b) => {
      const u = f.t > TIMING.intro ? (f.phase - 0.12 - b.i * 0.13) / 0.1 : 0, turn = u > 0 && u < 1 ? Math.sin(u * Math.PI) : 0;
      return { b, turn, since: f.since("p" + b.i) };
    }).sort((x, y) => (x.since < 900 || y.since < 900 ? y.since - x.since : x.turn - y.turn));
    for (const { b, turn, since } of live) {
      const at = AT.tiles + b.i * s.each, q = kit.snap(f.t, at), jump = kit.bounce(since, 800, 3), skin = SKIN[b.i % SKIN.length], ink: Color = skin.color === "cobalt" ? "cream" : "ink";
      if (q <= 0) continue;
      kit.at({ x: b.cx, y: b.cy, scale: q * (1 + 0.03 * turn + 0.07 * jump), rotate: 1.6 * jump }, () => kit.at({ x: -b.cx, y: -b.cy }, () => {
        kit.clipPath({ points: b.shape, closed: true }, () => { kit.path({ points: b.shape, closed: true }, { fill: skin.color }); kit.pattern(skin.color, skin.kind, f.phase); });
        kit.path({ points: b.shape, closed: true }, { stroke: "ink", width: LINE });
        // The caption, as in a comic.
        const r = kit.snap(f.t, at + 170), v = kit.snap(f.t, at + 260);
        if (r > 0) kit.at({ x: b.x - 22, y: b.noteY, rotate: b.tilt - 8 * (1 - r), scale: r }, () => {
          kit.panel({ x: 0, y: -b.noteH / 2, w: b.label.w + 48, h: b.noteH, fill: skin.note, shadows: ["ink"] });
          kit.text(b.label, { x: 24, y: 0, align: "left", color: "ink" });
        });
        if (v > 0) kit.at({ x: b.valueX, y: b.valueY, scale: (1.5 - 0.5 * v) * (1 + 0.025 * turn), alpha: v * 2 }, () => kit.text(b.value, { x: 0, y: 0, align: "left", color: ink }));
      }));
      kit.confetti(kit.progress(since, 0, 1300), { x: b.cx, y: b.cy, seed: b.i + 3, count: 34, power: 800 });
    }

    if (s.line || s.tag) {
      const e = kit.easeOut(kit.progress(f.t, foot, 420)), bottom = [{ x: -60, y: slope(s.y2, END, -60) }, { x: 1140, y: slope(s.y2, END, 1140) }, { x: 1140, y: 2400 }, { x: -60, y: 2400 }];
      kit.at({ y: 600 * (1 - e) }, () => {
        kit.clipPath({ points: bottom, closed: true }, () => kit.pattern("ink", "halftone", f.phase));
        if (e > 0) kit.ticker(f, s.tape, { y: 1842, rotate: -2.5, fill: "bubblegum", passes: 2 });
        if (s.line) kit.text(s.line, { x: 540, y: s.lineY, color: "cream" });
      });
      // The name is stamped on.
      const g = kit.snap(f.t, foot + AT.tag), tw = (s.tag?.w ?? 0) + 92;
      if (s.tag && g > 0) kit.at({ x: 540, y: s.tagY, rotate: -3 + 1.6 * Math.sin(f.turn(1)) - 12 * (1 - g), scale: 2.8 - 1.8 * g, alpha: g * 2 }, () => {
        kit.panel({ x: -tw / 2, y: -s.tagH / 2, w: tw, h: s.tagH, fill: "cream", shadows: ["tangerine", "cobalt"] });
        kit.text(s.tag!, { x: 0, y: 0, color: "ink" });
      });
    }
    kit.confetti(kit.progress(f.t, foot + AT.tag - 60, 1400), { x: 540, y: s.y1, seed: 5, count: 80, power: 1300 });
  },

  hits: (_kit, s) => s.panels.map((b) => ({ id: "p" + b.i, ...b.box, label: b.name })),
  sounds: (s) => {
    const foot = AT.tiles + s.n * s.each + AT.foot;
    return [
      { at: AT.title, play: "whoosh" }, { at: AT.word, play: "slam" }, ...s.panels.map((b) => ({ at: AT.tiles + b.i * s.each, play: "pop" as const })),
      { at: foot, play: "whoosh", gain: 0.6 }, { at: foot + AT.tag, play: "slam" }, { at: foot + AT.tag + 120, play: "ding" },
      ...s.panels.map((b) => ({ onTap: "p" + b.i, play: "pop" as const })),
    ];
  },
  describe: (d) => `${d.title}. ${d.stats.map((x) => `${x.label}: ${x.value}`).join(". ")}. ${d.line ?? ""} ${d.tag ?? ""}`.replace(/\s+/g, " ").trim(),
});

type Text = ReturnType<Kit["fit"]>;
interface Point { x: number; y: number }
interface Panel { i: number; shape: Point[]; box: { x: number; y: number; w: number; h: number }; cx: number; cy: number; x: number; label: Text; noteY: number; noteH: number; tilt: number; value: Text; valueX: number; valueY: number; name: string }
const STARS: readonly { sx: number; sy: number; r: number; n: number; k: number; c: Color }[] = [
  { sx: -1, sy: -0.72, r: 48, n: 6, k: 0.5, c: "bubblegum" }, { sx: 1, sy: -0.5, r: 66, n: 9, k: 0.62, c: "tangerine" }, { sx: -0.96, sy: 0.86, r: 58, n: 8, k: 0.6, c: "tangerine" }, { sx: 0.98, sy: 0.8, r: 46, n: 5, k: 0.5, c: "bubblegum" },
];
/** How slanted the first and the last line are. */
const TOP = -0.055, END = 0.04;
const slope = (y: number, k: number, x: number) => y + k * (x - 540);

function panels(kit: Kit, stats: readonly { label: string; value: string }[], rows: readonly number[], share: number, y1: number, y2: number): Panel[] {
  const out: Panel[] = [], to = Math.min(y2, SAFE), step = (to - y1) / rows.length, k = (a: number) => (a === 0 ? TOP : a === rows.length ? END : a % 2 ? 0.032 : -0.032);
  let i = 0;
  rows.forEach((cols, r) => {
    const top = (x: number) => slope(y1 + r * step, k(r), x), end = r === rows.length - 1 ? y2 : y1 + (r + 1) * step, bottom = (x: number) => slope(end, k(r + 1), x);
    // Two in a row: the edge between them leans, every other row the other way.
    const cut = cols === 2 ? 1080 * (r % 2 ? 1 - share : share) : 1080, lean = r % 2 ? -20 : 20;
    for (let c = 0; c < cols; c++, i++) {
      const left = c === 0 ? [-30, -30] : [cut + lean, cut - lean], right = c === cols - 1 ? [1110, 1110] : [cut + lean, cut - lean];
      const shape = [{ x: left[0], y: top(left[0]) }, { x: right[0], y: top(right[0]) }, { x: right[1], y: bottom(right[1]) }, { x: left[1], y: bottom(left[1]) }];
      const x = c === 0 ? 72 : cut + 66, x2 = c === cols - 1 ? 1008 : cut - 46, t = Math.max(top(x - 30), top(x2)) + 34, b = Math.min(SAFE, Math.min(bottom(x - 30), bottom(x2)) - 30);
      const label = kit.fit(stats[i].label, { font: "label", size: 34, min: 26, maxW: x2 - x - 10, maxLines: 2, maxH: 70 }), noteH = label.h + 26;
      const under = kit.fit(stats[i].value, { font: "display", size: 200, min: 28, maxW: x2 - x, maxLines: 2, maxH: Math.max(32, b - t - noteH - 22) });
      // In a low and wide panel the text gets bigger next to the caption than under it.
      const after = label.w + 70, next = kit.fit(stats[i].value, { font: "display", size: 180, min: 28, maxW: Math.max(60, x2 - x - after), maxH: Math.max(32, b - t + 10) }), beside = cols === 1 && !next.cut && next.size > under.size * 1.2, value = beside ? next : under;
      const middle = (v: number) => (top(v) + bottom(v)) / 2, free = b - t - noteH - 22 - value.h, y = t + free * 0.42, box = { x: Math.max(0, Math.min(...left)), y: t - 30, w: 0, h: Math.max(110, b - t + 50) };
      box.w = Math.min(1080, Math.max(...right)) - box.x;
      out.push({ i, shape, box, cx: (x + x2) / 2, cy: (t + b) / 2, x, label, noteY: beside ? middle(x + label.w / 2) : y + noteH / 2, noteH, tilt: (Math.atan(k(r)) * 180) / Math.PI * 0.8, value, valueX: beside ? x + after : x, valueY: beside ? middle(x + after + value.w / 2) : y + noteH + 22 + value.h / 2 + free * 0.16, name: stats[i].label });
    }
  });
  return out;
}

/** Rays around the title, in the darker shade. They turn by one ray per loop. */
function rays(kit: Kit, x: number, y: number, phase: Frame["phase"]) {
  const n = 22, step = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    const a = (i + phase) * step, at = (d: number) => ({ x: x + Math.cos(d) * 1500, y: y + Math.sin(d) * 1500 });
    kit.path({ points: [{ x, y }, at(a), at(a + step / 2)], closed: true }, { fill: "cobalt", shade: true });
  }
  kit.circle(x, y, 120, "cobalt");
}
