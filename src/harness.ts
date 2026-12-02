// Used only by the checks and the gallery, never shipped.
import { makeFrame, STAGE, type Tap } from "./contract";
import { Kit } from "./kit/kit";
import { makeNum } from "./kit/format";
import { prepareEntry } from "./player/show";
import { screens } from "./screens/_registry";
import { shapes, type Field, type ShapeName } from "./shapes";
import { checkStory, resolveData, resolvePlain } from "./story";
import { theme } from "./theme/echo-pop";

async function ready() {
  const list = JSON.parse(document.getElementById("aw-fonts")!.textContent!) as any[];
  for (const f of list) { const face = new FontFace(f.family, Uint8Array.from(atob(f.data), (c) => c.charCodeAt(0)).buffer, { weight: f.weights }); await face.load(); document.fonts.add(face); }
}
const WIDE = "Wonderful September memories with many more magnificent moments for everyone who was there".split(" ");
function words(max: number) { let s = ""; for (let i = 0; ; i = (i + 1) % WIDE.length) { const n = s ? s + " " + WIDE[i] : WIDE[i]; if (n.length > max) break; s = n; } return s || "WWWWWWWWWWWW".slice(0, max); }
const oneWord = (max: number) => "Wintersportmeisterschaftswochenenden".slice(0, max);

/** Plain test data for a shape. */
function caseData(shape: ShapeName, kind: string, own: Readonly<Record<string, unknown>> = {}): any {
  const sample: any = { ...shapes[shape].sample, ...own };
  if (kind === "normal") return sample;
  const value = (f: Field, s: any, key: string): any => {
    const small = kind === "shortest";
    switch (f.kind) {
      case "text": case "name":
        if (small) return f.optional ? undefined : "A";
        if (kind === "one-word") return oneWord(f.max);
        if (kind === "accents") return Array.from("Ünïcødé ĄŽŞ 🎉 naïve Łódź").slice(0, f.max).join("");
        return words(f.max);
      case "number": {
        if (f.optional && small) return undefined;
        if (f.about.includes("from 0 to 1")) return s;
        // Long numbers keep their euro sign or other format.
        const shown = (n: number) => (typeof s === "object" && s ? { value: n, format: s.format } : n);
        if (f.about.startsWith("Position")) return typeof s === "number" ? s : 0;
        return shown(small ? 0 : kind === "longest" ? 123456789 : kind === "one-word" ? -12.5 : 1234567);
      }
      case "numbers": { const n = small ? f.min : Math.min(f.max, Array.isArray(s) && (shape === "clock" || shape === "calendar") ? s.length : f.max); if (shape === "clock") return Array.from({ length: 24 }, (_, i) => (small ? 0 : i * 1000)); return Array.from({ length: n }, (_, i) => (small ? 0 : (i * 7919) % 1000)); }
      case "names": { const n = small ? f.min : f.max; return Array.from({ length: n }, () => (small ? "A" : "W".repeat(f.each))); }
      case "choice": return s ?? f.options[0];
      case "list": { const n = small ? f.min : f.max; return Array.from({ length: n }, (_, i) => Object.fromEntries(Object.entries(f.of).map(([k, g]) => [k, value(g, Array.isArray(s) ? s[Math.min(i, s.length - 1)]?.[k] : undefined, k)]))); }
    }
  };
  return Object.fromEntries(Object.entries(shapes[shape].fields).map(([k, f]) => [k, value(f as Field, sample[k], k)]));
}

