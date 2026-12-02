import { defineScreen } from "../../contract";
import { copies, describeScale, drawLead, drawPunch, drawTop, now, prepareScale, scaleHits, scaleSounds, single, sticker, TIMING, turn, type Area, type Kit, type Now, type Option, type Scale } from "../../compare";
import type { Frame } from "../../contract";

// Far or long: a winding road with a sticker for every copy and a star that rolls along it.
// High or deep: stairs with a sticker on every step. Less than one copy: only a part of the way is done.
const WIDE = 84, MOST = 15;

export default defineScreen({
  id: "scale-distance",
  shape: "scale",
  about: "A number next to a winding road with stickers along it, or stairs when it is about height. It finds the comparison itself. Made for meters, kilometers, miles, feet and steps. Tap for another comparison.",
  goodFor: ["distance"],
  sample: { intro: "This year you cycled", value: 1840, unit: "kilometers", measure: "kilometers" },
  timing: TIMING,

  prepare(data, kit) {
    const s = prepareScale(data, kit, "tangerine"), road = winding(s.area);
    return { ...s, road, trips: s.options.map((o) => (tall(o) ? climb(s.area, o) : trip(o, road))) };
  },

  draw(kit, s, f) {
    kit.pattern("tangerine", "stripe", f.phase);
    drawTop(kit, s, f);
    const n = now(s, f), g = s.trips[n.i];
    drawLead(kit, s, n);
    if (!g || !n.o) return;
    if (g.steps) drawStairs(kit, g, n, f); else drawRoad(kit, s.road, g, n, f);
    for (const b of g.stops) {
      const q = kit.snap(n.pics, turn(b.i, g.stops.length)), hop = Math.abs(Math.sin(f.turn(2) + b.i * 0.9)) * b.size * 0.06;
      if (q <= 0) continue;
      if (!g.steps) kit.at({ x: b.x, y: b.y, scale: q }, () => kit.path([{ points: [{ x: -b.size * 0.14, y: -b.size * 0.3 }, { x: b.size * 0.14, y: -b.size * 0.3 }, { x: 0, y: 0 }], closed: true }], { fill: "ink" }));
      sticker(kit, n.o.a.icon, { x: b.x, y: b.y - b.size * (g.steps ? 0.5 : 0.66) - hop - 160 * (1 - q), size: b.size, scale: q, rotate: 4 * Math.sin(f.turn(1) + b.i), part: b.part < 1 ? b.part : undefined, rest: "tangerine", shadow: b.part < 1 ? null : undefined });
    }
    drawPunch(kit, s, f, n);
  },

  hits: (_kit, s) => scaleHits(s),
  sounds: (s) => scaleSounds(s, s.trips[0]?.stops.length ?? 0),
  describe: (d) => describeScale(d),
});

interface Stop { i: number; x: number; y: number; size: number; part: number }
interface Trip { part: number; stops: Stop[]; gates: { i: number; x: number; y: number; rotate: number }[]; steps: { i: number; x: number; w: number; top: number }[] | null; tape: { x: number; y: number; w: number; h: number } | null; bottom: number }
interface Road { points: { x: number; y: number }[]; along: number[]; length: number }

const tall = (o: Option) => o.a.how === "high" || o.a.how === "deep";

