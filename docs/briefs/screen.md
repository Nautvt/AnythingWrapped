# Brief: build a screen

You build one animation. You work only in `src/screens/<your-screen>/`.

## Start
```
npm run new-screen podium ranking
```
Read first: `src/contract.ts`, your shape in `src/shapes/index.ts`, the comments in `src/kit/kit.ts`, and one finished screen such as `src/screens/top-list-tunnel/screen.ts`.

## The stage
- Always 1080 x 1920.
- Text people must read stays inside `kit.safe`. Phones and apps cover the rest.
- The player puts progress bars and buttons on top. Don't draw those.

## The rules
1. `prepare` measures and fits all text, once. `draw` only draws.
2. `draw` is pure. Same scene and time, same picture. No counters, no clocks, no `Math.random`.
3. All entrances are done at `timing.intro`.
4. After that comes a loop without a jump. For endless motion use only `f.phase` (0 to 1) or `f.turn(n)` with a whole number.
5. Only colour names from the theme. Only kit tools.
6. Show all fields of your shape, also the optional ones. Use the data as it is: no made-up text or numbers.
7. Short words you must add yourself are not allowed, because a story can be in any language.

Does the shape's sample not suit your screen? Add a `sample` to your screen, with only the fields that differ: `sample: { value: { value: 1236.4, format: "currency:EUR" }, unit: "on coffee" }`.

## The look: Echo Pop
- One ground colour per screen, full bleed. Give your screen a different ground than its neighbours in the catalogue.
- One echo word or number per screen. It is the punchline.
- One signature motion per screen: ribbon, slinky or tunnel. Or none, and one strong idea of your own.
- Entrances snap (`kit.snap`). Backgrounds move slowly, text moves fast.
- Every edge is hard. No gradients, glows or blur.
- Cobalt suits hero numbers, tangerine rankings, bubblegum moments, ink anything.

## Taps
Make it do something when tapped, if it fits. `hits` says where, `f.since("id")` says how long ago. At least 110 x 110. The outer 12% left and right always turns the page.

## Done means
- `npm run check <name> -- --all` passes. Letters and emojis are not equally wide in every browser.
- You looked at `npm run gallery <name>` yourself: normal, longest, one long word, shortest, accents. All look designed, not just "not broken".
- It doesn't look like an existing screen with other words.

The owner decides on the gallery picture. Passing the check is not enough.
