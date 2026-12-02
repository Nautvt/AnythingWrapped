import { see, type Kit, type V3, type View } from "../../geo";
import type { Pin } from "./screen";

type Text = ReturnType<Kit["fit"]>;
/** A name on the map. dx and dy: from the place to the middle of the name. */
export interface Label { name: Text; value: Text | null; w: number; h: number; pad: number; dx: number; dy: number }
export interface Legend { rows: { dot: Text; name: Text; value: Text | null; x: number; y: number; w: number }[] }
export interface Bottom { big: Text | null; bigX: number; bigY: number; unit: Text | null; unitX: number; unitY: number; line: Text | null; lineY: number; legend: Legend | null }

/** Find room for every name, biggest letters first. Gives null if they don't fit. */
export function prepareLabels(kit: Kit, pins: readonly Pin[], ways: readonly (readonly V3[])[], view: View, R: number, spinning: boolean): Label[] | null {
  if (spinning && pins.length > 6) return null;
  const line = ways.flatMap((w) => w.map((v) => see(view, v)));
  for (const size of [36, 32, 28]) {
    const out: Label[] = [], taken: { x: number; y: number; w: number; h: number; pin?: number }[] = [];
    const spots = pins.map((q) => see(view, q.v!)), big = pins.map((q) => q.area.size > 0 && q.size * view.r > 95);
    spots.forEach((e, i) => { if (!big[i]) taken.push({ x: e.x, y: e.y, w: 46, h: 46, pin: i }); });
    let ok = true;
    pins.forEach((q, i) => {
      if (!ok) return;
      const pad = size * 0.62, name = kit.fit(q.label, { font: "display", size, min: size, maxW: 430 }), value = q.value ? kit.fit(q.value, { font: "display", size, min: size, maxW: 260 }) : null;
      if (name.cut || value?.cut) { ok = false; return; }
      const h = Math.round(size * 1.75), w = Math.round(name.w + pad * 2 + (value ? value.w + pad * 2 : 0));
      if (spinning) { out.push({ name, value, w, h, pad, dx: 0, dy: big[i] ? 0 : (i % 2 ? 1 : -1) * (h / 2 + 36) }); return; }
      const X = w / 2 + 32, Y = h / 2 + 34, tries: [number, number][] = big[i] ? [[0, 0], [0, -h * 0.8], [0, h * 0.8], [-w * 0.4, 0], [w * 0.4, 0], [0, -h * 1.6], [0, h * 1.6]] : [[0, -Y], [0, Y], [X, 0], [-X, 0], [X * 0.8, -Y], [-X * 0.8, -Y], [X * 0.8, Y], [-X * 0.8, Y], [0, -Y - h], [0, Y + h], [X, -Y - h], [-X, -Y - h], [X, Y + h], [-X, Y + h]];
      // The first free spot that covers the least of the line.
      let free: [number, number] | null = null, best = Infinity;
      tries.forEach(([dx, dy], k) => {
        const b = { x: spots[i].x + dx, y: spots[i].y + dy, w: w + 22, h: h + 18 };
        if (b.x - b.w / 2 < 40 || b.x + b.w / 2 > 1040 || b.y - b.h / 2 < view.y - R - 20 || b.y + b.h / 2 > view.y + R + 36) return;
        if (taken.some((t) => t.pin !== i && Math.abs(t.x - b.x) < (t.w + b.w) / 2 && Math.abs(t.y - b.y) < (t.h + b.h) / 2)) return;
        const cost = k + 0.6 * line.filter((q) => Math.abs(q.x - b.x) < b.w / 2 && Math.abs(q.y - b.y) < b.h / 2).length;
        if (cost < best) { best = cost; free = [dx, dy]; }
      });
      if (!free) { ok = false; return; }
      taken.push({ x: spots[i].x + free[0], y: spots[i].y + free[1], w, h });
      out.push({ name, value, w, h, pad, dx: free[0], dy: free[1] });
    });
    if (ok) return out;
  }
  return null;
}

