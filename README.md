# Desert Canyon Rally

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/berkahmuse/racing-1203-berkahmuse/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/berkahmuse/racing-1203-berkahmuse/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A top-down desert rally in the browser: a dusty dirt loop through a sun-baked
canyon, cacti and rocks waiting at the edge of the racing line, six sequential
checkpoints a lap, gold boost pads, three rival buggies that stay close, and a
checkered finish line that decides three laps of racing.

## Play

Open `game/index.html` from any static server, or run:

```sh
node serve.ts
# http://localhost:8412
```

- **W / ↑** accelerate, **S / ↓** brake and reverse
- **A D / ← →** steer, **Space** handbrake drift
- **Mouse hold** steers toward the pointer and accelerates
- **R** restart, **Enter** start

Off the dirt the sand drags hard and kicks up dust; handbrake drifts throw
skid marks. The HUD shows lap, position, race time, best lap, checkpoint,
speed in km/h, boost charge and a live minimap. Engine hum and checkpoint
chimes are generated with WebAudio — no audio files, no network, fully offline.

## Layout

- `game/` — the playable static game (`index.html` + `src/` modules:
  `track.js` geometry and scenery, `cars.js` physics and rivals,
  `render.js` canvas art, `audio.js` sound, `main.js` race loop)
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `screenshots/` — real renders of the game running
- `serve.ts` — local play-test server on port 8412

Entered in the make.fun bounty:
https://make.fun/bounty/best-racing-game-20261202-2000

MIT licensed — see `LICENSE`.
