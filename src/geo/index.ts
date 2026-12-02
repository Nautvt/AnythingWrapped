// The map: every country, some 670 places, and the math to draw them on a globe.
// Screens ask for a place by name and get outlines they can draw with kit.path.
import type { Kit } from "../kit/kit";
import { abc, borders, countries } from "./world";
import { aliases, cities, groups, partOf } from "./places";

export interface Spot { readonly lat: number; readonly lon: number }
/** A point on a ball with radius 1. */
export type V3 = readonly [number, number, number];
type Outline = { points: { x: number; y: number }[]; closed: true };

const RAD = Math.PI / 180;
/** Mean radius of the Earth in meters. */
export const EARTH = 6371008.8;
export const KM_PER_MILE = 1.609344;

// ---------- the ball ----------
export const vec = (s: Spot): V3 => [Math.cos(s.lat * RAD) * Math.cos(s.lon * RAD), Math.cos(s.lat * RAD) * Math.sin(s.lon * RAD), Math.sin(s.lat * RAD)];
export const spotOf = (v: V3): Spot => ({ lat: Math.atan2(v[2], Math.hypot(v[0], v[1])) / RAD, lon: Math.atan2(v[1], v[0]) / RAD });
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: V3): V3 => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
/** Angle between two points, in radians. */
export const angle = (a: V3, b: V3) => { const c = cross(a, b); return Math.atan2(Math.hypot(c[0], c[1], c[2]), dot(a, b)); };
/** Distance along the ground, in meters. */
export const meters = (a: Spot, b: Spot) => angle(vec(a), vec(b)) * EARTH;
/** A point on the shortest way from a to b. */
export function between(a: V3, b: V3, p: number): V3 {
  const w = angle(a, b);
  if (w < 1e-9) return a;
  if (Math.PI - w < 1e-6) { // exact opposites: go over the nearest pole
    const n = unit(cross(a, Math.abs(a[2]) > 0.9 ? [1, 0, 0] : [0, 0, 1])), m = cross(n, a), t = p * Math.PI;
    return unit([a[0] * Math.cos(t) + m[0] * Math.sin(t), a[1] * Math.cos(t) + m[1] * Math.sin(t), a[2] * Math.cos(t) + m[2] * Math.sin(t)]);
  }
  const s = Math.sin(w), k = Math.sin((1 - p) * w) / s, l = Math.sin(p * w) / s;
  return [a[0] * k + b[0] * l, a[1] * k + b[1] * l, a[2] * k + b[2] * l];
}
/** The shortest way, pushed sideways into a bow and lifted off the ground. Both go from 0 to 1. */
export function bow(a: V3, b: V3, p: number, side: number, lift: number): V3 {
  const w = angle(a, b), q = between(a, b, p), k = 4 * p * (1 - p);
  const n = w > 1e-6 ? unit(cross(a, b)) : [0, 0, 0], s = Math.min(w, 1.2) * side * k, h = 1 + w * lift * k;
  const v = unit([q[0] + n[0] * s, q[1] + n[1] * s, q[2] + n[2] * s]);
  return [v[0] * h, v[1] * h, v[2] * h];
}
/** A circle on the ground around a place. */
export function ringAround(c: V3, radius: number, n = 72): V3[] {
  const e = unit(cross(Math.abs(c[2]) > 0.99 ? [1, 0, 0] : [0, 0, 1], c)), m = cross(c, e), k = Math.cos(radius), s = Math.sin(radius);
  return Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2, x = Math.cos(t) * s, y = Math.sin(t) * s; return [c[0] * k + e[0] * x + m[0] * y, c[1] * k + e[1] * x + m[1] * y, c[2] * k + e[2] * x + m[2] * y] as V3; });
}

// ---------- the camera ----------
/** Looks straight down on `lat`, `lon`. `r` is the radius of the whole globe on the stage. */
export interface View { readonly x: number; readonly y: number; readonly r: number; readonly lat: number; readonly lon: number }
export interface Seen { x: number; y: number; /** 1 is right in front, 0 is the edge, below 0 is the back. */ z: number }