// ---------- road ----------
function drawRoad(kit: Kit, road: Road, g: Trip, n: Now, f: Frame) {
  const built = kit.easeOut(kit.progress(f.t, 1800, 1300)), line = [{ points: road.points }];
  if (built <= 0) return;
  kit.path(line, { stroke: "ink", width: WIDE + 20, part: built });
  kit.path(line, { stroke: "cobalt", width: WIDE, part: built });
  if (built >= 1) kit.at({ alpha: kit.progress(f.t, 3100, 250) }, () => kit.path(line, { stroke: "cream", width: 9, dash: [44, 44], dashShift: f.phase * 88 * 5 }));
  if (g.part < 1) { // how much of it is done
    const done = g.part * kit.easeOut(kit.progress(n.pics, 150, 1150)), e = at(road, done);
    if (done > 0) kit.path(line, { stroke: "bubblegum", width: WIDE - 30, part: done });
    roll(kit, f, e.x, e.y, 1);
  } else {
    for (const m of g.gates) {
      const q = kit.snap(n.pics, turn(m.i, g.stops.length));
      if (q > 0) kit.at({ x: m.x, y: m.y, rotate: m.rotate, scaleY: q }, () => kit.rect(-5, -WIDE / 2, 10, WIDE, "ink"));
    }
    const e = at(road, f.phase);
    roll(kit, f, e.x, e.y, kit.clamp(Math.min(f.phase, 1 - f.phase) * 14) * kit.progress(f.t, 3000, 300));
  }
}
/** The star that travels. */
function roll(kit: Kit, f: Frame, x: number, y: number, scale: number) {
  if (scale > 0) kit.at({ x, y, scale, rotate: f.phase * 720 }, () => { kit.star(0, 0, 52, "ink", 6, 0.54); kit.star(0, 0, 35, "bubblegum", 6, 0.5); });
}
/** Rows from left to right and back, joined by half circles. */
function winding(a: Area): Road {
  const rows = a.h > 470 ? 3 : 2, top = a.y + 168, bottom = a.bottom - 58, r = (bottom - top) / (rows - 1) / 2, x0 = 118, x1 = 962, points: { x: number; y: number }[] = [];
  for (let i = 0; i < rows; i++) {
    const y = bottom - i * r * 2, right = i % 2 === 0, from = right ? x0 + (i ? r : 0) : x1 - r, to = right ? x1 - (i < rows - 1 ? r : 0) : x0 + (i < rows - 1 ? r : 0);
    for (let k = 0; k <= 24; k++) points.push({ x: from + ((to - from) * k) / 24, y });
    if (i < rows - 1) for (let k = 1; k < 20; k++) { const t = (k / 20) * Math.PI; points.push({ x: to + (right ? 1 : -1) * Math.sin(t) * r, y: y - r + Math.cos(t) * r }); }
  }
  const along = [0];
  for (let i = 1; i < points.length; i++) along.push(along[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y));
  return { points, along, length: along[along.length - 1] };
}
function at(road: Road, p: number) {
  const d = Math.min(1, Math.max(0, p)) * road.length;
  let i = 1;
  while (i < road.along.length - 1 && road.along[i] < d) i++;
  const a = road.points[i - 1], b = road.points[i], k = (d - road.along[i - 1]) / (road.along[i] - road.along[i - 1] || 1);
  return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, rotate: (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI };
}
function trip(o: Option, road: Road): Trip {
  const none = { steps: null, tape: null, bottom: 0 };
  if (single(o.a.ratio)) { const e = at(road, 0.985); return { ...none, part: copies(o.a.ratio, 1).last, gates: [], stops: [{ i: 0, x: e.x - 24, y: e.y + 42, size: 186, part: 1 }] }; }
  const { n, last } = copies(o.a.ratio, MOST), total = n - 1 + last, size = Math.min(142, (road.length / total) * 0.66);
  const stops = Array.from({ length: n }, (_, i): Stop => { const e = at(road, (i + (i === n - 1 ? last : 1) / 2) / total); return { i, x: e.x, y: e.y - 4, size, part: i === n - 1 ? last : 1 }; });
  const gates = Array.from({ length: n - 1 }, (_, i) => ({ i, ...at(road, (i + 1) / total) }));
  return { ...none, part: 1, stops: stops.sort((a, b) => a.y - b.y), gates };
}

// ---------- stairs ----------
function drawStairs(kit: Kit, g: Trip, n: Now, f: Frame) {
  for (const b of g.steps ?? []) {
    const q = kit.snap(n.pics, turn(b.i, g.steps!.length)), h = (g.bottom - b.top) * q;
    if (h <= 16) continue;
    kit.panel({ x: b.x, y: g.bottom - h, w: b.w + 8, h: h + 8, fill: "cobalt", shadows: [] });
    for (let y = g.bottom - 30 - ((f.phase * 4) % 1) * 64; y > g.bottom - h + 40; y -= 64) kit.rect(b.x + b.w / 2 - 1, y - 26, 10, 34, "cream");
  }
  if (g.tape) { // a measuring tape that fills up
    const t = g.tape, p = kit.snap(n.pics, 0), done = g.part * kit.easeOut(kit.progress(n.pics, 250, 1150));
    if (p > 0) kit.at({ x: t.x, y: t.y + t.h, scaleY: p }, () => {
      kit.panel({ x: 0, y: -t.h, w: t.w, h: t.h, fill: "cobalt", shadows: ["ink"] });
      kit.rect(8, -8 - (t.h - 16) * done, t.w - 16, (t.h - 16) * done, "bubblegum");
      for (let i = 1; i < 20; i++) kit.rect(8, -t.h + (t.h * i) / 20 - 4, i % 5 ? t.w * 0.28 : t.w * 0.5, 8, "ink");
    });
    if (p > 0) roll(kit, f, t.x + t.w / 2, t.y + t.h - 8 - (t.h - 16) * done, p);
  }
}
function climb(a: Area, o: Option): Trip {
  const bottom = a.bottom - 4;
  if (single(o.a.ratio)) {
    const size = Math.min(a.h - 60, 470);
    return { part: copies(o.a.ratio, 1).last, gates: [], steps: [], bottom, tape: { x: a.cx + size * 0.5, y: bottom - size, w: 120, h: size }, stops: [{ i: 0, x: a.cx - size * 0.16, y: bottom - 6, size: size * 0.96, part: 1 }] };
  }
  const { n, last } = copies(o.a.ratio, MOST), total = n - 1 + last, w = Math.min(230, (a.w - 30) / n), size = Math.min(170, Math.max(92, w * 0.86)), rise = Math.min(120, (a.h - size * 1.12 - 16) / total), x = a.cx - (w * n) / 2;
  const steps = Array.from({ length: n }, (_, i) => ({ i, x: x + i * w, w, top: bottom - rise * (i + (i === n - 1 ? last : 1)) }));
  return { part: 1, gates: [], tape: null, bottom, steps, stops: steps.map((b, i) => ({ i, x: b.x + w / 2, y: b.top + 4, size, part: i === n - 1 ? last : 1 })) };
}
