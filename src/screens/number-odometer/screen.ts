import { defineScreen, type Frame } from "../../contract";
import type { Color, Kit } from "../../compare";

// A dashboard: the number rolls up on the wheels of an odometer while the needle of the dial climbs.
const TIMING = { intro: 4000, loop: 7000 } as const;
const AT = { intro: 80, dial: 220, box: 420, roll: 750, rollMs: 1500, more: 750, line: 320, tape: 480 } as const;
const X = 540, BOX = 928, ROOM = 846;
/** The needle, in turns. 0 is straight up. */
const LOW = -0.215, HIGH = 0.19;
const LAST = AT.roll + AT.rollMs + AT.more;

export default defineScreen({
  id: "number-odometer",
  shape: "number",
  about: "One number on the rolling wheels of an odometer, under a dial with a needle that climbs. Tap the number and it rolls again.",
  goodFor: ["time", "distance", "money", "count", "messages"],
  sample: { intro: "You played", value: 1284, unit: "songs", line: "That is a new song every seven hours.", ticker: "Full speed" },
  timing: TIMING,

  prepare(data, kit) {
    const intro = kit.fit(data.intro, { font: "label", size: 46, min: 32, maxW: 900, maxLines: 2, maxH: 110 });
    const unit = kit.fit(data.unit, { font: "display", size: 176, min: 44, maxW: 850 });
    const line = data.line ? kit.fit(data.line, { font: "body", size: 48, min: 36, maxW: 860, maxLines: 4, maxH: 200 }) : null;
    const tape = kit.fit(data.ticker ?? data.unit, { font: "display", size: 54, min: 40, maxW: 1600 });

    // Every digit gets a wheel. Other signs, such as a comma or a euro sign, are printed in between.
    const names = Array.from({ length: 10 }, (_, d) => kit.format(d, "integer")), chars = Array.from(data.value.text);
    const wide = kit.fitNumber("0", { font: "display", size: 100, maxW: 900 }).w / 100, dec = /[.,٫][^.,٫\s]{1,2}$/u.exec(data.value.text.replace(/[^\p{Nd}.,٫]+$/u, ""))?.index ?? Infinity;
    const raw = chars.map((ch, i) => {
      const digit = names.indexOf(ch), blank = /\s/.test(ch);
      return { ch, digit, small: i > dec, w: digit >= 0 ? wide + 0.28 : blank ? 0.3 : kit.fit(ch, { font: "display", size: 100, maxW: 900 }).w / 100 + 0.12 };
    });
    const size = Math.min(252, ROOM / raw.reduce((a, b) => a + b.w, 0)), total = raw.reduce((a, b) => a + b.w, 0) * size, half = size * 0.6 + 26;
    let x = X - total / 2, wheel = 0;
    const wheels = raw.filter((r) => r.digit >= 0).length;
    const parts = raw.map((r) => {
      const w = r.w * size, out = { x: x + (r.digit >= 0 ? 5 : 0), w: w - (r.digit >= 0 ? 10 : 0), digit: r.digit, small: r.small, wheel: r.digit >= 0 ? wheel++ : -1, sign: r.digit < 0 && !/\s/.test(r.ch) ? kit.fit(r.ch, { font: "display", size: size * 0.86, min: 20, maxW: 900 }) : null };
      x += w;
      return out;
    });
    const digits = names.map((d) => kit.fit(d, { font: "display", size, min: size, maxW: 900 }));

    // From top to bottom. The dial takes the room that is left.
    const boxH = half * 2 + 64, below = 62 + unit.h + (line ? 44 + line.h : 0), room = 1636 - 190 - intro.h - 36 - boxH - below, r = Math.min(446, Math.max(250, room)), spare = Math.max(0, room - r) / 2;
    const introY = 190 + spare * 0.7 + intro.h / 2, hub = introY + intro.h / 2 + 36 + r, boxY = hub - 4, unitY = boxY + boxH + 62 + unit.h / 2;
    return { label: `${data.value.text} ${data.unit}`, intro, introY, unit, unitY, line, lineY: unitY + unit.h / 2 + 44 + (line?.h ?? 0) / 2, tape, parts, digits, size, half, boxH, boxY, hub, r, total, wheels };
  },

  draw(kit, s, f) {
    kit.ground("tangerine");
    rays(kit, X, s.hub, f.phase);
    const p = kit.snap(f.t, AT.intro);
    kit.at({ x: X, y: s.introY - 70 * (1 - p), alpha: p * 2 }, () => kit.text(s.intro, { x: 0, y: 0, color: "ink" }));

    const again = f.since("number"), hit = kit.bounce(f.t - LAST, 620, 3) + kit.bounce(again - AT.rollMs - AT.more, 620, 3) * 0.6;
    const d = kit.snap(f.t, AT.dial, 600);
    if (d > 0) kit.at({ x: X, y: s.hub, scale: d }, () => dial(kit, s.r, s.hub, f.phase, (lag) => needle(kit, f, lag)));

    // The box with the wheels.
    const b = kit.snap(f.t, AT.box, 520);
    if (b > 0) kit.at({ x: X, y: s.boxY + s.boxH / 2 + 700 * (1 - b) + 9 * hit, rotate: 0.5 * hit }, () => kit.at({ x: -X, y: -s.boxY - s.boxH / 2 }, () => {
      kit.panel({ x: X - BOX / 2, y: s.boxY, w: BOX, h: s.boxH, fill: "ink", shadows: ["bubblegum", "cobalt"] });
      sides(kit, s.boxY, s.boxH, s.total);
      const y = s.boxY + s.boxH / 2;
      for (const q of s.parts) {
        if (q.wheel < 0) { if (q.sign) kit.text(q.sign, { x: q.x + q.w / 2, y, color: "cream" }); continue; }
        const { pos, still } = roll(kit, f, q.digit, q.wheel, s.wheels), skin: Color = q.small ? "bubblegum" : "cream", reach = s.half / Math.sin(1.08);
        kit.clip(q.x, y - s.half, q.w, s.half * 2, () => {
          kit.rect(q.x, y - s.half, q.w, s.half * 2, skin);
          // The wheel is round: the edges are darker and the digits get flatter there.
          for (const top of [y - s.half, y + s.half * 0.7]) kit.path({ points: box(q.x, top, q.w, s.half * 0.3), closed: true }, { fill: skin, shade: true });
          for (let k = -1; k <= 2; k++) {
            const n = Math.floor(pos) + k, a = (n - pos) * 1.08;
            if (Math.abs(a) < 1.5) kit.at({ x: q.x + q.w / 2, y: y + Math.sin(a) * reach, scaleY: Math.cos(a) }, () => kit.text(s.digits[((n % 10) + 10) % 10], { x: 0, y: 0, color: "ink", decor: !(still && Math.abs(a) < 0.2) }));
          }
        });
      }
    }));

    // The unit slams under it: the only echo.
    const u = kit.snap(f.t, LAST);
    if (f.t >= LAST) kit.at({ x: X, y: s.unitY, scale: (2.2 - 1.2 * u) * (1 + 0.012 * Math.sin(f.turn(4))), rotate: -3 * u, alpha: u * 2 }, () => kit.text(s.unit, { x: -s.unit.size * 0.07, y: -s.unit.size * 0.05, color: "cream", echo: "tangerine" }));
    if (s.line) { const l = kit.snap(f.t, LAST + AT.line); kit.at({ x: X, y: s.lineY + 60 * (1 - l), alpha: l * 2 }, () => kit.text(s.line!, { x: 0, y: 0, color: "ink" })); }
    const t = kit.snap(f.t, LAST + AT.tape);
    if (t > 0) kit.at({ y: 360 * (1 - t) }, () => kit.ticker(f, s.tape, { y: 1782, rotate: 5, fill: "bubblegum", passes: 2 }));
    kit.confetti(kit.progress(f.t, LAST, 900), { x: X, y: s.boxY, seed: 4, count: 46, power: 1000 });
    kit.confetti(kit.progress(again - AT.rollMs - AT.more, 0, 1200), { x: X, y: s.boxY, seed: 8, count: 46, power: 1000 });
  },

  hits: (_kit, s) => [{ id: "number", x: 120, y: s.boxY - 60, w: 840, h: s.boxH + 120, label: s.label }],
  sounds: (s) => [
    { at: AT.dial, play: "pop" }, { at: AT.box, play: "whoosh" }, { at: AT.roll, play: "spin", ms: AT.rollMs + AT.more }, { at: AT.roll, play: "rev", gain: 0.6 },
    ...Array.from({ length: s.wheels }, (_, i) => ({ at: stop(i, s.wheels), play: "tick" as const })),
    { at: LAST, play: "slam" }, { at: LAST + 120, play: "ding" }, { onTap: "number", play: "spin", ms: AT.rollMs + AT.more }, { onTap: "number", play: "rev", gain: 0.6 },
  ],
  describe: (d) => `${d.intro}: ${d.value.text} ${d.unit}. ${d.line ?? ""} ${d.ticker ?? ""}`.replace(/\s+/g, " ").trim(),
});