function axes(v: View) {
  const a = v.lat * RAD, o = v.lon * RAD;
  return { e0: -Math.sin(o), e1: Math.cos(o), n0: -Math.sin(a) * Math.cos(o), n1: -Math.sin(a) * Math.sin(o), n2: Math.cos(a), f0: Math.cos(a) * Math.cos(o), f1: Math.cos(a) * Math.sin(o), f2: Math.sin(a) };
}
export function see(v: View, p: V3): Seen {
  const k = axes(v);
  return { x: v.x + v.r * (p[0] * k.e0 + p[1] * k.e1), y: v.y - v.r * (p[0] * k.n0 + p[1] * k.n1 + p[2] * k.n2), z: p[0] * k.f0 + p[1] * k.f1 + p[2] * k.f2 };
}
/** Is this point hidden behind the globe? Works for lifted points too. */
export const hidden = (v: View, s: Seen) => s.z < 0 && Math.hypot(s.x - v.x, s.y - v.y) < v.r;
/** A closed outline on the globe. Points behind the globe move to its edge. Gives null if nothing can be seen. */
export function outlineOf(v: View, pts: readonly V3[]): Outline | null {
  const k = axes(v), points: { x: number; y: number }[] = [];
  let any = false;
  for (const p of pts) {
    let x = p[0] * k.e0 + p[1] * k.e1, y = p[0] * k.n0 + p[1] * k.n1 + p[2] * k.n2;
    if (p[0] * k.f0 + p[1] * k.f1 + p[2] * k.f2 < 0) { const l = Math.hypot(x, y) || 1; x /= l; y /= l; } else any = true;
    points.push({ x: v.x + v.r * x, y: v.y - v.r * y });
  }
  return any ? { points, closed: true } : null;
}
/** The smallest round view that holds all points: middle and radius in radians. */
export function frame(pts: readonly V3[]): { mid: V3; radius: number } {
  let m: V3 = [0, 0, 0];
  for (const p of pts) m = [m[0] + p[0], m[1] + p[1], m[2] + p[2]];
  if (Math.hypot(m[0], m[1], m[2]) < 1e-3 * Math.max(1, pts.length)) m = pts[0] ?? [1, 0, 0];
  m = unit(m);
  let best = m, size = Infinity;
  for (let i = 0; i < 220; i++) { // walk towards the farthest point, in smaller and smaller steps
    let far = m, w = -1;
    for (const p of pts) { const a = angle(m, p); if (a > w) { w = a; far = p; } }
    if (w < size) { size = w; best = m; }
    m = between(m, far, 1 / (i + 2));
  }
  return { mid: best, radius: Math.max(0, Math.min(size, Math.PI)) };
}

// ---------- the land ----------
interface Country { code: string; codes: string[]; names: string[]; cont: string; rings: { hole: boolean; arcs: number[] }[] }
interface Ring { country: number; hole: boolean; from: number; to: number; km2: number; mid: V3; cos: number }
interface Level { xyz: Float32Array; rings: Ring[] }

let atlas: { list: Country[]; byCode: Map<string, number>; arcs: number[][] } | null = null;
function world() {
  if (atlas) return atlas;
  const list = countries.split("\n").map((l): Country => {
    const [code, codes, names, cont, rings] = l.split("|");
    return { code, codes: codes.split(","), names: names.split("/"), cont, rings: rings.split(" ").map((r) => ({ hole: r[0] === "!", arcs: r.replace("!", "").split(",").map(Number) })) };
  });
  // Every border is a start point and small steps, written in 87 characters. See make/build.py.
  const B = abc.length, SMALL = 76, HALF = ((B - SMALL - 1) * B) >> 1, val = new Int16Array(128);
  for (let i = 0; i < B; i++) val[abc.charCodeAt(i)] = i;
  const arcs = borders.split(" ").map((s) => {
    let i = 0;
    const one = () => val[s.charCodeAt(i++)], big = () => (one() * B + one()) * B + one();
    const step = () => { const a = one(); return a <= SMALL ? a - 38 : (a - SMALL - 1) * B + one() - HALF; };
    let x = big() - 18000, y = big() - 9000;
    const out = [x, y];
    while (i < s.length) { x += step(); y += step(); out.push(x, y); }
    return out;
  });
  atlas = { list, byCode: new Map(list.map((c, i) => [c.code, i])), arcs };
  return atlas;
}

