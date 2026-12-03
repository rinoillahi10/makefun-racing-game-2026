// The rival drivers: each follows the racing line with its own nerve,
// brakes for the corner ahead, and rubber-bands gently so the field
// stays close for a whole race instead of spreading out.
import { pointAhead } from './track.js';
import { forwardSpeed } from './car.js';

/** Steering + throttle for one AI car this step. `playerS` is the player's distance, for rubber-banding. */
export function driveAI(car, track, playerS, dt) {
  const look = 26;
  const [tx, ty] = pointAhead(track, car.sample, look, car.racingOffset ?? 0);
  const want = Math.atan2(ty - car.y, tx - car.x);
  let diff = want - car.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steer = Math.max(-1, Math.min(1, diff * 2.4));

  // Corner ahead: how much heading change is coming, and brake for it.
  const corner = Math.abs(track.curvature[(car.sample + 30) % track.count]);
  const speed = Math.abs(forwardSpeed(car));
  const cornerSpeed = 620 - corner * 900; // sharp corner -> slow down a lot
  let throttle = 1;
  let brake = 0;
  if (speed > Math.max(190, cornerSpeed)) {
    throttle = 0;
    brake = 1;
  }
  // Rubber-band: a rival behind the player finds a little extra pace,
  // one far ahead eases off, so the pack never strings out.
  const gap = playerS - car.s;
  const band = Math.max(-0.07, Math.min(0.09, gap / 9000));
  car.bandTop = 1 + band;
  return { throttle, steer, brake };
}

/** A fresh racing-line offset for a rival, so they do not all queue up. */
export function pickOffset(random, halfWidth) {
  return (random() * 2 - 1) * halfWidth * 0.55;
}
