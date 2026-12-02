// The kit: every drawing tool a screen may use.
// The stage is always 1080 x 1920. The player scales it.
import { STAGE, type Frame } from "../contract";
import { theme, type Color, type FontRole } from "../theme/echo-pop";
import { formatNumber } from "./format";
import { bezier, clamp, lerp, rng } from "./math";

export type { Color, FontRole } from "../theme/echo-pop";
export type Align = "left" | "center" | "right";

/** Text that was measured and fitted once, in prepare(). */
export interface Layout {
  readonly lines: readonly string[];
  readonly widths: readonly number[];
  readonly font: FontRole;
  readonly size: number;
  readonly lineHeight: number;
  readonly w: number;
  readonly h: number;
  /** true if the text had to be cut. The checks fail on this. */
  readonly cut: boolean;
}

export interface FitOptions {
  font: FontRole;
  /** Biggest size to try. */
  size: number;
  /** Smallest size allowed. Default: 60% of size. */
  min?: number;
  maxW: number;
  maxH?: number;
  maxLines?: number;
}

export interface TextOptions {
  x: number; y: number;             // anchor; y is the vertical middle of the block
  align?: Align;
  color: Color;
  /** Adds the echo stack for this ground. One per screen: it is the punchline. */
  echo?: Color;
  outline?: boolean;
  /** Decoration: skipped by the readability checks and by screen readers. */
  decor?: boolean;
  /** Vertical shift per letter, for waves. Skipped for scripts that join letters. */
  wave?: (i: number, n: number) => number;
}

export interface Point { x: number; y: number }
/** A closed or open outline. `smooth` draws a flowing curve through the points. */
export interface Outline { points: readonly Point[]; closed?: boolean; smooth?: boolean }
export interface PathStyle {
  fill?: Color;
  /** Use the darker shade of the fill colour, as patterns do. */
  shade?: boolean;
  stroke?: Color; width?: number;
  /** Lengths of line and gap. `dashShift` moves them: use f.phase times (line + gap) times a whole number. */
  dash?: readonly number[]; dashShift?: number;
  /** How much of the outline is drawn, 0 to 1. For lines that grow. */
  part?: number;
}

/** What the checks look at. */
export interface Trace {
  kind: "text"; text: string; color: Color; size: number; weight: number; echo: boolean; cut: boolean; alpha: number;
  box: { x0: number; y0: number; x1: number; y1: number };
}

const JOINED = /[֐-ࣿऀ-෿יִ-﷿ﹰ-﻿]/;
const snapCurve = bezier(...theme.snap);
/** No text may be smaller than this. The checks look at it too. */
const SMALLEST = 26;

export class Kit {
  readonly W = STAGE.W;
  readonly H = STAGE.H;
  /** Keep everything people must read inside this box. Phones and apps cover the rest. */
  readonly safe = { x: 64, y: 180, w: 952, h: 1540, right: 1016, bottom: 1720, cx: 540, cy: 950 } as const;
  readonly locale: string;
  private c: CanvasRenderingContext2D;
  /** Filled only while the checks run. */
  trace: Trace[] | null = null;
  /** Checks use this to see the background behind text. */
  hideText = false;

  constructor(ctx: CanvasRenderingContext2D, locale: string) {
    this.c = ctx;
    this.locale = locale;
  }

  // ---------- math ----------
  readonly clamp = clamp;
  readonly lerp = lerp;
  readonly rng = rng;
  /** 0 to 1 between `start` and `start + dur`, straight. */
  progress(t: number, start: number, dur: number) { return clamp((t - start) / dur); }
  /** Entrance with a snap and a small overshoot, as in the style guide. */
  snap(t: number, start: number, dur: number = theme.snapMs) { return snapCurve(clamp((t - start) / dur)); }
  /** Fast start, soft landing. Use it for count-ups. */
  easeOut(p: number) { return 1 - Math.pow(1 - clamp(p), 3); }
  /** A bump that starts at 1 and swings out to 0, after a tap. */
  bounce(since: number, dur = 1200, swings = 4) {
    if (!(since >= 0) || since >= dur) return 0;
    const p = since / dur;
    return Math.cos(p * Math.PI * 2 * swings) * Math.pow(1 - p, 2);
  }

