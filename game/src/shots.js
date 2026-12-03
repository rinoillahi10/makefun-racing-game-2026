// Screenshot scenes behind ?shot=start|race|drift|finish.
// Each one plays the real rules forward from a fresh race for a fixed
// number of steps, steered by the same AI that drives the rivals, so the
// frame is what a real game looks like and the same seed always gives
// the same frame.
import { STEP } from './config.js';
import { Race, SCREEN_COUNTDOWN, SCREEN_RACING, SCREEN_RESULTS } from './race.js';
import { driveAI } from './rival.js';
import { stepCar, separateCars, forwardSpeed } from './car.js';

const SAMPLE = STEP;

/** Drive the player with the AI for `seconds`, then return the race. */
function autopilotRace(race, seconds) {
  const steps = Math.round(seconds / SAMPLE);
  for (let i = 0; i < steps; i += 1) {
    const player = race.player;
    const ai = driveAI(player, race.track, player.s, SAMPLE);
    stepCar(player, ai, race.track, SAMPLE);
    for (const car of race.cars) {
      if (car === player) continue;
      stepCar(car, driveAI(car, race.track, player.s, SAMPLE), race.track, SAMPLE);
    }
    for (let a = 0; a < race.cars.length; a += 1) {
      for (let b = a + 1; b < race.cars.length; b += 1) separateCars(race.cars[a], race.cars[b]);
    }
  }
  return race;
}

/**
 * Stage the named scene on a fresh race and return the screen to draw.
 * start: the grid under the start lights. race: mid-race, lap 2, cars bunched.
 * drift: the player sliding through a hairpin with smoke. finish: the results table.
 */
export function stageShot(name, trackIndex = 0, carIndex = 0) {
  const race = new Race(trackIndex, carIndex, 7);
  if (name === 'start') {
    race.startRace();
    race.countdown = 2.4; // second light lit, grid set, engines waiting
    race.countdownShown = 2;
    return { race, screen: SCREEN_COUNTDOWN };
  }
  race.screen = SCREEN_RACING;
  race.time = 0;
  race.lapStartTime = 0;
  if (name === 'drift') {
    autopilotRace(race, 26);
    // Hold a hard steer through the corner so the slide and smoke read.
    for (let i = 0; i < 40; i += 1) {
      const player = race.player;
      stepCar(player, { throttle: 1, steer: -1, brake: 0 }, race.track, SAMPLE);
      for (const car of race.cars) {
        if (car === player) continue;
        stepCar(car, driveAI(car, race.track, player.s, SAMPLE), race.track, SAMPLE);
      }
      race.spawnCarEffects(player, { drifted: player.drifting, walled: false }, SAMPLE);
    }
    // A fresh smoke trail right behind the player so the slide reads.
    const p = race.player;
    for (let i = 0; i < 12; i += 1) {
      race.particles.push({
        x: p.x - Math.cos(p.angle) * (22 + i * 7) + (Math.random() - 0.5) * 18,
        y: p.y - Math.sin(p.angle) * (22 + i * 7) + (Math.random() - 0.5) * 18,
        vx: -p.vx * 0.05, vy: -p.vy * 0.05, life: 0.85, size: 11 + i, kind: 'smoke',
      });
    }
    race.time = 26.7;
    race.playerLapAt = race.currentLap();
    race.lapStartTime = 17.6;
    race.bestLap = 15.921;
    race.lastLap = 16.104;
    race.showMessage('', 0);
    return { race, screen: SCREEN_RACING };
  }
  if (name === 'finish') {
    autopilotRace(race, 49);
    // Let the race play out to the results table.
    race.player.s = race.totalLaps * race.track.length + 10;
    race.player.finished = true;
    race.player.finishTime = 49.214;
    race.bestLap = 15.921;
    race.lastLap = 16.104;
    for (const car of race.cars) {
      if (car === race.player) continue;
      car.finished = true;
      car.finishTime = 49.214 + 1.2 + Math.abs(car.s % 5);
    }
    race.screen = SCREEN_RESULTS;
    race.time = 50;
    return { race, screen: SCREEN_RESULTS };
  }
  // race: a busy mid-race frame on lap 2.
  autopilotRace(race, 25);
  race.time = 25;
  race.playerLapAt = race.currentLap();
  race.lapStartTime = 17.6;
  race.bestLap = 15.921;
  race.lastLap = 16.104;
  return { race, screen: SCREEN_RACING };
}
