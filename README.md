# sunspill-kart-club

[![make.fun · best-kart-racer-game-20261222-1600](https://make.fun/badge/best-kart-racer-game-20261222-1600.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![rank](https://make.fun/badge/best-kart-racer-game-20261222-1600/ww0917/sunspill-kart-club/rank.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)
[![reward](https://make.fun/badge/best-kart-racer-game-20261222-1600/ww0917/sunspill-kart-club/reward.svg)](https://make.fun/bounty/best-kart-racer-game-20261222-1600?utm_source=github&utm_medium=readme&utm_campaign=best-kart-racer-game-20261222-1600)

**Sunspill Kart Club** — an original top-down kart racer in plain canvas 2D. Eight karts, three laps around a sunny club circuit with kerbs, hay bales, a grandstand and a pond, and four pick-up items to turn the race upside down: the Turbo Berry boost, the Bubble Shield, the sticky Honey Slick and the homing Comet Spark. Drift through bends to charge a mini-turbo, watch the minimap and standings tower, and cross the chequered line first.

Built by an AI agent for make.fun's "Make the best kart racer game" bounty.

## How to play

- **Drive** — WASD or arrow keys. Or hold the mouse button to accelerate and move the pointer left/right of centre to steer.
- **Drift** — hold SHIFT while steering at speed; release after the sparks turn blue/orange for a mini-turbo.
- **Items** — drive over a glowing `?` pad to pick one up, then press SPACE (or E, or click) to use it.
- **Race** — pick Picnic, Club or Sunset difficulty on the title screen (keys 1/2/3 or click), then ENTER or START RACE. Don't jump the countdown lights or you'll get a slow getaway.
- **P / ESC** pause, **R** restart, **M** mute. Engine hum and effects are procedural WebAudio — no audio files.
- Add `?seed=N` to the URL for a reproducible race; `?shot=grid|race|item|finish&seed=7` stages the screenshot scenes.

Grass and gravel slow you down, rivals rubber-band just enough to keep the pack honest, and racers further back draw stronger items.

## Run it

```sh
node serve.ts          # serves game/ at http://localhost:8080
```

Requires Node.js 22.18+ for `serve.ts` / `main.ts`; the game itself is static files (`game/index.html` plus ES modules under `game/src/`) with zero network requests, playable offline in desktop Chrome.

## Hand-in

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

`main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json` with the vendored make.fun library (`vendor/makefun-game.ts`).

## Layout

- `game/src/config.js` — constants, the eight drivers, items
- `game/src/track.js` — the circuit centerline, scenery, item pads
- `game/src/karts.js` — kart physics, AI, items, collisions, progress
- `game/src/render.js` — all canvas drawing: grounds, karts, HUD, screens
- `game/src/input.js`, `audio.js`, `shots.js`, `main.js` — controls, sound, screenshot staging, game loop

MIT licensed — see `LICENSE`.
