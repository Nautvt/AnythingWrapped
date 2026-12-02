# Brief: add stickers

Stickers are drawings screens can use. They are code, not images, so they stay sharp and small.

One file: `assets/stickers/<name>.json`

```json
{ "about": "headphones", "source": "own work", "licence": "CC0 1.0", "box": [100, 100],
  "layers": [ { "d": "M10 50 C10 20 90 20 90 50", "stroke": "ink", "width": 8 }, { "d": "M5 50 h20 v30 h-20 z", "fill": "tangerine" } ] }
```
- `d` is SVG path data. Colours are theme names.
- 2 to 8 layers. Thick ink outline, flat fills, hard edges.
- No logos, brands, real people or album covers.

A screen draws a layer with `kit.svg(d, { fill, stroke, width })` inside `kit.at(...)`. Copy the layers you use into your screen folder.
