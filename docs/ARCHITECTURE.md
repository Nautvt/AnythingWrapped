# How it is built

```
data ──> RESEARCH ──> story.json ──> finalise.py ──> wrapped.html
         (AI + code)  (AI writes)                    web link
                                                     video
```

## Three words

| Word | Means | Where |
|---|---|---|
| Shape | What data goes in | `src/shapes/index.ts` |
| Screen | One animation for a shape | `src/screens/<name>/screen.ts` |
| Theme | Colours, fonts, motion rules | `src/theme/echo-pop.ts` |

All screens of one shape take the same input. So you can swap them, and a new screen never breaks an old story.

## Who does what

| Part | Job | Must not |
|---|---|---|
| Screen | Draw the picture at time t | Know about pages, buttons or the internet |
| Kit, `src/kit` | All drawing tools | Know about stories |
| Player, `src/player` | Progress, taps, sound, saving | Draw into the picture |
| Story, `src/story.ts` | Check the story, fill in facts | Draw |
| Comparisons, `src/compare` | Find something known that is as big as a number | Guess sizes: each has a source |
| Map, `src/geo` | Find places and draw outlines | Use the internet |
| `finalise.py` | The same checks, then build the file | Change what things look like |

## Why a canvas

A browser can't reliably turn moving HTML into a video. From a canvas it can. Live view, picture and video all use the same drawing code, so they are the same.

This only works if a screen is a **pure drawing**: same input and same time, same picture.

## Commands

| Command | Does |
|---|---|
| `npm install` | Once. Only builders need it. |
| `npm run new-screen podium ranking` | Starts a screen |
| `npm run check podium` | Tests one screen |
| `npm run check -- --all` | Tests all screens, also in Safari's engine and Firefox |
| `npm run gallery podium` | Makes `.cache/gallery.html` to look at |
| `npm test` | Tests the story rules, in the player and in `finalise.py` |
| `node tools/e2e.mjs` | Clicks through a finished story in three browsers |
| `npm run build` | Makes `dist/` |

First time: `npx playwright install chromium webkit firefox`. The last two commands before a release need `ffprobe` too.

## Working with many agents

- One agent, one folder. Don't touch the rest.
- Shapes, kit, theme, player and tools belong to the owner. Need something there? Ask.
- **Don't commit `dist/`.** The owner builds it after merging, so agents never clash in it.
- `src/screens/_registry.ts` is made by the tools.
- A screen that doesn't compile is left out with a warning. It can't break the others.

## Adding a story rule

Change `src/story.ts` **and** `finalise.py`, and add a case to `tools/test.mjs`. The test fails when the two disagree.
