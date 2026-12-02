// Sounds and music. Built-in sounds are made by code, so they need no licence.
// A recording in assets/sounds/<name>/ replaces the built-in sound with the same name.
import type { SoundName, TimedSound } from "../contract";
import { rng } from "../kit/math";

type Recorded = Exclude<SoundName, TimedSound>;

export const RATE = 48000;
export interface Media { music?: ArrayBuffer; sounds?: Partial<Record<SoundName, ArrayBuffer>> }
export interface Placed { play: SoundName; at: number; gain?: number; ms?: number }

function synth(name: Recorded): Float32Array {
  const make = (sec: number, f: (t: number, n: number) => number) => {
    const out = new Float32Array(Math.round(sec * RATE)), r = rng(7);
    for (let i = 0; i < out.length; i++) out[i] = f(i / RATE, r() * 2 - 1);
    const fade = Math.min(out.length, 480);
    for (let i = 0; i < fade; i++) out[out.length - 1 - i] *= i / fade;
    return out;
  };
  const sin = (hz: number, t: number) => Math.sin(2 * Math.PI * hz * t);
  switch (name) {
    case "pop": return make(0.14, (t) => Math.sin(2 * Math.PI * (560 * t - 1300 * t * t)) * Math.exp(-t * 24) * 0.6);
    case "tick": return make(0.06, (t, n) => (sin(1900, t) * 0.5 + n * 0.25) * Math.exp(-t * 90) * 0.5);
    case "slam": { let lp = 0; return make(0.5, (t, n) => { lp += (n - lp) * 0.22; return (Math.sin(2 * Math.PI * (95 * t - 60 * t * t)) * Math.exp(-t * 9) + lp * Math.exp(-t * 26) * 1.4) * 0.7; }); }
    case "whoosh": { let lp = 0; return make(0.55, (t, n) => { const p = t / 0.55; lp += (n - lp) * (0.05 + 0.4 * Math.sin(Math.PI * p)); return lp * Math.sin(Math.PI * p) ** 2 * 0.7; }); }
    case "ding": return make(0.9, (t) => (sin(1046.5, t) + 0.6 * sin(1568, t) + 0.25 * sin(2093, t)) * Math.exp(-t * 5) * 0.28);
    // "rev" has a recording. Without it, the riser plays.
    case "rev": case "riser": { let ph = 0; return make(1.15, (t) => { const p = t / 1.15; ph += (2 * Math.PI * (180 + 620 * p * p)) / RATE; const gate = 0.35 + 0.65 * Math.abs(Math.sin(Math.PI * 14 * t)); return Math.sin(ph) * gate * p * 0.28; }); }
  }
}

const NAMES: readonly Recorded[] = ["pop", "slam", "tick", "whoosh", "ding", "riser", "rev"];

/** Very fast clicks that slow down like a wheel, together with a number that counts up. Made from the "pop". */
function spin(ctx: BaseAudioContext, pop: AudioBuffer, ms: number): AudioBuffer {
  const src = pop.getChannelData(0), rate = pop.sampleRate, r = rng(11);
  // Some browsers leave a bit of silence in front. Only the click itself, so the clicks stay apart.
  let from = 0;
  while (from < src.length - 1 && Math.abs(src[from]) < 0.02) from++;
  const len = Math.min(src.length - from, Math.round(rate * 0.03)), out = ctx.createBuffer(1, Math.ceil((ms / 1000) * rate) + len, rate), d = out.getChannelData(0);
  for (let t = 0; t <= ms; t += Math.min(95, 26 / Math.max(0.01, 1 - t / ms))) {
    const at = Math.round((t / 1000) * rate), gain = 0.5 + 0.2 * r();
    for (let i = 0; i < len; i++) d[at + i] += src[from + i] * gain * (1 - i / len);
  }
  return out;
}

