import { defineScreen } from "../../contract";
import { copies, describeScale, drawLead, drawPunch, drawTop, now, prepareScale, ratioText, scaleHits, scaleSounds, single, sticker, TIMING, turn, type Kit, type Option, type Scale } from "../../compare";

// A receipt that prints: one picture per copy, then "6.6 × price" and the total.
// Less than one copy: one big picture that is filled for a part.
const W = 640, SLOT = 46, MOST = 24;

export default defineScreen({
  id: "scale-money",
  shape: "scale",
  about: "A number next to a receipt that prints what the money could buy. It finds the comparison itself. Made for euros, dollars and pounds. Tap for another comparison.",
  goodFor: ["money"],
  sample: { intro: "This year you spent", value: { value: 1236.4, format: "currency:EUR" }, unit: "on coffee", measure: "euros" },
  timing: TIMING,

  prepare(data, kit) {
    const s = prepareScale(data, kit, "cobalt");
    return { ...s, slips: s.options.map((o) => receipt(kit, s, o)) };
  },

  draw(kit, s, f) {
    kit.pattern("cobalt", "checker", f.phase);
    drawTop(kit, s, f);
    const n = now(s, f), g = s.slips[n.i], o = n.o, x = s.area.cx, top = s.area.y + 4;
    drawLead(kit, s, n);
    const machine = kit.snap(f.t, 1800), tug = kit.bounce(n.poke, 600, 3);
    if (machine > 0 && g) {
      kit.at({ x, y: top + SLOT / 2, scaleX: machine }, () => {
        kit.rect(-W / 2 - 60 + 13, -SLOT / 2 + 13, W + 120, SLOT, "bubblegum");
        kit.rect(-W / 2 - 60, -SLOT / 2, W + 120, SLOT, "ink");
        kit.rect(-W / 2 - 18, -8, W + 36, 16, "cobalt");
      });
      if (o) kit.clip(0, top + SLOT / 2, kit.W, 1000, () => {
        // The paper comes out in steps, like a till printer.
        const raw = kit.progress(n.pics, 0, 1150), row = 12, p = raw >= 1 ? 1 : (Math.floor(raw * row) + kit.easeOut((raw * row) % 1)) / row;
        if (p > 0) kit.at({ x, y: top + SLOT / 2 - (1 - p) * g.h + tug * 9, rotate: p >= 1 ? 0.9 * Math.sin(f.turn(1)) : 0 }, () => paper(kit, s, g, o, n.pics, f.phase, f.t));
      });
    }
    drawPunch(kit, s, f, n);
  },

  hits: (_kit, s) => scaleHits(s),
  sounds: (s) => scaleSounds(s, s.slips.length ? 8 : 0),
  describe: (d) => describeScale(d),
});

type Text = ReturnType<Kit["fit"]>;
interface Slip { h: number; icons: { x: number; y: number; size: number; part: number }[]; line: number; times: Text; price: Text; rowY: number; equals: Text; total: Text; totalY: number; bars: { x: number; w: number }[]; barY: number; barH: number }

function receipt(kit: Kit, s: Scale, o: Option): Slip {
  const h = Math.min(s.area.h - SLOT / 2 - 34, 640), pad = 46, inner = W - pad * 2, ratio = o.a.ratio, one = single(ratio);
  const barH = h > 520 ? 62 : 0, barY = h - 44 - barH, totalY = (barH ? barY - 24 : h - 50) - 36, rowY = totalY - 78, line = rowY - 44, room = line - 24 - 30;
  const { n, last } = one ? { n: 1, last: copies(ratio, 1).last } : copies(ratio, MOST);
  // The grid with the biggest pictures that fits.
  let cols = 1, size = 0;
  for (let c = 1; c <= n; c++) { const fit = Math.min(inner / c, room / Math.ceil(n / c)); if (fit > size) { size = fit; cols = c; } }
  size = Math.min(size, 300);
  const rows = Math.ceil(n / cols), y0 = 24 + (room - rows * size) / 2;
  const icons = Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / cols), k = r < rows - 1 ? cols : n - cols * (rows - 1), gap = Math.min(inner / k, size * 1.25);
    return { x: (i - r * cols - (k - 1) / 2) * gap, y: y0 + size * (r + 0.5), size: size * 0.8, part: i === n - 1 ? last : 1 };
  });
  const often = ratio < 1e4 ? ratioText(ratio, kit.locale) : new Intl.NumberFormat(kit.locale, { notation: "compact", maximumFractionDigits: 1 }).format(ratio);
  const times = kit.fit(`${often} ×`, { font: "display", size: 46, min: 28, maxW: inner * 0.42 }), price = kit.fit(o.a.sizeText, { font: "display", size: 46, min: 26, maxW: inner * 0.55, maxLines: 2, maxH: 56 });
  // A receipt has no minus: it shows what the things cost together.
  const paid = s.data.value.text.replace(/[-\u2212]\s?/, "");
  const equals = kit.fit(adds(ratio, o.a.size, s.data.value.value, paid) ? "=" : "≈", { font: "display", size: 74, min: 40, maxW: 80 }), total = kit.fit(paid, { font: "display", size: 60, min: 28, maxW: inner - 118 });
  const r = kit.rng(o.a.id.length * 97 + n), bars: Slip["bars"] = [];
  for (let x = -inner / 2; x < inner / 2 - 14;) { const w = 4 + Math.floor(r() * 3) * 4; bars.push({ x, w }); x += w + 5 + Math.floor(r() * 2) * 5; }
  return { h, icons, line, times, price, rowY, equals, total, totalY, bars, barY, barH };
}

