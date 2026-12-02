// Reads story.json: checks it and turns it into data for the screens.
// finalise.py does the same checks in Python. tools/test.mjs makes sure both agree.
import { shapes, type Field, type ShapeName } from "./shapes";
import { knows, parseAt } from "./geo";
import { formatDate, formatNumber, makeNum, saysMoney } from "./kit/format";

export type FactValue = number | string | number[] | string[];
export interface Fact { id: string; value: FactValue; format?: string; how?: string; source?: string }
export interface Story {
  version: 1;
  title: string;
  locale?: string;
  period: { from: string; to: string };
  tone?: "playful" | "warm" | "neutral";
  music?: string;
  facts: Fact[];
  screens: { screen: string; data: Record<string, unknown> }[];
}
export interface Issue { level: "error" | "warning"; code: string; path: string; message: string }
export interface ScreenInfo { id: string; shape: ShapeName }

const isObj = (v: unknown): v is Record<string, any> => typeof v === "object" && v !== null && !Array.isArray(v);
const PLACE = /\{([A-Za-z][\w-]*)(?:\.(\d+))?\}/g;
const FORMAT = /^(auto|integer|decimal|percent|times|date|month|currency:[A-Z]{3})$/;
const isDay = (d: string) => { const t = new Date(d + "T00:00:00Z"); return /^\d{4}-\d{2}-\d{2}$/.test(d) && !Number.isNaN(+t) && t.toISOString().slice(0, 10) === d; };
const dateOk = (v: unknown, format: string) => (Array.isArray(v) ? v : [v]).every((d) => typeof d === "string" && isDay(format === "month" ? d + "-01" : d));

/** Years that may be written as plain digits: the period and the year after it. */
function allowedNumbers(story: Story): Set<string> {
  const out = new Set<string>();
  const a = Number(String(story.period?.from).slice(0, 4)), b = Number(String(story.period?.to).slice(0, 4));
  for (let y = a; y <= b + 1 && y - a < 200; y++) { out.add(String(y)); out.add(String(y).slice(2)); }
  return out;
}

