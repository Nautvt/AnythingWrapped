import { defineScreen, type Frame } from "../../contract";
import { angle, bow, EARTH, findPlace, frame, grid, hidden, KM_PER_MILE, land, meters, outlineOf, ringAround, see, spotOf, vec, type Kit, type Place, type Spot, type V3, type View } from "../../geo";
import { apart, prepareBottom, prepareLabels, type Bottom, type Label, type Legend } from "./layout";

// A globe that turns and zooms in on the places of the story.
// area: the places light up. route: a line runs from place to place and the screen measures it.
const TIMING = { intro: 4700, loop: 8000 } as const;
const AT = { fly: 200, flyMs: 1900, places: 1750, draw: 1800, drawMs: 1500, punch: 3300, unit: 3450, line: 3800 } as const;
const X = 540, FLIGHT = 950, DEG = 180 / Math.PI;

export interface Pin {
  i: number; label: string; value: string | null;
  v: V3 | null; spot: Spot | null;
  /** Countries to fill. Empty for a point. */
  area: ReadonlySet<number>;
  /** Circle around it, in radians. */
  ring: number;
  /** How big it is on the ground, in radians. */
  size: number;
  /** When it appears. */
  at: number;
}
interface Cam { lat: number; lon: number; r: number }
/** The number the screen worked out itself, for screen readers. */
const measuredText = new WeakMap<object, string>();