const cache = new Map<string, any>();
const canvas = document.createElement("canvas"); canvas.width = STAGE.W; canvas.height = STAGE.H;
const ctx = canvas.getContext("2d", { alpha: false, willReadFrequently: true })!;
function entry(id: string, kind: string, locale = "en") {
  const key = [id, kind, locale].join("|");
  if (!cache.has(key)) {
    const def = screens.find((s) => s.id === id)!, kit = new Kit(ctx, locale);
    cache.set(key, { ...prepareEntry(def, resolvePlain(def.shape, caseData(def.shape, kind, def.sample), locale), kit), kit });
  }
  return cache.get(key);
}
function draw(id: string, kind: string, t: number, taps: Tap[] = [], hide = false, trace = false) {
  const e = entry(id, kind);
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.fillStyle = "#000"; ctx.fillRect(0, 0, STAGE.W, STAGE.H);
  e.kit.hideText = hide; e.kit.trace = trace ? [] : null;
  ctx.save(); e.def.draw(e.kit, e.scene, makeFrame(t, e.def.timing, taps)); ctx.restore();
  return e.kit.trace;
}
function hash() { const d = new Uint32Array(ctx.getImageData(0, 0, STAGE.W, STAGE.H).data.buffer); let h = 2166136261; for (let i = 0; i < d.length; i += 3) h = Math.imul(h ^ d[i], 16777619); return h >>> 0; }
function pixels() { return new Uint8ClampedArray(ctx.getImageData(0, 0, STAGE.W, STAGE.H).data); }
function diff(a: Uint8ClampedArray, b: Uint8ClampedArray) { let n = 0; for (let i = 0; i < a.length; i += 16) if (Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]) > 40) n++; return n / (a.length / 16); }
const lum = (r: number, g: number, b: number) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };

