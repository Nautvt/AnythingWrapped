// Finds what a number can be compared with.
// The number is turned into a base unit, which puts it in a bracket (things.ts). Things from that bracket,
// the two smaller ones and the next bigger one get a score. The best few are returned, best first.
import { brackets, CHARS_PER_WORD, METERS_PER_STEP, perEuro, WORDS_PER_PAGE, type Bracket, type Lead, type Metric, type Thing } from "./things";
import { en } from "./words/en";
import { nl } from "./words/nl";
import type { Words } from "./words/words";

export type { Bracket, Lead, Metric, Thing } from "./things";

/** What a number can be measured in: the metric it belongs to and how much one of it is in the base unit. */
export const measures = {
  seconds: ["time", 1], minutes: ["time", 60], hours: ["time", 3600], days: ["time", 86400],
  meters: ["distance", 1], kilometers: ["distance", 1000], miles: ["distance", 1609.344], feet: ["distance", 0.3048], steps: ["distance", METERS_PER_STEP],
  "meters high": ["distance", 1], "feet high": ["distance", 0.3048], // only compared with things that are high
  euros: ["money", 1], dollars: ["money", 1], pounds: ["money", 1],
  words: ["text", 1], characters: ["text", 1 / CHARS_PER_WORD], pages: ["text", WORDS_PER_PAGE],
  messages: ["count", 1], things: ["count", 1],
} as const satisfies Record<string, readonly [Metric, number]>;
export type Measure = keyof typeof measures;
const CURRENCY: Partial<Record<Measure, string>> = { euros: "EUR", dollars: "USD", pounds: "GBP" };

export interface Question {
  value: number;
  measure: Measure;
  locale: string;
  /** What the value counts, in the viewer's words. */
  unit?: string;
  lead?: string;
  own?: string;
  ownSize?: number;
}
export interface Answer {
  readonly id: string;
  readonly icon: string;
  /** How many of it, exact. */
  readonly ratio: number;
  /** What kind of comparison it is: as high as, as far as, and so on. */
  readonly how: Lead;
  /** Starts the sentence: "That is as much as". */
  readonly lead: string;
  /** "10", "1.3×" or "13%". Empty when it is exactly one. */
  readonly big: string;
  /** "Bibles", "the Bible" or "of the Bible". */
  readonly name: string;
  /** Just the thing itself: "the Bible". For labels. */
  readonly one: string;
  /** Where the size comes from: "The Bible: about 783,137 words". */
  readonly fine: string;
  /** How big one is, written out. */
  readonly sizeText: string;
  readonly size: number;
}

const WORDS: Readonly<Record<string, Words>> = { en, nl };
export const languages = Object.keys(WORDS);
export const wordsFor = (locale: string): Words => WORDS[locale.split("-")[0].toLowerCase()] ?? en;
export const metricOf = (m: Measure): Metric => measures[m][0];

/** The bracket a number belongs in. */
export function bracketOf(metric: Metric, base: number): { index: number; bracket: Bracket } {
  const list = brackets[metric];
  let index = 0;
  while (index + 1 < list.length && base >= list[index + 1].from) index++;
  return { index, bracket: list[index] };
}

// ---------- numbers in words ----------
const num = (v: number, locale: string, digits = 0) => new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(v);
const big = (v: number, locale: string, digits = 1) => Math.abs(v) >= 1e6 ? new Intl.NumberFormat(locale, { notation: "compact", compactDisplay: "long", maximumFractionDigits: digits }).format(v) : num(v, locale, Math.abs(v) < 100 ? 1 : 0);
/** Nearest whole number, if it is close enough to say so: within 1.5%, or 2.5% from ten up. */
const whole = (r: number) => { const n = Math.round(r); return n >= 1 && Math.abs(n / r - 1) <= (r < 10 ? 0.015 : 0.025) ? n : null; };

/** "10", "3.4", "1.04" or "13%". */
export function ratioText(r: number, locale: string): string {
  if (r >= 1e6) return big(r, locale);
  if (r >= 100) return num(r, locale);
  if (r >= 1) return whole(r) !== null ? num(whole(r)!, locale) : num(r, locale, r < 1.1 ? 2 : 1);
  const p = r * 100;
  return new Intl.NumberFormat(locale, { style: "percent", ...(p >= 10 ? { maximumFractionDigits: 0 } : p >= 1 ? { maximumFractionDigits: 1 } : { maximumSignificantDigits: 2 }) }).format(r);
}