/** A drum roll that swells. Two sticks, 26 hits a second. */
function drumroll(d: Float32Array, rate: number, ms: number) {
  const r = rng(5), end = ms / 1000;
  let hit = 0;
  for (let t = 0; t < end; t += (1 / 26) * (0.94 + 0.12 * r()), hit++) {
    const vol = (0.45 + 0.55 * (t / end) ** 1.3) * (hit % 2 ? 0.8 : 1) * (0.85 + 0.3 * r()), at = Math.round(t * rate);
    let lp = 0;
    for (let i = 0; i < rate * 0.11 && at + i < d.length; i++) {
      const s = i / rate, n = r() * 2 - 1;
      lp += (n - lp) * 0.25;
      // The skin, and the rattle of the wires under it.
      d[at + i] += vol * 0.6 * (Math.sin(2 * Math.PI * 190 * s) * Math.exp(-s * 45) * 0.8 + (n - lp) * Math.exp(-s * 38) * 0.6);
    }
  }
}
function timed(ctx: BaseAudioContext, name: TimedSound, pop: AudioBuffer, ms: number): AudioBuffer {
  if (name === "spin") return spin(ctx, pop, ms);
  const b = ctx.createBuffer(1, Math.ceil((ms / 1000 + 0.12) * RATE), RATE);
  drumroll(b.getChannelData(0), RATE, ms);
  return b;
}
const isTimed = (n: SoundName): n is TimedSound => n === "spin" || n === "drumroll";

async function buffers(ctx: BaseAudioContext, media: Media) {
  const out = new Map<SoundName, AudioBuffer>();
  for (const n of NAMES) {
    const own = media.sounds?.[n];
    if (own) { out.set(n, await ctx.decodeAudioData(own.slice(0))); continue; }
    const d = synth(n), b = ctx.createBuffer(1, d.length, RATE);
    b.copyToChannel(d as Float32Array<ArrayBuffer>, 0);
    out.set(n, b);
  }
  return { sounds: out, music: media.music ? await ctx.decodeAudioData(media.music.slice(0)) : null };
}

function playOn(ctx: BaseAudioContext, dest: AudioNode, b: AudioBuffer, when: number, gain: number, loop = false) {
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = b; src.loop = loop; g.gain.value = gain;
  src.connect(g).connect(dest); src.start(when);
  return src;
}

/** Live sound in the player. Starts at the first tap, because browsers block it before. */
export class LiveAudio {
  private made = new Map<string, AudioBuffer>();
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private lib: Awaited<ReturnType<typeof buffers>> | null = null;
  muted = false;
  constructor(private media: Media) {}

  async start() {
    if (this.ctx) return;
    try {
      this.ctx = new AudioContext();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 1;
      this.master.connect(this.ctx.destination);
      void this.ctx.resume();
      this.lib = await buffers(this.ctx, this.media);
      if (this.lib.music) playOn(this.ctx, this.master, this.lib.music, 0, 0.5, true);
    } catch { /* No sound is fine. The story still plays. */ }
  }
  play(name: SoundName, gain = 1, ms = 1200) {
    const b = this.sound(name, ms);
    if (this.ctx && this.master && b && this.ctx.state === "running") playOn(this.ctx, this.master, b, 0, gain);
  }
  private sound(name: SoundName, ms: number) {
    if (!isTimed(name)) return this.lib?.sounds.get(name);
    if (!this.ctx || !this.lib) return undefined;
    const key = name + ms;
    if (!this.made.has(key)) this.made.set(key, timed(this.ctx, name, this.lib.sounds.get("pop")!, ms));
    return this.made.get(key);
  }
  mute(on: boolean) { this.muted = on; if (this.master) this.master.gain.value = on ? 0 : 1; }
  pause(on: boolean) { if (this.ctx) void (on ? this.ctx.suspend() : this.ctx.resume()); }
}

/** The sound track of an exported video. */
export async function mix(seconds: number, cues: readonly Placed[], media: Media): Promise<AudioBuffer> {
  const ctx = new OfflineAudioContext(2, Math.ceil(seconds * RATE), RATE);
  const lib = await buffers(ctx, media), limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -6; limiter.ratio.value = 12; limiter.connect(ctx.destination);
  if (lib.music) {
    const src = playOn(ctx, limiter, lib.music, 0, 0.5, true);
    src.stop(seconds);
  }
  for (const c of cues) if (c.at < seconds * 1000) playOn(ctx, limiter, isTimed(c.play) ? timed(ctx, c.play, lib.sounds.get("pop")!, c.ms ?? 1200) : lib.sounds.get(c.play)!, Math.max(0, c.at / 1000), c.gain ?? 1);
  return ctx.startRendering();
}
