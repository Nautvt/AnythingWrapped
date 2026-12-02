import { defineScreen } from "../../contract";
import { copies, describeScale, drawLead, drawPunch, drawTop, now, prepareScale, scaleHits, scaleSounds, single, sticker, TIMING, turn, type Color, type Kit, type Option, type Scale } from "../../compare";

// A swaying tower of books, one for every copy. Less than one copy is a single book, filled up to the part.
const ROWS = 12, COLS = 4;
const SKIN: readonly [Color, Color][] = [["bubblegum", "ink"], ["tangerine", "ink"], ["cobalt", "cream"], ["cream", "ink"]];

export default defineScreen({
  id: "scale-text",
  shape: "scale",
  about: "A number next to a swaying tower of books. It finds the comparison itself. Made for words, characters and pages. Tap for another comparison.",
  goodFor: ["messages", "count"],
  timing: TIMING,

  prepare(data, kit) {
    const s = prepareScale(data, kit, "ink");
    return { ...s, towers: s.options.map((o) => tower(kit, s, o)) };
  },

  draw(kit, s, f) {
    kit.pattern("ink", "stripe", f.phase);
    drawTop(kit, s, f);
    const n = now(s, f), t = s.towers[n.i];
    drawLead(kit, s, n);
    if (n.o && t) {
      if (t.slabs.length) {
        const top = t.slabs[t.slabs.length - 1];
        for (const b of t.slabs) {
          const p = kit.snap(n.pics, turn(b.i, t.slabs.length)), sway = Math.sin(f.turn(1) - b.level * 0.22) * 0.75 * b.level * b.level * t.k;
          if (p <= 0) continue;
          const nudge = kit.bounce(n.pics - turn(b.i, t.slabs.length) - 160, 420, 2) * 5;
          kit.at({ x: b.x + sway, y: b.y - 620 * (1 - p), rotate: b.tilt + sway * 0.04, scaleX: 1 + nudge * 0.004, scaleY: 1 - nudge * 0.012 }, () => {
            kit.panel({ x: -b.w / 2, y: -b.h / 2, w: b.w, h: b.h - 2, fill: b.fill, shadows: [] });
            if (b.w > 90) kit.rect(b.w / 2 - 34, -b.h / 2 + 12, 22, b.h - 26, b.fill === "cream" ? "bubblegum" : "cream");
            if (b.w > 150) kit.rect(-b.w / 2 + 22, -b.h / 2 + 8, 8, b.h - 18, "ink");
            if (t.title && b.full) kit.text(t.title, { x: -12, y: 0, color: b.text, decor: true });
          });
        }
        const q = kit.snap(n.pics, turn(top.i, t.slabs.length) + 260), sway = Math.sin(f.turn(1) - (top.level + 1) * 0.22) * 0.75 * top.level * top.level * t.k;
        if (q > 0) sticker(kit, n.o.a.icon, { x: t.badgeX + sway, y: t.badgeY - 300 * (1 - q), size: t.badge, rotate: 7 * Math.sin(f.turn(2)) - 4, scale: q });
      } else {
        // One big book, filled from the bottom.
        const p = kit.snap(n.pics, 0), w = t.w, h = t.h, fill = t.part * kit.easeOut(kit.progress(n.pics, 250, 1000)), wobble = 2.2 * Math.sin(f.turn(1));
        if (p > 0) kit.at({ x: s.area.cx, y: s.area.cy + 10, scale: p, rotate: -4 + wobble }, () => {
          kit.panel({ x: -w / 2, y: -h / 2, w, h, fill: "cobalt", shadows: ["bubblegum", "tangerine"] });
          kit.rect(-w / 2 + 8, h / 2 - 8 - (h - 16) * fill, w - 16, (h - 16) * fill, "tangerine");
          kit.rect(-w / 2 + 8, h / 2 - 14 - (h - 16) * fill, w - 16, 8, "ink");
          kit.rect(-w / 2 + 48, -h / 2 + 8, 8, h - 16, "ink");
          if (t.title) kit.text(t.title, { x: 24, y: -h * 0.24, color: "cream", outline: true, decor: true });
          sticker(kit, n.o!.a.icon, { x: 24, y: h * 0.2, size: Math.min(w, h) * 0.46, rotate: -wobble * 2 });
        });
      }
    }
    drawPunch(kit, s, f, n);
  },

  hits: (_kit, s) => scaleHits(s),
  sounds: (s) => scaleSounds(s, s.towers[0]?.slabs.length ?? 0),
  describe: (d) => describeScale(d),
});

interface Slab { i: number; level: number; x: number; y: number; w: number; h: number; tilt: number; fill: Color; text: Color; full: boolean }
interface Tower { slabs: Slab[]; title: ReturnType<Kit["fit"]> | null; badge: number; badgeX: number; badgeY: number; part: number; w: number; h: number; k: number }

function tower(kit: Kit, s: Scale, o: Option): Tower {
  const a = s.area, ratio = o.a.ratio;
  if (single(ratio)) {
    const h = Math.min(a.h - 50, 640), w = Math.min(h * 0.78, 520);
    return { slabs: [], title: kit.fit(o.a.one, { font: "display", size: 64, min: 20, maxW: w - 120, maxLines: 4, maxH: h * 0.36 }), badge: 0, badgeX: 0, badgeY: 0, part: copies(ratio, 1).last, w, h, k: 1 };
  }
  const { n, last } = copies(ratio, ROWS * COLS), cols = Math.max(1, Math.ceil(n / ROWS)), perCol = Math.ceil(n / cols);
  const badge = cols > 2 ? 120 : 180, room = a.h - badge * 0.9 - 8, h = Math.min(n <= 3 ? 150 : 112, room / perCol), gap = 30;
  const w = cols === 1 ? Math.min(680, 420 + 420 / Math.max(1, n)) : (a.w - 20 - gap * (cols - 1)) / cols, r = kit.rng(Math.round(ratio * 100) + n);
  const slabs: Slab[] = [], start = a.cx - ((cols - 1) * (w + gap)) / 2;
  for (let i = 0; i < n; i++) {
    const c = Math.floor(i / perCol), level = i - c * perCol, partial = i === n - 1 && last < 1, width = partial ? Math.max(70, w * last) : w, [fill, text] = SKIN[(level * 1 + c * 2) % SKIN.length];
    const x = start + c * (w + gap) + (r() - 0.5) * (cols > 1 ? 12 : 44) - (partial ? (w - width) / 2 : 0);
    slabs.push({ i, level, x, y: a.bottom - 6 - h * (level + 0.5), w: width, h, tilt: (r() - 0.5) * (n > 6 ? 0.8 : 2), fill, text, full: !partial || last > 0.72 });
  }
  const title = kit.fit(o.a.one, { font: "display", size: Math.min(60, h * 0.5), min: 12, maxW: w - 130 });
  // The sticker stands on the last book, or next to it when that one is too narrow.
  const end = slabs[n - 1], under = slabs[n - 2], narrow = end.w < badge * 0.8 && !!under && end.level > 0;
  return { slabs, title: title.cut || title.size < 17 ? null : title, badge, badgeX: narrow ? under.x + under.w * 0.12 : end.x, badgeY: end.y + (narrow ? h / 2 : -h / 2) - badge * 0.46, part: 1, w, h, k: Math.min(1, 9 / perCol) };
}