function sizeText(metric: Metric, size: number, measure: Measure, lead: Lead | undefined, w: Words, locale: string, noun: string): string {
  const u = w.units;
  if (metric === "distance") {
    if (measure === "miles" || measure === "feet" || measure === "feet high") {
      const ft = size / 0.3048, mi = size / 1609.344;
      return lead === "high" || lead === "deep" || mi < 0.5 ? `${big(ft, locale)} ${u.ft}` : `${mi < 100 ? num(mi, locale, 1) : big(mi, locale)} ${u.mi}`;
    }
    if (size < 1) return `${num(size * 100, locale, 1)} ${u.cm}`;
    if (size < 1000 || lead === "high" || lead === "deep") return `${num(size, locale, size < 100 ? 1 : 0)} ${u.m}`;
    return `${size < 1e5 ? num(size / 1000, locale, 1) : big(size / 1000, locale)} ${u.km}`;
  }
  if (metric === "time") {
    if (size < 60) return `${num(size, locale, 2)} ${u.s}`;
    if (size < 3600) { const m = Math.floor(size / 60), s = Math.round(size - m * 60); return `${num(m, locale)} ${u.min}${s ? ` ${s} s` : ""}`; }
    if (size < 172800) { const h = Math.floor(size / 3600), m = Math.round((size - h * 3600) / 60); return `${num(h, locale)} ${h === 1 ? u.h1 : u.h}${m ? ` ${m} ${u.min}` : ""}`; }
    if (size < 730 * 86400) return `${num(size / 86400, locale, size < 864e4 ? 1 : 0)} ${u.d}`;
    const y = size / (365.25 * 86400);
    return `${y < 100 ? num(y, locale, 1) : big(y, locale)} ${u.y}`;
  }
  if (metric === "money") {
    const currency = CURRENCY[measure] ?? "EUR";
    return new Intl.NumberFormat(locale, { style: "currency", currency, ...(size >= 1e6 ? { notation: "compact", compactDisplay: "long", minimumFractionDigits: 0, maximumFractionDigits: 2 } : { minimumFractionDigits: size < 1000 && size % 1 ? 2 : 0, maximumFractionDigits: size < 1000 ? 2 : 0 }) } as Intl.NumberFormatOptions).format(size);
  }
  if (metric === "text") return `${big(Math.round(size), locale)} ${u.words}`;
  return `${big(size, locale)} ${noun}`.trim();
}