export function checkStory(input: unknown, screens: readonly ScreenInfo[], opts: { strict?: boolean; music?: readonly string[]; slack?: number } = {}): Issue[] {
  const issues: Issue[] = [];
  const err = (code: string, path: string, message: string) => issues.push({ level: "error", code, path, message });
  const warn = (code: string, path: string, message: string) => issues.push({ level: "warning", code, path, message });
  if (!isObj(input)) { err("story-not-object", "", "The story must be a JSON object."); return issues; }
  const story = input as unknown as Story;
  if (story.version !== 1) err("wrong-version", "version", "version must be 1.");
  if (typeof story.title !== "string" || !story.title.trim()) err("missing-field", "title", "The story needs a title.");
  const okDate = (d: unknown) => typeof d === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d);
  if (!isObj(story.period) || !okDate(story.period.from) || !okDate(story.period.to)) err("bad-period", "period", "period needs from and to, written like 2026-01-31.");
  else if (story.period.from > story.period.to) err("bad-period", "period", "period.from is after period.to.");
  const badPeriod = issues.some((i) => i.code === "bad-period");
  if (story.tone !== undefined && !["playful", "warm", "neutral"].includes(story.tone)) err("wrong-type", "tone", "tone must be playful, warm or neutral.");
  if (story.music !== undefined && opts.music && !opts.music.includes(story.music)) err("unknown-music", "music", `There is no music called "${story.music}". Available: ${opts.music.join(", ") || "none yet, leave music out"}.`);

  const facts = new Map<string, Fact>();
  if (!Array.isArray(story.facts)) err("missing-field", "facts", "The story needs a list of facts.");
  else story.facts.forEach((f, i) => {
    const p = `facts[${i}]`;
    if (!isObj(f) || typeof f.id !== "string" || !/^[A-Za-z][\w-]*$/.test(f.id)) { err("bad-fact", p, "A fact needs an id that starts with a letter."); return; }
    if (facts.has(f.id)) err("bad-fact", p, `The fact id "${f.id}" is used twice.`);
    const v = f.value;
    const okNum = (n: unknown) => typeof n === "number" && Number.isFinite(n);
    const list = Array.isArray(v) && v.length > 0 && (v.every(okNum) || (v as unknown[]).every((s) => typeof s === "string"));
    if (!(okNum(v) || typeof v === "string" || list)) err("bad-fact", p, `The fact "${f.id}" needs a value: a number, a text, or a list of one of those.`);
    if (f.format !== undefined && !(typeof f.format === "string" && FORMAT.test(f.format))) err("bad-fact", p, `The fact "${f.id}" has an unknown format.`);
    else if ((f.format === "date" || f.format === "month") && !dateOk(v, f.format)) err("bad-fact", p, `The fact "${f.id}" must be written like ${f.format === "date" ? "2026-01-31" : "2026-01"}.`);
    if (opts.strict && (typeof f.how !== "string" || !f.how.trim() || typeof f.source !== "string" || !f.source.trim())) err("fact-incomplete", p, `The fact "${f.id}" must say how it was calculated (how) and from which data (source).`);
    facts.set(f.id, f as Fact);
  });

  const years = allowedNumbers(story);
  const locale = safeLocale(story.locale);
  const getFact = (id: string, i: number | undefined, path: string): number | string | undefined => {
    const f = facts.get(id);
    if (!f) { err("unknown-fact", path, `There is no fact called "${id}".`); return undefined; }
    if (Array.isArray(f.value)) {
      if (i === undefined) { err("fact-needs-index", path, `The fact "${id}" is a list, so say which one: {${id}.0} in text or "i": 0.`); return undefined; }
      if (i >= f.value.length) { err("unknown-fact", path, `The fact "${id}" has no item ${i}.`); return undefined; }
      return f.value[i];
    }
    if (i !== undefined) { err("unknown-fact", path, `The fact "${id}" is not a list.`); return undefined; }
    return f.value;
  };

  const words = (v: unknown, max: number, isName: boolean, path: string, counts: readonly string[] = []) => {
    if (typeof v !== "string") { err("wrong-type", path, "This must be text."); return; }
    if (!v.trim()) { err("missing-field", path, "This text is empty."); return; }
    if (!isName && !badPeriod) {
      const rest = v.replace(PLACE, " ");
      for (const m of rest.match(/\p{Nd}+(?:[.,]\p{Nd}+)*/gu) ?? [])
        if (!years.has(m) && !counts.includes(m)) err("bare-number", path, `"${m}" is typed by hand. Make it a fact and write {factId} here.`);
    }
    for (const m of v.matchAll(PLACE)) getFact(m[1], m[2] === undefined ? undefined : Number(m[2]), path);
    const full = fillText(v, facts, locale);
    if (Array.from(full).length > max * (opts.slack ?? 1)) err("too-long", path, `"${full}" has ${Array.from(full).length} characters, the limit is ${max}.`);
  };

  const field = (f: Field, v: unknown, path: string, counts: readonly string[] = []): void => {
    if (v === undefined || v === null) { if (!f.optional) err("missing-field", path, `Missing: ${f.about}.`); return; }
    switch (f.kind) {
      case "text": return words(v, f.max, false, path, counts);
      case "name": return words(v, f.max, true, path);
      case "choice": if (!f.options.includes(v as string)) err("wrong-type", path, `Choose one of: ${f.options.join(", ")}.`); return;
      case "number": {
        if (typeof v === "number") { err("number-not-fact", path, `Write { "fact": "id" } instead of ${v}, so the number can be traced.`); return; }
        if (!isObj(v) || typeof v.fact !== "string") { err("wrong-type", path, 'This must be { "fact": "id" }.'); return; }
        if (v.i !== undefined && !(Number.isInteger(v.i) && v.i >= 0)) { err("wrong-type", path, "i must be a whole number from 0."); return; }
        const n = getFact(v.fact, v.i, path);
        if (n !== undefined && typeof n !== "number") err("wrong-type", path, `The fact "${v.fact}" is not a number.`);
        return;
      }
      case "numbers": {
        if (!isObj(v) || typeof v.fact !== "string") { err("wrong-type", path, 'This must be { "fact": "id" }, where the fact is a list of numbers.'); return; }
        const fact = facts.get(v.fact);
        if (!fact) { err("unknown-fact", path, `There is no fact called "${v.fact}".`); return; }
        if (!Array.isArray(fact.value) || typeof fact.value[0] !== "number") { err("wrong-type", path, `The fact "${v.fact}" must be a list of numbers.`); return; }
        if (fact.value.length < f.min) err("too-few", path, `This needs at least ${f.min} values.`);
        if (fact.value.length > f.max) err("too-many", path, `This takes at most ${f.max} values.`);
        return;
      }
      case "names":
      case "list": {
        if (!Array.isArray(v)) { err("wrong-type", path, "This must be a list."); return; }
        if (v.length < f.min) err("too-few", path, `This needs at least ${f.min} items.`);
        if (v.length > f.max) err("too-many", path, `This takes at most ${f.max} items.`);
        v.forEach((item, i) => f.kind === "names" ? words(item, f.each, true, `${path}[${i}]`) : fields(f.of, item, `${path}[${i}]`));
      }
    }
  };
  const fields = (defs: Record<string, Field>, data: unknown, path: string) => {
    if (!isObj(data)) { err("wrong-type", path, "This must be an object."); return; }
    for (const k of Object.keys(data)) if (!Object.prototype.hasOwnProperty.call(defs, k)) err("unknown-field", `${path}.${k}`, `There is no field called "${k}". Available: ${Object.keys(defs).join(", ")}.`);
    // TOP 5 above five items is no loose number.
    const counts = Object.entries(defs).filter(([k, f]) => f.kind === "list" && Array.isArray(data[k])).map(([k]) => String((data[k] as unknown[]).length));
    for (const [k, f] of Object.entries(defs)) field(f, data[k], `${path}.${k}`, counts);
  };

  if (!Array.isArray(story.screens) || !story.screens.length) err("missing-field", "screens", "The story needs screens.");
  else {
    const byId = new Map(screens.map((s) => [s.id, s]));
    const used = new Map<string, number>();
    story.screens.forEach((s, i) => {
      const p = `screens[${i}]`;
      const info = isObj(s) ? byId.get(s.screen) : undefined;
      if (!info) { err("unknown-screen", p, `There is no screen called "${isObj(s) ? s.screen : s}".`); return; }
      used.set(info.id, (used.get(info.id) ?? 0) + 1);
      fields(shapes[info.shape].fields, s.data, `${p}.data`);
      shapeRules(info.shape, s.data, facts, locale, `${p}.data`, err);
      if (i === 0 && info.shape !== "cover") err("cover-first", p, "The first screen must be a cover.");
      if (i > 0 && info.shape === "cover") err("cover-first", p, "Only the first screen can be a cover.");
      if (info.shape === "finale" && i < story.screens.length - 1) err("finale-last", p, "A finale must be the last screen.");
    });
    if (screens.some((s) => s.shape === "finale")) {
      const last = byId.get(story.screens[story.screens.length - 1]?.screen);
      if (last && last.shape !== "finale") warn("finale-last", "screens", "End with a finale, so people have something to share.");
    }
    for (const [id, n] of used) if (n > (byId.get(id)!.shape === "scale" ? 2 : 1)) warn("same-screen-twice", "screens", `The screen "${id}" is used ${n} times. Pick another screen if you can.`);
    if (story.screens.length > 3 && story.tone !== "neutral" && ![...used.keys()].some((id) => byId.get(id)!.shape === "scale")) warn("no-comparison", "screens", "There is no comparison. Show the total on a scale screen, such as scale-time or scale-money.");
    if (story.screens.length > 14) warn("long-story", "screens", "More than 14 screens is a lot. People stop watching.");
  }
  return issues;
}

