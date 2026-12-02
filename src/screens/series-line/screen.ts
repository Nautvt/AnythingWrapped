import { defineScreen, type Frame } from "../../contract";

// A thick line with an echo that sways. A star runs along it and the peak has a burst.
const TIMING = { intro: 3600, loop: 7000 } as const;
const AT = { line: 450, lineMs: 1500, word: 2000, tag: 2300, text: 2700 } as const;
const X0 = 108, WIDTH = 864, STEP = 15;

export default defineScreen({
  id: "series-line",
  shape: "series",
  about: "A value over time as one thick line with a swaying echo. The peak gets a burst. Tap the line: it vibrates like a string and shows that number.",
  goodFor: ["time", "distance", "money", "count", "messages"],
  timing: TIMING,

  prepare(data, kit) {
    const n = Math.min(data.labels.length, data.values.length), values = data.values.slice(0, n).map((v) => v.value);
    const intro = kit.fit(data.intro, { font: "label", size: 42, min: 30, maxW: 900, maxLines: 2, maxH: 106 });
    const word = kit.fit(data.highlight, { font: "display", size: 180, min: 60, maxW: 860 });
    const text = data.line ? kit.fit(data.line, { font: "body", size: 44, min: 32, maxW: 860, maxLines: 3 }) : null;
    const introY = 196 + intro.h / 2, wordY = introY + intro.h / 2 + 26 + word.h / 2, top = wordY + word.h / 2 + 236, bottom = (text ? 1706 - text.h - 60 : 1700) - 80;
    const high = Math.max(0, ...values), low = Math.min(0, ...values), span = high - low || 1, k = (bottom - top) / span, zero = bottom + low * k;
    const points = values.map((v, i) => ({ x: n < 2 ? X0 + WIDTH / 2 : X0 + (WIDTH * i) / (n - 1), y: zero - v * k })), peak = Math.max(0, values.indexOf(Math.max(...values))), along = part(points), gap = WIDTH / Math.max(1, n - 1);
    const tags = data.values.slice(0, n).map((v) => kit.fit(`${v.text} ${data.unit}`, { font: "display", size: 44, min: 28, maxW: 560 }));
    const step = Math.max(1, Math.ceil((Math.max(...data.labels.slice(0, n).map((l) => kit.fit(l, { font: "label", size: 30, min: 30, maxW: 400 }).w), 1) + 12) / gap));
    const labels = data.labels.slice(0, n).map((l) => kit.fit(l, { font: "label", size: Math.min(34, Math.max(26, gap * 0.5)), min: 26, maxW: 200 }));
    return { intro, introY, word, wordY, text, textY: 1706 - (text?.h ?? 0) / 2, n, points, along, gap, zero, top, bottom, peak, tags, labels, step, zones: zonesOf(values), names: data.labels.slice(0, n) };
  },

  draw(kit, s, f) {
    kit.pattern("ink", "halftone", f.phase);
    const p = kit.snap(f.t, 80);
    kit.at({ x: 540, y: s.introY - 60 * (1 - p), alpha: p * 2 }, () => kit.text(s.intro, { x: 0, y: 0, color: "cream" }));
    const q = kit.snap(f.t, AT.word);
    if (q > 0) kit.at({ x: 540, y: s.wordY, scale: (2.2 - 1.2 * q) * (1 + 0.012 * Math.sin(f.turn(4))), rotate: -2 * q, alpha: q * 2 }, () => kit.text(s.word, { x: -s.word.size * 0.06, y: 0, color: "cream", echo: "ink" }));

    const pick = picked(s.zones, f), since = pick === null ? Infinity : sinceLast(f), show = pick ?? s.peak, drawn = kit.progress(f.t, AT.line, AT.lineMs);
    // A tap plucks the line where it was tapped.
    const pluck = kit.bounce(since, 1100, 7) * 46, at = s.points[show]?.x ?? 540;
    const bent = (x: number, y: number) => ({ x, y: y + pluck * Math.exp(-(((x - at) / 260) ** 2)) * (x > X0 + 2 && x < X0 + WIDTH - 2 ? 1 : 0.2) });
    const pts = s.points.map((b) => bent(b.x, b.y)), line = [{ points: pts }];

    kit.rect(X0 - 24, s.zero - 4, (WIDTH + 48) * kit.easeOut(kit.progress(f.t, 250, 700)), 8, "cobalt");
    // Thin poles from the line to the ground, where the names are.
    s.points.forEach((b, i) => {
      const on = i === show && f.t > AT.tag, named = on || ((i - s.peak) % s.step === 0 && !(s.step > 1 && i !== show && Math.abs(i - show) < s.step * 0.8));
      const come = drawn >= 1 ? 1 : kit.clamp((drawn - s.along[i]) * 14);
      if (named && come > 0) kit.rect(b.x - 3, s.zero, 6, (pts[i].y - s.zero) * Math.min(1, come), "cobalt");
      if (named && come > 0) { const l = s.labels[i]; kit.at({ x: kit.clamp(b.x, 60 + l.w / 2, 1020 - l.w / 2), y: s.bottom + 58, scale: Math.min(1, come) }, () => { if (on) kit.rect(-l.w / 2 - 14, -l.size * 0.78, l.w + 28, l.size * 1.56, "bubblegum"); kit.text(l, { x: 0, y: 0, color: on ? "ink" : "cream" }); }); }
    });

    if (drawn > 0 && s.n > 1) {
      const a = (45 + 16 * Math.sin(f.turn(1))) * (Math.PI / 180);
      (["cobalt", "tangerine", "bubblegum"] as const).forEach((c, i) => { const d = STEP * (3 - i); kit.at({ x: Math.cos(a) * d, y: Math.sin(a) * d }, () => kit.path(line, { stroke: c, width: 20, part: drawn })); });
      kit.path(line, { stroke: "ink", width: 32, part: drawn });
      kit.path(line, { stroke: "cream", width: 20, part: drawn });
    }
    if (s.n <= 16) pts.forEach((b, i) => { const come = drawn >= 1 ? 1 : kit.clamp((drawn - s.along[i]) * 25); if (come > 0 && (i !== s.peak || f.t < AT.tag)) { kit.circle(b.x, b.y, 22 * come, "ink"); kit.circle(b.x, b.y, 13 * come, i === pick ? "tangerine" : "cream"); } });
    if (drawn < 1 || f.t > AT.word) runner(kit, pts, drawn < 1 ? drawn : f.phase, f, drawn < 1 ? 1 : kit.clamp(Math.min(f.phase, 1 - f.phase) * 16) * kit.progress(f.t, AT.word, 300));

    const b = pts[s.peak], burst = kit.snap(f.t, AT.tag);
    if (b && burst > 0) kit.at({ x: b.x, y: b.y, scale: burst * (1 + 0.08 * Math.sin(f.turn(4))), rotate: f.phase * 120 }, () => { kit.star(0, 0, 66, "ink", 9, 0.66); kit.star(0, 0, 50, "tangerine", 9, 0.64); kit.circle(0, 0, 14, "cream"); });
    const t = pick === null ? burst : kit.snap(since, 0), m = pts[show], tag = s.tags[show];
    if (m && tag && t > 0) {
      const w = tag.w + 56, h = tag.size * 1.7, lift = (show === s.peak ? 78 : 48) + 6 * Math.abs(Math.sin(f.turn(2))), x = kit.clamp(m.x, 48 + w / 2, 1018 - w / 2);
      kit.at({ x: m.x, y: m.y - lift, scale: t }, () => {
        kit.path([{ points: [{ x: -24, y: -44 }, { x: 24, y: -44 }, { x: 0, y: 0 }], closed: true }], { fill: "bubblegum" });
        kit.at({ x: x - m.x, y: -34 - h / 2 }, () => { kit.panel({ x: -w / 2, y: -h / 2, w, h, fill: "bubblegum", shadows: ["tangerine"] }); kit.text(tag, { x: 0, y: 0, color: "ink" }); });
      });
    }
    if (s.text) { const l = kit.snap(f.t, AT.text); kit.at({ x: 540, y: s.textY + 50 * (1 - l), alpha: l * 2 }, () => kit.text(s.text!, { x: 0, y: 0, color: "cream" })); }
  },

  hits: (_kit, s) => s.zones.map((z, i) => ({ id: "z" + i, x: z.x, y: s.top - 150, w: z.w, h: s.bottom - s.top + 230, label: s.names[z.order[0]] ?? "" })),
  sounds: (s) => [
    { at: AT.line, play: "riser" }, { at: AT.word, play: "slam" }, { at: AT.tag, play: "ding" },
    ...s.zones.map((_, i) => ({ onTap: "z" + i, play: "pop" as const })),
  ],
  describe: (d) => `${d.intro}: ${d.highlight}. ${d.line ?? ""} ${d.labels.map((l, i) => `${l} ${d.values[i]?.text ?? ""}`).join(", ")} (${d.unit})`.replace(/\s+/g, " "),
});