export default defineScreen({
  id: "map-explorer",
  shape: "map",
  about: "A globe that turns and zooms in. It lights up countries, continents or a circle around a place, or draws a line between places and measures it. Tap to fly to every place.",
  goodFor: ["distance", "count"],
  timing: TIMING,

  prepare(data, kit) {
    const own: V3[] = [];
    for (let i = 0; i + 1 < (data.outline?.length ?? 0); i += 2) { const lat = data.outline![i].value, lon = data.outline![i + 1].value; if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180) own.push(vec({ lat, lon })); }
    // Names the map does not know stand at the start and the end of an own line, or in the middle of an own area.
    const spare = own.length < 2 ? [] : data.show === "area" ? [frame(own).mid] : [own[0], own[own.length - 1]];
    const onOwn = (): Place | null => { const v = spare.shift(); return v ? { countries: [], spot: spotOf(v), edge: [v] } : null; };
    const found = data.places.map((p) => ({ p, place: findPlace(p.place ?? p.label, p.at) ?? (p.place ? findPlace(p.label) : null) ?? onOwn() }));
    // The same place twice, as in a round trip, gets one pin.
    const pins: (Pin & { place: Place | null })[] = [], path: V3[] = [];
    for (const { p, place } of found) {
      const v = place ? vec(place.spot) : null;
      if (v) path.push(v);
      if (v && pins.some((q) => q.v && q.label === p.label && angle(q.v, v) < 1e-4)) continue;
      const ring = v && p.radius && p.radius.value > 0 ? Math.min(Math.PI / 2, (p.radius.value * 1000) / EARTH) : 0;
      pins.push({ i: pins.length, label: p.label, value: p.value?.text ?? null, v, spot: place?.spot ?? null, area: new Set(data.show === "area" ? place?.countries ?? [] : []), ring, size: 0, at: 0, place });
    }
    const legs = data.show === "route" ? (own.length > 1 ? [] : path.slice(1).map((b, i) => ({ a: path[i], b })).filter((l) => angle(l.a, l.b) > 1e-6)) : [];

    // What has to be in the picture.
    const points: V3[] = [...own];
    for (const q of pins) {
      if (!q.v) continue;
      const edge = q.area.size && q.place ? q.place.edge : q.ring ? ringAround(q.v, q.ring, 24) : [q.v];
      q.size = edge.length > 1 ? frame(edge).radius : 0;
      points.push(...edge);
    }
    // A round trip bows outwards, so its lines don't cross.
    const flat = path.length > 2 ? path.map((v) => see({ x: 0, y: 0, r: 1, ...spotOf(frame(path).mid) }, v)) : [], turning = flat.reduce((n, a, i) => { const b = flat[(i + 1) % flat.length]; return n + a.x * b.y - b.x * a.y; }, 0);
    const ways = legs.map((l) => way(l.a, l.b, turning < 0 ? -0.13 : 0.13));
    for (const w of ways) for (let i = 0; i < w.length; i += 6) points.push(w[i]);
    const view = points.length ? frame(points) : { mid: vec({ lat: 20, lon: 10 }), radius: 9 }, lone = points.length <= 1;
    const least = lone ? 0.11 : own.length > 1 ? 0.00004 : data.show === "route" ? 0.0015 : pins.some((q) => q.ring) ? 0.006 : 0.014;
    const spread = Math.max(least, view.radius), wide = spread > 1.08, mid = spotOf(view.mid);

    // The number: given, or measured along the line, or how many places light up.
    const line = own.length > 1 ? own : path;
    let measured: number | null = null;
    if (!data.value && data.show === "route" && line.length > 1) measured = line.slice(1).reduce((n, b, i) => n + meters(spotOf(line[i]), spotOf(b)), 0) / 1000 / (data.measure === "miles" ? KM_PER_MILE : 1);
    if (!data.value && data.show === "area" && (pins.length > 1 || data.unit)) measured = pins.length;
    const whole = measured === null ? 0 : measured < 10 && data.show === "route" ? Math.round(measured * 10) / 10 : Math.round(measured);
    const number = data.value ? { text: data.value.text, at: (p: number) => data.value!.at(p) } : measured !== null ? { text: kit.format(whole), at: (p: number) => kit.format(p >= 1 ? whole : Number.isInteger(whole) ? Math.round(whole * p) : Math.round(whole * p * 10) / 10) } : null;
    const unit = data.unit ?? (measured !== null && data.show === "route" ? (data.measure === "miles" ? "mi" : "km") : null);

    if (number) measuredText.set(data, `${number.text} ${unit ?? ""}`.trim());

    // Names on the map if they fit, else numbers on the map and a list below.
    const head = kit.fit(data.intro, { font: "label", size: 42, min: 30, maxW: 900, maxLines: 2, maxH: 106 });
    const headY = 190 + head.h / 2, top = headY + head.h / 2 + 46, zoom = data.show === "area" ? 0.7 : 0.74;
    const camera = (R: number): Cam => ({ ...mid, r: wide ? R * 0.94 : Math.max(R * 0.985, (zoom * R) / Math.sin(spread)) });
    let R = 440, cam = camera(R), labels: Label[] | null = null, legend: Legend | null = null;
    if (pins.every((q) => q.v) && (pins.length > 1 || number || data.value)) labels = prepareLabels(kit, pins, own.length > 1 ? [own] : ways, { x: X, y: top + R, ...cam }, R, wide);
    else if (pins.length === 1 && !number && pins[0].v) labels = []; // the name is the punchline
    let bottom: Bottom;
    const single = !number && pins.length === 1 ? pins[0].label : null;
    if (labels) bottom = prepareBottom(kit, { top: top + R * 2, number: number?.text ?? null, single, unit, line: data.line ?? null, legend: null });
    else {
      R = 352; cam = camera(R);
      bottom = prepareBottom(kit, { top: top + R * 2, number: number?.text ?? null, single, unit, line: data.line ?? null, legend: pins });
      legend = bottom.legend;
    }
    const y = top + R, spots = pins.map((q) => (q.v ? see({ x: X, y, ...cam }, q.v) : null)), shift = legend && !wide ? apart(spots, 54) : spots.map(() => ({ x: 0, y: 0 }));

    // When everything appears.
    const lengths = ways.map((w) => w.slice(1).reduce((n, b, i) => n + angle(w[i], b), 0)), total = lengths.reduce((a, b) => a + b, 0) || 1;
    if (data.show === "route" && legs.length) {
      let have = 0;
      for (const q of pins) q.at = AT.places;
      legs.forEach((l, i) => { have += lengths[i]; for (const q of pins) if (q.v && angle(q.v, l.b) < 1e-6 && q.i > 0 && q.at === AT.places) q.at = AT.draw + (have / total) * AT.drawMs; });
    } else pins.forEach((q, i) => { q.at = AT.places + i * Math.min(240, 1300 / pins.length); });

    const order = pins.filter((q) => q.v).map((q) => q.i);
    return { show: data.show, head, headY, y, R, wide, spread, cam, pins: pins.map(({ place: _, ...q }) => q), ways: ways.map((points, i) => ({ points, from: lengths.slice(0, i).reduce((a, b) => a + b, 0) / total, to: lengths.slice(0, i + 1).reduce((a, b) => a + b, 0) / total })), own, labels, legend, shift, bottom, number, order, intro: data.intro };
  },

  draw(kit, s, f) {
    kit.pattern("cobalt", "sunburst", f.phase);
    const p = kit.snap(f.t, 80);
    kit.at({ x: X, y: s.headY - 60 * (1 - p), alpha: p * 2 }, () => kit.text(s.head, { x: 0, y: 0, color: "cream" }));

    const looks = f.taps.filter((x) => x.id === "look" && x.t <= f.t), goal = s.order.length ? looks.length % (s.order.length + 1) : 0;
    const cam = camera(kit, s, f, looks.map((x) => x.t), looks.length, f.t), pop = kit.snap(f.t, 120, 600), view: View = { x: X, y: s.y, ...cam }, R = Math.min(s.R, cam.r);
    const focus = goal > 0 ? s.order[goal - 1] : -1, since = f.since("look");
    if (pop <= 0) return;
    kit.at({ x: X, y: s.y, scale: pop }, () => kit.at({ x: -X, y: -s.y }, () => {
      for (const [d, c] of [[45, "ink"], [30, "tangerine"], [15, "bubblegum"]] as const) kit.circle(X + d, s.y + d, R + 12, c);
      kit.circle(X, s.y, R + 12, "ink");
      kit.clipPath([{ points: disc(R), closed: true }].map((o) => ({ ...o, points: o.points.map((q) => ({ x: X + q.x, y: s.y + q.y })) })), () => {
        kit.pattern("ink", "halftone", f.phase);
        const wideView = (s.R / cam.r) * DEG, step = [30, 10, 5, 2, 1, 0.5, 0.2, 0.1, 0.05, 0.02, 0.01].find((d) => d < wideView * 0.8) ?? 0.005;
        kit.at({ alpha: 0.55 }, () => kit.path(grid(view, R, step).map((points) => ({ points })), { stroke: "cobalt", width: 3 }));
        kit.path(land(view, R), { fill: "cream", stroke: "ink", width: cam.r > 900 ? 4 : 2.5 });
        areas(kit, s, f, view, R);
        if (s.own.length > 1 && s.show === "area") {
          const o = outlineOf(view, s.own), q = kit.snap(f.t, AT.places);
          if (o && q > 0) { kit.at({ x: 11 * q, y: 11 * q }, () => kit.path(o, { fill: "ink" })); kit.path(o, { fill: "tangerine", stroke: "ink", width: 6 }); }
        }
      });
      route(kit, s, f, view, R);
      kit.arc(X, s.y, R + 4, 0, 1, "ink", 16);
      pinsAndNames(kit, s, f, view, focus, since);
    }));
    below(kit, s, f, focus);
  },

  hits: (_kit, s) => (s.order.length ? [{ id: "look", x: 130, y: s.y - s.R, w: 820, h: s.R * 2, label: s.intro }] : []),
  sounds: (s) => [
    { at: AT.fly, play: "whoosh" },
    ...s.pins.filter((q) => q.v).map((q) => ({ at: q.at + 60, play: "pop" as const, gain: 0.7 })),
    ...(s.number ? [{ at: AT.draw, play: "spin" as const, ms: AT.drawMs }] : []),
    { at: AT.punch, play: "slam" }, { at: AT.punch + 140, play: "ding", gain: 0.6 },
    { onTap: "look", play: "whoosh" },
  ],
  describe(d) {
    const number = measuredText.get(d) ?? (d.value ? `${d.value.text} ${d.unit ?? ""}`.trim() : "");
    return `${d.intro}: ${d.places.map((p) => (p.value ? `${p.label} ${p.value.text}` : p.label)).join(", ")}.${number ? ` ${number}.` : ""}${d.line ? ` ${d.line}` : ""}`;
  },
});

