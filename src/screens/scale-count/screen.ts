import { defineScreen } from "../../contract";
import { copies, describeScale, drawLead, drawPunch, drawTop, now, prepareScale, scaleHits, scaleSounds, single, sticker, TIMING, turn, type Area, type Option } from "../../compare";

// A stand full of cards that do a stadium wave, one card per copy.
// Less than one copy: a hundred lamps, lit for the part.
const MOST = 30;

export default defineScreen({
  id: "scale-count",
  shape: "scale",
  about: "A number next to a stand of cards that do a stadium wave. It finds the comparison itself. Made for messages and any other thing you can count. Tap for another comparison.",
  goodFor: ["count", "messages"],
  sample: { intro: "This year you sent", value: 18200, unit: "messages", measure: "messages" },
  timing: TIMING,

  prepare(data, kit) {
    const s = prepareScale(data, kit, "bubblegum");
    return { ...s, stands: s.options.map((o) => stand(s.area, o)) };
  },

  draw(kit, s, f) {
    kit.pattern("bubblegum", "halftone", f.phase);
    drawTop(kit, s, f);
    const n = now(s, f), g = s.stands[n.i], o = n.o;
    drawLead(kit, s, n);
    if (g && o) {
      const jump = kit.bounce(n.poke, 700, 3);
      if (g.part < 1) {
        // Lamps that switch on one by one, and a soft wave over the lit ones.
        const lit = g.part * kit.easeOut(kit.progress(n.pics, 250, 1150)), p = kit.snap(n.pics, 0);
        if (p > 0) kit.at({ x: s.area.cx + g.shift, y: s.area.cy, scale: p }, () => {
          kit.panel({ x: -g.side / 2, y: -g.side / 2, w: g.side, h: g.side, fill: "ink", shadows: ["tangerine", "cobalt"] });
          const step = (g.side - 40) / 10;
          for (let i = 0; i < 100; i++) {
            const c = i % 10, r = Math.floor(i / 10), x = (c - 4.5) * step, y = (r - 4.5) * step, on = i < lit * 100 - 0.0001, size = step * (on ? 0.4 + 0.05 * Math.sin(f.turn(2) - (c + r) * 0.5) : 0.2);
            kit.circle(x, y, size, on ? (r % 2 ? "tangerine" : "cream") : "cobalt");
          }
        });
        const q = kit.snap(n.pics, 400);
        if (q > 0) sticker(kit, o.a.icon, { x: s.area.cx + g.shift + g.side * 0.66, y: s.area.cy + g.side * 0.26, size: g.side * 0.52, scale: q, rotate: 6 * Math.sin(f.turn(1)) + 5 });
      } else g.cards.forEach((b, i) => {
        const q = kit.snap(n.pics, turn(i, g.cards.length));
        if (q <= 0) return;
        // The wave runs from left to right, once per loop for every row.
        const w = Math.max(0, Math.sin(f.turn(1) * 2 - b.u * 5.2)) ** 3, up = b.size * (0.2 * w + 0.12 * jump), hold = Math.max(0, w - 0.1);
        kit.at({ x: b.x, y: b.y - up + 260 * (1 - q), rotate: (i % 2 ? 1 : -1) * 2, scale: 0.6 + 0.4 * q, scaleY: 1 + 0.06 * hold }, () => {
          kit.panel({ x: -b.size / 2, y: -b.size / 2, w: b.size, h: b.size, fill: i % 3 === 0 ? "cobalt" : i % 3 === 1 ? "tangerine" : "cream", shadows: ["ink"] });
          sticker(kit, o.a.icon, { x: 0, y: 0, size: b.size * 0.68, shadow: null, part: b.part < 1 ? b.part : undefined, rest: i % 3 === 0 ? "cobalt" : i % 3 === 1 ? "tangerine" : "cream" });
        });
      });
    }
    drawPunch(kit, s, f, n);
  },

  hits: (_kit, s) => scaleHits(s),
  sounds: (s) => scaleSounds(s, s.stands[0] ? Math.max(1, s.stands[0].cards.length) : 0),
  describe: (d) => describeScale(d),
});

interface Stand { part: number; side: number; shift: number; cards: { x: number; y: number; size: number; u: number; part: number }[] }

function stand(a: Area, o: Option): Stand {
  const ratio = o.a.ratio;
  if (ratio < 1 && single(ratio) && copies(ratio, 1).last < 0.995) { const side = Math.min(a.h - 40, 500); return { part: copies(ratio, 1).last, side, shift: -side * 0.2, cards: [] }; }
  const { n, last } = single(ratio) ? { n: 1, last: 1 } : copies(ratio, MOST), h = a.h - 50;
  let cols = 1, cell = 0;
  for (let c = 1; c <= Math.min(n, 7); c++) { const fit = Math.min(a.w / c, h / Math.ceil(n / c)); if (fit > cell) { cell = fit; cols = c; } }
  cell = Math.min(cell, n === 1 ? 440 : 290);
  const rows = Math.ceil(n / cols), y0 = a.cy + 12 - (rows * cell) / 2;
  return { part: 1, side: 0, shift: 0, cards: Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / cols), k = r < rows - 1 ? cols : n - cols * (rows - 1), x = a.cx + (i - r * cols - (k - 1) / 2) * cell;
    return { x, y: y0 + cell * (r + 0.5), size: cell * 0.8, u: (x - a.x) / a.w + r * 0.08, part: i === n - 1 ? last : 1 };
  }) };
}