/** When wheel `i` of `n` stops. The first stops first. */
const stop = (i: number, n: number) => AT.roll + AT.rollMs + (n < 2 ? AT.more : (i / (n - 1)) * AT.more) - 60;

/** Which digit a wheel shows, with a part for how far it is on its way to the next. */
function roll(kit: Kit, f: Frame, digit: number, i: number, n: number): { pos: number; still: boolean } {
  const again = f.since("number"), tapped = again < AT.rollMs + AT.more + 400, t = tapped ? again + AT.roll : f.t, end = stop(i, n), turns = 2 + Math.min(3, i);
  // Fast first, then slower, and a click into place for the last digit.
  const far = turns * 10 + (tapped ? 0 : digit) - 1, from = tapped ? digit : 0;
  const pos = from + far * kit.easeOut(kit.progress(t, AT.roll, end - AT.roll - 160)) + kit.snap(t, end - 220, 420), still = t > end + 260;
  return { pos: still ? digit : pos, still };
}

/** Where the needle stands, `lag` ms ago. It climbs with the wheels and then shivers at the top. */
function needle(kit: Kit, f: Frame, lag: number): number {
  const again = f.since("number") - lag, t = f.t - lag, span = AT.rollMs + AT.more;
  const up = (x: number) => kit.easeOut(kit.progress(x, 0, span)) * 0.9 + 0.1 * kit.snap(x, span - 150, 500);
  const base = again >= 0 && again < span + 600 ? (again < 260 ? 1 - kit.easeOut(again / 260) : up(again - 260) * 1) : up(t - AT.roll);
  const a = (((t - TIMING.intro) / TIMING.loop) % 1) * Math.PI * 2;
  return LOW + (HIGH - LOW) * base + 0.006 * base * (Math.sin(a * 9) + 0.7 * Math.sin(a * 14 + 1));
}

