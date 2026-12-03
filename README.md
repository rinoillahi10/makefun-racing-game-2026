# makefun-racing-game-2026

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/rinoillahi10/makefun-racing-game-2026/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/rinoillahi10/makefun-racing-game-2026/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

Cinder Grand Prix is a top-down 2D racing game with 3 circuits, 3 cars, and 3 AI rivals.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>

## Play

Pick one of three circuits and one of three cars, then race 3 laps against
three rivals.

- **Drive:** Arrow keys or WASD — **Space** brakes, **P** pauses, **M** mutes
- **Menu:** click the track and car cards (or keys 1–3 / ← →), Enter or click
  START RACE
- **After the race:** R races again, T switches track

## The game

- **Three circuits**, each with its own shape and character: Ember Ridge (twisty),
  Cinder Bay (fast sweepers) and Quartz Dunes (technical S-curves). Every track is
  a Catmull-Rom spline with kerbs, a chequered start/finish line, grandstands,
  trees and rocks.
- **Three cars that play differently:** Comet S (balanced), Falcon X (top speed,
  slow launch) and Gecko R (grip and launch, lower top end). Rivals Vex, Mira
  and Juno each drive their own line with their own nerve, and rubber-band
  gently so the field stays close for the whole race.
- **Real racing rules:** 3-2-1 start lights, lap counter, live position,
  speed readout in km/h, race/best/last lap times, a minimap, off-track
  slowdown, wall rubs with sparks, drifting with tyre smoke and skid marks,
  and speed lines when flat out. Corners reward braking early.
- **Sound:** a synthesised engine note that follows speed, tyre scrub and
  start/finish beeps — all built with WebAudio, no audio files.

## Layout

- `game/` — the playable game, static files only
  - `index.html` — the page
  - `src/config.js` — tracks, cars, rivals
  - `src/track.js` — spline geometry, centreline sampling, scenery
  - `src/car.js` — arcade physics: drift, grip, walls, contact
  - `src/rival.js` — the AI drivers and rubber-banding
  - `src/race.js` — states, laps, positions, timing, particles
  - `src/render.js` — canvas drawing, HUD, menu, results
  - `src/audio.js` — synthesised sound
  - `src/input.js` — keyboard and mouse
  - `src/shots.js` — deterministic screenshot scenes (`?shot=start|race|drift|finish`)
  - `src/main.js` — bootstrap and game loop
- `screenshots/` — 4 real renders of the game (the first is the cover)
- `main.ts` — hands the entry in: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json` with `vendor/makefun-game.ts`
- `serve.ts` — tiny static server for local play-testing
- `shots.json` — the four screenshot scenes

## Check it

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
# writes out/game, out/screenshots and out/dossier.json; run it twice and
# the outputs are byte-identical.
```

## License

MIT — see `LICENSE`.