/** Everything under the map. */
export function prepareBottom(kit: Kit, o: { top: number; number: string | null; single: string | null; unit: string | null; line: string | null; legend: readonly Pin[] | null }): Bottom {
  let top = o.top + 62;
  const end = 1716, line = o.line ? kit.fit(o.line, { font: "body", size: o.legend ? 34 : 40, min: 28, maxW: 860, maxLines: 2 }) : null;
  let legend: Legend | null = null;
  if (o.legend) {
    const cols = o.legend.length > 4 ? 2 : 1, rows = Math.ceil(o.legend.length / cols), w = cols === 2 ? 462 : 560, step = rows > 5 ? 56 : 62, x0 = cols === 2 ? 64 : 540 - w / 2;
    // All rows in the same size: the biggest that fits everywhere.
    const row = (q: Pin, size: number) => { const value = q.value ? kit.fit(q.value, { font: "body", size: Math.min(34, size), min: 26, maxW: w * 0.42 }) : null; return { value, name: kit.fit(q.label, { font: "body", size, min: 26, maxW: w - 42 - 24 - (value ? value.w + 18 : 0) }) }; };
    const size = Math.min(...o.legend.map((q) => row(q, 36).name.size));
    legend = { rows: o.legend.map((q, i) => ({ dot: kit.fit(String(i + 1), { font: "display", size: 27, min: 26, maxW: 60 }), ...row(q, size), x: x0 + Math.floor(i / rows) * (w + 28) + 24, y: top + step / 2 + (i % rows) * step, w: w - 24 })) };
    top += rows * step + 34;
  }
  // The number, the unit under it or next to it, and the line at the bottom.
  const room = end - top - (line ? line.h + 26 : 0), text = o.number ?? o.single;
  const unitSize = room > 280 ? 66 : 50, unit = o.unit ? kit.fit(o.unit, { font: "display", size: unitSize, min: 32, maxW: o.legend ? 420 : 700 }) : null, beside = !!unit && room < 280;
  const maxW = beside ? 900 - unit!.w - 110 : 900, bigH = Math.max(70, room - (unit && !beside ? unit.size * 1.5 + 8 : 0));
  let big: Text | null = null;
  if (text) {
    const size = Math.min(o.number ? 200 : 150, bigH / (o.number ? 0.98 : 0.95));
    big = o.number ? kit.fitNumber(text, { font: "display", size, min: 40, maxW }) : kit.fit(text, { font: "display", size, min: 44, maxW, maxLines: 2, maxH: bigH });
    if (o.number) big = kit.fit(text, { font: "display", size: big.size, min: Math.min(36, big.size), maxW });
  }
  const block = (big?.h ?? 0) + (unit && !beside ? unit.size * 1.5 + 8 : 0), y = top + Math.max(0, room - block) / 2;
  const row = beside ? (big?.w ?? 0) + 40 + unit!.w + 70 : 0;
  return {
    legend, line, lineY: end - (line?.h ?? 0) / 2, big, unit,
    bigX: beside ? 540 - row / 2 + (big?.w ?? 0) / 2 : 540, bigY: y + (big?.h ?? 0) / 2,
    unitX: beside ? 540 + row / 2 - (unit!.w + 70) / 2 : 540, unitY: beside ? y + (big?.h ?? 0) / 2 : y + (big?.h ?? 0) + 8 + (unit ? unit.size * 0.75 : 0),
  };
}

/** Push dots that lie on top of each other apart. Gives how far every dot moves. */
export function apart(spots: readonly ({ x: number; y: number } | null)[], gap: number): { x: number; y: number }[] {
  const at = spots.map((p) => (p ? { x: p.x, y: p.y } : null));
  for (let round = 0; round < 60; round++) for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) {
    const a = at[i], b = at[j];
    if (!a || !b) continue;
    let dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
    if (d >= gap) continue;
    if (d < 0.5) { dx = Math.cos(j * 2.4); dy = Math.sin(j * 2.4); d = 1; }
    const push = (gap - Math.min(gap, d)) / 2 / d;
    a.x -= dx * push; a.y -= dy * push; b.x += dx * push; b.y += dy * push;
  }
  return at.map((p, i) => (p ? { x: p.x - spots[i]!.x, y: p.y - spots[i]!.y } : { x: 0, y: 0 }));
}