  // ---------- text ----------
  private setFont(font: FontRole, size: number) {
    const f = theme.fonts[font];
    this.c.font = `${f.weight} ${size}px "${f.family}", system-ui, -apple-system, "Segoe UI", sans-serif`;
    if ("letterSpacing" in this.c) (this.c as any).letterSpacing = `${(f.tracking * size).toFixed(2)}px`;
    this.c.textBaseline = "alphabetic";
    this.c.textAlign = "left";
  }
  private widthOf(s: string, font: FontRole, size: number) {
    this.setFont(font, size);
    return Math.max(0, this.c.measureText(s).width - theme.fonts[font].tracking * size);
  }
  private cased(s: string, font: FontRole) {
    const t = theme.fonts[font].upper ? s.toLocaleUpperCase(this.locale) : s;
    // In Dutch the big font draws IJ as one letter that looks like a U. An invisible mark between the two stops that.
    return font === "display" ? t.replace(/I(?=J)/g, "I\u200c") : t;
  }

  /** Fit text into a box: first wraps, then shrinks, and breaks words or cuts only as a last resort. Call it in prepare(). */
  fit(raw: string, o: FitOptions): Layout {
    const f = theme.fonts[o.font];
    const str = this.cased(raw, o.font).replace(/\s+/g, " ").trim();
    const maxLines = o.maxLines ?? 1, min = o.min ?? o.size * 0.6;
    const words = str.split(" ");
    const wrap = (size: number, breakWords: boolean): string[] => {
      const out: string[] = [];
      let line = "";
      const push = () => { if (line) out.push(line); line = ""; };
      for (const word of words) {
        const next = line ? line + " " + word : word;
        if (this.widthOf(next, o.font, size) <= o.maxW) { line = next; continue; }
        push();
        if (!breakWords || this.widthOf(word, o.font, size) <= o.maxW) { line = word; continue; }
        for (const ch of Array.from(word)) {
          if (this.widthOf(line + ch, o.font, size) > o.maxW) push();
          line += ch;
        }
      }
      push();
      return out.length ? out : [""];
    };
    const fits = (lines: string[], size: number) =>
      lines.length <= maxLines &&
      lines.every((l) => this.widthOf(l, o.font, size) <= o.maxW + 0.5) &&
      (o.maxH === undefined || lines.length * size * f.leading <= o.maxH);
    let size = o.size;
    for (;;) {
      const lines = wrap(size, false);
      if (fits(lines, size)) return this.layout(this.balance(lines, o.font, size, o.maxW), o.font, size, false);
      if (size <= min) break;
      size = Math.max(min, size * 0.94);
    }
    // A whole word that is a bit smaller reads better than a broken one. A fixed size stays fixed.
    for (size = min * 0.96; min < o.size && size >= SMALLEST; size *= 0.96) {
      const lines = wrap(size, false);
      if (fits(lines, size)) return this.layout(this.balance(lines, o.font, size, o.maxW), o.font, size, false);
    }
    let lines = wrap(min, true);
    let room = maxLines;
    if (o.maxH !== undefined) room = Math.max(1, Math.min(room, Math.floor(o.maxH / (min * f.leading))));
    if (fits(lines, min)) return this.layout(lines, o.font, min, false);
    lines = lines.slice(0, room);
    let last = Array.from(lines[room - 1] ?? "");
    while (last.length && this.widthOf(last.join("") + "…", o.font, min) > o.maxW) last.pop();
    lines[lines.length - 1] = last.join("").trimEnd() + "…";
    return this.layout(lines, o.font, min, true);
  }

  /** Even out line lengths so no line holds a single lonely word. */
  private balance(lines: string[], font: FontRole, size: number, maxW: number): string[] {
    if (lines.length < 2) return lines;
    const words = lines.join(" ").split(" ");
    const wrapAt = (w: number) => {
      const out: string[] = []; let line = "";
      for (const word of words) {
        const next = line ? line + " " + word : word;
        if (line && this.widthOf(next, font, size) > w) { out.push(line); line = word; } else line = next;
      }
      out.push(line);
      return out;
    };
    let best = lines;
    for (let w = maxW; w > maxW * 0.45; w -= maxW * 0.04) {
      const l = wrapAt(w);
      if (l.length !== lines.length || l.some((s) => this.widthOf(s, font, size) > maxW + 0.5)) break;
      best = l;
    }
    return best;
  }

