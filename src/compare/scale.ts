// What all scale screens share: the number on top, the sentence, the punchline, and tapping for another comparison.
// A screen only adds its own ground and its own picture in between.
import type { Cue, Frame, Hit } from "../contract";
import type { Kit, Layout } from "../kit/kit";
import type { DataOf } from "../shapes";
import type { Color } from "../theme/echo-pop";
import { compare, sentence, wordsFor, type Answer } from "./engine";

export type ScaleData = DataOf<"scale">;
export interface Option {
  readonly a: Answer;
  readonly lead: Layout;
  readonly big: Layout | null;
  readonly name: Layout;
  readonly fine: Layout;
  readonly bigY: number; readonly nameY: number; readonly fineY: number;
}
export interface Area { readonly x: number; readonly y: number; readonly w: number; readonly h: number; readonly cx: number; readonly cy: number; readonly bottom: number }
export interface Scale {
  readonly data: ScaleData;
  readonly ground: Color;
  readonly intro: Layout; readonly value: Layout; readonly unit: Layout;
  readonly introY: number; readonly valueY: number; readonly unitY: number; readonly leadY: number;
  readonly options: readonly Option[];
  /** Where the picture goes. */
  readonly area: Area;
  readonly others: string;
}

export const TIMING = { intro: 4700, loop: 7000 } as const;
const AT = { intro: 100, count: 200, countMs: 1150, unit: 1300, lead: 1750, pics: 2000, punch: 3500, fine: 4000 } as const;
/** How long the picture may take to build up. */
export const BUILD = AT.punch - AT.pics - 150;

/** The full sentence per story screen, for screen readers. It needs the language, which only prepare knows. */
const said = new WeakMap<object, string>();

export function prepareScale(data: ScaleData, kit: Kit, ground: Color): Scale {
  const answers = compare({ value: data.value.value, measure: data.measure, locale: kit.locale, unit: data.unit, lead: data.lead, own: data.own, ownSize: data.ownSize?.value });
  said.set(data, `${plain(data)}${answers.length ? ` ${sentence(answers[0])}. ${answers[0].fine}.` : ""}`);
  const intro = kit.fit(data.intro, { font: "label", size: 42, min: 30, maxW: 900, maxLines: 2, maxH: 106 });
  const value = kit.fitNumber(data.value.text, { font: "display", size: 196, min: 38, maxW: 900 });
  const unit = kit.fit(data.unit, { font: "display", size: 66, min: 34, maxW: 700 });
  // Nothing to compare with: the number stands in the middle by itself.
  const introY = (answers.length ? 196 : 640) + intro.h / 2, valueY = introY + intro.h / 2 + 18 + value.h / 2;
  const unitH = unit.size * 1.5, unitY = valueY + value.h / 2 + 12 + unitH / 2;

  const fitted = answers.map((a) => ({
    a,
    lead: kit.fit(a.lead, { font: "label", size: 40, min: 28, maxW: 860, maxLines: 1 }),
    big: a.big ? kit.fit(a.big, { font: "display", size: 178, min: 64, maxW: 860 }) : null,
    name: kit.fit(a.name, { font: "display", size: a.big ? 82 : 118, min: 40, maxW: 910, maxLines: a.big ? 2 : 3, maxH: a.big ? 168 : 300 }),
    fine: kit.fit(a.fine, { font: "body", size: 33, min: 28, maxW: 880, maxLines: 2 }),
  }));
  const leadH = Math.max(0, ...fitted.map((o) => o.lead.h)), leadY = unitY + unitH / 2 + 40 + leadH / 2;
  const height = (o: (typeof fitted)[number]) => (o.big ? o.big.h + 16 : 0) + o.name.h + 30 + o.fine.h;
  const punch = Math.max(0, ...fitted.map(height)), bottom = 1722;
  const options = fitted.map((o): Option => {
    // Shorter punchlines sit a little higher, so the block stays together.
    const base = bottom - (punch - height(o)) / 2, fineY = base - o.fine.h / 2, nameY = fineY - o.fine.h / 2 - 30 - o.name.h / 2, bigY = nameY - o.name.h / 2 - 16 - (o.big?.h ?? 0) / 2;
    return { ...o, bigY, nameY, fineY };
  });
  const y = leadY + leadH / 2 + 34, end = bottom - punch - 34;
  const area = { x: 80, y, w: 920, h: end - y, cx: 540, cy: (y + end) / 2, bottom: end };
  return { data, ground, intro, value, unit, introY, valueY, unitY, leadY, options, area, others: wordsFor(kit.locale).others };
}

/** Which comparison shows now, and how long ago each part of it started. */
export interface Now { readonly o: Option | null; readonly i: number; readonly lead: number; readonly pics: number; readonly punch: number; readonly fine: number; readonly poke: number }
export function now(s: Scale, f: Frame): Now {
  const taps = f.taps.filter((x) => x.id === "again" && x.t <= f.t), since = f.since("again"), i = s.options.length ? taps.length % s.options.length : 0;
  const o = s.options[i] ?? null;
  if (!taps.length) return { o, i, lead: f.t - AT.lead, pics: f.t - AT.pics, punch: f.t - AT.punch, fine: f.t - AT.fine, poke: Infinity };
  return { o, i, lead: since + 400, pics: since, punch: since - 700, fine: since - 900, poke: since };
}

/** When copy `i` of `n` starts to come in, in ms after the picture starts. */
export const turn = (i: number, n: number, total = BUILD) => (n < 2 ? 0 : (i / (n - 1)) * Math.min(total - 450, n * 170));

