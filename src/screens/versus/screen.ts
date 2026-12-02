import { defineScreen, type Frame } from "../../contract";
import { sticker, type Color, type Kit } from "../../compare";

// Two sides push against a band. Both numbers count up together, and the bigger one pushes the band away.
// The band stands where the two numbers say: each side gets its share of the screen, within limits.
const TIMING = { intro: 4300, loop: 7000 } as const;
const AT = { sides: 80, band: 420, plates: 760, count: 1050, countMs: 1900, verdict: 380 } as const;
const END = AT.count + AT.countMs;
const TILT = -7, K = Math.tan((TILT * Math.PI) / 180), BAND = 146, MIN = 0.35, LEFT = 76, RIGHT = 1004, TOP = 192, BOTTOM = 1706, SPACE = BAND / 2 + 56, UNIT = 26;
/** How big everything is. The second row is for a half with little room. */
const SIZES = [
  { name: 74, small: 56, gap: 34, verdict: 56, pad: 64, above: 66, win: [256, 236, 216, 196], tie: [170], lose: [138] },
  { name: 64, small: 52, gap: 24, verdict: 48, pad: 48, above: 54, win: [216, 196, 176, 160, 144, 128], tie: [150, 130, 112], lose: [126, 114, 102] },
] as const;

export default defineScreen({
  id: "versus",
  shape: "comparison",
  about: "Two sides push against a band. Both numbers count up together, and the bigger one pushes the band away and wins. Tap a side and it pushes back.",
  goodFor: ["time", "distance", "money", "count", "messages"],
  timing: TIMING,

  prepare(data, kit) {
    const l = data.leftValue.value, r = data.rightValue.value, winner = l === r ? -1 : l > r ? 0 : 1, host = winner < 0 ? 1 : winner;
    const title = kit.fit(data.title, { font: "display", size: 72, min: 34, maxW: 736 });
    const long = data.leftValue.text.length >= data.rightValue.text.length ? data.leftValue.text : data.rightValue.text;
    const counter = kit.fitNumber(long, { font: "display", size: 176, min: 60, maxW: 840 });
    const y = middle(l, r) * kit.H, slant = (x: number) => K * (x - 540);
    const side = (i: number) => {
      const num = i ? data.rightValue : data.leftValue, text = i ? data.rightLabel : data.leftLabel, wins = i === winner, start = TOP + (wins ? 60 : 0);
      const unit = kit.fit(data.unit, { font: "label", size: 44, min: 28, maxW: 340 });
      // A comma hangs under the line, so what comes next then stands lower.
      const tail = /[.,٬٫]\p{Nd}{3}(?!\p{Nd})/u.test(num.text) ? 0.15 : 0;
      const make = (z: (typeof SIZES)[number], size: number) => {
        const name = kit.fit(text, { font: "display", size: wins ? z.name : z.small, min: 32, maxW: Math.min(640, RIGHT - LEFT - 64 - UNIT - unit.w) }), plateH = name.size * 1.62, head = name.w + 64 + UNIT + unit.w, value = kit.fit(num.text, { font: "display", size, min: 50, maxW: 890 });
        const verdict = i === host ? kit.fit(data.verdict, { font: "body", size: z.verdict, min: 38, maxW: 740, maxLines: 3, maxH: 176 }) : null;
        // From top to bottom: name and unit, number, and what it means. Once while counting and once at the end.
        const stack = (number: { size: number; h: number }, more: number) => {
          const top = plateH + z.gap, h = top + number.h + (more ? z.above + tail * number.size + more : 0), from = -h / 2;
          return { h, plate: from + plateH / 2, value: from + top + number.h / 2, verdict: h / 2 - more / 2 };
        };
        const last = stack(value, verdict ? verdict.h + z.pad : 0);
        // The band is slanted, so how close this block can come depends on how wide its parts are.
        const edge = i ? Math.max(slant(RIGHT - head), slant(RIGHT - value.w) - plateH - z.gap) + SPACE + (wins ? 40 : 0) : Math.min(slant(LEFT + (verdict ? verdict.w + 84 : value.w)), slant(LEFT + value.w) + last.h / 2 - last.value - value.h / 2) - SPACE;
        return { name, plateH, value, verdict, pad: z.pad, last, first: stack(counter, 0), edge, fits: last.h <= (i ? BOTTOM - y - edge : y + edge - start) };
      };
      const all = SIZES.flatMap((z) => (wins ? z.win : winner < 0 ? z.tie : z.lose).map((size) => make(z, size)));
      return { i, num, label: text, unit, wins, start, ...(all.find((m) => m.fits) ?? all[all.length - 1]) };
    };
    return { title, counter, sides: [side(0), side(1)], l, r, winner };
  },

  draw(kit, s, f) {
    // How far the count is. The smaller number stops first and the other one goes on.
    const e = kit.easeOut(kit.progress(f.t, AT.count, AT.countMs)), top = Math.max(s.l, s.r, 0), part = (v: number) => (v > 0 ? Math.min(1, (top * e) / v) : e), won = kit.snap(f.t, END);
    const push = [0, 1].map((i) => kit.bounce(f.since("side" + i), 900, 3) * 70), fight = kit.progress(f.t, AT.count, 400);
    const y = middle(s.l * part(s.l), s.r * part(s.r)) * kit.H + push[0] - push[1] + fight * 7 * Math.sin(f.turn(3)) + 16 * kit.bounce(f.t - END, 600, 3);
    const at = (x: number) => y + K * (x - 540);

    // The two sides slide in and meet.
    const come = kit.easeOut(kit.progress(f.t, AT.sides, 380));
    const shapes = [[{ x: -200, y: -300 }, { x: 1280, y: -300 }, { x: 1280, y: at(1280) }, { x: -200, y: at(-200) }], [{ x: -200, y: at(-200) }, { x: 1280, y: at(1280) }, { x: 1280, y: 2300 }, { x: -200, y: 2300 }]];
    kit.ground("ink");
    for (const i of [0, 1]) kit.at({ y: (i ? 1 : -1) * 1300 * (1 - come) }, () => kit.clipPath({ points: shapes[i], closed: true }, () => chevrons(kit, i ? "tangerine" : "cobalt", i ? -1 : 1, f.phase * (i === s.winner ? 3 : 2), shapes[i])));

    // The band with the title. Stars fly off along its edges.
    const b = kit.snap(f.t, AT.band);
    if (b > 0) kit.at({ x: 540, y, rotate: TILT }, () => {
      const h = BAND * b;
      kit.rect(-900, -h / 2 - 30, 1800, h + 60, "ink");
      kit.rect(-900, -h / 2 - 18, 1800, 18, "bubblegum"); kit.rect(-900, h / 2, 1800, 18, "bubblegum");
      kit.rect(-900, -h / 2 - 6, 1800, h + 12, "ink");
      kit.rect(-900, -h / 2 + 4, 1800, Math.max(0, h - 8), "cream");
      const q = kit.snap(f.t, AT.band + 180);
      if (q > 0) kit.at({ scale: q }, () => {
        kit.text(s.title, { x: 0, y: 0, color: "ink" });
        for (const d of [-1, 1]) kit.at({ x: d * (s.title.w / 2 + 62), rotate: 8 + 7 * Math.sin(f.turn(4) + d), scale: 1.05 }, () => bolt(kit));
      });
    });
    if (f.t > AT.band + 100) for (let k = 0; k < 14; k++) {
      const up = k % 2 ? 1 : -1, u = (Math.floor(k / 2) / 7 + f.phase + (k % 2) / 14) % 1, x = 540 - up * (u * 1300 - 650), hop = Math.abs(Math.sin(u * Math.PI * 7 + up));
      kit.at({ x, y: at(x) + up * (BAND / 2 + 42 + 34 * hop), rotate: u * 720 }, () => { kit.star(0, 0, 25, "ink", 4, 0.42); kit.star(0, 0, 15, k % 4 < 2 ? "cream" : "bubblegum", 4, 0.44); });
    }

    for (const q of s.sides) {
      const right = q.i === 1, cy = (y + q.edge + (right ? BOTTOM : q.start)) / 2, x = right ? RIGHT : LEFT, dir = right ? -1 : 1;
      const p = kit.snap(f.t, AT.plates + q.i * 120), jump = kit.bounce(f.since("side" + q.i), 700, 3) + (q.wins ? kit.bounce(f.t - END, 800, 3) : 0), off = (k: "plate" | "value" | "verdict") => kit.lerp(q.first[k], q.last[k], won);
      if (p <= 0) continue;
      // The plate with the name, and the unit next to it.
      const w = q.name.w + 64, mid = right ? RIGHT - q.unit.w - UNIT - w / 2 : LEFT + w / 2;
      kit.at({ x: mid - dir * 900 * (1 - p), y: cy + off("plate") - 10 * jump, rotate: -3 }, () => {
        kit.panel({ x: -w / 2, y: -q.plateH / 2, w, h: q.plateH, fill: q.wins && f.t >= END ? "bubblegum" : "cream", shadows: ["ink"] });
        kit.text(q.name, { x: 0, y: 0, color: "ink" });
        kit.text(q.unit, { x: w / 2 + UNIT, y: 0, align: "left", color: right ? "ink" : "cream" });
        const c = q.wins ? kit.snap(f.t, END + 160, 520) : 0;
        if (c > 0) sticker(kit, "crown", { x: 38 - w / 2, y: -q.plateH / 2 - 46 - 300 * (1 - c), size: 138, rotate: -9 - 4 * Math.sin(f.turn(2)), alpha: c * 2 });
      });
      if (f.t >= AT.count - 150) {
        const vy = cy + off("value");
        if (f.t < END) kit.number(q.num.at(part(q.num.value)), s.counter, { x, y: vy, align: right ? "right" : "left", color: "cream", outline: true });
        else if (q.wins) kit.at({ x: x + dir * (q.value.w / 2), y: vy, scale: (1.5 - 0.5 * won) * (1 + 0.012 * Math.sin(f.turn(4))), rotate: -2 * won }, () => kit.text(q.value, { x: -q.value.size * 0.07, y: -q.value.size * 0.04, color: "cream", echo: right ? "tangerine" : "cobalt" }));
        else kit.at({ x, y: vy, scale: kit.lerp(s.counter.size / q.value.size, 1, won) }, () => kit.text(q.value, { x: 0, y: 0, align: right ? "right" : "left", color: "cream", outline: true }));
      }
      if (q.verdict) {
        const text = q.verdict, v = kit.snap(f.t, END + AT.verdict), vw = text.w + 84, vh = text.h + q.pad;
        if (v > 0) kit.at({ x: x + dir * (vw / 2), y: cy + q.last.verdict, scale: v, rotate: 1.2 * Math.sin(f.turn(1)) }, () => {
          kit.panel({ x: -vw / 2, y: -vh / 2, w: vw, h: vh, fill: "cream", shadows: right ? ["cobalt", "ink"] : ["tangerine", "ink"] });
          const tail = -dir * Math.max(0, vw / 2 - 120);
          kit.path({ points: [{ x: tail - 32, y: -vh / 2 + 4 }, { x: tail - dir * 30, y: -vh / 2 - 50 }, { x: tail + 32, y: -vh / 2 + 4 }] }, { fill: "cream", stroke: "ink", width: 8 });
          kit.rect(tail - 28, -vh / 2 + 1, 56, 10, "cream");
          kit.text(text, { x: 0, y: 0, color: "ink" });
        });
      }
    }
    if (s.winner >= 0) kit.confetti(kit.progress(f.t, END, 1300), { x: s.winner ? 760 : 320, y: s.winner ? at(760) + 120 : at(320) - 60, seed: 3, count: 60, power: 1100 });
    for (const i of [0, 1]) kit.confetti(kit.progress(f.since("side" + i), 0, 1100), { x: i ? 800 : 280, y: at(i ? 800 : 280), seed: 20 + i, count: 24, power: 700 });
  },

  hits: (kit, s) => {
    const y = middle(s.l, s.r) * kit.H;
    return [{ id: "side0", x: 0, y: 150, w: kit.W, h: y - 260, label: s.sides[0].label }, { id: "side1", x: 0, y: y + 110, w: kit.W, h: kit.H - y - 230, label: s.sides[1].label }];
  },
  sounds: [
    { at: AT.sides, play: "whoosh" }, { at: AT.band, play: "slam" }, { at: AT.plates, play: "pop" }, { at: AT.plates + 120, play: "pop" }, { at: AT.count, play: "spin", ms: AT.countMs },
    { at: END, play: "slam" }, { at: END + 130, play: "ding" }, { at: END + AT.verdict, play: "pop" }, { onTap: "side0", play: "pop" }, { onTap: "side1", play: "pop" },
  ],
  describe: (d) => `${d.title}: ${d.leftLabel} ${d.leftValue.text} ${d.unit}, ${d.rightLabel} ${d.rightValue.text} ${d.unit}. ${d.verdict}`,
});