/** Is the sum right to the last digit, with the numbers as they are printed? If not, the receipt says ≈. */
function adds(ratio: number, price: number, value: number, paid: string): boolean {
  const round = (v: number, step: number) => Math.round(v / step) * step, near = Math.round(ratio), v = Math.abs(value);
  // The same rounding as ratioText and the price text.
  const count = ratio >= 1e4 ? NaN : ratio >= 100 ? near : ratio >= 1 ? (Math.abs(near / ratio - 1) <= (ratio < 10 ? 0.015 : 0.025) ? near : round(ratio, ratio < 1.1 ? 0.01 : 0.1)) : ratio >= 0.1 ? round(ratio, 0.01) : ratio >= 0.01 ? round(ratio, 0.001) : Number(ratio.toPrecision(2));
  const each = price >= 1e6 ? Number((price / 1000 ** Math.floor(Math.log10(price) / 3)).toFixed(2)) * 1000 ** Math.floor(Math.log10(price) / 3) : price >= 1000 ? Math.round(price) : round(price, 0.01);
  const digits = paid.replace(/\D/g, ""), whole = [0, 1, 2].some((d) => Math.abs(Number(v.toFixed(d)) - v) < 1e-9 && v.toFixed(d).replace(/\D/g, "") === digits);
  return whole && Math.abs(count * each - v) < Math.max(1e-6, v * 1e-12);
}

function paper(kit: Kit, s: Scale, g: Slip, o: Option, since: number, phase: number, t: number) {
  const edge: { x: number; y: number }[] = [{ x: W / 2, y: -40 }, { x: W / 2, y: g.h }], teeth = 16, inner = W - 92;
  for (let i = 1; i <= teeth * 2; i++) edge.push({ x: W / 2 - (W / (teeth * 2)) * i, y: g.h + (i % 2 ? 20 : 0) });
  edge.push({ x: -W / 2, y: -40 });
  for (const [d, c] of [[26, "tangerine"], [13, "bubblegum"]] as const) kit.at({ x: d, y: d }, () => kit.path([{ points: edge, closed: true }], { fill: c }));
  kit.path([{ points: edge, closed: true }], { fill: "cream", stroke: "ink", width: 8 });
  g.icons.forEach((b, i) => {
    const q = kit.snap(since, 250 + turn(i, g.icons.length, 1100));
    if (q > 0) sticker(kit, o.a.icon, { x: b.x, y: b.y, size: b.size, scale: q, rotate: 4 * Math.sin(phase * Math.PI * 2 + i), border: null, shadow: null, part: b.part < 1 ? b.part : undefined, rest: "cream" });
  });
  for (let x = -inner / 2; x < inner / 2 - 10; x += 30) kit.rect(x, g.line, 18, 6, "ink");
  kit.text(g.times, { x: -inner / 2, y: g.rowY, align: "left", color: "ink" });
  kit.text(g.price, { x: inner / 2, y: g.rowY, align: "right", color: "ink" });
  kit.rect(-inner / 2, g.totalY - 42, inner, 84, "ink");
  kit.text(g.equals, { x: -inner / 2 + 24, y: g.totalY, align: "left", color: "bubblegum" });
  kit.text(g.total, { x: inner / 2 - 24, y: g.totalY, align: "right", color: "cream" });
  if (g.barH) {
    for (const b of g.bars) kit.rect(b.x, g.barY, b.w, g.barH, "ink");
    // The scanner: a hard line that goes back and forth over the code.
    const p = 0.5 - 0.5 * Math.cos(phase * Math.PI * 4);
    if (t > 3400) kit.rect(-inner / 2 + (inner - 12) * p, g.barY - 10, 12, g.barH + 20, "tangerine");
  }
}
