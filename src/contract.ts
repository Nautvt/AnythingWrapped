// The contract between a screen and everything else.
// Read docs/briefs/screen.md before you build a screen.
import type { Kit } from "./kit/kit";
import type { DataOf, ShapeName } from "./shapes";

/** What kind of data a screen suits. The AI uses this to choose screens. */
export type DataKind = "time" | "distance" | "money" | "count" | "messages";

/** A tap the viewer made on one of the screen's own tap areas. `t` is in ms since the screen started. */
export interface Tap { readonly id: string; readonly t: number }

/** Everything a screen may know about "now". */
export interface Frame {
  /** Milliseconds since the screen started. */
  readonly t: number;
  /** Place in the loop, 0 to 1. Use it for every endless motion, so the loop has no jump. */
  readonly phase: number;
  /** Angle in radians that makes `n` full turns per loop. `n` must be a whole number. */
  turn(n: number): number;
  /** Milliseconds since the last tap on `id`, or Infinity if it was never tapped. */
  since(id: string): number;
  readonly taps: readonly Tap[];
}

/** A tappable area, in stage units. The id "next" makes the player go to the next screen. */
export interface Hit { id: string; x: number; y: number; w: number; h: number; label: string }

export type SoundName = "pop" | "slam" | "tick" | "whoosh" | "ding" | "riser" | "rev" | TimedSound;
/** These last as long as you say with `ms`. "spin": clicks of a counting number. "drumroll": before a winner. */
export type TimedSound = "spin" | "drumroll";

/** Play a sound at `at` ms after the screen starts, or on a tap with this id. `ms`: how long a TimedSound lasts. */
export interface Cue { play: SoundName; at?: number; onTap?: string; gain?: number; ms?: number }

export interface ScreenDef<K extends ShapeName = ShapeName, S = any> {
  id: string;
  shape: K;
  /** One sentence for the AI that picks screens. */
  about: string;
  goodFor: readonly DataKind[];
  /** Sample data for the checks and the gallery, laid over the shape's own sample. A number may be { value, format }. */
  sample?: Readonly<Record<string, unknown>>;
  /** `intro`: entrance, in ms. `loop`: seamless hold after it, in ms. */
  timing: { intro: number; loop: number };
  /** true: the player waits for a tap instead of moving on by itself. */
  waits?: boolean;
  /** Runs once. Measure and fit all text here. The result is frozen. */
  prepare(data: DataOf<K>, kit: Kit): S;
  /** Draw the picture at time f.t. Same input, same picture. */
  draw(kit: Kit, scene: S, f: Frame): void;
  hits?(kit: Kit, scene: S, f: Frame): Hit[];
  sounds?: readonly Cue[] | ((scene: S) => readonly Cue[]);
  /** A plain sentence for screen readers. */
  describe(data: DataOf<K>): string;
}

export function defineScreen<const K extends ShapeName, S>(def: ScreenDef<K, S>): ScreenDef<K, S> {
  return def;
}

export const STAGE = { W: 1080, H: 1920 } as const;

export function makeFrame(t: number, timing: { intro: number; loop: number }, taps: readonly Tap[]): Frame {
  const raw = (t - timing.intro) / timing.loop;
  const phase = raw - Math.floor(raw);
  return {
    t, phase, taps,
    turn: (n) => phase * n * Math.PI * 2,
    since(id) {
      let last = -Infinity;
      for (const tap of taps) if (tap.id === id && tap.t <= t && tap.t > last) last = tap.t;
      return t - last;
    },
  };
}