/** Where the band stands, from 0 (top) to 1 (bottom): the share of the left number. */
function middle(l: number, r: number): number {
  const a = Math.max(0, l), b = Math.max(0, r);
  return a + b > 0 ? Math.min(1 - MIN, Math.max(MIN, a / (a + b))) : 0.5;
}

/** Arrows that push towards the band. `shift` counts in arrows. */
function chevrons(kit: Kit, color: Color, dir: number, shift: number, area: readonly { x: number; y: number }[]) {
  kit.path({ points: area, closed: true }, { fill: color });
  const step = 190, deep = 150 * dir, thick = 84, off = (((shift * dir) % 1) + 1) % 1;
  for (let k = -2; k < 13; k++) {
    const y = (k + off) * step;
    kit.path({ points: [{ x: -60, y }, { x: 540, y: y + deep }, { x: 1140, y }, { x: 1140, y: y + thick }, { x: 540, y: y + deep + thick }, { x: -60, y: y + thick }], closed: true }, { fill: color, shade: true });
  }
}

function bolt(kit: Kit) {
  const points = [{ x: 8, y: -52 }, { x: -30, y: 8 }, { x: -4, y: 8 }, { x: -12, y: 52 }, { x: 30, y: -12 }, { x: 4, y: -12 }, { x: 24, y: -52 }];
  kit.path({ points, closed: true }, { fill: "tangerine", stroke: "ink", width: 8 });
}
