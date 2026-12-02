// Draws a sticker: a drawing with a cut-out border and a hard shadow.
import type { Kit } from "../kit/kit";
import type { Color } from "../theme/echo-pop";
import { icons } from "./icons";

export type { Kit, Color };
export const hasIcon = (name: string) => Object.prototype.hasOwnProperty.call(icons, name);

export interface StickerOptions {
  x: number; y: number;
  /** Width and height on the stage. */
  size: number;
  rotate?: number; scale?: number; scaleX?: number; scaleY?: number; alpha?: number;
  /** Hard shadow. Default ink. null for none. */
  shadow?: Color | null;
  /** Echo copies behind it, front to back. Replaces the shadow. */
  echo?: readonly Color[];
  /** Cut-out border. Default cream. null for none. */
  border?: Color | null;
  /** Show only this part, from the left, 0 to 1. Of the rest only the outline stays, filled with `rest`. */
  part?: number;
  rest?: Color;
}

/** The outline of the whole drawing in one colour. */
function shape(kit: Kit, name: string, color: Color, grow: number) {
  for (const p of icons[name] ?? icons.star) {
    const w = (p.width ?? 4.5) + grow;
    if (p.fill) kit.svg(p.d, w > 0 ? { fill: color, stroke: color, width: w } : { fill: color });
    else if (w > 0) kit.svg(p.d, { stroke: color, width: w });
  }
}

export function sticker(kit: Kit, name: string, o: StickerOptions) {
  const border = o.border === undefined ? "cream" : o.border, grow = border ? 9 : 0, step = 5;
  kit.at({ x: o.x, y: o.y, rotate: o.rotate, scale: (o.size / 100) * (o.scale ?? 1), scaleX: o.scaleX, scaleY: o.scaleY, alpha: o.alpha }, () => {
    kit.at({ x: -50, y: -50 }, () => {
      const back = o.echo ?? (o.shadow === null ? [] : [o.shadow ?? "ink"]);
      for (let i = back.length - 1; i >= 0; i--) kit.at({ x: step * (i + 1), y: step * (i + 1) }, () => shape(kit, name, back[i], grow));
      const whole = () => {
        if (border) shape(kit, name, border, grow);
        for (const p of icons[name] ?? icons.star) kit.svg(p.d, p.width === 0 ? { fill: p.fill } : { fill: p.fill, stroke: p.stroke, width: p.width });
      };
      if (o.part === undefined || o.part >= 1) return whole();
      shape(kit, name, "ink", grow);
      if (o.rest) shape(kit, name, o.rest, grow ? grow - 6 : -4);
      if (o.part > 0) kit.clip(-12, -12, 12 + 100 * o.part, 124, whole);
    });
  });
}
