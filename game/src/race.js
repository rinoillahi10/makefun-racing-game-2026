// The race itself: states (menu, countdown, racing, results), laps,
// positions, timing, particles and skid marks. The player is cars[0].
import { STEP, TRACKS, CARS, RIVALS, PLAYER_NAME } from './config.js';
import { buildTrack, pointAhead } from './track.js';
import { makeCar, stepCar, separateCars, forwardSpeed } from './car.js';
import { driveAI, pickOffset } from './rival.js';
import { mulberry32 } from './random.js';

export const SCREEN_MENU = 'menu';
export const SCREEN_COUNTDOWN = 'countdown';
export const SCREEN_RACING = 'racing';
export const SCREEN_RESULTS = 'results';

export function ordinal(n) {
  if (n === 1) return '1st';
  if (n === 2) return '2nd';
  if (n === 3) return '3rd';
  return `${n}th`;
}

export function formatTime(t) {
  if (!isFinite(t) || t <= 0) return '--:--.---';
  const m = Math.floor(t / 60);
  const s = t - m * 60;
  return `${m}:${s.toFixed(3).padStart(6, '0')}`;
}

export class Race {
  constructor(trackIndex = 0, carIndex = 0, seed = 7) {
    this.trackIndex = trackIndex;
    this.carIndex = carIndex;
    this.seed = seed;
    this.screen = SCREEN_MENU;
    this.time = 0; // race clock, runs once the lights go out
    this.countdown = 0; // seconds left of the start sequence
    this.countdownShown = 3;
    this.message = '';
    this.messageUntil = 0;
    this.bestLap = 0;
    this.lastLap = 0;
    this.lapStartTime = 0;
    this.lapFlashUntil = 0;
    this.finishShownAt = 0;
    this.resultsAt = 0;
    this.particles = [];
    this.skids = [];
    this.playerLapAt = 1;
    this.reset();
  }

  reset() {
    const def = TRACKS[this.trackIndex];
    this.track = buildTrack(def, this.seed + this.trackIndex * 13);
    const totalLaps = def.laps;
    this.totalLaps = totalLaps;
    const random = mulberry32(this.seed * 31 + this.trackIndex);
    // Grid: four slots behind the start line, two by two.
    const start = this.track.samples[0];
    const h = this.track.headings[0];
    const bx = Math.cos(h);
    const by = Math.sin(h);
    const nx = -Math.sin(h);
    const ny = Math.cos(h);
    const mk = (spec, row, col) => {
      const x = start[0] - bx * (26 + row * 62) + nx * (col === 0 ? -34 : 34);
      const y = start[1] - by * (26 + row * 62) + ny * (col === 0 ? -34 : 34);
      const car = makeCar(spec, x, y, h);
      car.sample = 0;
      car.s = -(26 + row * 62);
      car.racingOffset = pickOffset(random, def.width / 2);
      return car;
    };
    const playerSpec = CARS[this.carIndex];
    const player = mk({ ...playerSpec, name: PLAYER_NAME }, 0, 0);
    const rivals = RIVALS.map((r, i) => mk({ ...r }, Math.floor((i + 1) / 2), (i + 1) % 2));
    // Player starts at the back of the four, so there is a race to win.
    const order = [rivals[0], rivals[1], player, rivals[2]];
    // Re-grid in that order: front row first.
    this.cars = order.map((car, i) => {
      const row = Math.floor(i / 2);
      const col = i % 2;
      car.x = start[0] - bx * (26 + row * 62) + nx * (col === 0 ? -34 : 34);
      car.y = start[1] - by * (26 + row * 62) + ny * (col === 0 ? -34 : 34);
      car.angle = h;
      car.s = -(26 + row * 62);
      return car;
    });
    this.player = this.cars[2];
    this.time = 0;
    this.countdown = 3.6;
    this.countdownShown = 3;
    this.message = '';
    this.bestLap = 0;
    this.lastLap = 0;
    this.lapStartTime = 0;
    this.lapFlashUntil = 0;
    this.finishShownAt = 0;
    this.resultsAt = 0;
    this.particles = [];
    this.skids = [];
    this.playerLapAt = 1;
    this.screen = SCREEN_MENU;
  }

  startRace() {
    this.screen = SCREEN_COUNTDOWN;
    this.countdown = 3.6;
    this.countdownShown = 3;
    this.time = 0;
    this.lapStartTime = 0;
  }

