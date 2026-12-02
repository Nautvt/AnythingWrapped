import { defineScreen, type Frame } from "../../contract";
import type { Color, Kit } from "../../compare";

// A ticket for one special moment, where two spotlights cross. Tap it and the stub tears off.
const TIMING = { intro: 4000, loop: 8000 } as const;
const AT = { lamps: 120, intro: 420, ticket: 800, title: 1400, stars: 1650, date: 1850, stub: 2050, count: 850, line: 3000 } as const;
const X = 540, W = 856, CORNER = 58, NOTCH = 40, STARS = 5, TOP = 206, FOLDS = 9;

export default defineScreen({
  id: "spotlight-ticket",
  shape: "moment",
  about: "One special moment as a ticket where two spotlights cross, with a date and a number on the stub. Tap the ticket and the stub tears off.",
  goodFor: ["time", "distance", "money", "count", "messages"],
  sample: { title: "Night Swim" },
  timing: TIMING,

  prepare(data, kit) {
    const intro = kit.fit(data.intro, { font: "label", size: 46, min: 32, maxW: 900, maxLines: 2, maxH: 112 });
    const line = kit.fit(data.line, { font: "body", size: 50, min: 38, maxW: 880, maxLines: 4, maxH: 220 });
    const date = data.date ? kit.fit(data.date, { font: "display", size: 52, min: 30, maxW: 560 }) : null;
    const count = data.value ? kit.fitNumber(data.value.text, { font: "display", size: 168, min: 40, maxW: 424 }) : null;
    const value = data.value && count ? kit.fit(data.value.text, { font: "display", size: count.size, min: 24, maxW: 460 }) : null;
    const unit = data.unit ? kit.fit(data.unit, { font: "label", size: 44, min: 28, maxW: 424 }) : null;

    // The ticket takes the room between the two texts.
    const top = TOP + intro.h + 74, bottom = 1716 - line.h - 80, h = Math.min(1080, bottom - top), y = (top + bottom) / 2, filled = !!(value || unit), stubH = filled ? 300 : 210, tear = h / 2 - stubH;
    const from = -h / 2 + (date ? 112 : 84), to = tear - 168;
    const title = kit.fit(data.title, { font: "display", size: 230, min: 46, maxW: W - 150, maxLines: 4, maxH: to - from });
    const r = kit.rng(data.title.length * 31 + 5), code: { x: number; w: number }[] = [], codeW = filled ? 204 : W - 190;
    for (let x = 0; x < codeW - 12;) { const w = 6 + Math.floor(r() * 3) * 5; code.push({ x, w }); x += w + 6 + Math.floor(r() * 2) * 6; }
    return { name: data.title, num: data.value ?? null, intro, introY: TOP + intro.h / 2, line, lineY: 1716 - line.h / 2, date, count, value, unit, title, titleY: (from + to) / 2, y, h, tear, stubH, code, codeW, main: outline(W / 2, -h / 2, tear, CORNER, NOTCH), stub: outline(W / 2, tear, h / 2, NOTCH, CORNER), frame: outline(W / 2 - 36, -h / 2 + 36, tear - 36, CORNER, CORNER) };
  },

  draw(kit, s, f) {
    // The room is the darker pink, the light is the lighter one.
    kit.path({ points: rect(0, 0, kit.W, kit.H), closed: true }, { fill: "bubblegum", shade: true });
    const beams = [-1, 1].map((e) => {
      const at = AT.lamps + (e < 0 ? 0 : 220), aim = kit.easeOut(kit.progress(f.t, at, 1000));
      return { e, on: f.t > at, rotate: -e * (24.5 + 16 * (1 - aim) + 4.5 * Math.sin(f.turn(1) + (e < 0 ? 0 : 2.4))) };
    });
    for (const b of beams) if (b.on) kit.at({ x: X + b.e * 462, y: 1850, rotate: b.rotate }, () => kit.path({ points: [{ x: -62, y: -70 }, { x: -330, y: -2500 }, { x: 330, y: -2500 }, { x: 62, y: -70 }], closed: true }, { fill: "bubblegum" }));
    for (const b of beams) kit.at({ x: X + b.e * 462, y: 1850, rotate: b.rotate }, () => lamp(kit, b.on));
    curtain(kit, f);

    const i = kit.snap(f.t, AT.intro);
    kit.at({ x: X, y: s.introY - 70 * (1 - i), alpha: i * 2 }, () => kit.text(s.intro, { x: 0, y: 0, color: "ink" }));

    // Tapped an odd number of times: the stub is off.
    const taps = f.taps.filter((x) => x.id === "ticket" && x.t <= f.t).length, since = f.since("ticket");
    const torn = taps % 2 ? kit.snap(since, 0, 520) : taps ? 1 - kit.easeOut(kit.progress(since, 0, 360)) : 0;
    const drop = kit.snap(f.t, AT.ticket, 560), land = kit.bounce(f.t - AT.title, 500, 2);
    if (drop > 0) kit.at({ x: X, y: s.y - 1800 * (1 - drop), rotate: -3 + 1.3 * Math.sin(f.turn(1)) - 16 * (1 - drop) + 2 * kit.bounce(since, 700, 3), scale: 1 - 0.02 * land }, () => ticket(kit, s, f, torn));

    const l = kit.snap(f.t, AT.line);
    kit.at({ x: X, y: s.lineY + 60 * (1 - l), alpha: l * 2 }, () => kit.text(s.line, { x: 0, y: 0, color: "ink" }));
    kit.confetti(kit.progress(f.t, AT.title, 1200), { x: X, y: s.y + s.titleY, seed: 6, count: 56, power: 1200 });
    kit.confetti(taps % 2 ? kit.progress(since, 0, 1300) : 0, { x: X, y: s.y + s.tear, seed: 12, count: 44, power: 900 });
  },

  hits: (_kit, s) => [{ id: "ticket", x: 130, y: s.y - s.h / 2, w: 820, h: s.h, label: s.name }],
  sounds: (s) => [
    { at: AT.lamps, play: "tick" }, { at: AT.lamps + 220, play: "tick" }, { at: AT.ticket, play: "whoosh" }, { at: AT.title, play: "slam" }, { at: AT.date, play: "pop" },
    ...(s.num ? [{ at: AT.stub, play: "spin" as const, ms: AT.count, gain: 0.7 }] : []), { at: AT.stub + AT.count, play: "ding" }, { onTap: "ticket", play: "whoosh" },
  ],
  describe: (d) => `${d.intro}: ${d.title}. ${d.date ?? ""} ${d.value ? `${d.value.text} ${d.unit ?? ""}.` : ""} ${d.line}`.replace(/\s+/g, " ").trim(),
});