export interface Scene {
  show: "area" | "route"; y: number; R: number; wide: boolean; spread: number; cam: Cam;
  pins: readonly Pin[]; ways: readonly { points: readonly V3[]; from: number; to: number }[]; own: readonly V3[];
  labels: readonly Label[] | null; legend: Legend | null; shift: readonly { x: number; y: number }[]; bottom: Bottom; number: { text: string; at: (p: number) => string } | null; order: readonly number[];
}

const circle = Array.from({ length: 120 }, (_, i) => ({ x: Math.cos((i / 120) * Math.PI * 2), y: Math.sin((i / 120) * Math.PI * 2) }));
const disc = (r: number) => circle.map((p) => ({ x: p.x * r, y: p.y * r }));
/** The line from a to b: a bow to one side, lifted off the ground when it is far. */
function way(a: V3, b: V3, side: number): V3[] {
  const w = angle(a, b), lift = Math.min(1, Math.max(0, (w - 0.4) / 1.4)) * 0.045;
  return Array.from({ length: 49 }, (_, i) => bow(a, b, i / 48, side, lift));
}

// ---------- camera ----------
const smooth = (p: number) => { const c = Math.min(1, Math.max(0, p)); return c * c * c * (c * (c * 6 - 15) + 10); };
function mix(a: Cam, b: Cam, p: number, zoom = p): Cam {
  const d = ((((b.lon - a.lon) % 360) + 540) % 360) - 180;
  return { lat: a.lat + (b.lat - a.lat) * p, lon: a.lon + d * p, r: Math.exp(Math.log(a.r) + (Math.log(b.r) - Math.log(a.r)) * zoom) };
}
/** Where the camera is when it rests on place `goal` (0 is the overview). */
function rest(s: Scene, goal: number, t: number): Cam {
  const raw = (t - TIMING.intro) / TIMING.loop, turn = raw * Math.PI * 2, sway = Math.min(6, s.spread * DEG * 0.035);
  if (goal > 0) {
    const q = s.pins[s.order[goal - 1]], own = Math.max(q.size, s.spread * 0.3, Math.min(0.02, s.spread));
    const r = s.pins.length < 2 ? s.cam.r * 1.7 : Math.max(s.cam.r * 1.25, (s.R * 0.62) / Math.sin(Math.min(1.2, own))), k = Math.min(sway, (s.R / r) * DEG * 0.03);
    return { lat: q.spot!.lat + k * Math.sin(turn), lon: q.spot!.lon + k * Math.cos(turn), r };
  }
  if (s.wide) return { lat: Math.max(-35, Math.min(35, s.cam.lat)), lon: s.cam.lon - raw * 360, r: s.cam.r };
  return { lat: s.cam.lat + sway * Math.sin(turn), lon: s.cam.lon + sway * Math.cos(turn) / Math.max(0.3, Math.cos(s.cam.lat / DEG)), r: s.cam.r };
}
function camera(kit: Kit, s: Scene, f: Frame, taps: readonly number[], n: number, t: number): Cam {
  if (n === 0) {
    const to = rest(s, 0, t);
    if (t >= AT.fly + AT.flyMs) return to;
    const from: Cam = { lat: s.cam.lat * 0.3, lon: to.lon - (s.wide ? 150 : 110), r: s.R * 0.86 };
    return { ...mix(from, to, smooth((t - AT.fly) / (AT.flyMs * 0.8)), smooth((t - AT.fly - AT.flyMs * 0.3) / (AT.flyMs * 0.7))), lon: from.lon + (s.wide ? 150 : 110) * smooth((t - AT.fly) / (AT.flyMs * 0.8)) };
  }
  const start = taps[n - 1], to = rest(s, n % (s.order.length + 1), t), p = (t - start) / FLIGHT;
  if (p >= 1) return to;
  const from = camera(kit, s, f, taps, n - 1, start), far = Math.min(from.r, to.r), hop = Math.sin(Math.min(1, p) * Math.PI) * 0.18;
  const c = mix(from, to, smooth(p));
  return { ...c, r: Math.max(Math.min(far, s.R * 0.985), c.r * (1 - hop)) };
}