import type { Kit } from "../../geo";
/** How far along the line every point is, 0 to 1. */
function part(pts: readonly { x: number; y: number }[]): number[] {
  const out = [0];
  for (let i = 1; i < pts.length; i++) out.push(out[i - 1] + Math.hypot(pts[i].x - pts[i - 1].x, pts[i].y - pts[i - 1].y));
  const total = out[out.length - 1] || 1;
  return out.map((v) => v / total);
}
/** The star that runs along the line. */
function runner(kit: Kit, pts: readonly { x: number; y: number }[], p: number, f: Frame, size: number) {
  if (pts.length < 2 || size <= 0) return;
  const at = part(pts);
  let i = 1;
  while (i < pts.length - 1 && at[i] < p) i++;
  const a = pts[i - 1], b = pts[i], k = kit.clamp((p - at[i - 1]) / (at[i] - at[i - 1] || 1));
  kit.at({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, scale: size, rotate: f.phase * 720 }, () => { kit.star(0, 0, 50, "ink", 6, 0.54); kit.star(0, 0, 33, "bubblegum", 6, 0.5); });
}

/** Tap zones wide enough for a finger. A zone with more points starts with its highest. */
interface Zone { x: number; w: number; order: number[] }
function zonesOf(values: readonly number[]): Zone[] {
  const n = values.length, count = Math.min(n, 8), x = 64, w = 952;
  return Array.from({ length: count }, (_, z) => ({ x: x + (z * w) / count, w: w / count, order: values.map((_, i) => i).filter((i) => Math.min(count - 1, Math.floor(((X0 - x + (n < 2 ? 0.5 : i / (n - 1)) * WIDTH) / w) * count)) === z).sort((a, b) => values[b] - values[a]) })).filter((z) => z.order.length);
}
const taps = (f: Frame) => f.taps.filter((x) => /^z\d$/.test(x.id) && x.t <= f.t);
function picked(zones: readonly Zone[], f: Frame): number | null {
  const all = taps(f), last = all[all.length - 1], z = last && zones[Number(last.id.slice(1))];
  return z ? z.order[(all.filter((x) => x.id === last.id).length - 1) % z.order.length] : null;
}
const sinceLast = (f: Frame) => { const all = taps(f); return all.length ? f.t - all[all.length - 1].t : Infinity; };