type Text = ReturnType<Kit["fit"]>;
interface Point { x: number; y: number }
interface Scene {
  num: { at(p: number): string } | null; date: Text | null; count: Text | null; value: Text | null; unit: Text | null; title: Text; titleY: number;
  h: number; tear: number; stubH: number; code: readonly { x: number; w: number }[]; codeW: number; main: Point[]; stub: Point[]; frame: Point[];
}

function ticket(kit: Kit, s: Scene, f: Frame, torn: number) {
  const shadow = (points: Point[]) => { for (const [d, c] of [[34, "ink"], [17, "tangerine"]] as const) kit.at({ x: d, y: d }, () => kit.path({ points, closed: true }, { fill: c, stroke: c, width: 12 })); };
  // The stub hangs under the main part. Torn off, it drops and turns.
  const off = (draw: () => void) => kit.at({ x: -24 * torn, y: s.tear + 46 * torn, rotate: 6 * torn }, () => kit.at({ y: -s.tear }, draw));
  shadow(s.main);
  off(() => shadow(s.stub));
  off(() => { kit.path({ points: s.stub, closed: true }, { fill: "cream", stroke: "ink", width: 12 }); stub(kit, s, f); });

  kit.path({ points: s.main, closed: true }, { fill: "cobalt", stroke: "ink", width: 12 });
  kit.clipPath({ points: s.main, closed: true }, () => rays(kit, s.titleY, f.phase));
  kit.path({ points: s.main, closed: true }, { stroke: "ink", width: 12 });
  kit.path({ points: s.frame, closed: true }, { stroke: "bubblegum", width: 7 });
  // The holes to tear along.
  for (let k = -11; k <= 11; k++) kit.circle(k * 33, s.tear, 8.5, "cream");

  if (s.date) {
    const q = kit.snap(f.t, AT.date), w = s.date.w + 84, h = s.date.size * 1.72;
    if (q > 0) kit.at({ y: -s.h / 2 + 38, scale: q, rotate: 2 }, () => { kit.panel({ x: -w / 2, y: -h / 2, w, h, fill: "tangerine", shadows: ["ink"] }); kit.text(s.date!, { x: 0, y: 0, color: "ink" }); });
  }
  const p = kit.snap(f.t, AT.title);
  if (p > 0) kit.at({ y: s.titleY, scale: (2.2 - 1.2 * p) * (1 + 0.012 * Math.sin(f.turn(4))), alpha: p * 2 }, () => kit.text(s.title, { x: -s.title.size * 0.07, y: -s.title.size * 0.05, color: "cream", echo: "cobalt" }));
  // A row of stars. A wave of light runs over it.
  for (let k = 0; k < STARS; k++) {
    const q = kit.snap(f.t, AT.stars + k * 80), wave = Math.max(0, Math.sin(f.turn(2) - k * 0.55)) ** 4;
    if (q > 0) kit.at({ x: (k - (STARS - 1) / 2) * 96, y: s.tear - 104 - 10 * wave, scale: q * (1 + 0.25 * wave), rotate: 18 * wave }, () => { kit.star(5, 6, 42, "ink", 5, 0.48); kit.star(0, 0, 42, "ink", 5, 0.48); kit.star(0, 0, 31, wave > 0.35 ? "cream" : "tangerine", 5, 0.47); });
  }
}

