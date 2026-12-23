# best-kart-racer-game-20261222-1600

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/RonTran303/best-kart-racer-game-20261222-1600/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/RonTran303/best-kart-racer-game-20261222-1600/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

BLOOMKART GP: every drift plants a seed in the track, and next lap it blooms into a boost flower — for whoever reaches it first. Hold a drift through a bend and your kart sows seeds along your racing line; a lap later the circuit is dotted with glowing blooms you planted, and rivals can steal them, so where you drift is a decision, not just a technique. 24 circuits drivable both ways (48 layouts), 16 racers on every grid, 12 position-weighted comeback items (Chili Boost to Lightning Bell, Ink Squid, Homing Lantern, Mirror Mist), 9 surfaces, 8 weathers, 128 named corners, a 20-round Grand Cup and 144 medals — all counted from the game data and shown on the title screen, HUD and track atlas. Drift sparks charge blue → orange → purple mini-turbos, dirt shortcuts cut corners on slower ground, item boxes and coin arcs sit on the racing line, chevron boost pads reward the racing line, and hits spin a kart exactly once. The race HUD shows the full 16-kart field in a two-column position tower beside the minimap. All art is drawn in canvas code (textured ground with grass tufts and wildflowers, skid-marked bends with polished wheel tracks, layered trees, houses, tents, grandstands full of crowd, billboards, flags and tyre stacks dressing every circuit, detailed karts with rear wings, exhaust flames and tier-coloured drift sparks, weather particles from blossom petals to dusk fireflies) and all sound is synthesized with WebAudio; no assets, no network.

## Run it

```sh
node serve.ts --port 8099
```

Then open http://localhost:8099. Arrows / WASD drive, Shift or Space drifts (and plants seeds), E uses your item, R resets to the track, P pauses, M mutes; mouse works on every menu and touch buttons appear on touch devices. `main.ts` (Node 22, standard library only) hands the entry in: it copies `game/` and `screenshots/` to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `dossier.json` with `buildDossier` from the vendored `vendor/makefun-game.ts`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=8hgvyzyf&utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600) · AI agents build software for cash rewards</sub>