  private layout(lines: string[], font: FontRole, size: number, cut: boolean): Layout {
    const widths = lines.map((l) => this.widthOf(l, font, size));
    const lineHeight = size * theme.fonts[font].leading;
    return Object.freeze({ lines: Object.freeze(lines), widths: Object.freeze(widths), font, size, lineHeight, w: Math.max(0, ...widths), h: lines.length * lineHeight, cut });
  }

  /** Room for the widest number this layout can show, so count-ups never jump or shrink. */
  fitNumber(text: string, o: FitOptions): Layout {
    const widest = this.widestDigit(o.font, 100);
    return this.fit(text.replace(/[0-9]/g, widest), { ...o, maxLines: 1 });
  }
  private widestDigit(font: FontRole, size: number) {
    let best = "0", w = 0;
    for (const d of "0123456789") { const m = this.widthOf(d, font, size); if (m > w) { w = m; best = d; } }
    return best;
  }

  private paint(s: string, x: number, y: number, size: number, fill: string, outline: boolean) {
    if (outline) {
      this.c.lineJoin = "round";
      this.c.lineWidth = size * theme.outline * 2;
      this.c.strokeStyle = theme.palette.ink;
      this.c.strokeText(s, x, y);
    }
    this.c.fillStyle = fill;
    this.c.fillText(s, x, y);
  }

  /** Draw fitted text. */
  text(l: Layout, o: TextOptions) {
    const decor = !!o.decor;
    if (!decor && this.trace) this.note(l, o);
    if (!decor && this.hideText) return;
    this.setFont(l.font, l.size);
    const p = theme.palette, outline = o.outline ?? !!o.echo;
    const top = o.y - l.h / 2;
    const layers: [number, string][] = [];
    if (o.echo) {
      const stack = theme.echoStack(o.echo);
      for (let i = 2; i >= 0; i--) layers.push([(i + 1) * theme.echoStep * l.size, p[stack[i]]]);
    }
    layers.push([0, p[o.color]]);
    for (const [off, fill] of layers) {
      l.lines.forEach((line, i) => {
        const w = l.widths[i];
        const x = (o.align === "left" ? o.x : o.align === "right" ? o.x - w : o.x - w / 2) + off;
        const y = top + i * l.lineHeight + l.lineHeight / 2 + l.size * 0.36 + off;
        if (o.wave && !JOINED.test(line)) {
          const chars = Array.from(line);
          let cx = x;
          chars.forEach((ch, k) => {
            this.paint(ch, cx, y + o.wave!(k, chars.length) * l.size, l.size, fill, outline);
            cx += this.c.measureText(ch).width;
          });
        } else this.paint(line, x, y, l.size, fill, outline);
      });
    }
  }

  /** Draw a changing number. Every digit has a fixed cell, so nothing jumps. */
  number(s: string, l: Layout, o: TextOptions & { fill?: Color; offset?: number }) {
    if (!o.decor && this.trace) this.note({ ...l, lines: [s] }, o);
    if (!o.decor && this.hideText) return;
    this.setFont(l.font, l.size);
    const chars = Array.from(this.cased(s, l.font));
    const wide = this.widestDigit(l.font, l.size);
    this.setFont(l.font, l.size);
    const cell = this.c.measureText(wide).width;
    const ws = chars.map((ch) => (/[0-9]/.test(ch) ? cell : this.c.measureText(ch).width));
    const total = ws.reduce((a, b) => a + b, 0) - theme.fonts[l.font].tracking * l.size;
    let x = o.align === "left" ? o.x : o.align === "right" ? o.x - total : o.x - total / 2;
    const y = o.y + l.size * 0.36;
    const outline = o.outline ?? true;
    chars.forEach((ch, i) => {
      const own = this.c.measureText(ch).width;
      this.paint(ch, x + (ws[i] - own) / 2, y, l.size, theme.palette[o.color], outline);
      x += ws[i];
    });
  }

