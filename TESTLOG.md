# Lantern Tide — test log

Built 2026-12-13 for make.fun `best-fishing-game-20261213-1200` (entry fee verified
`entryFeeUsd: null` on the public API before building and again before submitting).

## What was checked

- `node --check game/src/main.js` — syntax clean.
- Served with `node serve.ts` and play-tested in headless Chrome (CDP-driven,
  real input path through the game's own state hook): title → aim → charge
  (power 0.77) → cast → sink → bite → strike hooked a Brine Bass → tension
  duel (reel under 0.62 tension, ease off above) → **caught**, creel counted
  1 fish and the day log recorded it. No page errors after the inline
  data-URI favicon (the only 404 was the browser's default favicon request).
- Screenshots `1-cover.jpg` … `4-night.jpg` are real 1280×720 Chrome renders
  of the game's own `?shot=` staging (dusk leap with the fish on the line,
  mid-water tension duel in rain, the wharf ledger with counted catch + day
  log + order board, deep-night Old Bell Leviathan under the storm lantern).
  Cover shows water, the line, a fish on the end of it, "7 caught today" and
  the creel worth; the ledger shot shows the log and shop that price the day.
- `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` run twice into two
  directories: byte-identical output (`diff -r` clean), `dossier.json`
  written with cover + 4 images + source text, well under the caps
  (each screenshot ≈ 105 KB < 256 KiB).
- Game files make no network requests: `game/index.html` loads only
  `src/main.js`; all art is canvas code, all sound is WebAudio synthesis.