function stub(kit: Kit, s: Scene, f: Frame) {
  const y = s.tear + s.stubH / 2 + 8, p = kit.easeOut(kit.progress(f.t, AT.stub, AT.count)), left = -W / 2 + 76, done = f.t >= AT.stub + AT.count, gap = s.value && s.unit ? 12 : 0, h = (s.value?.h ?? 0) + gap + (s.unit?.h ?? 0);
  if (s.value && s.count && s.num && f.t > AT.stub - 80) {
    const at = y - h / 2 + s.value.h / 2;
    if (done) kit.at({ x: left, y: at, scale: 1 + 0.08 * kit.bounce(f.t - AT.stub - AT.count, 500, 2) }, () => kit.text(s.value!, { x: 0, y: 0, align: "left", color: "ink" }));
    else kit.number(s.num.at(p), s.count, { x: left, y: at, align: "left", color: "ink", outline: false });
  }
  const q = kit.snap(f.t, AT.stub + AT.count - 150);
  if (s.unit && q > 0) kit.at({ x: left + 4 - 60 * (1 - q), y: y + h / 2 - s.unit.h / 2, alpha: q * 2 }, () => kit.text(s.unit!, { x: 0, y: 0, align: "left", color: "ink" }));
  const x = s.value || s.unit ? W / 2 - 84 - s.codeW : -s.codeW / 2, tall = Math.min(172, s.stubH - 90);
  for (const b of s.code) if (b.x < s.codeW * p) kit.rect(x + b.x, y - tall / 2, b.w, tall, "ink");
}

/** The curtain along the top of the stage. Its folds sway a little. */
function curtain(kit: Kit, f: Frame) {
  const w = kit.W / FOLDS, fold = (k: number): Point[] => {
    const deep = 46 + 5 * Math.sin(f.turn(1) + k * 0.9), x = k * w + w / 2;
    return [{ x: x - w / 2, y: -260 }, ...Array.from({ length: 13 }, (_, i) => ({ x: x - Math.cos((i / 12) * Math.PI) * w / 2, y: 106 + Math.sin((i / 12) * Math.PI) * deep })), { x: x + w / 2, y: -260 }];
  };
  kit.at({ y: -200 * (1 - kit.snap(f.t, 0, 500)) }, () => {
    for (let k = -1; k <= FOLDS; k++) kit.at({ x: 14, y: 14 }, () => kit.path({ points: fold(k), closed: true }, { fill: "tangerine" }));
    for (let k = 0; k < FOLDS; k++) kit.path({ points: fold(k), closed: true }, { fill: k % 2 ? "cobalt" : "ink", stroke: "ink", width: 10 });
  });
}

/** A stage lamp: two doors, a lens, a body with a handle. */
function lamp(kit: Kit, on: boolean) {
  for (const [d, c] of [[12, "tangerine"], [0, "ink"]] as const) kit.at({ x: d, y: d }, () => {
    for (const e of [-1, 1]) kit.path({ points: [{ x: e * 60, y: -66 }, { x: e * 112, y: -138 }, { x: e * 124, y: -104 }, { x: e * 76, y: -34 }], closed: true }, { fill: c });
    kit.path({ points: [{ x: -78, y: -78 }, { x: 78, y: -78 }, { x: 70, y: -20 }, { x: 46, y: 62 }, { x: 26, y: 92 }, { x: -26, y: 92 }, { x: -46, y: 62 }, { x: -70, y: -20 }], closed: true }, { fill: c });
  });
  kit.path({ points: [{ x: -62, y: -70 }, { x: 62, y: -70 }, { x: 58, y: -38 }, { x: -58, y: -38 }], closed: true }, { fill: on ? "cream" : "cobalt" });
  for (let k = 0; k < 3; k++) kit.rect(-38 + k * 5, -14 + k * 24, 76 - k * 10, 9, "cobalt");
  for (const e of [-1, 1]) { kit.circle(e * 70, 8, 22, "ink"); kit.circle(e * 70, 8, 12, "bubblegum"); }
}

const rect = (x: number, y: number, w: number, h: number): Point[] => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

/** A box with a bite out of every corner. `a` is how big the bites on top are, `b` those below. */
function outline(x: number, y0: number, y1: number, a: number, b: number): Point[] {
  const out: Point[] = [], bite = (cx: number, cy: number, r: number, from: number) => { for (let i = 0; i <= 10; i++) { const u = from - (i / 10) * (Math.PI / 2); out.push({ x: cx + Math.cos(u) * r, y: cy + Math.sin(u) * r }); } };
  bite(-x, y0, a, Math.PI / 2); bite(x, y0, a, Math.PI); bite(x, y1, b, -Math.PI / 2); bite(-x, y1, b, 0);
  return out;
}

/** Rays behind the title, in the darker shade. They turn by one ray per loop. */
function rays(kit: Kit, y: number, phase: number) {
  const n = 18, step = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    const a = (i + phase) * step, at = (v: number) => ({ x: Math.cos(v) * 1100, y: y + Math.sin(v) * 1100 });
    kit.path({ points: [{ x: 0, y }, at(a), at(a + step / 2)], closed: true }, { fill: "cobalt" as Color, shade: true });
  }
}