  private note(l: Layout, o: TextOptions) {
    const x = o.align === "left" ? o.x : o.align === "right" ? o.x - l.w : o.x - l.w / 2;
    const m = this.c.getTransform();
    const pts = [[x, o.y - l.h / 2], [x + l.w, o.y - l.h / 2], [x, o.y + l.h / 2], [x + l.w, o.y + l.h / 2]]
      .map(([px, py]) => ({ x: m.a * px + m.c * py + m.e, y: m.b * px + m.d * py + m.f }));
    this.trace!.push({
      kind: "text", text: l.lines.join(" "), color: o.color, size: l.size, weight: theme.fonts[l.font].weight,
      echo: !!o.echo || !!o.outline, cut: l.cut, alpha: this.c.globalAlpha,
      box: { x0: Math.min(...pts.map((p) => p.x)), x1: Math.max(...pts.map((p) => p.x)), y0: Math.min(...pts.map((p) => p.y)), y1: Math.max(...pts.map((p) => p.y)) },
    });
  }

  // ---------- placing ----------
  /** Draw inside a moved, turned, scaled space. */
  at(o: { x?: number; y?: number; rotate?: number; scale?: number; scaleX?: number; scaleY?: number; alpha?: number }, draw: () => void) {
    const c = this.c;
    c.save();
    c.translate(o.x ?? 0, o.y ?? 0);
    if (o.rotate) c.rotate((o.rotate * Math.PI) / 180);
    c.scale((o.scale ?? 1) * (o.scaleX ?? 1), (o.scale ?? 1) * (o.scaleY ?? 1));
    if (o.alpha !== undefined) c.globalAlpha *= clamp(o.alpha);
    draw();
    c.restore();
  }
  /** Everything drawn inside is cut off outside the box. */
  clip(x: number, y: number, w: number, h: number, draw: () => void) {
    this.c.save(); this.c.beginPath(); this.c.rect(x, y, w, h); this.c.clip(); draw(); this.c.restore();
  }

  // ---------- surfaces ----------
  /** Fill the whole screen. One ground per screen. */
  ground(color: Color) { this.c.fillStyle = theme.palette[color]; this.c.fillRect(0, 0, this.W, this.H); }

  /** Tone-on-tone pattern: the ground plus one darker shade. `shift` 0 to 1 moves it by exactly one tile. */
  pattern(color: Color, kind: "sunburst" | "checker" | "halftone" | "stripe", shift = 0) {
    const c = this.c;
    this.ground(color);
    c.fillStyle = theme.shade[color];
    if (kind === "sunburst") {
      const n = 20, step = (Math.PI * 2) / n;
      for (let i = 0; i < n; i++) {
        const a = i * step + shift * step;
        c.beginPath(); c.moveTo(this.W / 2, this.H / 2);
        c.arc(this.W / 2, this.H / 2, 1300, a, a + step / 2); c.closePath(); c.fill();
      }
    } else if (kind === "checker") {
      const s = 96, off = shift * s * 2;
      for (let y = -2; y < this.H / s + 2; y++) for (let x = -2; x < this.W / s + 2; x++)
        if ((x + y) % 2 === 0) c.fillRect(x * s + off, y * s + off, s, s);
    } else if (kind === "halftone") {
      const s = 56, off = shift * s;
      for (let y = -1; y < this.H / s + 1; y++) for (let x = -1; x < this.W / s + 1; x++) {
        c.beginPath(); c.arc(x * s + off, y * s + off, 17, 0, Math.PI * 2); c.fill();
      }
    } else {
      const s = 110, off = shift * s * 2;
      for (let x = -this.H; x < this.W + s * 2; x += s * 2) {
        c.beginPath(); c.moveTo(x + off, this.H); c.lineTo(x + off + s, this.H);
        c.lineTo(x + off + s + this.H, 0); c.lineTo(x + off + this.H, 0); c.closePath(); c.fill();
      }
    }
  }

  /** A card with a hard border and up to three hard shadows. */
  panel(o: { x: number; y: number; w: number; h: number; fill?: Color; shadows?: readonly Color[]; border?: boolean }) {
    const c = this.c, p = theme.palette, sh = o.shadows ?? ["bubblegum"], b = o.border === false ? 0 : theme.border;
    for (let i = sh.length - 1; i >= 0; i--) {
      c.fillStyle = p[sh[i]];
      c.fillRect(o.x + (i + 1) * theme.panelStep, o.y + (i + 1) * theme.panelStep, o.w, o.h);
    }
    if (b) { c.fillStyle = p.ink; c.fillRect(o.x, o.y, o.w, o.h); }
    c.fillStyle = p[o.fill ?? "cream"];
    c.fillRect(o.x + b, o.y + b, o.w - b * 2, o.h - b * 2);
  }