/** Rules that need more than one field. */
function shapeRules(shape: ShapeName, data: any, facts: Map<string, Fact>, locale: string, path: string, err: (c: string, p: string, m: string) => void) {
  if (!isObj(data)) return;
  const num = (v: any): number | undefined => {
    const x = isObj(v) && typeof v.fact === "string" ? facts.get(v.fact)?.value : undefined;
    const n = Array.isArray(x) ? x[v.i] : x;
    return typeof n === "number" ? n : undefined;
  };
  const len = (v: any) => { const x = isObj(v) ? facts.get(v.fact)?.value : undefined; return Array.isArray(x) ? x.length : undefined; };
  if (shape === "series" && Array.isArray(data.labels) && len(data.values) !== undefined && data.labels.length !== len(data.values))
    err("same-length", `${path}.labels`, "labels and values must have the same length.");
  if (shape === "clock" && len(data.values) !== undefined && len(data.values) !== (data.per === "weekday" ? 7 : 24))
    err("same-length", `${path}.values`, "Use 24 values for hour or 7 for weekday.");
  if (shape === "ranking" && Array.isArray(data.items)) {
    const v: (number | undefined)[] = data.items.map((i: any) => num(i?.value));
    for (let i = 1; i < v.length; i++) if (v[i] !== undefined && v[i - 1] !== undefined && v[i]! > v[i - 1]!) { err("wrong-order", `${path}.items`, "Put the biggest first."); break; }
  }
  if (shape === "share" && Array.isArray(data.parts)) {
    const v: (number | undefined)[] = data.parts.map((i: any) => num(i?.value));
    if (v.every((x) => x !== undefined) && Math.abs(v.reduce<number>((a, b) => a + (b ?? 0), 0) - 1) > 0.02) err("not-whole", `${path}.parts`, "The parts must add up to 1. Add an Other part if needed.");
  }
  const given = (v: any) => v !== undefined && v !== null;
  if (shape === "scale") {
    if (given(data.own) !== given(data.ownSize)) err("goes-together", `${path}.own`, "own and ownSize go together. Give both or none.");
    const size = num(data.ownSize);
    if (size !== undefined && !(size > 0)) err("not-above-zero", `${path}.ownSize`, "ownSize must be above 0.");
  }
  if (shape === "map") {
    const line = isObj(data.outline) ? facts.get(data.outline.fact)?.value : undefined, outline = Array.isArray(line) && line.every((n) => typeof n === "number") ? (line as number[]) : undefined;
    if (outline && (outline.length % 2 || outline.some((n, i) => Math.abs(n) > (i % 2 ? 180 : 90)))) err("bad-outline", `${path}.outline`, "The outline must be latitude, longitude, latitude, longitude. Latitude goes from -90 to 90, longitude from -180 to 180.");
    if (Array.isArray(data.places)) {
      if (data.show === "route" && data.places.length === 1 && !given(data.outline)) err("too-few", `${path}.places`, "A route needs at least two places, or an outline.");
      data.places.forEach((q: any, i: number) => {
        if (!isObj(q)) return;
        const here = `${path}.places[${i}]`, known = (v: unknown) => typeof v === "string" && knows(fillText(v, facts, locale));
        if (typeof q.at === "string") { if (!parseAt(fillText(q.at, facts, locale))) err("bad-spot", `${here}.at`, "Write at as latitude, longitude, like 52.09,5.12."); }
        else if (!known(q.place) && !known(q.label) && !given(data.outline) && typeof q.label === "string") err("unknown-place", here, `The map does not know "${fillText(typeof q.place === "string" ? q.place : q.label, facts, locale)}". Write place in English, or give the spot with at, like 52.09,5.12.`);
      });
    }
  }
  if (shape === "quiz" && Array.isArray(data.options)) {
    const a = num(data.answer);
    if (a !== undefined && !(Number.isInteger(a) && a >= 0 && a < data.options.length)) err("bad-answer", `${path}.answer`, "answer must be the position of one of the options, counting from 0.");
  }
}

