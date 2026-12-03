// All drawing: the track and scenery, the cars, the speed effects and
// the HUD (lap, position, speed, time, minimap), plus the menu, the
// start lights and the results table. Everything is canvas 2D, no assets.
import { VIEW_W, VIEW_H, TRACKS, CARS } from './config.js';
import { SCREEN_MENU, SCREEN_COUNTDOWN, SCREEN_RACING, SCREEN_RESULTS, ordinal, formatTime } from './race.js';
import { forwardSpeed } from './car.js';

const FONT = 'Arial, Helvetica, sans-serif';

function pill(ctx, x, y, w, h, r, fill, stroke) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
}

function text(ctx, str, x, y, size, color, align = 'left', weight = 700) {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

/** Draw the asphalt ribbon, kerbs, centre dashes and the chequered line. */
export function drawTrack(ctx, track) {
  const pts = track.samples;
  const w = track.def.width;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  // Kerb base.
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
  ctx.strokeStyle = '#e8e4da';
  ctx.lineWidth = w + 10;
  ctx.stroke();
  // Asphalt.
  ctx.strokeStyle = '#3c414d';
  ctx.lineWidth = w;
  ctx.stroke();
  ctx.strokeStyle = '#454b59';
  ctx.lineWidth = w - 18;
  ctx.stroke();
  // Centre dashes.
  ctx.beginPath();
  pts.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0], p[1]) : ctx.lineTo(p[0], p[1])));
  ctx.closePath();
  ctx.strokeStyle = 'rgba(232,228,218,0.55)';
  ctx.lineWidth = 4;
  ctx.setLineDash([26, 34]);
  ctx.stroke();
  ctx.setLineDash([]);
  // Red/white kerb ticks on the outside edge, every few samples.
  for (let i = 0; i < pts.length; i += 10) {
    const p = pts[i];
    const h = track.headings[i];
    const nx = Math.cos(h + Math.PI / 2);
    const ny = Math.sin(h + Math.PI / 2);
    const side = (i / 10) % 2 === 0 ? 1 : -1;
    ctx.fillStyle = side > 0 ? '#d23b2e' : '#f2efe6';
    ctx.fillRect(p[0] + nx * side * (w / 2 + 1) - 5, p[1] + ny * side * (w / 2 + 1) - 5, 10, 10);
  }
  // Chequered start/finish line across the track at sample 0.
  const s0 = pts[0];
  const h0 = track.headings[0];
  const nx = Math.cos(h0 + Math.PI / 2);
  const ny = Math.sin(h0 + Math.PI / 2);
  const cols = 8;
  const cell = w / cols;
  for (let r = 0; r < 2; r += 1) {
    for (let c = 0; c < cols; c += 1) {
      ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f5f5';
      const cx = s0[0] - Math.cos(h0) * (r * 9 + 4) + nx * (-w / 2 + c * cell);
      const cy = s0[1] - Math.sin(h0) * (r * 9 + 4) + ny * (-w / 2 + c * cell);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(h0);
      ctx.fillRect(-4.5, -cell / 2, 9, cell);
      ctx.restore();
    }
  }
}