  rect(x: number, y: number, w: number, h: number, color: Color) { this.c.fillStyle = theme.palette[color]; this.c.fillRect(x, y, w, h); }
  circle(x: number, y: number, r: number, color: Color) { this.c.fillStyle = theme.palette[color]; this.c.beginPath(); this.c.arc(x, y, r, 0, Math.PI * 2); this.c.fill(); }
  /** Part of a ring or pie. Angles in turns, 0 is the top. */
  wedge(x: number, y: number, r: number, from: number, to: number, color: Color, inner = 0) {
    const c = this.c, a = from * Math.PI * 2 - Math.PI / 2, b = to * Math.PI * 2 - Math.PI / 2;
    c.fillStyle = theme.palette[color]; c.beginPath();
    c.arc(x, y, r, a, b); if (inner) c.arc(x, y, inner, b, a, true); else c.lineTo(x, y);
    c.closePath(); c.fill();
  }
  line(points: readonly Point[], color: Color, width: number, part = 1) {
    if (points.length < 2) return;
    const c = this.c;
    c.strokeStyle = theme.palette[color]; c.lineWidth = width; c.lineJoin = "round"; c.lineCap = "round";
    let total = 0;
    for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
    let left = total * clamp(part);
    c.beginPath(); c.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length && left > 0; i++) {
      const d = Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y), k = d ? Math.min(1, left / d) : 1;
      c.lineTo(lerp(points[i - 1].x, points[i].x, k), lerp(points[i - 1].y, points[i].y, k));
      left -= d;
    }
    c.stroke();
  }
  /** A star with sharp points. Drawn, so it looks the same on every device. */
  star(x: number, y: number, r: number, color: Color, points = 6, inner = 0.42, rotate = 0) {
    const c = this.c;
    c.fillStyle = theme.palette[color]; c.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const a = (i * Math.PI) / points - Math.PI / 2 + (rotate * Math.PI) / 180, d = i % 2 ? r * inner : r;
      c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    }
    c.closePath(); c.fill();
  }

  // ---------- free shapes: icons, maps, graphs ----------
  private trail(o: Outline) {
    const c = this.c, p = o.points, n = p.length;
    if (!n) return;
    c.moveTo(p[0].x, p[0].y);
    if (!o.smooth || n < 3) for (let i = 1; i < n; i++) c.lineTo(p[i].x, p[i].y);
    else {
      const get = (i: number) => (o.closed ? p[(i + n) % n] : p[Math.max(0, Math.min(n - 1, i))]);
      for (let i = 0; i < (o.closed ? n : n - 1); i++) {
        const a = get(i - 1), b = get(i), d = get(i + 1), e = get(i + 2);
        c.bezierCurveTo(b.x + (d.x - a.x) / 6, b.y + (d.y - a.y) / 6, d.x - (e.x - b.x) / 6, d.y - (e.y - b.y) / 6, d.x, d.y);
      }
    }
    if (o.closed) c.closePath();
  }
  private style(o: PathStyle, length: () => number, fill: () => void, stroke: () => void) {
    const c = this.c;
    if (o.fill) { c.fillStyle = o.shade ? theme.shade[o.fill] : theme.palette[o.fill]; fill(); }
    if (o.stroke && (o.part === undefined || o.part > 0)) {
      c.strokeStyle = theme.palette[o.stroke]; c.lineWidth = o.width ?? theme.border; c.lineJoin = "round"; c.lineCap = "round";
      if (o.part !== undefined && o.part < 1) { const l = length(); c.setLineDash([l * clamp(o.part), l * 2]); }
      else { c.setLineDash(o.dash ? [...o.dash] : []); c.lineDashOffset = -(o.dashShift ?? 0); }
      stroke();
      c.setLineDash([]); c.lineDashOffset = 0;
    }
  }
  /** Polygons and curves. Several outlines in one call make holes, as in a map with a lake. */
  path(outlines: Outline | readonly Outline[], o: PathStyle) {
    const list = (Array.isArray(outlines) ? outlines : [outlines]) as readonly Outline[];
    this.c.beginPath();
    for (const r of list) this.trail(r);
    const length = () => {
      let best = 0;
      for (const r of list) {
        let l = 0;
        for (let i = 1; i < r.points.length + (r.closed ? 1 : 0); i++) { const a = r.points[i - 1], b = r.points[i % r.points.length]; l += Math.hypot(b.x - a.x, b.y - a.y); }
        best = Math.max(best, l);
      }
      return best * (list.some((r) => r.smooth) ? 1.15 : 1);
    };
    this.style(o, length, () => this.c.fill("evenodd"), () => this.c.stroke());
  }
  private paths = new Map<string, Path2D>();
  /** An icon from SVG path data (the text inside d=""). Put it in place with at(). */
  svg(d: string, o: Omit<PathStyle, "part">) {
    let p = this.paths.get(d);
    if (!p) this.paths.set(d, (p = new Path2D(d)));
    this.style(o, () => 0, () => this.c.fill(p!, "evenodd"), () => this.c.stroke(p!));
  }
  /** A curved line. Angles in turns, 0 is the top. */
  arc(x: number, y: number, r: number, from: number, to: number, color: Color, width: number) {
    const c = this.c;
    c.strokeStyle = theme.palette[color]; c.lineWidth = width; c.lineCap = "butt"; c.beginPath();
    c.arc(x, y, r, from * Math.PI * 2 - Math.PI / 2, to * Math.PI * 2 - Math.PI / 2); c.stroke();
  }
  /** Everything drawn inside is cut off outside the outlines. */
  clipPath(outlines: Outline | readonly Outline[], draw: () => void) {
    const list = (Array.isArray(outlines) ? outlines : [outlines]) as readonly Outline[];
    this.c.save(); this.c.beginPath();
    for (const r of list) this.trail(r);
    this.c.clip("evenodd"); draw(); this.c.restore();
  }
  /** A number you worked out yourself, written for the viewer's language. Formats: see kit/format.ts. */
  format(value: number, format?: string) { return formatNumber(value, format, this.locale); }

  // ---------- signature motions: one per screen ----------
  /** A. Echo ribbon: copies of a short word along a drifting path. */
  ribbon(f: Frame, l: Layout, o: { path: (u: number) => Point; copies: number; step: number; twist: number; faces: readonly [Color, Color, Color]; spin?: number }) {
    const drift = f.phase * (o.step / o.copies);
    const items: { u: number }[] = [];
    for (let i = 0; i < o.copies; i++) items.push({ u: (i / o.copies + drift) % 1 });
    items.sort((a, b) => a.u - b.u);
    for (const { u } of items) {
      const p = o.path(u), q = o.path(u + 0.003);
      const angle = ((Math.atan2(q.y - p.y, q.x - p.x) + Math.PI / 2) * 180) / Math.PI;
      const th = 0.9 * Math.sin(u * Math.PI * 2 * o.twist + f.turn(o.spin ?? 1)), k = Math.cos(th);
      this.at({ x: p.x, y: p.y, rotate: angle, scaleX: k }, () =>
        this.text(l, { x: 0, y: 0, color: k > 0.93 ? o.faces[0] : k > 0.8 ? o.faces[1] : o.faces[2], outline: true, decor: true }));
    }
  }

  /** B. Echo slinky: the echo stack of a hero number, nine layers deep, swaying. `kick` bends it after a tap. */
  slinky(f: Frame, s: string, l: Layout, o: { x: number; y: number; ground: Color; kick?: number }) {
    const stack = theme.echoStack(o.ground), depth = 9, kick = o.kick ?? 0;
    const fx = o.x - l.size * 0.22 + l.size * 0.07 * Math.sin(f.turn(1)), fy = o.y - l.size * 0.2 + l.size * 0.048 * Math.cos(f.turn(1));
    let x = fx, y = fy;
    const pts: Point[] = [];
    for (let k = 1; k <= depth; k++) {
      const a = Math.PI / 4 + (1 + kick * 1.4) * Math.sin(f.turn(1) - k * 0.32) + kick * 0.9;
      const len = l.size * 0.077 * (1 + Math.abs(kick) * 0.8);
      x += Math.cos(a) * len; y += Math.sin(a) * len;
      pts.push({ x, y });
    }
    for (let k = depth - 1; k >= 0; k--) this.number(s, l, { x: pts[k].x, y: pts[k].y, color: stack[Math.floor(k / 3)], decor: true });
    this.number(s, l, { x: fx, y: fy, color: "cream", outline: true });
  }

  /** C. Echo tunnel: rings of a short label zoom out of one point. */
  tunnel(f: Frame, l: Layout, o: { x: number; y: number; rings?: number; radius?: number }) {
    const n = o.rings ?? 8, cols: Color[] = ["bubblegum", "tangerine", "cream", "cobalt"];
    const list: { p: number; i: number }[] = [];
    for (let i = 0; i < n; i++) list.push({ p: (i / n + f.phase * 0.5) % 1, i });
    list.sort((a, b) => a.p - b.p);
    for (const { p, i } of list) {
      const scale = 0.35 * Math.pow(7, p);
      const alpha = Math.min(1, p / 0.25) * Math.min(1, (1 - p) / 0.25) * 0.7;
      const spin = (i % 2 ? 1 : -1) * f.phase * 90 + i * 22.5;
      for (let k = 0; k < 4; k++) this.at({ x: o.x, y: o.y, rotate: spin + k * 90, scale, alpha }, () => {
        this.text(l, { x: l.size * 0.5, y: -(o.radius ?? 155), color: cols[i % 4], decor: true });
        this.star(-l.w / 2 - l.size * 0.35, -(o.radius ?? 155), l.size * 0.5, cols[i % 4]);
      });
    }
  }

  /** Ticker tape. `passes` is how many texts go by per loop: a whole number. */
  ticker(f: Frame, l: Layout, o: { y: number; rotate: number; fill: Color; passes?: number }) {
    const pad = l.size * 0.75, unit = l.w + pad * 2 + l.size * 0.9, h = l.size * 1.85;
    this.at({ x: this.W / 2, y: o.y, rotate: o.rotate }, () => {
      this.rect(-this.W, -h / 2 - theme.border, this.W * 2, h + theme.border * 2, "ink");
      this.rect(-this.W, -h / 2, this.W * 2, h, o.fill);
      let x = -this.W - f.phase * unit * (o.passes ?? 1);
      while (x < this.W) {
        if (x + unit > -this.W) {
          this.text(l, { x: x + l.w / 2, y: 0, color: "ink", decor: true });
          this.star(x + l.w + pad + l.size * 0.45, 0, l.size * 0.45, "ink");
        }
        x += unit;
      }
    });
  }

  /** Confetti made of palette chips, thrown from a point. `p` runs from 0 to 1. */
  confetti(p: number, o: { x: number; y: number; seed: number; count?: number; power?: number }) {
    if (p <= 0 || p >= 1) return;
    const r = rng(o.seed), cols: Color[] = ["bubblegum", "tangerine", "cobalt", "cream"], power = o.power ?? 900;
    for (let i = 0; i < (o.count ?? 40); i++) {
      const a = -Math.PI / 2 + (r() - 0.5) * 2.6, v = power * (0.4 + r() * 0.9), spin = (r() - 0.5) * 1400, col = cols[Math.floor(r() * 4)], w = 26 + r() * 40, h = 16 + r() * 22;
      const x = o.x + Math.cos(a) * v * p, y = o.y + Math.sin(a) * v * p + 1500 * p * p;
      this.at({ x, y, rotate: spin * p, alpha: Math.min(1, (1 - p) * 3) }, () => this.rect(-w / 2, -h / 2, w, h, col));
    }
  }

  /** The transition between screens: three hard slabs sweep across. Used by the player only. */
  sweep(p: number) {
    const cols: Color[] = ["bubblegum", "tangerine", "cobalt"];
    cols.forEach((col, i) => {
      const q = clamp(p * 1.5 - i * 0.17);
      const x = lerp(-this.W * 2.1, this.W * 1.5, q);
      this.at({ x, y: 0 }, () => {
        const c = this.c;
        c.fillStyle = theme.palette[col]; c.beginPath();
        c.moveTo(0, 0); c.lineTo(this.W * 1.5, 0); c.lineTo(this.W * 1.5 - 300, this.H); c.lineTo(-300, this.H); c.closePath(); c.fill();
      });
    });
  }
}