/** How many pictures stand for this ratio. The last one is drawn for a part. Rounds the same way as the text. */
export function copies(ratio: number, max: number): { n: number; last: number } {
  if (!(ratio > 0)) return { n: 0, last: 0 };
  if (ratio > max) return { n: max, last: 1 };
  const near = Math.round(ratio), shown = ratio < 1.1 ? Math.round(ratio * 100) / 100 : Math.round(ratio * 10) / 10;
  if (near >= 1 && (shown === near || Math.abs(near / ratio - 1) <= (ratio < 10 ? 0.015 : 0.025))) return { n: near, last: 1 };
  const n = Math.floor(ratio);
  return { n: n + 1, last: Math.max(0.02, ratio - n) };
}
/** Is this picture about one copy, or a part of one? */
export const single = (ratio: number) => ratio < 1.015;

export function drawTop(kit: Kit, s: Scale, f: Frame) {
  const light: Color = s.ground === "ink" || s.ground === "cobalt" ? "cream" : "ink";
  const p = kit.snap(f.t, AT.intro);
  kit.at({ x: 540, y: s.introY - 60 * (1 - p), alpha: p * 2 }, () => kit.text(s.intro, { x: 0, y: 0, color: light }));
  const c = kit.easeOut(kit.progress(f.t, AT.count, AT.countMs)), q = kit.snap(f.t, AT.count), land = kit.bounce(f.t - AT.unit, 500, 2);
  kit.at({ x: 540, y: s.valueY, scale: (0.7 + 0.3 * q) * (1 - 0.03 * land), alpha: q * 3 }, () => kit.number(s.data.value.at(c), s.value, { x: 0, y: 0, color: "cream", outline: true }));
  const u = kit.snap(f.t, AT.unit), w = s.unit.w + 76, h = s.unit.size * 1.5, dark: Color = s.ground === "bubblegum" ? "tangerine" : "bubblegum";
  if (f.t >= AT.unit) kit.at({ x: 540, y: s.unitY, rotate: -3 - 9 * (1 - u), scale: 2.4 - 1.4 * u, alpha: u * 2 }, () => {
    kit.panel({ x: -w / 2, y: -h / 2, w, h, fill: dark, shadows: ["ink"] });
    kit.text(s.unit, { x: 0, y: 0, color: "ink" });
  });
}

export function drawLead(kit: Kit, s: Scale, now: Now) {
  if (!now.o) return;
  const p = kit.snap(now.lead, 0), light: Color = s.ground === "ink" || s.ground === "cobalt" ? "cream" : "ink";
  kit.at({ x: 540 - 500 * (1 - p), y: s.leadY, alpha: p * 2 }, () => kit.text(now.o!.lead, { x: 0, y: 0, color: light }));
}

/** The punchline: the only echo on the screen. */
export function drawPunch(kit: Kit, s: Scale, f: Frame, now: Now) {
  const o = now.o;
  if (!o || now.punch < 0) return;
  const light: Color = s.ground === "ink" || s.ground === "cobalt" ? "cream" : "ink";
  const p = kit.snap(now.punch, 0), beat = 1 + 0.012 * Math.sin(f.turn(4));
  if (o.big) {
    kit.at({ x: 540, y: o.bigY, scale: (2.2 - 1.2 * p) * beat, rotate: -2 * p, alpha: p * 2 }, () => kit.text(o.big!, { x: -o.big!.size * 0.06, y: 0, color: "cream", echo: s.ground }));
    const q = kit.snap(now.punch, 130);
    kit.at({ x: 540, y: o.nameY + 50 * (1 - q), alpha: q * 2 }, () => kit.text(o.name, s.ground === "bubblegum" ? { x: 0, y: 0, color: "ink" } : { x: 0, y: 0, color: "cream", outline: true }));
  } else kit.at({ x: 540, y: o.nameY, scale: (2.2 - 1.2 * p) * beat, rotate: -2 * p, alpha: p * 2 }, () => kit.text(o.name, { x: -o.name.size * 0.06, y: 0, color: "cream", echo: s.ground }));
  const r = kit.snap(now.fine, 0);
  kit.at({ x: 540, y: o.fineY + 40 * (1 - r), alpha: r * 2 }, () => kit.text(o.fine, { x: 0, y: 0, color: light }));
}

export function scaleHits(s: Scale): Hit[] {
  return s.options.length ? [{ id: "again", x: 130, y: s.area.y, w: 820, h: Math.max(200, 1650 - s.area.y), label: s.others }] : [];
}
/** One tick per copy, then the slam. `n`: how many ticks. */
export function scaleSounds(s: Scale, n: number): Cue[] {
  const ticks = Math.min(n, 10);
  return [
    { at: AT.count, play: "spin", ms: AT.countMs }, { at: AT.unit, play: "slam", gain: 0.7 },
    ...(s.options.length ? [
      { at: AT.lead, play: "whoosh" } as Cue,
      ...Array.from({ length: ticks }, (_, i): Cue => ({ at: AT.pics + 60 + turn(i, ticks), play: "pop", gain: 0.6 })),
      { at: AT.punch, play: "slam" } as Cue, { at: AT.punch + 120, play: "ding", gain: 0.6 } as Cue,
      { onTap: "again", play: "pop" } as Cue,
    ] : []),
  ];
}
const plain = (d: ScaleData) => `${d.intro}: ${d.value.text} ${d.unit}.`;
export const describeScale = (d: ScaleData): string => said.get(d) ?? plain(d);