// ---------- choosing ----------
/** Countries the viewer feels at home in, from the language and the money. */
function homes(locale: string, currency?: string): Set<string> {
  const [lang, ...rest] = locale.toLowerCase().split("-"), region = rest.find((p) => /^[a-z]{2}$/.test(p)), out = new Set<string>();
  if (region) out.add(region); else if (lang === "nl") out.add("nl");
  if (currency === "USD" && !region) out.add("us");
  if (currency === "GBP" && !region) out.add("gb");
  return out;
}
/** Price in this currency, and whether it had to be converted. */
function sizeOf(thing: Thing, currency: string | undefined): { size: number; from: string | null } {
  if (typeof thing.size === "number") return { size: thing.size, from: null };
  const p: Record<string, number | undefined> = { ...thing.size }, want = currency ?? "EUR", own = p[want];
  if (own !== undefined) return { size: own, from: null };
  const from = Object.keys(p)[0], v = (p[from] ?? 1) / (perEuro[from] ?? 1) * (perEuro[want] ?? 1);
  return { size: Number(v.toPrecision(3)), from };
}
/** The same number and thing always give the same small push, so that equal scores don't always win. */
function nudge(id: string, value: number): number {
  let h = 2166136261;
  for (const c of `${id}:${value}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return ((h >>> 0) % 1000) / 1000 - 0.5;
}
function score(r: number, thing: Thing, home: Set<string>, value: number, plural: boolean): number {
  let s: number;
  if (whole(r) === 1) s = 1.15;
  else if (r >= 1) s = r < 1.9 ? 0.74 + 0.26 * ((r - 1) / 0.9) : r <= 12 ? 1 : 1 - Math.log(r / 12) / Math.log(40);
  else s = 0.6 + (0.5 * Math.log(r)) / Math.log(20);
  if (r > 1.9 && r < 30 && whole(r) !== null) s += 0.08;
  s += (thing.fame - 2) * 0.11;
  if (plural && r > 1) s += 0.07; // "10 Bibles" reads better than "10× everything Shakespeare wrote"
  if (thing.best && home.has(thing.best)) s += 0.18;
  if (thing.only) s += 0.2;
  if (thing.lead === "fill") s -= 0.08; // plays or messages don't really fill a palace
  return s + nudge(thing.id, value) * 0.16;
}

/** What this number can be compared with, best first, at most four. Empty for zero. */
export function compare(q: Question): Answer[] {
  const { value, measure, locale } = q, amount = Math.abs(value) * measures[measure][1], metric = metricOf(measure), w = wordsFor(locale);
  if (!(amount > 0) || !Number.isFinite(amount)) return [];
  const currency = CURRENCY[measure], high = measure.endsWith(" high"), out: Answer[] = [];
  const note = measure === "pages" ? w.notes.page : measure === "characters" ? w.notes.chars : measure === "steps" ? w.notes.step : "";

  if (q.own && q.ownSize && q.ownSize > 0) { // the story brings its own thing, in any language
    const r = Math.abs(value) / q.ownSize, one = whole(r) === 1;
    const how: Lead = high ? "high" : metric === "distance" ? "far" : metric === "time" ? "time" : metric === "count" ? "many" : "much", lead = q.lead ?? w.lead[how];
    const size = currency ? sizeText("money", q.ownSize, measure, undefined, w, locale, "") : `${num(q.ownSize, locale, q.ownSize < 100 ? 2 : 0)} ${q.unit ?? ""}`.trim();
    out.push({ id: "own", icon: "star", ratio: r, how, lead, big: one ? "" : `${r < 1 ? new Intl.NumberFormat(locale, { maximumSignificantDigits: 2 }).format(r) : ratioText(r, locale)}×`, name: q.own, one: q.own, fine: `${capital(q.own, locale)}: ${size}`, sizeText: size, size: q.ownSize * measures[measure][1] });
    return out;
  }

  const { index } = bracketOf(metric, amount), list = brackets[metric], home = homes(locale, currency);
  const fits = (x: Thing) => (!x.only || home.has(x.only)) && (!high || x.lead === "high"), near = list.slice(Math.max(0, index - 2), index + 2).flatMap((b) => b.things).filter(fits);
  const pool = near.length >= 3 ? near : list.flatMap((b) => b.things).filter(fits);
  const ranked = pool.map((thing) => { const s = sizeOf(thing, currency); return { thing, ...s, r: amount / s.size }; })
    .map((x) => ({ ...x, s: score(x.r, x.thing, home, value, !!w.things[x.thing.id]?.[1]) })).sort((a, b) => b.s - a.s);
  const chosen: typeof ranked = [];
  for (const x of ranked) if (chosen.length < 4 && !chosen.some((c) => c.thing.icon === x.thing.icon)) chosen.push(x);
  for (const x of ranked) if (chosen.length < 3 && !chosen.includes(x)) chosen.push(x);
  const sane = chosen.filter((x, i) => i === 0 || (x.r >= 0.02 && x.r < 5000));
  return (sane.length >= 3 ? sane : chosen.slice(0, 3)).map(({ thing, size, from, r }) => {
    const [one, many, noun] = w.things[thing.id] ?? en.things[thing.id], exact = whole(r) === 1, part = r < 1 && !exact;
    const text = sizeText(metric, size, measure, thing.lead, w, locale, noun ?? ""), extra = [note, from ? w.notes.rate.replace("{from}", from) : ""].filter(Boolean).join(", ");
    return {
      id: thing.id, icon: thing.icon, ratio: r, how: thing.lead, size, sizeText: text, one,
      lead: q.lead ?? (part ? w.lead.is : w.lead[thing.lead]),
      big: exact ? "" : part ? ratioText(r, locale) : ratioText(r, locale) + (many ? "" : "×"),
      name: exact ? one : part ? `${w.of} ${one}` : many ?? one,
      fine: `${capital(one, locale)}: ${thing.about || from ? w.about + " " : ""}${text}${extra ? `, ${extra}` : ""}`,
    };
  });
}

/** The sentence for screen readers. */
export const sentence = (a: Answer) => `${a.lead} ${a.big} ${a.name}`.replace(/\s+/g, " ").trim();
function capital(s: string, locale: string) { const [first = "", ...rest] = Array.from(s); return first.toLocaleUpperCase(locale) + rest.join(""); }