// ---------- on the map ----------
function areas(kit: Kit, s: Scene, f: Frame, view: View, R: number) {
  // Circles first, then countries: they rise with a hard shadow.
  for (const q of s.pins) {
    if (!q.v || !q.ring) continue;
    const p = kit.snap(f.t, q.at, 600), o = p > 0 ? outlineOf(view, ringAround(q.v, Math.min(Math.PI / 2, q.ring * p), 90)) : null;
    if (!o) continue;
    kit.at({ alpha: 0.55 }, () => kit.path(o, { fill: q.i % 2 ? "bubblegum" : "tangerine" }));
    kit.path(o, { stroke: "ink", width: 14 });
    kit.path(o, { stroke: q.i % 2 ? "bubblegum" : "tangerine", width: 8 });
    // Rings that run outwards, like a radar.
    for (const k of [0, 1, 2]) {
      const u = (f.phase * 2 + k / 3) % 1, w = p >= 1 ? outlineOf(view, ringAround(q.v, Math.min(Math.PI / 2, q.ring + (0.5 * R * u) / view.r), 90)) : null;
      if (w) kit.at({ alpha: (1 - u) * kit.progress(f.t, q.at + 600, 300) }, () => kit.path(w, { stroke: q.i % 2 ? "bubblegum" : "tangerine", width: 7 }));
    }
  }
  const lit = s.pins.filter((q) => q.area.size).map((q) => ({ q, p: kit.snap(f.t, q.at), shapes: land(view, R, q.area) })).filter((x) => x.p > 0 && x.shapes.length);
  const lift = (x: (typeof lit)[number]) => x.p * (13 + 3 * Math.sin(f.turn(2) - x.q.i * 1.1));
  for (const x of lit) kit.at({ x: 2, y: 2 }, () => kit.path(x.shapes, { fill: "cobalt", stroke: "cobalt", width: 6 }));
  for (const x of lit) { const d = lift(x); kit.at({ x: -d, y: -d }, () => kit.path(x.shapes, { fill: x.q.i % 2 ? "bubblegum" : "tangerine", stroke: "ink", width: 5 })); }
}

