import { defineScreen, type Frame } from "../../contract";

// Bars that snap up one by one and keep bouncing like an equaliser. The peak stands out.
const TIMING = { intro: 3600, loop: 6000 } as const;
const AT = { bars: 450, peak: 1750, word: 1900, tag: 2250, line: 2700 } as const;
const X0 = 84, WIDTH = 912;

export default defineScreen({
  id: "series-bars",
  shape: "series",
  about: "A value over time as bars that snap up one by one. The peak stands out. Tap a bar to see its number.",
  goodFor: ["time", "distance", "money", "count", "messages"],
  timing: TIMING,

  prepare(data, kit) {
    const n = Math.min(data.labels.length, data.values.length), values = data.values.slice(0, n).map((v) => v.value);
    const intro = kit.fit(data.intro, { font: "label", size: 42, min: 30, maxW: 900, maxLines: 2, maxH: 106 });
    const word = kit.fit(data.highlight, { font: "display", size: 180, min: 60, maxW: 860 });
    const line = data.line ? kit.fit(data.line, { font: "body", size: 44, min: 32, maxW: 860, maxLines: 3 }) : null;
    const introY = 196 + intro.h / 2, wordY = introY + intro.h / 2 + 26 + word.h / 2, top = wordY + word.h / 2 + 168, bottom = (line ? 1706 - line.h - 60 : 1700) - 66;
    // Bars start at zero, so their length is honest. Below zero they hang down.
    const high = Math.max(0, ...values), low = Math.min(0, ...values), span = high - low || 1, zero = bottom - ((0 - low) / span) * (bottom - top), k = (bottom - top) / span;
    const slot = WIDTH / Math.max(1, n), w = Math.min(slot * 0.74, 108), peak = Math.max(0, values.indexOf(Math.max(...values)));
    const tags = data.values.slice(0, n).map((v) => kit.fit(`${v.text} ${data.unit}`, { font: "display", size: 44, min: 28, maxW: 560 }));
    const bars = values.map((v, i) => ({ x: X0 + slot * (i + 0.5), h: Math.abs(v) * k, up: v >= 0 }));
    const step = Math.max(1, Math.ceil((Math.max(...data.labels.slice(0, n).map((l) => kit.fit(l, { font: "label", size: 30, min: 30, maxW: 400 }).w), 1) + 12) / slot));
    const labels = data.labels.slice(0, n).map((l) => kit.fit(l, { font: "label", size: Math.min(34, Math.max(26, slot * 0.5)), min: 26, maxW: 200 }));
    return { intro, introY, word, wordY, line, lineY: 1706 - (line?.h ?? 0) / 2, n, bars, w, slot, zero, top, bottom, peak, tags, labels, step, zones: zonesOf(values), names: data.labels.slice(0, n), span };
  },

  draw(kit, s, f) {
    kit.pattern("tangerine", "halftone", f.phase);
    const p = kit.snap(f.t, 80);
    kit.at({ x: 540, y: s.introY - 60 * (1 - p), alpha: p * 2 }, () => kit.text(s.intro, { x: 0, y: 0, color: "ink" }));
    const q = kit.snap(f.t, AT.word);
    if (q > 0) kit.at({ x: 540, y: s.wordY, scale: (2.2 - 1.2 * q) * (1 + 0.012 * Math.sin(f.turn(4))), rotate: -2 * q, alpha: q * 2 }, () => kit.text(s.word, { x: -s.word.size * 0.06, y: 0, color: "cream", echo: "tangerine" }));

    const pick = picked(s.zones, f), since = pick === null ? Infinity : sinceLast(f), show = pick ?? s.peak, thin = s.w < 34, edge = thin ? 3 : 8;
    s.bars.forEach((b, i) => {
      const grow = kit.snap(f.t, AT.bars + (s.n < 2 ? 0 : (i / (s.n - 1)) * 950), 500), top = i === s.peak, hot = top && f.t >= AT.peak, mine = i === pick;
      // A small bounce, as in an equaliser. Never more than a few percent.
      const beat = 1 + 0.03 * Math.sin(f.turn(3) + i * 0.8) + (hot ? 0.08 * kit.bounce(f.t - AT.peak, 700, 3) : 0) + (mine ? 0.12 * kit.bounce(since, 700, 3) : 0), h = Math.max(12, b.h * Math.max(0, grow) * beat);
      if (grow <= 0) return;
      const y = b.up ? s.zero - h : s.zero;
      if (hot) for (const [d, c] of [[2, "ink"], [1, "cobalt"]] as const) kit.rect(b.x - s.w / 2 + d * (thin ? 4 : 13), y + d * (thin ? 4 : 13), s.w, Math.max(0, h - d * (thin ? 4 : 13) + (b.up ? 0 : d * 13)), c);
      kit.rect(b.x - s.w / 2, y, s.w, h, "ink");
      kit.rect(b.x - s.w / 2 + edge, y + edge, s.w - edge * 2, Math.max(0, h - edge * 2), hot ? "bubblegum" : mine ? "cobalt" : "cream");
    });
    kit.rect(X0 - 14, s.zero - 5, (WIDTH + 28) * kit.easeOut(kit.progress(f.t, 300, 700)), 10, "ink");

    // Names under the bars. If there is no room for all, then the peak and every few.
    const labelY = s.bottom + 46;
    s.labels.forEach((l, i) => {
      const p = kit.snap(f.t, AT.bars + (s.n < 2 ? 0 : (i / (s.n - 1)) * 950) + 150), on = i === show && f.t > AT.peak;
      if (p <= 0 || (!on && ((i - s.peak) % s.step !== 0 || Math.abs(i - show) < s.step * 0.8 && i !== show && s.step > 1))) return;
      kit.at({ x: kit.clamp(s.bars[i].x, 60 + l.w / 2, 1020 - l.w / 2), y: labelY, scale: p }, () => { if (on) kit.rect(-l.w / 2 - 14, -l.size * 0.78, l.w + 28, l.size * 1.56, "ink"); kit.text(l, { x: 0, y: 0, color: on ? "cream" : "ink" }); });
    });

    // The number of the peak, or of the bar that was tapped.
    const t = pick === null ? kit.snap(f.t, AT.tag) : kit.snap(since, 0), b = s.bars[show], tag = s.tags[show];
    if (b && tag && t > 0) {
      const w = tag.w + 56, h = tag.size * 1.7, x = kit.clamp(b.x, 48 + w / 2, 1018 - w / 2), y = (b.up ? s.zero - b.h : s.zero) - 40 - h / 2;
      kit.at({ x: b.x, y: y + h / 2 + 34 - 6 * Math.abs(Math.sin(f.turn(2))), scale: t }, () => {
        kit.path([{ points: [{ x: -24, y: -44 }, { x: 24, y: -44 }, { x: 0, y: 0 }], closed: true }], { fill: "ink" });
        kit.at({ x: x - b.x, y: -34 - h / 2 }, () => { kit.panel({ x: -w / 2, y: -h / 2, w, h, fill: "cream", shadows: ["ink"] }); kit.text(tag, { x: 0, y: 0, color: "ink" }); });
      });
    }
    if (s.line) { const l = kit.snap(f.t, AT.line); kit.at({ x: 540, y: s.lineY + 50 * (1 - l), alpha: l * 2 }, () => kit.text(s.line!, { x: 0, y: 0, color: "ink" })); }
  },

  hits: (_kit, s) => s.zones.map((z, i) => ({ id: "z" + i, x: z.x, y: s.top - 130, w: z.w, h: s.bottom - s.top + 190, label: s.names[z.order[0]] ?? "" })),
  sounds: (s) => [
    ...Array.from({ length: Math.min(12, s.n) }, (_, i) => ({ at: AT.bars + (i / Math.max(1, Math.min(12, s.n) - 1)) * 950, play: "tick" as const, gain: 0.7 })),
    { at: AT.peak, play: "pop" }, { at: AT.word, play: "slam" }, { at: AT.tag, play: "ding", gain: 0.6 },
    ...s.zones.map((_, i) => ({ onTap: "z" + i, play: "pop" as const })),
  ],
  describe: (d) => `${d.intro}: ${d.highlight}. ${d.line ?? ""} ${d.labels.map((l, i) => `${l} ${d.values[i]?.text ?? ""}`).join(", ")} (${d.unit})`.replace(/\s+/g, " "),
});

/** Tap zones wide enough for a finger. A zone with more bars starts with its highest. */
interface Zone { x: number; w: number; order: number[] }
function zonesOf(values: readonly number[]): Zone[] {
  const n = values.length, count = Math.min(n, 8);
  return Array.from({ length: count }, (_, z) => ({ x: X0 + (z * WIDTH) / count, w: WIDTH / count, order: values.map((_, i) => i).filter((i) => Math.floor(((i + 0.5) / n) * count) === z).sort((a, b) => values[b] - values[a]) })).filter((z) => z.order.length);
}
const taps = (f: Frame) => f.taps.filter((x) => /^z\d$/.test(x.id) && x.t <= f.t);
function picked(zones: readonly Zone[], f: Frame): number | null {
  const all = taps(f), last = all[all.length - 1], z = last && zones[Number(last.id.slice(1))];
  return z ? z.order[(all.filter((x) => x.id === last.id).length - 1) % z.order.length] : null;
}
const sinceLast = (f: Frame) => { const all = taps(f); return all.length ? f.t - all[all.length - 1].t : Infinity; };