/** Leave out points that stay within `eps` hundredths of a degree from the line. */
function thin(a: number[], eps: number): number[] {
  const n = a.length / 2;
  if (n < 3 || eps <= 0) return a;
  const keep = new Uint8Array(n); keep[0] = keep[n - 1] = 1;
  const stack = [0, n - 1];
  while (stack.length) {
    const j = stack.pop()!, i = stack.pop()!, k = Math.max(0.25, Math.cos(((a[i * 2 + 1] + a[j * 2 + 1]) / 200) * RAD));
    const dx = (a[j * 2] - a[i * 2]) * k, dy = a[j * 2 + 1] - a[i * 2 + 1], l2 = dx * dx + dy * dy;
    let best = -1, at = -1;
    for (let m = i + 1; m < j; m++) {
      const px = (a[m * 2] - a[i * 2]) * k, py = a[m * 2 + 1] - a[i * 2 + 1], u = l2 ? Math.min(1, Math.max(0, (px * dx + py * dy) / l2)) : 0;
      const d = Math.hypot(px - u * dx, py - u * dy);
      if (d > best) { best = d; at = m; }
    }
    if (best > eps || (at > 0 && best > 0 && n < 6)) { keep[at] = 1; stack.push(i, at, at, j); }
  }
  const out: number[] = [];
  for (let m = 0; m < n; m++) if (keep[m]) out.push(a[m * 2], a[m * 2 + 1]);
  return out;
}

const levels = new Map<number, Level>();
/** The land in a given detail: hundredths of a degree that may be left out. */
function level(eps: number): Level {
  const have = levels.get(eps);
  if (have) return have;
  const w = world(), arcs = w.arcs.map((a) => thin(a, eps)), xyz: number[] = [], rings: Ring[] = [];
  w.list.forEach((c, country) => c.rings.forEach((r) => {
    const from = xyz.length / 3;
    const add = (from_: readonly number[][]) => {
      for (const id of r.arcs) {
        const a = from_[id < 0 ? ~id : id], n = a.length / 2;
        for (let m = 0; m < n - 1; m++) { const k = (id < 0 ? n - 1 - m : m) * 2; xyz.push(...vec({ lat: a[k + 1] / 100, lon: a[k] / 100 })); }
      }
    };
    add(arcs);
    if (xyz.length / 3 - from < 5) { xyz.length = from * 3; add(w.arcs); } // too small to leave points out
    const to = xyz.length / 3, get = (i: number): V3 => [xyz[i * 3], xyz[i * 3 + 1], xyz[i * 3 + 2]];
    let m: V3 = [0, 0, 0];
    for (let i = from; i < to; i++) { const q = get(i); m = [m[0] + q[0], m[1] + q[1], m[2] + q[2]]; }
    m = unit(m);
    let cos = 1, area = 0;
    for (let i = from; i < to; i++) {
      const a = get(i), b = get(i + 1 < to ? i + 1 : from);
      cos = Math.min(cos, dot(m, a));
      area += dot(cross([a[0] - m[0], a[1] - m[1], a[2] - m[2]], [b[0] - m[0], b[1] - m[1], b[2] - m[2]]), m) / 2;
    }
    rings.push({ country, hole: r.hole, from, to, km2: Math.abs(area) * 6371 * 6371, mid: m, cos });
  }));
  const out = { xyz: Float32Array.from(xyz), rings };
  levels.set(eps, out);
  return out;
}
/** How much detail this view needs. */
const detail = (v: View) => { const px = 1 / (v.r * RAD * 0.01); return px > 11 ? 20 : px > 5 ? 7 : 0; };

