// Track geometry: a closed Catmull-Rom spline through the control points,
// sampled into a dense polyline the cars, the AI and the renderer all share.
import { mulberry32 } from './random.js';

const SAMPLES_PER_SEGMENT = 48;

/** One Catmull-Rom point between p1 and p2, with p0/p3 as neighbours. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

/**
 * Build a track from its definition: dense samples with position, heading,
 * cumulative distance and curvature, plus deterministic scenery (trees,
 * rocks, grandstand spots) placed off the asphalt.
 */
export function buildTrack(def, seed = 7) {
  const pts = def.points;
  const n = pts.length;
  const samples = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let k = 0; k < SAMPLES_PER_SEGMENT; k += 1) {
      samples.push(catmullRom(p0, p1, p2, p3, k / SAMPLES_PER_SEGMENT));
    }
  }
  // Cumulative distance and heading per sample.
  let length = 0;
  const dist = new Array(samples.length).fill(0);
  for (let i = 1; i <= samples.length; i += 1) {
    const a = samples[i - 1];
    const b = samples[i % samples.length];
    length += Math.hypot(b[0] - a[0], b[1] - a[1]);
    dist[i % samples.length] = length;
  }
  const count = samples.length;
  const headings = samples.map((s, i) => {
    const nx = samples[(i + 1) % count];
    const px = samples[(i - 1 + count) % count];
    return Math.atan2(nx[1] - px[1], nx[0] - px[0]);
  });
  // Curvature: heading change over the next ~90 world units, for braking.
  const curvature = samples.map((s, i) => {
    const ahead = headings[(i + 14) % count];
    const here = headings[i];
    let d = ahead - here;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  });
  const segLen = length / count;

  // Scenery: deterministic, kept clear of the asphalt.
  const random = mulberry32(seed);
  const scenery = [];
  for (let i = 0; i < 260; i += 1) {
    const x = random() * 2600;
    const y = random() * 1900;
    const near = nearestSample(x, y, samples, 0);
    const d = Math.hypot(x - samples[near][0], y - samples[near][1]);
    if (d < def.width / 2 + 46) continue;
    scenery.push({ x, y, r: 10 + random() * 16, kind: random() < 0.72 ? 'tree' : 'rock', wob: random() * Math.PI * 2 });
  }
  // Grandstands near the start line, on the outside of the first straight.
  const start = samples[0];
  const h0 = headings[0];
  const nx = Math.cos(h0 + Math.PI / 2);
  const ny = Math.sin(h0 + Math.PI / 2);
  const stands = [];
  for (let i = 0; i < 5; i += 1) {
    stands.push({ x: start[0] + nx * (def.width / 2 + 120) - Math.cos(h0) * (i - 2) * 130, y: start[1] + ny * (def.width / 2 + 120) - Math.sin(h0) * (i - 2) * 130, angle: h0 });
  }

  return { def, samples, headings, curvature, dist, length, segLen, count, scenery, stands };
}

/** Index of the sample nearest (x, y), searching a window around `hint`. */
export function nearestSample(x, y, samples, hint) {
  const count = samples.length;
  let best = hint % count;
  let bestD = Infinity;
  const span = 24;
  for (let o = -span; o <= span; o += 1) {
    const i = (((hint + o) % count) + count) % count;
    const dx = samples[i][0] - x;
    const dy = samples[i][1] - y;
    const d = dx * dx + dy * dy;
    if (d < bestD) {
      bestD = d;
      best = i;
    }
  }
  return best;
}

/** Signed distance from (x, y) to the centreline at sample `i` (positive = left). */
export function lateralOffset(track, i, x, y) {
  const s = track.samples[i];
  const h = track.headings[i];
  const dx = x - s[0];
  const dy = y - s[1];
  return dx * -Math.sin(h) + dy * Math.cos(h);
}

/** Point on the centreline `ahead` samples past `i`, shifted sideways by `lat`. */
export function pointAhead(track, i, ahead, lat) {
  const j = (((i + ahead) % track.count) + track.count) % track.count;
  const s = track.samples[j];
  const h = track.headings[j];
  return [s[0] - Math.sin(h) * lat, s[1] + Math.cos(h) * lat, h, j];
}