function check(id: string) {
  const def = screens.find((s) => s.id === id)!, out: { what: string; detail: string }[] = [], bad = (what: string, detail: string) => out.push({ what, detail });
  const { intro, loop } = def.timing, end = intro + loop;
  for (const k of Object.keys(def.sample ?? {})) if (!(k in shapes[def.shape as ShapeName].fields)) bad("sample", `the shape ${def.shape} has no field "${k}"`);
  if (!(intro >= 300 && intro <= 6000)) bad("timing", "intro should be 300 to 6000 ms");
  if (!(loop >= 2000 && loop <= 12000)) bad("timing", "loop should be 2000 to 12000 ms");
  const random = Math.random; Math.random = () => { throw new Error("Math.random is not allowed, use kit.rng"); };
  const now = Date.now, perf = performance.now;
  Date.now = () => { throw new Error("Date.now is not allowed, use f.t"); };
  try {
    for (const kind of ["normal", "longest", "one-word", "shortest", "accents"]) {
      try {
        const tr = draw(id, kind, intro + 10, [], false, true)!;
        const settled = pixels();
        for (const x of tr) {
          if (x.alpha < 0.05) continue;
          if (x.cut && kind !== "one-word") bad("text does not fit", `${kind}: "${x.text}"`);
          if (x.box.x0 < 30 || x.box.x1 > STAGE.W - 30 || x.box.y0 < 130 || x.box.y1 > STAGE.H - 130) bad("text outside the safe area", `${kind}: "${x.text}" at ${Math.round(x.box.x0)},${Math.round(x.box.y0)} to ${Math.round(x.box.x1)},${Math.round(x.box.y1)}`);
          if (x.size < 26) bad("text too small", `${kind}: "${x.text}" is ${Math.round(x.size)}, the minimum is 26`);
        }
        if (kind === "normal" || kind === "longest") {
          const list = tr.filter((x: any) => !x.echo && x.alpha > 0.9);
          draw(id, kind, intro + 10, [], true);
          const bg = pixels();
          for (const x of list) {
            const hex = theme.palette[x.color as keyof typeof theme.palette], fg = lum(parseInt(hex.slice(1, 3), 16), parseInt(hex.slice(3, 5), 16), parseInt(hex.slice(5, 7), 16));
            const need = x.size >= 64 ? 3 : 4.5; let low = 0, n = 0;
            for (let y = Math.max(0, Math.floor(x.box.y0)); y < Math.min(STAGE.H, x.box.y1); y += 5) for (let px = Math.max(0, Math.floor(x.box.x0)); px < Math.min(STAGE.W, x.box.x1); px += 5) {
              const k = (y * STAGE.W + px) * 4, l = lum(bg[k], bg[k + 1], bg[k + 2]); n++;
              if ((Math.max(l, fg) + 0.05) / (Math.min(l, fg) + 0.05) < need) low++;
            }
            if (n && low / n > 0.25) bad("hard to read", `${kind}: "${x.text}" in ${x.color}`);
          }
          void settled;
        }
        const hits = def.hits?.(entry(id, kind).kit, entry(id, kind).scene, makeFrame(intro, def.timing, [])) ?? [];
        for (const h of hits) if (h.w < 110 || h.h < 110) bad("tap area too small", `${h.id} is ${Math.round(h.w)} x ${Math.round(h.h)}, the minimum is 110`);
        const words = def.describe(entry(id, kind).data);
        if (typeof words !== "string" || !words.trim() || /undefined|\[object/.test(words)) bad("describe", `${kind}: "${words}"`);
        for (const t of [0, intro / 3, intro * 0.8, intro + loop / 2]) draw(id, kind, t, hits.map((h, i) => ({ id: h.id, t: intro * 0.3 + i * 40 })));
      } catch (e) { bad("crash", `${kind}: ${(e as Error).message}`); }
    }
    try {
      const times = [0, 200, intro * 0.5, intro, intro + loop * 0.3, end - 20], first = times.map((t) => { draw(id, "normal", t); return hash(); });
      for (const order of [[5, 2, 0, 4, 1, 3], [3, 3, 1, 5, 0, 2, 4]]) for (const k of order) { draw(id, "normal", times[k]); if (hash() !== first[k]) bad("hidden memory", `the picture at ${Math.round(times[k])} ms is not always the same`); }
      draw(id, "normal", intro); const a = pixels(); draw(id, "normal", end); const b = pixels(), jump = diff(a, b);
      if (jump > 0.004) bad("loop jumps", `${(jump * 100).toFixed(1)}% of the picture differs between the start and end of the loop`);
      let moved = 0; for (let k = 1; k <= 6; k++) { draw(id, "normal", intro + (loop * k) / 7); moved = Math.max(moved, diff(a, pixels())); }
      if (moved < 0.004) bad("too still", "almost nothing moves during the loop");
      const t0 = perf.call(performance); let n = 0;
      for (let k = 0; k < 24; k++) { draw(id, "normal", (end * k) / 24); ctx.getImageData(0, 0, 1, 1); n++; }
      const ms = (perf.call(performance) - t0) / n;
      (out as any).ms = ms;
      if (ms > 60) bad("slow", `${ms.toFixed(0)} ms per frame, the limit is 60 without a graphics chip`);
    } catch (e) { bad("crash", (e as Error).message); }
  } finally { Math.random = random; Date.now = now; }
  return { id, shape: def.shape, problems: out.map((x) => ({ ...x })), ms: Math.round(((out as any).ms ?? 0) * 10) / 10 };
}

(window as any).AW = {
  ready, check, screens: screens.map((s) => ({ id: s.id, shape: s.shape, timing: s.timing })),
  png(id: string, kind: string, t: number, w = 360, taps: Tap[] = []) { draw(id, kind, t, taps); const c = document.createElement("canvas"); c.width = w; c.height = Math.round((w * 16) / 9); const x = c.getContext("2d")!; x.imageSmoothingQuality = "high"; x.drawImage(canvas, 0, 0, c.width, c.height); return c.toDataURL("image/png"); },
  checkStory: (s: unknown, opts: any) => checkStory(s, screens, opts), num: (v: number, f: string, l: string) => makeNum(v, f, l).text,
  /** A value the way a screen with this unit gets it. */
  money(v: number, format: string | undefined, locale: string, unit: string) { const story: any = { version: 1, title: "x", locale, period: { from: "2026-01-01", to: "2026-12-31" }, facts: [{ id: "v", value: v, format }], screens: [] }; return resolveData("number", { intro: "x", value: { fact: "v" }, unit }, story).value.text; },
};