function dial(kit: Kit, r: number, hub: number, phase: number, angle: (lag: number) => number) {
  for (const [d, c] of [[26, "cobalt"], [13, "bubblegum"], [0, "ink"]] as const) kit.wedge(d, d, r, -0.25, 0.25, c);
  kit.clipPath({ points: Array.from({ length: 41 }, (_, i) => ({ x: -Math.cos((i / 40) * Math.PI) * (r - 12), y: -Math.sin((i / 40) * Math.PI) * (r - 12) })), closed: true }, () => kit.at({ x: -X, y: -hub }, () => kit.pattern("cream", "halftone", phase)));
  kit.wedge(0, 0, r - 34, -0.25, 0.25, "ink", r - 112);
  for (const [a, b, c] of [[-0.25, 0.012, "cobalt"], [0.02, 0.122, "bubblegum"], [0.13, 0.25, "tangerine"]] as const) kit.wedge(0, 0, r - 42, a, b, c, r - 104);
  for (let i = 0; i <= 20; i++) kit.at({ rotate: (-0.225 + (i / 20) * 0.45) * 360 }, () => kit.rect(i % 5 ? -4 : -8, -(r - 126), i % 5 ? 8 : 16, i % 5 ? 26 : 48, "ink"));
  // The needle drags its echo behind it.
  const tip = r - 66;
  for (const [lag, c] of [[135, "cobalt"], [90, "tangerine"], [45, "bubblegum"], [0, "ink"]] as const) kit.at({ rotate: angle(lag) * 360 }, () => kit.path({ points: [{ x: -20, y: 0 }, { x: -5, y: -tip }, { x: 5, y: -tip }, { x: 20, y: 0 }], closed: true }, { fill: c, stroke: "ink", width: lag ? 0 : 6 }));
  kit.circle(0, 0, 92, "ink");
  kit.circle(0, 0, 62, "bubblegum");
  kit.circle(0, 0, 26, "ink");
}

const box = (x: number, y: number, w: number, h: number) => [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }];

/** The empty sides of the box: bolts, and stripes if there is room. */
function sides(kit: Kit, y: number, h: number, total: number) {
  const free = (BOX - total) / 2 - 20;
  for (const e of [-1, 1]) {
    const x0 = e < 0 ? X - BOX / 2 + 26 : X + BOX / 2 - 26 - (free - 34);
    if (free > 110) kit.clip(x0, y + 46, free - 34, h - 92, () => { for (let x = -h; x < free + h; x += 64) kit.path({ points: [{ x: x0 + x, y: y + h }, { x: x0 + x + 32, y: y + h }, { x: x0 + x + 32 + h, y }, { x: x0 + x + h, y }], closed: true }, { fill: "cobalt" }); });
    for (const v of [0, 1]) kit.at({ x: X + e * (BOX / 2 - 25), y: v ? y + h - 25 : y + 25, rotate: 30 + v * 70 }, () => { kit.circle(0, 0, 11, "cream"); kit.rect(-9, -2, 18, 4, "ink"); });
  }
}

/** Rays from the dial, in the darker shade. They turn by one ray per loop. */
function rays(kit: Kit, x: number, y: number, phase: number) {
  const n = 24, step = (Math.PI * 2) / n;
  for (let i = 0; i < n; i++) {
    const a = (i + phase) * step, at = (v: number) => ({ x: x + Math.cos(v) * 1700, y: y + Math.sin(v) * 1700 });
    kit.path({ points: [{ x, y }, at(a), at(a + step / 2)], closed: true }, { fill: "tangerine", shade: true });
  }
}