  playerPosition() {
    const sorted = [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.s - a.s;
    });
    return sorted.indexOf(this.player) + 1;
  }

  standings() {
    return [...this.cars].sort((a, b) => {
      if (a.finished && b.finished) return a.finishTime - b.finishTime;
      if (a.finished) return -1;
      if (b.finished) return 1;
      return b.s - a.s;
    });
  }

  currentLap() {
    const lap = Math.floor(this.player.s / this.track.length) + 1;
    return Math.max(1, Math.min(this.totalLaps, lap));
  }

  showMessage(text, seconds = 2.2) {
    this.message = text;
    this.messageUntil = this.time + seconds;
  }

  step(dt, input) {
    if (this.screen === SCREEN_MENU || this.screen === SCREEN_RESULTS) return;
    if (this.screen === SCREEN_COUNTDOWN) {
      this.countdown -= dt;
      const shown = Math.ceil(this.countdown - 0.6);
      if (shown !== this.countdownShown && shown >= 1) this.countdownShown = shown;
      if (this.countdown <= 0.6 && this.countdownShown !== 0) {
        this.countdownShown = 0; // GO
        this.showMessage('GO!', 1);
      }
      if (this.countdown <= 0) {
        this.screen = SCREEN_RACING;
        this.time = 0;
        this.lapStartTime = 0;
      }
      return;
    }
    // Racing.
    this.time += dt;
    const player = this.player;
    const drive = {
      throttle: input.up ? 1 : input.down ? -1 : 0,
      steer: (input.left ? -1 : 0) + (input.right ? 1 : 0),
      brake: input.brake ? 1 : 0,
    };
    const ev = stepCar(player, drive, this.track, dt);
    this.spawnCarEffects(player, ev, dt);
    for (const car of this.cars) {
      if (car === player) continue;
      const ai = driveAI(car, this.track, player.s, dt);
      const ev2 = stepCar(car, ai, this.track, dt);
      this.spawnCarEffects(car, ev2, dt);
    }
    // Car-to-car contact.
    for (let i = 0; i < this.cars.length; i += 1) {
      for (let j = i + 1; j < this.cars.length; j += 1) separateCars(this.cars[i], this.cars[j]);
    }
    // Lap bookkeeping for the player.
    const lap = this.currentLap();
    if (lap !== this.playerLapAt) {
      this.playerLapAt = lap;
      this.lastLap = this.time - this.lapStartTime;
      this.lapStartTime = this.time;
      if (this.bestLap === 0 || this.lastLap < this.bestLap) this.bestLap = this.lastLap;
      if (lap <= this.totalLaps) {
        this.showMessage(lap === this.totalLaps ? 'FINAL LAP' : `LAP ${lap}`, 2);
        this.lapFlashUntil = this.time + 1.6;
      }
    }
    // Finish: player crosses the line after the last lap.
    const raceLen = this.totalLaps * this.track.length;
    for (const car of this.cars) {
      if (!car.finished && car.s >= raceLen) {
        car.finished = true;
        car.finishTime = this.time;
        if (car === player) {
          this.showMessage('FINISH!', 3);
          this.finishShownAt = this.time;
        }
      }
    }
    if (player.finished && this.resultsAt === 0) {
      const allDone = this.cars.every((c) => c.finished);
      if (allDone || this.time - this.finishShownAt > 12) {
        this.resultsAt = this.time;
        this.screen = SCREEN_RESULTS;
      }
    }
    // Particles and skid marks age.
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
      p.size += dt * 26;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
    for (const s of this.skids) s.life -= dt;
    this.skids = this.skids.filter((s) => s.life > 0);
  }

  spawnCarEffects(car, ev, dt) {
    if (ev.drifted || (car.offTrack && Math.abs(forwardSpeed(car)) > 200)) {
      const bx = car.x - Math.cos(car.angle) * 20;
      const by = car.y - Math.sin(car.angle) * 20;
      this.particles.push({
        x: bx + (Math.random() - 0.5) * 14, y: by + (Math.random() - 0.5) * 14,
        vx: -car.vx * 0.08 + (Math.random() - 0.5) * 30, vy: -car.vy * 0.08 + (Math.random() - 0.5) * 30,
        life: 1.0, size: 12, kind: ev.walled ? 'spark' : 'smoke',
      });
      if (ev.drifted) {
        this.skids.push({ x1: car.x, y1: car.y, x2: car.x - car.vx * dt * 2, y2: car.y - car.vy * dt * 2, life: 5 });
      }
    }
    if (ev.walled) {
      for (let i = 0; i < 8; i += 1) {
        this.particles.push({
          x: car.x, y: car.y,
          vx: (Math.random() - 0.5) * 260, vy: (Math.random() - 0.5) * 260,
          life: 0.4, size: 3, kind: 'spark',
        });
      }
    }
  }
}