/** The part of a line that is drawn, cut where it goes behind the globe or out of the lens. */
function cut(view: View, pts: readonly V3[], part: number, s: Scene, R: number): { x: number; y: number }[][] {
  const out: { x: number; y: number }[][] = [], last = (pts.length - 1) * part;
  let cur: { x: number; y: number }[] = [];
  for (let i = 0; i < pts.length && i <= Math.ceil(last); i++) {
    let v = pts[i];
    if (i > last) { const a = pts[i - 1], k = last - (i - 1); v = [a[0] + (v[0] - a[0]) * k, a[1] + (v[1] - a[1]) * k, a[2] + (v[2] - a[2]) * k]; }
    const e = see(view, v);
    if (hidden(view, e) || Math.hypot(e.x - X, e.y - s.y) > R * 1.28) { if (cur.length > 1) out.push(cur); cur = []; } else cur.push({ x: e.x, y: e.y });
  }
  if (cur.length > 1) out.push(cur);
  return out;
}
function route(kit: Kit, s: Scene, f: Frame, view: View, R: number) {
  if (s.show !== "route") return;
  const drawn = kit.progress(f.t, AT.draw, AT.drawMs), lines: { x: number; y: number }[][] = [];
  const all = s.own.length > 1 ? [{ points: s.own, from: 0, to: 1 }] : s.ways;
  for (const w of all) { const p = (drawn - w.from) / (w.to - w.from || 1); if (p > 0) lines.push(...cut(view, w.points, Math.min(1, p), s, R)); }
  if (!lines.length) return;
  const outlines = lines.map((points) => ({ points }));
  const draw = () => {
    kit.path(outlines, { stroke: "ink", width: 24 });
    kit.path(outlines, { stroke: "tangerine", width: 13 });
    if (drawn >= 1) kit.at({ alpha: kit.progress(f.t, AT.draw + AT.drawMs, 200) }, () => kit.path(outlines, { stroke: "cream", width: 5, dash: [10, 34], dashShift: f.phase * 44 * 14 }));
  };
  // A lifted line may stick out of a whole globe, but not out of a lens.
  if (view.r > s.R) kit.clipPath([{ points: disc(R).map((q) => ({ x: X + q.x, y: s.y + q.y })), closed: true }], draw); else draw();
  // The star that travels: along the growing line, then round and round.
  const at = drawn < 1 ? drawn : f.phase, w = all.find((x) => at <= x.to + 1e-9) ?? all[all.length - 1], k = ((at - w.from) / (w.to - w.from || 1)) * (w.points.length - 1), i = Math.min(w.points.length - 2, Math.max(0, Math.floor(k))), a = w.points[i], b = w.points[i + 1], q = k - i;
  const e = see(view, [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q, a[2] + (b[2] - a[2]) * q]);
  if (hidden(view, e) || Math.hypot(e.x - X, e.y - s.y) > R - 10) return;
  const size = drawn < 1 ? 1 : kit.clamp(Math.min(at, 1 - at) * 16);
  if (size > 0) kit.at({ x: e.x, y: e.y, scale: size, rotate: f.phase * 720 }, () => { kit.star(0, 0, 46, "ink", 6, 0.54); kit.star(0, 0, 30, "bubblegum", 6, 0.5); });
}

