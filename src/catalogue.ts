// Everything an AI needs to pick screens, and everything finalise.py needs to check a story.
import { placeCodes, placeNames } from "./geo";
import { screens } from "./screens/_registry";
import { shapes } from "./shapes";

/** The names finalise.py needs to check a map. */
export const places = () => ({ names: placeNames(), codes: placeCodes() });

export function catalogue(music: string[]) {
  return {
    version: 1,
    music,
    shapes: Object.fromEntries(Object.entries(shapes).map(([id, s]) => [id, { about: s.about, fields: s.fields, screens: screens.filter((x) => x.shape === id).map((x) => x.id) }])),
    screens: screens.map((s) => ({ id: s.id, shape: s.shape, about: s.about, goodFor: s.goodFor, seconds: Math.round((s.timing.intro + s.timing.loop) / 100) / 10 })),
  };
}
