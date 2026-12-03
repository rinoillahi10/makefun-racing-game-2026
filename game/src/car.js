// One racing car: arcade physics with drift, off-track drag and wall rubs.
// The car keeps a velocity vector; the heading turns toward where the driver
// steers, and grip decides how fast the velocity follows the heading —
// low grip at speed with hard steering is a drift, with smoke and slide.
import { STEP } from './config.js';
import { nearestSample, lateralOffset } from './track.js';

export function makeCar(spec, x, y, angle) {
  return {
    name: spec.name,
    body: spec.body,
    color: spec.color,
    top: spec.top,
    accel: spec.accel,
    grip: spec.grip,
    steerRate: spec.steer,
    skill: spec.skill ?? 1,
    x,
    y,
    angle,
    vx: 0,
    vy: 0,
    sample: 0,
    s: 0, // distance travelled along the track, signed
    lap: 1,
    finished: false,
    finishTime: 0,
    offTrack: false,
    drifting: false,
    slip: 0, // angle between heading and velocity, radians
    wallHit: 0, // cooldown timer after a wall rub
    steerVis: 0, // smoothed steering for the wheels' drawing
  };
}

/** Forward speed along the car's heading. */
export function forwardSpeed(car) {
  return car.vx * Math.cos(car.angle) + car.vy * Math.sin(car.angle);
}

/** Lateral speed across the car's heading (the slide). */
export function lateralSpeed(car) {
  return -car.vx * Math.sin(car.angle) + car.vy * Math.cos(car.angle);
}

/**
 * Step one car. `drive` is { throttle: -1..1, steer: -1..1, brake: 0..1 }.
 * Returns events the race layer turns into effects: { drifted, walled }.
 */
export function stepCar(car, drive, track, dt = STEP) {
  const events = { drifted: false, walled: false };
  const fwd = forwardSpeed(car);
  const halfW = track.def.width / 2;
  // The sample before this step moves: distance travelled is measured
  // against it at the end, so the lap counter can see the car advance.
  const prevSample = car.sample;

  // Nearest centreline sample and off-track check.
  car.sample = nearestSample(car.x, car.y, track.samples, car.sample);
  const lat = lateralOffset(track, car.sample, car.x, car.y);
  car.offTrack = Math.abs(lat) > halfW + 6;

  // Engine and brakes along the heading.
  const top = car.top * car.skill * (car.bandTop ?? 1);
  if (drive.throttle > 0) {
    const pull = car.accel * drive.throttle * Math.max(0, 1 - fwd / top);
    car.vx += Math.cos(car.angle) * pull * dt;
    car.vy += Math.sin(car.angle) * pull * dt;
  } else if (drive.throttle < 0) {
    if (fwd > 12) {
      const pull = car.accel * 1.6 * -drive.throttle;
      car.vx -= Math.cos(car.angle) * pull * dt;
      car.vy -= Math.sin(car.angle) * pull * dt;
    } else {
      const pull = car.accel * 0.55 * -drive.throttle;
      car.vx += Math.cos(car.angle) * pull * dt;
      car.vy += Math.sin(car.angle) * pull * dt;
    }
  }
  if (drive.brake > 0 && fwd > 0) {
    const pull = car.accel * 2.1 * drive.brake;
    car.vx -= Math.cos(car.angle) * pull * dt;
    car.vy -= Math.sin(car.angle) * pull * dt;
  }

  // Steering: turn rate falls with speed; hard steering at speed drifts.
  const speedAbs = Math.hypot(car.vx, car.vy);
  const steerAuthority = 1 / (1 + speedAbs / 260);
  const hardSteer = Math.abs(drive.steer) > 0.72 && speedAbs > 260;
  const gripNow = car.grip * (car.offTrack ? 0.55 : 1) * (hardSteer ? 0.55 : 1);
  car.angle += drive.steer * car.steerRate * steerAuthority * dt * (fwd < -5 ? -1 : 1);
  car.steerVis += (drive.steer - car.steerVis) * Math.min(1, dt * 10);

  // Velocity follows the heading by the grip; the rest is slide.
  const f2 = forwardSpeed(car);
  const l2 = lateralSpeed(car);
  const keep = Math.min(1, gripNow * 9 * dt + 0.12);
  const newLat = l2 * (1 - keep);
  const newFwd = f2 * (1 - 0.12 * dt) - (car.offTrack ? f2 * 0.55 * dt : 0);
  car.vx = Math.cos(car.angle) * newFwd - Math.sin(car.angle) * newLat;
  car.vy = Math.sin(car.angle) * newFwd + Math.cos(car.angle) * newLat;

  // Drag and the top-speed cap.
  const sp = Math.hypot(car.vx, car.vy);
  const cap = top * (car.offTrack ? 0.55 : 1.02);
  if (sp > cap) {
    car.vx *= cap / sp;
    car.vy *= cap / sp;
  }

  car.x += car.vx * dt;
  car.y += car.vy * dt;

  // Walls: the asphalt edge pushes the car back and scrubs speed.
  car.sample = nearestSample(car.x, car.y, track.samples, car.sample);
  const lat2 = lateralOffset(track, car.sample, car.x, car.y);
  const limit = halfW + 16;
  if (Math.abs(lat2) > limit) {
    const h = track.headings[car.sample];
    const push = Math.abs(lat2) - limit;
    const sign = Math.sign(lat2);
    car.x += Math.sin(h) * sign * push;
    car.y -= Math.cos(h) * sign * push;
    // Kill the outward velocity component.
    const nx = -Math.sin(h) * sign;
    const ny = Math.cos(h) * sign;
    const out = car.vx * nx + car.vy * ny;
    if (out > 0) {
      car.vx -= nx * out * 1.35;
      car.vy -= ny * out * 1.35;
      if (out > 90 && car.wallHit <= 0) {
        events.walled = true;
        car.wallHit = 0.35;
      }
    }
  }
  if (car.wallHit > 0) car.wallHit -= dt;

  // Drift state: big slip angle at speed, with smoke.
  const slip = Math.atan2(lateralSpeed(car), Math.abs(forwardSpeed(car)) + 1);
  car.slip = slip;
  car.drifting = Math.abs(slip) > 0.24 && speedAbs > 240;
  if (car.drifting) events.drifted = true;

  // Distance travelled along the track (signed, wraps at the start line).
  const next = nearestSample(car.x, car.y, track.samples, car.sample);
  let delta = next - prevSample;
  if (delta > track.count / 2) delta -= track.count;
  if (delta < -track.count / 2) delta += track.count;
  car.s += delta * track.segLen;
  car.sample = next;
  return events;
}

/** Push two overlapping cars apart so they cannot drive through each other. */
export function separateCars(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const d = Math.hypot(dx, dy);
  const min = 44;
  if (d === 0 || d >= min) return;
  const push = (min - d) / 2;
  const ux = dx / d;
  const uy = dy / d;
  a.x -= ux * push;
  a.y -= uy * push;
  b.x += ux * push;
  b.y += uy * push;
  const rel = (b.vx - a.vx) * ux + (b.vy - a.vy) * uy;
  if (rel < 0) {
    a.vx += ux * rel * 0.5;
    a.vy += uy * rel * 0.5;
    b.vx -= ux * rel * 0.5;
    b.vy -= uy * rel * 0.5;
  }
}