function pinsAndNames(kit: Kit, s: Scene, f: Frame, view: View, focus: number, since: number) {
  for (const q of s.pins) {
    if (!q.v) continue;
    const p = kit.snap(f.t, q.at), e = see(view, q.v), far = Math.hypot(e.x - X, e.y - s.y), seen = e.z > 0 && far < Math.min(s.R, view.r) - 6;
    if (p <= 0 || !seen) continue;
    const turning = s.wide && focus < 0, show = turning ? kit.clamp((e.z - 0.3) / 0.12) : 1, big = q.area.size > 0 && q.size * view.r > 95;
    if (s.legend) {
      const n = s.legend.rows[q.i]?.dot;
      const o = s.shift[q.i];
      if (n && (o.x || o.y)) kit.line([{ x: e.x, y: e.y }, { x: e.x + o.x * p, y: e.y + o.y * p }], "ink", 9);
      if (n) kit.at({ x: e.x + o.x * p, y: e.y + o.y * p, scale: p * Math.max(0.5, show) * (focus === q.i ? 1.35 : 1) }, () => { kit.circle(4, 4, 32, "ink"); kit.circle(0, 0, 32, "ink"); kit.circle(0, 0, 25, q.i % 2 ? "bubblegum" : "tangerine"); kit.text(n, { x: 0, y: 0, color: "ink", decor: true }); });
      continue;
    }
    if (!big) kit.at({ x: e.x, y: e.y, scale: p * Math.max(0.6, show) }, () => { kit.circle(0, 0, 21, "ink"); kit.circle(0, 0, 14, "tangerine"); kit.circle(0, 0, 6, "cream"); });
    const l = s.labels?.[q.i];
    if (!l) continue;
    // Looking at one place: only its own name. Else all names at the place that was worked out for them.
    const mine = focus === q.i, k = focus >= 0 ? (mine ? kit.snap(since, 450) : kit.clamp(1 - since / 200)) : Number.isFinite(since) ? kit.snap(since, 600) : kit.snap(f.t, q.at + 130);
    if (k * show <= 0.15) continue;
    const dx = mine ? 0 : l.dx, dy = mine ? (big ? 0 : -l.h / 2 - 38) : l.dy, x = kit.clamp(e.x + dx, 44 + l.w / 2, 1036 - l.w / 2);
    kit.at({ x, y: e.y + dy, scale: k * show }, () => {
      kit.panel({ x: -l.w / 2, y: -l.h / 2, w: l.w, h: l.h, fill: "cream", shadows: ["cobalt"] });
      kit.text(l.name, { x: -l.w / 2 + l.pad, y: 0, align: "left", color: "ink" });
      if (l.value) {
        kit.rect(l.w / 2 - l.value.w - l.pad * 2, -l.h / 2 + 8, l.value.w + l.pad * 2 - 8, l.h - 16, q.i % 2 ? "bubblegum" : "tangerine");
        kit.text(l.value, { x: l.w / 2 - l.pad - 4, y: 0, align: "right", color: "ink" });
      }
    });
  }
}