export function safeLocale(l: unknown): string {
  try { return Intl.getCanonicalLocales(typeof l === "string" ? l : "en")[0] ?? "en"; } catch { return "en"; }
}

function fillText(s: string, facts: Map<string, Fact>, locale: string): string {
  return s.replace(PLACE, (whole, id, i) => {
    const f = facts.get(id);
    if (!f) return whole;
    const v = Array.isArray(f.value) ? f.value[Number(i ?? 0)] : f.value;
    if (typeof v === "string" && (f.format === "date" || f.format === "month") && dateOk(v, f.format)) return formatDate(v, f.format, locale);
    return typeof v === "number" ? formatNumber(v, f.format, locale) : String(v ?? whole);
  });
}

/** Turns one screen's raw data into what the screen receives. Call it only on a checked story. */
export function resolveData(shape: ShapeName, raw: any, story: Story): any {
  const locale = safeLocale(story.locale), facts = new Map(story.facts.map((f) => [f.id, f]));
  const unit = typeof raw?.unit === "string" ? fillText(raw.unit, facts, locale) : "";
  const how = (x: Fact) => (x.format?.startsWith("currency:") && saysMoney(unit, x.format.slice(9), locale) ? "bare:" + x.format.slice(9) : x.format);
  const walk = (f: Field, v: any): any => {
    if (v === undefined || v === null) return undefined;
    switch (f.kind) {
      case "text": case "name": return fillText(v, facts, locale);
      case "choice": return v;
      case "number": { const x = facts.get(v.fact)!; return makeNum(Array.isArray(x.value) ? (x.value[v.i] as number) : (x.value as number), how(x), locale); }
      case "numbers": { const x = facts.get(v.fact)!; return (x.value as number[]).map((n) => makeNum(n, how(x), locale)); }
      case "names": return v.map((n: string) => fillText(n, facts, locale));
      case "list": return v.map((item: any) => walkAll(f.of, item));
    }
  };
  const walkAll = (defs: Record<string, Field>, d: any) => Object.fromEntries(Object.entries(defs).map(([k, f]) => [k, walk(f, d[k])]));
  return walkAll(shapes[shape].fields, raw);
}

/** The same for plain samples, where numbers are just numbers. Used by the gallery and the checks. */
export function resolvePlain(shape: ShapeName, plain: any, locale: string): any {
  const walk = (f: Field, v: any): any => {
    if (v === undefined || v === null) return undefined;
    // A sample may also say the format: { value: 1284, format: "currency:EUR" }.
    if (f.kind === "number" && isObj(v)) return makeNum(v.value, v.format, locale);
    if (f.kind === "number") return makeNum(v, f.about.includes("from 0 to 1") ? "percent" : undefined, locale);
    if (f.kind === "numbers") return v.map((n: number) => makeNum(n, undefined, locale));
    if (f.kind === "list") return v.map((item: any) => walkAll(f.of, item));
    return v;
  };
  const walkAll = (defs: Record<string, Field>, d: any) => Object.fromEntries(Object.entries(defs).map(([k, f]) => [k, walk(f, d[k])]));
  return walkAll(shapes[shape].fields, plain);
}