/** Outlines of the land you can see through a round window with radius `win`. `only` picks countries. */
export function land(v: View, win: number, only?: ReadonlySet<number>): Outline[] {
  const lv = level(detail(v)), k = axes(v), eye: V3 = [k.f0, k.f1, k.f2], out: Outline[] = [];
  const reach = v.r <= win ? Math.PI / 2 : Math.asin(Math.min(1, (win * 1.03) / v.r)), minKm2 = only ? 0 : Math.pow((3 / v.r) * 6371, 2);
  for (const r of lv.rings) {
    if (only && !only.has(r.country)) continue;
    if (r.km2 < minKm2) continue;
    const cap = Math.acos(Math.max(-1, r.cos));
    if (Math.acos(Math.max(-1, Math.min(1, dot(eye, r.mid)))) - cap > reach) continue;
    const points: { x: number; y: number }[] = [];
    let any = false;
    for (let i = r.from * 3; i < r.to * 3; i += 3) {
      const a = lv.xyz[i], b = lv.xyz[i + 1], c = lv.xyz[i + 2];
      let x = a * k.e0 + b * k.e1, y = a * k.n0 + b * k.n1 + c * k.n2;
      if (a * k.f0 + b * k.f1 + c * k.f2 < 0) { const l = Math.hypot(x, y) || 1; x /= l; y /= l; } else any = true;
      points.push({ x: v.x + v.r * x, y: v.y - v.r * y });
    }
    if (any) out.push({ points, closed: true });
  }
  return out;
}
/** Lines of latitude and longitude, every `step` degrees, cut to what you can see. */
export function grid(v: View, win: number, step: number): { x: number; y: number }[][] {
  const out: { x: number; y: number }[][] = [], half = v.r <= win ? 90 : Math.asin(Math.min(1, win / v.r)) / RAD;
  const run = (n: number, at: (i: number) => Spot) => {
    let cur: { x: number; y: number }[] = [];
    for (let i = 0; i <= n; i++) {
      const s = see(v, vec(at(i)));
      if (s.z >= 0 && Math.hypot(s.x - v.x, s.y - v.y) <= Math.max(win * 1.3, 0)) cur.push({ x: s.x, y: s.y }); else { if (cur.length > 1) out.push(cur); cur = []; }
    }
    if (cur.length > 1) out.push(cur);
  };
  const lo = Math.max(-80, Math.floor((v.lat - half) / step) * step), hi = Math.min(80, Math.ceil((v.lat + half) / step) * step);
  const wide = Math.abs(v.lat) + half > 78 ? 180 : Math.min(180, half / Math.cos((Math.abs(v.lat) + half) * RAD) + step), fine = Math.max(0.0005, half / 12);
  for (let la = lo; la <= hi + 1e-6; la += step) run(Math.ceil((wide * 2) / fine), (i) => ({ lat: la, lon: v.lon - wide + i * fine }));
  const from = Math.floor((v.lon - wide) / step) * step, to = wide >= 180 ? from + 360 - step : v.lon + wide;
  for (let lo2 = from; lo2 <= to + 1e-6; lo2 += step) run(Math.ceil(Math.min(160, half * 2 + step * 2) / fine), (i) => ({ lat: Math.max(-80, v.lat - half - step) + i * fine, lon: lo2 }));
  return out;
}

// ---------- looking up places ----------
export interface Place {
  /** A country or group to fill, or just a point. */
  readonly countries: readonly number[];
  readonly spot: Spot;
  /** Points that must be in view, with the main land only. */
  readonly edge: readonly V3[];
}
const plain = (s: string) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/ø/g, "o").replace(/ł/g, "l").replace(/ı/g, "i").replace(/ß/g, "ss").replace(/&/g, "and").replace(/\bst\.? /g, "saint ").replace(/^(the|de|het|la|le|el|die|der) /, "").replace(/[^a-z0-9]+/g, "");
type Entry = { country: number } | { group: number } | { city: Spot };
let book: { exact: Map<string, Entry>; loose: Map<string, Entry>; codes: Map<string, Entry> } | null = null;
function index() {
  if (book) return book;
  const w = world(), exact = new Map<string, Entry>(), loose = new Map<string, Entry>(), codes = new Map<string, Entry>();
  const add = (n: string, e: Entry) => { if (!exact.has(n)) exact.set(n, e); const p = plain(n); if (p && !loose.has(p)) loose.set(p, e); };
  groups.forEach((g, group) => g.names.split("/").forEach((n) => add(n, { group })));
  for (const a of aliases.split(";")) { const [code, names] = a.split("="), country = w.byCode.get(code); if (country !== undefined) names.split("/").forEach((n) => add(n, { country })); }
  w.list.forEach((c, country) => {
    c.names.forEach((n) => add(n, { country }));
    c.codes.forEach((k) => { if (!codes.has(k)) codes.set(k, { country }); });
  });
  codes.set("GB", { group: groups.findIndex((g) => g.codes === "ENG SCT WLS NIR") }); codes.set("GBR", codes.get("GB")!);
  for (const [k, c] of [["FR", "FXX"], ["FRA", "FXX"], ["PT", "PRX"], ["PRT", "PRX"], ["NO", "NOR"], ["NL", "NLD"], ["AU", "AUS"]]) codes.set(k, { country: w.byCode.get(c)! });
  for (const l of cities.trim().split(/;\s*/)) {
    const m = /^\s*(.+),(-?[\d.]+),(-?[\d.]+)$/.exec(l);
    if (m) m[1].split("/").forEach((n) => add(n, { city: { lat: Number(m[2]), lon: Number(m[3]) } }));
  }
  book = { exact, loose, codes };
  return book;
}
function lookup(name: string): Entry | undefined {
  const b = index(), n = name.trim();
  return b.exact.get(n) ?? b.loose.get(plain(n)) ?? b.codes.get(n);
}
/** Does the map know this place by name? */
export const knows = (name: string) => lookup(name) !== undefined;
/** Every name the map knows. */
export const placeNames = () => [...index().exact.keys()];
/** Country codes the map knows, like NL and NLD. */
export const placeCodes = () => [...index().codes.keys()];
/** Read "52.09,5.12". */
export function parseAt(at: string | undefined): Spot | null {
  const m = /^\s*(-?\d+(?:\.\d+)?)\s*[,;]\s*(-?\d+(?:\.\d+)?)\s*$/.exec(at ?? "");
  if (!m) return null;
  const lat = Number(m[1]), lon = Number(m[2]);
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}

