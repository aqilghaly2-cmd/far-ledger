# Far Ledger

![Competition](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)
![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/aqilghaly2-cmd/far-ledger/rank.svg)
![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/aqilghaly2-cmd/far-ledger/reward.svg)

**Far Ledger** is a space exploration game for the make.fun bounty
[“Make the best space exploration game”](https://make.fun/bounty/best-space-exploration-game-20261204-1200).

You are the survey cutter of the Cartographers’ Guild, sent into an unlit
sector of ten worlds and eighteen stranger things. Fuel is spent by thrust
alone — drift is free, burning is not — so every route is a decision. Ping
the scanner and listen for what answers; hold station beside a world and
survey it; write every find into the ledger, where the rim pays best in data
and costs most to reach. The Guild also posts three contracts a sector —
odd jobs that pay in data and bend your route toward one kind of world, out
to the rim, or back through the pod fields. Trade data at the Ledger Depot
for fuel, repairs and upgrades, complete the survey charter (6 worlds, 5
anomalies), and the Guild will open the way to a deeper, richer, more
dangerous sector. A dry tank or a broken hull ends the run, and the ledger
closes with your score.

## Play

Open `game/index.html` in a desktop browser (any static file server will
do — `node serve.mjs` serves it locally). No network, no build step.

- **W** thrust · **A/D** steer · **S** brake · **SHIFT** boost
- **SPACE** scanner ping — reveals anomalies for a few seconds
- **E** hold to survey a world or anomaly · press at the Depot to dock
- **Click** the sector map (or the world) to lay a waypoint · **C** clears it
- **M** mute · **P** pause

Everything on screen is drawn and sounded by the game’s own code: the
sector is generated from a seed, the worlds wear their own colours and
rings, and every sound is synthesised with WebAudio. No assets, no libraries.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored library.
- `game/` — the game itself. `index.html` plus one module per job under
  `src/`: `config.js` (every tunable), `world.js` (sector generation),
  `ship.js` (flight and fuel), `scanner.js` (the ping), `discoveries.js`
  (the ledger and survey beam), `contracts.js` (the Guild’s posted work),
  `render.js` (the world), `hud.js` (the interface), `audio.js`
  (synthesised sound), `names.js` (the fiction).
- `screenshots/` — four renders of the game’s own code; the first is the cover.
- `vendor/makefun-game.ts` — the kit’s dossier library, unchanged.

## License

MIT — see `LICENSE`.
