import { defineScreen, type Frame } from "../../contract";
import type { Color } from "../../compare";

// A ring cut into parts. The part you tap jumps out and its share shows in the middle.
const TIMING = { intro: 3400, loop: 8000 } as const;
const AT = { title: 80, ring: 400, ringMs: 1300, middle: 1750, rows: 1150, line: 2600 } as const;
const R = 340, HOLE = 178, X = 540;
/** A part is never told by colour alone: the last two also have stripes, and all are named below in the same order. */
const SKIN: readonly { fill: Color; stripes: Color | null }[] = [
  { fill: "cobalt", stripes: null }, { fill: "tangerine", stripes: null }, { fill: "cream", stripes: null },
  { fill: "ink", stripes: null }, { fill: "cream", stripes: "cobalt" }, { fill: "ink", stripes: "tangerine" },
];

export default defineScreen({
  id: "share-donut",
  shape: "share",
  about: "A split as a big ring of 2 to 6 parts. The biggest part stands in the middle. Tap a part and it jumps out.",
  goodFor: ["time", "money", "count", "messages"],
  timing: TIMING,

  prepare(data, kit) {
    const title = kit.fit(data.title, { font: "display", size: 104, min: 56, maxW: 900, maxLines: 2, maxH: 200 });
    const line = data.line ? kit.fit(data.line, { font: "body", size: 42, min: 32, maxW: 860, maxLines: 3 }) : null;
    const n = data.parts.length, cols = n === 2 ? 1 : 2, rows = Math.ceil(n / cols), step = 110;
    const list = rows * step, lineH = line ? line.h + 34 : 0, titleY = 190 + title.h / 2, from = titleY + title.h / 2, to = 1712 - lineH - list;
    const y = (from + to) / 2 + 4, r = Math.min(R, (to - from) / 2 - 46);
    const total = data.parts.reduce((s, p) => s + Math.max(0, p.value.value), 0) || 1;
    let at = 0;
    const parts = data.parts.map((p, i) => {
      const share = Math.max(0, p.value.value) / total, a = at, b = (at += share), w = cols === 1 ? 640 : 444;
      const pct = kit.format(p.value.value, "percent"), small = kit.fit(pct, { font: "display", size: 42, min: 28, maxW: 190 });
      return {
        a, b, i, label: kit.fit(p.label, { font: "body", size: 42, min: 28, maxW: w - 66 - small.w - 26, maxLines: 2, maxH: 84 }), small,
        big: kit.fit(pct, { font: "display", size: 104, min: 40, maxW: (r * HOLE * 2) / R - 70 }), under: kit.fit(p.label, { font: "body", size: 40, min: 26, maxW: (r * HOLE * 2) / R - 84, maxLines: 2, maxH: 74 }),
        x: cols === 1 ? X - w / 2 : i % 2 ? 1016 - w : 64, y: to + step * (Math.floor(i / cols) + 0.5), w, name: p.label,
      };
    });
    const best = parts.reduce((m, p) => (p.b - p.a > parts[m].b - parts[m].a ? p.i : m), 0);
    return { title, titleY, line, lineY: 1712 - (line?.h ?? 0) / 2, parts, y, r, best };
  },

  draw(kit, s, f) {
    kit.pattern("bubblegum", "sunburst", f.phase);
    const p = kit.snap(f.t, AT.title);
    kit.at({ x: X, y: s.titleY - 70 * (1 - p), scale: 0.6 + 0.4 * p, alpha: p * 2 }, () => kit.text(s.title, { x: 0, y: 0, color: "ink" }));

    const sel = chosen(s.parts.length, f), show = sel.i ?? s.best, sweep = kit.easeOut(kit.progress(f.t, AT.ring, AT.ringMs)), k = s.r / R, hole = HOLE * k;
    const out = (i: number) => {
      const breathe = 7 * k * (1 + Math.sin(f.turn(1) - i * 1.25));
      const mine = i === show ? (sel.i === null ? kit.snap(f.t, AT.middle) : kit.snap(sel.since, 0)) * 34 * k + 18 * k * kit.bounce(sel.since, 700, 3) : 0;
      return (breathe + mine) * kit.progress(f.t, AT.ring + AT.ringMs - 300, 600);
    };
    if (sweep > 0) {
      const each = (draw: (q: (typeof s.parts)[number], from: number, to: number) => void) => s.parts.forEach((q) => {
        const to = Math.min(q.b, sweep);
        if (to - q.a < 0.0005) return;
        const m = ((q.a + q.b) / 2) * Math.PI * 2, d = s.parts.length > 1 ? out(q.i) : 0;
        kit.at({ x: X + Math.sin(m) * d, y: s.y - Math.cos(m) * d }, () => draw(q, q.a, to));
      });
      for (const [d, c] of [[34, "ink"], [17, "tangerine"]] as const) each((_q, a, b) => kit.at({ x: d * k, y: d * k }, () => kit.wedge(0, 0, s.r + 7, a, b, c, hole - 7)));
      each((_q, a, b) => kit.path(piece(a, b, s.r, hole), { fill: "ink", stroke: "ink", width: 16 }));
      each((q, a, b) => {
        const skin = SKIN[q.i % SKIN.length];
        kit.wedge(0, 0, s.r - 2, a, b, skin.fill, hole + 2);
        if (skin.stripes) kit.clipPath(piece(a, b, s.r - 2, hole + 2), () => { for (let x = -R * 2; x < R * 2; x += 56) kit.path([{ points: [{ x, y: R }, { x: x + R * 2, y: -R }] }], { stroke: skin.stripes!, width: 20 }); });
        // A hard edge between the parts.
        if (s.parts.length > 1) for (const e of [a, b]) kit.at({ rotate: e * 360 }, () => kit.rect(-4, -s.r - 4, 8, s.r - hole + 8, "ink"));
      });
      kit.circle(X, s.y, hole - 12, "ink");
    }

    // The middle: how big this part is. The only echo.
    const q = s.parts[show], m = sel.i === null ? kit.snap(f.t, AT.middle) : kit.snap(sel.since, 0);
    if (q && m > 0) {
      const h = q.big.size * 0.92 + 8 + q.under.h;
      kit.at({ x: X, y: s.y - h / 2 + q.big.size * 0.46, scale: (1.9 - 0.9 * m) * (1 + 0.012 * Math.sin(f.turn(4))), alpha: m * 2 }, () => kit.text(q.big, { x: -q.big.size * 0.07, y: 0, color: "cream", echo: "ink" }));
      kit.at({ x: X, y: s.y + h / 2 - q.under.h / 2, alpha: m * 2 }, () => kit.text(q.under, { x: 0, y: 0, color: "cream" }));
    }

    for (const r of s.parts) {
      const e = kit.snap(f.t, AT.rows + r.i * 130);
      if (e <= 0) continue;
      const on = r.i === show && f.t >= AT.middle, jump = r.i === sel.i ? kit.bounce(sel.since, 600, 3) : 0;
      kit.at({ x: r.x - 300 * (1 - e), y: r.y - 8 * jump, alpha: e * 2 }, () => {
        if (on) kit.panel({ x: -16, y: -48, w: r.w + 32, h: 96, fill: "cream", shadows: ["ink"] });
        const skin = SKIN[r.i % SKIN.length];
        kit.rect(0, -25, 50, 50, "ink"); kit.rect(7, -18, 36, 36, skin.fill);
        if (skin.stripes) kit.clip(7, -18, 36, 36, () => { for (let x = -20; x < 80; x += 18) kit.path([{ points: [{ x, y: 30 }, { x: x + 60, y: -30 }] }], { stroke: skin.stripes!, width: 7 }); });
        kit.text(r.label, { x: 66, y: 0, align: "left", color: "ink" });
        kit.text(r.small, { x: r.w, y: 0, align: "right", color: "ink" });
      });
    }
    if (s.line) { const l = kit.snap(f.t, AT.line); kit.at({ x: X, y: s.lineY + 50 * (1 - l), alpha: l * 2 }, () => kit.text(s.line!, { x: 0, y: 0, color: "ink" })); }
  },

  hits: (_kit, s) => [
    ...s.parts.map((r) => ({ id: "p" + r.i, x: r.x - 10, y: r.y - 55, w: r.w + 20, h: 110, label: r.name })),
    { id: "ring", x: 135, y: s.y - s.r, w: 810, h: s.r * 2, label: s.parts.map((r) => r.name).join(", ") },
  ],
  sounds: (s) => [
    { at: AT.ring, play: "whoosh" }, ...s.parts.map((r) => ({ at: AT.rows + r.i * 130, play: "tick" as const })),
    { at: AT.middle, play: "slam" }, { onTap: "ring", play: "pop" }, ...s.parts.map((r) => ({ onTap: "p" + r.i, play: "pop" as const })),
  ],
  describe: (d) => `${d.title}: ${d.parts.map((p) => `${p.label} ${p.value.text}`).join(", ")}. ${d.line ?? ""}`.trim(),
});

/** Which part is chosen. A tap on the ring goes to the next one. */
function chosen(n: number, f: Frame): { i: number | null; since: number } {
  let i: number | null = null, t = 0;
  for (const x of f.taps) {
    if (x.t > f.t) continue;
    if (x.id === "ring") i = ((i ?? 0) + 1) % n; else if (/^p\d$/.test(x.id) && Number(x.id[1]) < n) i = Number(x.id[1]); else continue;
    t = x.t;
  }
  return { i, since: i === null ? Infinity : f.t - t };
}
/** The outline of a part of the ring. */
function piece(a: number, b: number, r: number, inner: number) {
  const n = Math.max(2, Math.ceil((b - a) * 90)), at = (u: number, d: number) => ({ x: Math.sin(u * Math.PI * 2) * d, y: -Math.cos(u * Math.PI * 2) * d });
  return [{ points: [...Array.from({ length: n + 1 }, (_, i) => at(a + ((b - a) * i) / n, r)), ...Array.from({ length: n + 1 }, (_, i) => at(b - ((b - a) * i) / n, inner))], closed: true }];
}