// ---------- below the map ----------
function below(kit: Kit, s: Scene, f: Frame, focus: number) {
  const b = s.bottom;
  s.legend?.rows.forEach((r, i) => {
    const p = kit.snap(f.t, (s.pins[i]?.at ?? AT.places) + 200);
    if (p <= 0) return;
    kit.at({ x: r.x - 60 * (1 - p), y: r.y, alpha: p * 2 }, () => {
      if (focus === i) kit.rect(-34, -28, r.w + 44, 56, "ink");
      kit.circle(0, 0, 25, i % 2 ? "bubblegum" : "tangerine");
      if (s.pins[i]?.v) kit.text(r.dot, { x: 0, y: 0, color: "ink" }); else kit.circle(0, 0, 9, "ink");
      kit.text(r.name, { x: 42, y: 0, align: "left", color: "cream" });
      if (r.value) kit.text(r.value, { x: r.w, y: 0, align: "right", color: "cream" });
    });
  });
  if (b.big && s.number) {
    if (f.t < AT.punch) {
      const p = kit.easeOut(kit.progress(f.t, AT.draw, AT.drawMs)), q = kit.snap(f.t, AT.draw);
      if (f.t >= AT.draw) kit.at({ x: b.bigX, y: b.bigY, scale: 0.8 + 0.2 * q, alpha: q * 2 }, () => kit.number(s.number!.at(p), b.big!, { x: 0, y: 0, color: "cream", outline: true, decor: true }));
    } else { const hit = kit.bounce(f.t - AT.punch, 600, 2); kit.at({ x: b.bigX, y: b.bigY, scale: (1 + 0.16 * hit) * (1 + 0.012 * Math.sin(f.turn(4))), rotate: -2 }, () => kit.text(b.big!, { x: -b.big!.size * 0.06, y: 0, color: "cream", echo: "cobalt" })); }
  } else if (b.big) {
    const p = kit.snap(f.t, AT.punch);
    if (p > 0) kit.at({ x: b.bigX, y: b.bigY, scale: (2.2 - 1.2 * p) * (1 + 0.012 * Math.sin(f.turn(4))), rotate: -2 * p, alpha: p * 2 }, () => kit.text(b.big!, { x: -b.big!.size * 0.06, y: 0, color: "cream", echo: "cobalt" }));
  }
  const u = kit.snap(f.t, AT.unit);
  if (b.unit && u > 0) kit.at({ x: b.unitX, y: b.unitY, rotate: -3 - 9 * (1 - u), scale: 2.2 - 1.2 * u, alpha: u * 2 }, () => {
    const w = b.unit!.w + 70, h = b.unit!.size * 1.5;
    kit.panel({ x: -w / 2, y: -h / 2, w, h, fill: "bubblegum", shadows: ["tangerine"] });
    kit.text(b.unit!, { x: 0, y: 0, color: "ink" });
  });
  const l = kit.snap(f.t, AT.line);
  if (b.line && l > 0) kit.at({ x: X, y: b.lineY + 50 * (1 - l), alpha: l * 2 }, () => kit.text(b.line!, { x: 0, y: 0, color: "cream" }));
}
