// A story that is ready to draw. Knows nothing about the page around it.
import { makeFrame, STAGE, type Cue, type Hit, type ScreenDef, type Tap } from "../contract";
import { Kit } from "../kit/kit";
import { resolveData, safeLocale, type Story } from "../story";
import { theme } from "../theme/echo-pop";

export interface Entry { def: ScreenDef; data: any; scene: any; cues: readonly Cue[] }
export type Ctx = CanvasRenderingContext2D;

export function deepFreeze<T>(v: T): T {
  if (v && typeof v === "object" && !Object.isFrozen(v)) { Object.freeze(v); Object.values(v).forEach(deepFreeze); }
  return v;
}

export function prepareEntry(def: ScreenDef, data: any, kit: Kit): Entry {
  deepFreeze(data);
  const scene = deepFreeze(def.prepare(data, kit));
  return { def, data, scene, cues: typeof def.sounds === "function" ? def.sounds(scene) : def.sounds ?? [] };
}

export class Show {
  readonly entries: Entry[];
  readonly locale: string;
  private kits = new WeakMap<Ctx, Kit>();
  private small?: Ctx;

  constructor(readonly story: Story, screens: readonly ScreenDef[]) {
    this.locale = safeLocale(story.locale);
    const measure = document.createElement("canvas").getContext("2d")!;
    const kit = new Kit(measure, this.locale), byId = new Map(screens.map((s) => [s.id, s]));
    this.entries = story.screens.map((s) => {
      const def = byId.get(s.screen)!;
      return prepareEntry(def, resolveData(def.shape, s.data, story), kit);
    });
  }

  private kit(ctx: Ctx) {
    let k = this.kits.get(ctx);
    if (!k) this.kits.set(ctx, (k = new Kit(ctx, this.locale)));
    return k;
  }

  /** How long the player stays on a screen before it moves on. */
  stay(i: number) { const { intro, loop } = this.entries[i].def.timing; return intro + Math.min(loop, 5000); }

  draw(ctx: Ctx, i: number, t: number, taps: readonly Tap[], sweep?: number) {
    const e = this.entries[i], k = this.kit(ctx), s = ctx.canvas.width / STAGE.W;
    ctx.setTransform(s, 0, 0, s, 0, 0);
    ctx.globalAlpha = 1;
    ctx.save();
    e.def.draw(k, e.scene, makeFrame(t, e.def.timing, taps));
    ctx.restore();
    if (sweep !== undefined && sweep > 0 && sweep < 1) k.sweep(sweep);
  }

  /** Is the screen light at the top? Then the bar of the player needs dark letters. */
  light(i: number): boolean {
    this.small ??= Object.assign(document.createElement("canvas"), { width: 108, height: 192 }).getContext("2d", { willReadFrequently: true })!;
    this.draw(this.small, i, this.entries[i].def.timing.intro, []);
    const p = this.small.getImageData(0, 3, 108, 12).data;
    let sum = 0;
    for (let k = 0; k < p.length; k += 4) sum += 0.2126 * p[k] + 0.7152 * p[k + 1] + 0.0722 * p[k + 2];
    return sum / (p.length / 4) / 255 > 0.6;
  }

  hits(ctx: Ctx, i: number, t: number, taps: readonly Tap[]): Hit[] {
    const e = this.entries[i];
    return e.def.hits?.(this.kit(ctx), e.scene, makeFrame(t, e.def.timing, taps)) ?? [];
  }

  describe(i: number) { const e = this.entries[i]; return e.def.describe(e.data); }
  static readonly half = theme.transitionMs / 2;
}