function drawScenery(ctx, track) {
  // Mow stripes: wide translucent bands across the world.
  ctx.fillStyle = 'rgba(255,255,255,0.045)';
  for (let x = -200; x < 2800; x += 400) ctx.fillRect(x, -200, 200, 2300);
  for (const t of track.scenery) {
    if (t.kind === 'tree') {
      ctx.fillStyle = '#2c5d2a';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#3a7d33';
      ctx.beginPath();
      ctx.arc(t.x - t.r * 0.25, t.y - t.r * 0.25, t.r * 0.62, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#6b4a2a';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r * 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#9a938a';
      ctx.beginPath();
      ctx.arc(t.x, t.y, t.r * 0.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // Grandstands by the start line.
  for (const g of track.stands) {
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.rotate(g.angle);
    ctx.fillStyle = '#5b6472';
    ctx.fillRect(-55, -26, 110, 52);
    ctx.fillStyle = '#e63946';
    ctx.fillRect(-55, -26, 110, 12);
    const crowd = ['#ffd60a', '#ffffff', '#2a9d8f', '#f4a261', '#9b5de5', '#e63946'];
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = crowd[i % crowd.length];
      ctx.fillRect(-48 + (i % 6) * 17, -8 + Math.floor(i / 6) * 12, 10, 8);
    }
    ctx.restore();
  }
}

/** One car, drawn top-down, with a body shape that tells it apart. */
export function drawCar(ctx, car, isPlayer) {
  ctx.save();
  ctx.translate(car.x, car.y);
  ctx.rotate(car.angle);
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath();
  ctx.roundRect(-21, -11, 46, 26, 7);
  ctx.fill();
  // Wheels (front pair steers a little).
  ctx.fillStyle = '#15181d';
  const steer = car.steerVis * 0.35;
  const wheel = (x, y, a) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a);
    ctx.fillRect(-7, -4, 14, 8);
    ctx.restore();
  };
  wheel(14, -13, steer);
  wheel(14, 13, steer);
  wheel(-14, -13, 0);
  wheel(-14, 13, 0);
  if (car.body === 'openwheel') {
    ctx.fillStyle = car.color;
    ctx.fillRect(-20, -3, 40, 6); // nose to tail spine
    ctx.fillStyle = '#22262e';
    ctx.fillRect(-24, -11, 6, 22); // rear wing
    ctx.fillStyle = car.color;
    ctx.fillRect(18, -9, 6, 18); // front wing
    ctx.fillStyle = '#dfe6ee';
    ctx.beginPath();
    ctx.arc(2, 0, 5, 0, Math.PI * 2);
    ctx.fill(); // helmet
  } else if (car.body === 'hatch') {
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.roundRect(-22, -13, 44, 26, 6);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,26,34,0.85)';
    ctx.beginPath();
    ctx.roundRect(-6, -10, 20, 20, 4);
    ctx.fill(); // roof + glass
    ctx.fillStyle = '#dfe6ee';
    ctx.fillRect(19, -9, 3, 18); // windscreen band
  } else {
    // coupe
    ctx.fillStyle = car.color;
    ctx.beginPath();
    ctx.roundRect(-23, -12, 46, 24, 9);
    ctx.fill();
    ctx.fillStyle = 'rgba(20,26,34,0.85)';
    ctx.beginPath();
    ctx.roundRect(-4, -9, 16, 18, 5);
    ctx.fill(); // cabin
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(20, -8, 3, 5);
    ctx.fillRect(20, 3, 3, 5); // headlights
    ctx.fillStyle = '#c22f38';
    ctx.fillRect(-23, -9, 3, 6);
    ctx.fillRect(-23, 3, 3, 6);
  }
  ctx.restore();
  if (isPlayer) {
    // Yellow marker so the eye finds the player's car at once.
    ctx.save();
    ctx.translate(car.x, car.y - 30);
    ctx.fillStyle = '#ffd60a';
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.lineTo(-7, -4);
    ctx.lineTo(7, -4);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, race) {
  for (const p of race.particles) {
    if (p.kind === 'spark') {
      ctx.fillStyle = `rgba(255,200,60,${Math.max(0, p.life * 2)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = `rgba(235,235,235,${Math.max(0, p.life * 0.6)})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(20,20,20,0.35)';
  ctx.lineWidth = 5;
  for (const s of race.skids) {
    ctx.globalAlpha = Math.max(0, s.life / 5) * 0.8;
    ctx.beginPath();
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

/** Speed streaks at the screen edges when the player is flat out. */
function drawSpeedLines(ctx, speedRatio) {
  if (speedRatio < 0.62) return;
  const a = (speedRatio - 0.62) * 1.1;
  ctx.strokeStyle = `rgba(255,255,255,${a})`;
  ctx.lineWidth = 2;
  const cx = VIEW_W / 2;
  const cy = VIEW_H / 2;
  for (let i = 0; i < 14; i += 1) {
    const ang = (i / 14) * Math.PI * 2 + 0.35;
    const r1 = 300 + (i % 3) * 40;
    const r2 = r1 + 60 + speedRatio * 60;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(ang) * r1, cy + Math.sin(ang) * r1);
    ctx.lineTo(cx + Math.cos(ang) * r2, cy + Math.sin(ang) * r2);
    ctx.stroke();
  }
}

function drawMinimap(ctx, race) {
  const bx = VIEW_W - 228;
  const by = 16;
  const bw = 212;
  const bh = 132;
  pill(ctx, bx, by, bw, bh, 10, 'rgba(10,14,20,0.94)', 'rgba(255,255,255,0.25)');
  const track = race.track;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const p of track.samples) {
    minX = Math.min(minX, p[0]);
    minY = Math.min(minY, p[1]);
    maxX = Math.max(maxX, p[0]);
    maxY = Math.max(maxY, p[1]);
  }
  const scale = Math.min((bw - 24) / (maxX - minX), (bh - 24) / (maxY - minY));
  const ox = bx + 12 + ((bw - 24) - (maxX - minX) * scale) / 2 - minX * scale;
  const oy = by + 12 + ((bh - 24) - (maxY - minY) * scale) / 2 - minY * scale;
  ctx.beginPath();
  track.samples.forEach((p, i) => (i === 0 ? ctx.moveTo(p[0] * scale + ox, p[1] * scale + oy) : ctx.lineTo(p[0] * scale + ox, p[1] * scale + oy)));
  ctx.closePath();
  ctx.strokeStyle = '#e8e4da';
  ctx.lineWidth = 3;
  ctx.stroke();
  for (const car of race.cars) {
    ctx.fillStyle = car === race.player ? '#ffd60a' : car.color;
    ctx.beginPath();
    ctx.arc(car.x * scale + ox, car.y * scale + oy, car === race.player ? 5 : 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#111';
    ctx.lineWidth = 1;
    ctx.stroke();
  }
}

function drawHUD(ctx, race) {
  const player = race.player;
  const pos = race.playerPosition();
  const lap = race.currentLap();
  // Position, top left.
  pill(ctx, 16, 16, 250, 76, 12, 'rgba(10,14,20,0.78)', 'rgba(255,255,255,0.25)');
  text(ctx, ordinal(pos), 30, 50, 40, pos === 1 ? '#ffd60a' : '#ffffff', 'left', 800);
  text(ctx, `OF 4`, 116, 36, 15, '#cfd6de');
  text(ctx, race.track.def.name.toUpperCase(), 116, 60, 15, '#cfd6de');
  text(ctx, formatTime(race.time), 116, 82, 15, '#ffffff', 'left', 600);
  // Lap, top centre.
  pill(ctx, VIEW_W / 2 - 110, 16, 220, 56, 12, 'rgba(10,14,20,0.78)', 'rgba(255,255,255,0.25)');
  text(ctx, `LAP ${lap}/${race.totalLaps}`, VIEW_W / 2, 46, 30, '#ffffff', 'center', 800);
  // Minimap, top right.
  drawMinimap(ctx, race);
  // Speed, bottom right.
  const kmh = Math.round(Math.abs(forwardSpeed(player)) * 0.55);
  pill(ctx, VIEW_W - 216, VIEW_H - 108, 200, 92, 12, 'rgba(10,14,20,0.78)', 'rgba(255,255,255,0.25)');
  text(ctx, String(kmh), VIEW_W - 96, VIEW_H - 72, 52, '#ffffff', 'center', 800);
  text(ctx, 'km/h', VIEW_W - 36, VIEW_H - 44, 16, '#cfd6de', 'center', 600);
  const ratio = Math.min(1, Math.abs(forwardSpeed(player)) / player.top);
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  ctx.fillRect(VIEW_W - 200, VIEW_H - 30, 168, 8);
  ctx.fillStyle = ratio > 0.85 ? '#e63946' : '#ffd60a';
  ctx.fillRect(VIEW_W - 200, VIEW_H - 30, 168 * ratio, 8);
  // Lap times, bottom left.
  pill(ctx, 16, VIEW_H - 84, 250, 68, 12, 'rgba(10,14,20,0.78)', 'rgba(255,255,255,0.25)');
  text(ctx, `BEST  ${formatTime(race.bestLap)}`, 30, VIEW_H - 60, 17, '#ffd60a', 'left', 600);
  text(ctx, `LAST  ${formatTime(race.lastLap)}`, 30, VIEW_H - 32, 17, '#ffffff', 'left', 600);
  if (player.offTrack) text(ctx, 'OFF TRACK — SLOW', VIEW_W / 2, VIEW_H - 130, 20, '#ffb703', 'center', 800);
  // Centre messages.
  if (race.message && race.time < race.messageUntil) {
    ctx.font = `800 64px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = 'rgba(0,0,0,0.65)';
    ctx.strokeText(race.message, VIEW_W / 2, 200);
    ctx.fillStyle = '#ffd60a';
    ctx.fillText(race.message, VIEW_W / 2, 200);
  }
  if (race.time < race.lapFlashUntil && race.screen === SCREEN_RACING) {
    ctx.font = `800 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.9)';
    ctx.fillText(`LAP ${lap} OF ${race.totalLaps}`, VIEW_W / 2, 260);
  }
}

function drawCountdown(ctx, race) {
  const lights = race.countdownShown;
  const cx = VIEW_W / 2;
  const cy = 150;
  pill(ctx, cx - 130, cy - 46, 260, 92, 14, 'rgba(10,14,20,0.85)', 'rgba(255,255,255,0.3)');
  for (let i = 0; i < 3; i += 1) {
    const lit = lights >= 3 - i || lights === 0;
    ctx.beginPath();
    ctx.arc(cx - 80 + i * 80, cy, 26, 0, Math.PI * 2);
    ctx.fillStyle = lit ? (lights === 0 ? '#2fbf4a' : '#e63946') : '#333a45';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.4)';
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  text(ctx, lights === 0 ? 'GO!' : String(lights), cx, cy + 92, 54, lights === 0 ? '#2fbf4a' : '#ffffff', 'center', 800);
}

function drawMenu(ctx, race, input) {
  ctx.fillStyle = '#10141c';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Faint track preview behind the title.
  ctx.save();
  ctx.globalAlpha = 0.16;
  const track = race.track;
  ctx.beginPath();
  track.samples.forEach((p, i) => {
    const x = p[0] * 0.42 + 90;
    const y = p[1] * 0.3 + 130;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 26;
  ctx.stroke();
  ctx.restore();
  text(ctx, 'CINDER', VIEW_W / 2, 74, 72, '#ffffff', 'center', 800);
  text(ctx, 'GRAND PRIX', VIEW_W / 2, 128, 72, '#e63946', 'center', 800);
  text(ctx, 'Three circuits. Three cars. One winner — you, if you brake late enough.', VIEW_W / 2, 178, 19, '#cfd6de', 'center', 400);
  // Track cards.
  const trackRects = [];
  TRACKS.forEach((t, i) => {
    const x = 90 + i * 380;
    const y = 210;
    const w = 340;
    const h = 150;
    const sel = race.trackIndex === i;
    const hov = input.mouseX >= x && input.mouseX <= x + w && input.mouseY >= y && input.mouseY <= y + h;
    pill(ctx, x, y, w, h, 14, sel ? 'rgba(230,57,70,0.28)' : 'rgba(255,255,255,0.07)', sel ? '#e63946' : hov ? '#ffffff' : 'rgba(255,255,255,0.25)');
    text(ctx, `${i + 1}. ${t.name.toUpperCase()}`, x + 18, y + 30, 21, '#ffffff', 'left', 800);
    text(ctx, t.tag, x + 18, y + 62, 14, '#cfd6de', 'left', 400);
    text(ctx, `${t.laps} LAPS  •  ${t.width < 160 ? 'NARROW' : 'WIDE'} ASPHALT`, x + 18, y + 92, 14, '#ffd60a', 'left', 600);
    text(ctx, sel ? 'SELECTED ✓' : 'CLICK TO SELECT', x + 18, y + 124, 14, sel ? '#7dffa8' : '#9aa4b0', 'left', 700);
    trackRects.push({ x, y, w, h, i });
  });
  // Car cards.
  const carRects = [];
  CARS.forEach((c, i) => {
    const x = 90 + i * 380;
    const y = 380;
    const w = 340;
    const h = 130;
    const sel = race.carIndex === i;
    const hov = input.mouseX >= x && input.mouseX <= x + w && input.mouseY >= y && input.mouseY <= y + h;
    pill(ctx, x, y, w, h, 14, sel ? 'rgba(255,214,10,0.16)' : 'rgba(255,255,255,0.07)', sel ? '#ffd60a' : hov ? '#ffffff' : 'rgba(255,255,255,0.25)');
    // Draw the car shape on the card.
    ctx.save();
    ctx.translate(x + 52, y + 62);
    ctx.scale(1.15, 1.15);
    drawCar(ctx, { x: 0, y: 0, angle: 0, body: c.body, color: c.color, steerVis: 0 }, false);
    ctx.restore();
    text(ctx, c.name, x + 110, y + 34, 22, '#ffffff', 'left', 800);
    text(ctx, c.desc, x + 110, y + 62, 14, '#cfd6de', 'left', 400);
    const bar = (label, v, yy) => {
      text(ctx, label, x + 110, yy, 12, '#9aa4b0', 'left', 600);
      ctx.fillStyle = 'rgba(255,255,255,0.18)';
      ctx.fillRect(x + 170, yy - 4, 130, 8);
      ctx.fillStyle = c.color;
      ctx.fillRect(x + 170, yy - 4, 130 * v, 8);
    };
    bar('SPEED', c.top / 600, y + 86);
    bar('ACCEL', c.accel / 320, y + 104);
    bar('GRIP', c.grip, y + 122);
    carRects.push({ x, y, w, h, i });
  });
  // Start button.
  const sx = VIEW_W / 2 - 170;
  const sy = 540;
  const hov = input.mouseX >= sx && input.mouseX <= sx + 340 && input.mouseY >= sy && input.mouseY <= sy + 64;
  pill(ctx, sx, sy, 340, 64, 14, hov ? '#f04452' : '#e63946', '#ffffff');
  text(ctx, 'START RACE  ▶', VIEW_W / 2, sy + 33, 26, '#ffffff', 'center', 800);
  text(ctx, 'Drive: Arrow keys or WASD  •  Space: brake  •  P: pause  •  M: mute  •  Click the cards to change track or car', VIEW_W / 2, 648, 15, '#9aa4b0', 'center', 400);
  text(ctx, 'An original game — no borrowed tracks, cars, art or music.', VIEW_W / 2, 676, 13, '#6b7684', 'center', 400);
  return { trackRects, carRects, startRect: { x: sx, y: sy, w: 340, h: 64 } };
}

function drawResults(ctx, race) {
  ctx.fillStyle = 'rgba(8,10,16,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const px = VIEW_W / 2 - 330;
  const py = 110;
  pill(ctx, px, py, 660, 480, 16, '#141a24', 'rgba(255,255,255,0.3)');
  text(ctx, 'RACE COMPLETE', VIEW_W / 2, py + 44, 36, '#ffffff', 'center', 800);
  text(ctx, `${race.track.def.name}  •  ${race.totalLaps} laps`, VIEW_W / 2, py + 82, 17, '#cfd6de', 'center', 400);
  const rows = race.standings();
  rows.forEach((car, i) => {
    const y = py + 128 + i * 56;
    const isPlayer = car === race.player;
    if (isPlayer) pill(ctx, px + 16, y - 24, 628, 48, 10, 'rgba(255,214,10,0.14)', '#ffd60a');
    text(ctx, ordinal(i + 1), px + 40, y, 24, i === 0 ? '#ffd60a' : '#ffffff', 'left', 800);
    text(ctx, car.name, px + 120, y, 22, isPlayer ? '#ffd60a' : '#ffffff', 'left', 700);
    const gap = car.finished ? formatTime(car.finishTime) : `+${Math.max(1, Math.ceil((race.totalLaps * race.track.length - car.s) / race.track.length))} LAP`;
    text(ctx, gap, px + 620, y, 20, '#cfd6de', 'right', 600);
  });
  text(ctx, `Your best lap: ${formatTime(race.bestLap)}`, VIEW_W / 2, py + 372, 19, '#ffd60a', 'center', 600);
  text(ctx, 'Press R or click to race again  •  T for a different track', VIEW_W / 2, py + 420, 17, '#ffffff', 'center', 400);
}

/** Draw the whole frame for the race's current screen. */
export function drawFrame(ctx, race, input) {
  if (race.screen === SCREEN_MENU) {
    return drawMenu(ctx, race, input);
  }
  const player = race.player;
  const speedRatio = Math.min(1, Math.abs(forwardSpeed(player)) / player.top);
  const zoom = 1.06 - speedRatio * 0.16;
  const lookX = player.x + player.vx * 0.22;
  const lookY = player.y + player.vy * 0.22;
  const camX = Math.max(VIEW_W / 2 / zoom, Math.min(2600 - VIEW_W / 2 / zoom, lookX));
  const camY = Math.max(VIEW_H / 2 / zoom, Math.min(1900 - VIEW_H / 2 / zoom, lookY));
  ctx.save();
  ctx.fillStyle = race.track.def.grass;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.translate(VIEW_W / 2, VIEW_H / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-camX, -camY);
  drawScenery(ctx, race.track);
  drawTrack(ctx, race.track);
  drawParticles(ctx, race);
  // Cars, furthest first so the leader draws on top.
  const drawOrder = [...race.cars].sort((a, b) => a.s - b.s);
  for (const car of drawOrder) drawCar(ctx, car, car === player);
  ctx.restore();
  drawSpeedLines(ctx, speedRatio);
  if (race.screen === SCREEN_COUNTDOWN) drawCountdown(ctx, race);
  if (race.screen === SCREEN_RACING || race.screen === SCREEN_COUNTDOWN) drawHUD(ctx, race);
  if (race.screen === SCREEN_RESULTS) {
    drawHUD(ctx, race);
    drawResults(ctx, race);
  }
  return null;
}