/** The main land of a country: the pieces that make up most of it, and others that are close by.
 *  France without Guiana, the US without Hawaii, but all big islands of Indonesia. */
function mainland(code: number): { mid: V3; edge: V3[] } {
  const lv = level(7), rings = lv.rings.filter((r) => r.country === code && !r.hole).sort((a, b) => b.km2 - a.km2);
  if (!rings.length) return { mid: [1, 0, 0], edge: [] };
  const total = rings.reduce((n, r) => n + r.km2, 0), edge: V3[] = [], points = (r: Ring) => {
    const out: V3[] = [], step = Math.max(1, Math.floor((r.to - r.from) / 60));
    for (let i = r.from; i < r.to; i += step) out.push([lv.xyz[i * 3], lv.xyz[i * 3 + 1], lv.xyz[i * 3 + 2]]);
    return out;
  };
  let have = 0;
  rings.forEach((r, i) => { if (i === 0 || have < total * 0.8) { edge.push(...points(r)); have += r.km2; } });
  const core = frame(edge);
  for (const r of rings.slice(0, 24)) { const pts = points(r); if (pts.every((p) => angle(p, core.mid) < core.radius * 1.3)) edge.push(...pts); }
  return { mid: middle(lv, rings[0]), edge };
}
/** The middle of a piece of land, by area. */
function middle(lv: Level, r: Ring): V3 {
  let m: V3 = [0, 0, 0];
  const get = (i: number): V3 => [lv.xyz[i * 3], lv.xyz[i * 3 + 1], lv.xyz[i * 3 + 2]], o = r.mid;
  for (let i = r.from; i < r.to; i++) {
    const a = get(i), b = get(i + 1 < r.to ? i + 1 : r.from), c = cross([a[0] - o[0], a[1] - o[1], a[2] - o[2]], [b[0] - o[0], b[1] - o[1], b[2] - o[2]]), area = dot(c, o);
    m = [m[0] + (a[0] + b[0] + o[0]) * area, m[1] + (a[1] + b[1] + o[1]) * area, m[2] + (a[2] + b[2] + o[2]) * area];
  }
  const v = unit(m);
  return dot(v, o) < 0 ? [-v[0], -v[1], -v[2]] : v;
}

/** Find a place by name, or by "lat,lon". Gives null if the map does not know it. */
export function findPlace(name: string | undefined, at?: string): Place | null {
  const spot = parseAt(at);
  if (spot) return { countries: [], spot, edge: [vec(spot)] };
  const e = name ? lookup(name) : undefined;
  if (!e) return null;
  if ("city" in e) return { countries: [], spot: e.city, edge: [vec(e.city)] };
  const w = world();
  let codes: number[], view: readonly [number, number, number] | undefined;
  if ("country" in e) codes = [e.country];
  else {
    const g = groups[e.group];
    codes = g.codes ? g.codes.split(" ").map((c) => w.byCode.get(c)!).filter((c) => c !== undefined) : w.list.flatMap((c, i) => (c.cont === g.cont ? [i] : []));
    view = g.view;
  }
  const main = codes.map(mainland), edge = view ? ringAround(vec({ lat: view[0], lon: view[1] }), view[2] * RAD) : main.flatMap((m) => m.edge);
  const mid = view ? vec({ lat: view[0], lon: view[1] }) : codes.length === 1 ? main[0].mid : frame(edge).mid;
  // Parts that belong to the country are filled too, but the camera does not zoom out for them.
  const all = new Set(codes);
  w.list.forEach((c, i) => { const p = partOf[c.code]; if (p && all.has(w.byCode.get(p)!)) all.add(i); });
  return { countries: [...all], spot: spotOf(mid), edge };
}

/** Helper for screens: the type of the kit, so they need no other import. */
export type { Kit };
