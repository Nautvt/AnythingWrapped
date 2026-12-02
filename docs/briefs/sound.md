# Brief: add a sound effect

The names are fixed: `pop`, `slam`, `tick`, `whoosh`, `ding`, `riser`, `rev`. Each has a built-in sound made by code. You replace one with a better recording.

One folder: `assets/sounds/<name>/` with `sound.mp3` and `info.json` (`source`, `licence`).

- Under 1.2 seconds (`rev`: 2.4) and 40 KB, mono, no silence at the start.
- They must sound good together: six sounds from one family.
- Same rules for rights as in `music.md`.

Two sounds have no folder, because they are as long as you say with `ms`:
- `spin`: the `pop`, repeated very fast and slowing down. For numbers that count up.
- `drumroll`: swells until a winner shows.

Need a new name? Ask the owner, because screens and `src/contract.ts` depend on the list.
