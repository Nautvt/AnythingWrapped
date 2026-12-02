# Brief: add music

One folder: `assets/music/<name>/` with `track.mp3` and `info.json`.

- 45 to 90 seconds, loops without a gap, under 1.5 MB (96 to 128 kbps).
- No voice, so it works in every language. No slow start: it is loud enough from second one.
- Own work, or CC0. **No** "free to use" without a written licence, no samples from songs, no AI model whose terms forbid sharing.

```json
{ "title": "Club 120", "mood": "loud, happy", "bpm": 120, "source": "who made it, or the link", "licence": "CC0 1.0", "proof": "link to or text of the licence" }
```
`source` and `licence` are required, the build stops without them. After `npm run build` the name is in `dist/catalogue.json`.
