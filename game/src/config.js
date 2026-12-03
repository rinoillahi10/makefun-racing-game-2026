// Cinder Grand Prix — game configuration: tracks, cars and drivers.
// Everything here is original: invented names, colours and numbers.
export const VIEW_W = 1280;
export const VIEW_H = 720;
export const STEP = 1 / 60;
export const WORLD = { w: 2600, h: 1900 };

// The three circuits. `points` is the closed centreline the spline smooths;
// `width` is the asphalt width in world units; `laps` is the race length.
export const TRACKS = [
  {
    id: 'ember',
    name: 'Ember Ridge',
    tag: 'Twisty mountain loop — brake early',
    width: 150,
    laps: 3,
    grass: '#3d7a3a',
    grassAlt: '#35702f',
    sand: '#8a6f4d',
    points: [
      [480, 420], [900, 300], [1420, 330], [1820, 430], [2100, 700],
      [2060, 1060], [1760, 1260], [1640, 1520], [1280, 1640], [880, 1560],
      [580, 1360], [430, 1060], [410, 700],
    ],
  },
  {
    id: 'bay',
    name: 'Cinder Bay',
    tag: 'Fast coastal sweepers — flat out, mind the chicane',
    width: 170,
    laps: 3,
    grass: '#4a8a4f',
    grassAlt: '#418347',
    sand: '#c2a878',
    points: [
      [420, 560], [900, 360], [1500, 340], [1980, 470], [2200, 820],
      [2080, 1220], [1760, 1460], [1240, 1520], [820, 1420], [560, 1560],
      [380, 1240], [330, 880],
    ],
  },
  {
    id: 'dunes',
    name: 'Quartz Dunes',
    tag: 'Technical S-curves — rhythm beats horsepower',
    width: 150,
    laps: 3,
    grass: '#b59a5e',
    grassAlt: '#a88f52',
    sand: '#d9c08a',
    points: [
      [500, 500], [1000, 340], [1450, 560], [1900, 380], [2150, 760],
      [1900, 1100], [2050, 1450], [1500, 1620], [1050, 1380], [700, 1560],
      [420, 1240], [380, 820],
    ],
  },
];

// The three cars the player can pick. topSpeed is world units/second.
export const CARS = [
  { id: 'comet', name: 'Comet S', body: 'coupe', color: '#e63946', top: 520, accel: 265, grip: 0.86, steer: 2.65, desc: 'Balanced — quick everywhere' },
  { id: 'falcon', name: 'Falcon X', body: 'openwheel', color: '#f4a261', top: 585, accel: 225, grip: 0.80, steer: 2.45, desc: 'Top speed — slow to launch' },
  { id: 'gecko', name: 'Gecko R', body: 'hatch', color: '#2a9d8f', top: 480, accel: 305, grip: 0.93, steer: 2.95, desc: 'Grip and launch — lower top end' },
];

// The three rivals. `skill` scales their top speed and cornering nerve.
export const RIVALS = [
  { name: 'VEX', body: 'coupe', color: '#ff7b00', top: 515, accel: 255, grip: 0.85, steer: 2.6, skill: 0.97, offset: -34 },
  { name: 'MIRA', body: 'hatch', color: '#00b4a2', top: 505, accel: 265, grip: 0.88, steer: 2.7, skill: 0.95, offset: 30 },
  { name: 'JUNO', body: 'openwheel', color: '#9b5de5', top: 530, accel: 245, grip: 0.83, steer: 2.55, skill: 0.93, offset: 0 },
];

export const PLAYER_NAME = 'YOU';
export const FINISH_LINE_HALF = 4; // laps are counted from distance travelled
