import { defineScreen } from "../../contract";
import { copies, describeScale, drawLead, drawPunch, drawTop, now, prepareScale, scaleHits, scaleSounds, single, sticker, TIMING, turn, type Kit, type Option, type Scale } from "../../compare";

// An alarm clock with a ring of stickers going round it, one for every copy.
// One copy or less: the clock itself fills up, like a pie.
const OUTER = 14, INNER = 10;

export default defineScreen({
  id: "scale-time",
  shape: "scale",
  about: "A number next to a ringing alarm clock with stickers going round it. It finds the comparison itself. Made for seconds, minutes, hours and days. Tap for another comparison.",
  goodFor: ["time"],
  sample: { intro: "This year you listened for", value: 412, unit: "hours", measure: "hours" },
  timing: TIMING,

  prepare(data, kit) {
    const s = prepareScale(data, kit, "cobalt");
    return { ...s, rings: s.options.map((o) => ring(s, o)) };
  },

  draw(kit, s, f) {
    kit.pattern("cobalt", "sunburst", f.phase);
    drawTop(kit, s, f);
    const n = now(s, f), g = s.rings[n.i], o = n.o;
    drawLead(kit, s, n);
    if (!g || !o) return;
    const r = g.r, x = s.area.cx, y = s.area.cy + r * 0.14;
    const come = kit.snap(f.t, 1850), ringing = kit.bounce(n.punch, 800, 9) + kit.bounce(n.poke, 500, 6) * 0.7, spin = 1 - kit.easeOut(kit.progress(f.t, 1850, 1900));
    const orbit = (i: number) => {
      const c = g.spots[i], a = ((c.at + (c.inner ? -1 : 1) * f.phase) * Math.PI * 2) % (Math.PI * 2), q = kit.snap(n.pics, turn(i, g.spots.length));
      const depth = -Math.cos(a), rx = c.inner ? g.rx * 0.66 : g.rx, ry = c.inner ? g.ry * 0.62 : g.ry;
      return { c, q, x: x + Math.sin(a) * rx * (0.5 + 0.5 * q), y: y + depth * ry * (0.5 + 0.5 * q), depth, size: c.size * (1 + 0.14 * depth) };
    };
    const all = g.spots.map((_, i) => orbit(i));
    const put = (b: (typeof all)[number]) => {
      if (b.q > 0) sticker(kit, o.a.icon, { x: b.x, y: b.y, size: b.size, scale: b.q, rotate: 8 * Math.sin(f.turn(2) + b.c.at * 20), part: b.c.part < 1 ? b.c.part : undefined, rest: "cobalt", shadow: b.c.part < 1 ? null : undefined });
    };
    for (const b of all) if (b.depth < 0) put(b);
    if (come > 0) kit.at({ x, y, scale: come, rotate: ringing * 7 + 1.5 * Math.sin(f.turn(1)) }, () => {
      clock(kit, r, ringing, f.turn(1) - spin * 14, f.turn(3) - spin * 42, !g.spots.length ? g.part * kit.easeOut(kit.progress(n.pics, 200, 1100)) : 0);
    });
    for (const b of [...all].sort((p, q) => p.depth - q.depth)) if (b.depth >= 0) put(b);
    if (!g.spots.length) {
      const q = kit.snap(n.pics, 500);
      if (q > 0) sticker(kit, o.a.icon, { x: x + r * 1.06, y: y + r * 0.62, size: r * 0.98, scale: q, rotate: 6 * Math.sin(f.turn(1) + 1) + 4 });
    }
    drawPunch(kit, s, f, n);
  },

  hits: (_kit, s) => scaleHits(s),
  sounds: (s) => scaleSounds(s, s.rings[0]?.spots.length ?? 0),
  describe: (d) => describeScale(d),
});

interface Ring { r: number; rx: number; ry: number; part: number; spots: { at: number; inner: boolean; size: number; part: number }[] }

function ring(s: Scale, o: Option): Ring {
  const a = s.area;
  if (single(o.a.ratio)) return { r: Math.min(290, a.h * 0.36), rx: 0, ry: 0, part: copies(o.a.ratio, 1).last, spots: [] };
  const { n, last } = copies(o.a.ratio, OUTER + INNER), outer = n > OUTER ? Math.round((n * OUTER) / (OUTER + INNER)) : n, inner = n - outer;
  // The ring is an oval that fills the area. Stickers get as big as their neighbours allow.
  const most = outer <= 4 ? 190 : outer <= 7 ? 168 : 142, rx = a.w / 2 - most * 0.5, round = 2 * Math.PI * Math.sqrt((rx * rx + (a.h * 0.4) ** 2) / 2), size = Math.min(most, (round / outer) * 0.86), ry = a.h / 2 - size * 0.56;
  const r = Math.max(a.h * 0.2, ((ry - size * 0.62) * (inner ? 0.62 : 0.94)) / 1.16);
  const spots = [
    ...Array.from({ length: outer }, (_, i) => ({ at: i / outer, inner: false, size, part: 1 })),
    ...Array.from({ length: inner }, (_, i) => ({ at: (i + 0.5) / inner, inner: true, size: size * 0.74, part: 1 })),
  ];
  spots[spots.length - 1].part = last;
  return { r, rx, ry, part: 1, spots };
}

function clock(kit: Kit, r: number, ringing: number, hour: number, minute: number, part: number) {
  for (const side of [-1, 1]) {
    kit.line([{ x: side * r * 0.5, y: r * 0.7 }, { x: side * r * 0.78, y: r * 1.12 }], "ink", r * 0.16);
    kit.at({ rotate: side * 38, y: 0 }, () => kit.at({ y: -r * 1.02, rotate: ringing * 14 * side, scale: r / 100 }, () => kit.svg("M -44 0 A 44 44 0 0 1 44 0 Z", { fill: "tangerine", stroke: "ink", width: 9 })));
  }
  kit.circle(r * 0.1, r * 0.1, r * 1.04, "ink");
  kit.circle(0, 0, r * 1.06, "ink");
  kit.circle(0, 0, r, "bubblegum");
  kit.circle(0, 0, r * 0.86, "ink");
  kit.circle(0, 0, r * 0.82, "cream");
  if (part > 0) {
    if (part >= 0.999) kit.circle(0, 0, r * 0.82, "tangerine"); else kit.wedge(0, 0, r * 0.82, 0, part, "tangerine");
    for (const e of part >= 0.999 ? [] : [0, part]) kit.at({ rotate: e * 360 }, () => kit.line([{ x: 0, y: 0 }, { x: 0, y: -r * 0.8 }], "ink", r * 0.035));
  }
  for (let i = 0; i < 12; i++) kit.at({ rotate: i * 30 }, () => kit.rect(-r * (i % 3 ? 0.018 : 0.035), -r * 0.76, r * (i % 3 ? 0.036 : 0.07), r * (i % 3 ? 0.1 : 0.16), "ink"));
  kit.at({ rotate: (hour * 180) / Math.PI }, () => kit.line([{ x: 0, y: r * 0.08 }, { x: 0, y: -r * 0.4 }], "ink", r * 0.1));
  kit.at({ rotate: (minute * 180) / Math.PI }, () => kit.line([{ x: 0, y: r * 0.1 }, { x: 0, y: -r * 0.6 }], "ink", r * 0.06));
  kit.circle(0, 0, r * 0.1, "ink"); kit.circle(0, 0, r * 0.05, "bubblegum");
}
