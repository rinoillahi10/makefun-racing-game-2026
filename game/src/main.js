// Cinder Grand Prix — bootstrap and game loop.
// ?shot=start|race|drift|finish stages a deterministic screenshot scene
// and draws it once; otherwise the menu, countdown, race and results run.
import { VIEW_W, VIEW_H, STEP } from './config.js';
import { Race, SCREEN_MENU, SCREEN_COUNTDOWN, SCREEN_RACING, SCREEN_RESULTS } from './race.js';
import { Input } from './input.js';
import { SoundBank } from './audio.js';
import { drawFrame } from './render.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW_W;
canvas.height = VIEW_H;
const ctx = canvas.getContext('2d');
const input = new Input(canvas);
const sound = new SoundBank();
const statusEl = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const trackParam = Number.parseInt(params.get('track') ?? '0', 10);
const carParam = Number.parseInt(params.get('car') ?? '0', 10);

let race;
let menuHit = null;
let paused = false;
let lastBeepLight = -1;

if (shotName) {
  // Screenshot mode: stage the scene and paint it synchronously, so the
  // first frame a headless browser captures is already the staged frame.
  const staged = stageShot(shotName, Number.isNaN(trackParam) ? 0 : trackParam, Number.isNaN(carParam) ? 0 : carParam);
  race = staged.race;
  race.screen = staged.screen;
  drawFrame(ctx, race, input);
} else {
  race = new Race(0, 0, 7);
  input.onKey = (code) => {
    sound.unlock();
    if (race.screen === SCREEN_MENU) {
      if (code === 'Enter' || code === 'Space') race.startRace();
      if (code === 'Digit1') { race.trackIndex = 0; race.reset(); }
      if (code === 'Digit2') { race.trackIndex = 1; race.reset(); }
      if (code === 'Digit3') { race.trackIndex = 2; race.reset(); }
      if (code === 'ArrowLeft') { race.carIndex = (race.carIndex + 2) % 3; race.reset(); }
      if (code === 'ArrowRight') { race.carIndex = (race.carIndex + 1) % 3; race.reset(); }
    } else if (race.screen === SCREEN_RESULTS) {
      if (code === 'KeyR') race.reset();
      if (code === 'KeyT') race.trackIndex = (race.trackIndex + 1) % 3, race.reset();
    }
    if (code === 'KeyM') sound.toggleMute();
    if (code === 'KeyP' && race.screen === SCREEN_RACING) paused = !paused;
  };
  canvas.addEventListener('mousedown', () => sound.unlock());

  let last = performance.now();
  let acc = 0;
  function frame(now) {
    requestAnimationFrame(frame);
    let dt = (now - last) / 1000;
    last = now;
    if (dt > 0.25) dt = 0.25;
    // Menu clicks.
    if (race.screen === SCREEN_MENU && menuHit) {
      const click = input.takeClick();
      if (click) {
        const { trackRects, carRects, startRect } = menuHit;
        for (const r of trackRects) {
          if (input.mouseX >= r.x && input.mouseX <= r.x + r.w && input.mouseY >= r.y && input.mouseY <= r.y + r.h) {
            race.trackIndex = r.i;
            race.reset();
          }
        }
        for (const r of carRects) {
          if (input.mouseX >= r.x && input.mouseX <= r.x + r.w && input.mouseY >= r.y && input.mouseY <= r.y + r.h) {
            race.carIndex = r.i;
            race.reset();
          }
        }
        if (input.mouseX >= startRect.x && input.mouseX <= startRect.x + startRect.w && input.mouseY >= startRect.y && input.mouseY <= startRect.y + startRect.h) {
          race.startRace();
        }
      }
    } else if (race.screen === SCREEN_RESULTS && input.takeClick()) {
      race.reset();
    } else {
      input.takeClick();
    }
    if (!paused) {
      acc += dt;
      let guard = 0;
      while (acc >= STEP && guard < 8) {
        race.step(STEP, input);
        acc -= STEP;
        guard += 1;
      }
      if (guard === 8) acc = 0;
    }
    // Start-light beeps.
    if (race.screen === SCREEN_COUNTDOWN && race.countdownShown !== lastBeepLight) {
      lastBeepLight = race.countdownShown;
      if (race.countdownShown === 0) sound.goBeep();
      else if (race.countdownShown > 0) sound.beep(440, 0.12, 0.5);
    }
    if (race.screen === SCREEN_RESULTS && race.resultsAt > 0 && !race.jinglePlayed) {
      race.jinglePlayed = true;
      sound.finishJingle();
    }
    const player = race.player;
    const speedRatio = player ? Math.min(1, Math.abs(player.vx * Math.cos(player.angle) + player.vy * Math.sin(player.angle)) / player.top) : 0;
    sound.update(speedRatio, player ? player.drifting : false, race.screen === SCREEN_RACING);
    menuHit = drawFrame(ctx, race, input);
    if (statusEl) {
      statusEl.textContent = race.screen === SCREEN_RACING
        ? `Lap ${race.currentLap()} of ${race.totalLaps}, position ${race.playerPosition()} of 4, ${Math.round(Math.abs(player.vx * Math.cos(player.angle) + player.vy * Math.sin(player.angle)) * 0.55)} kilometres per hour`
        : race.screen === SCREEN_MENU ? 'Cinder Grand Prix menu. Choose a track and a car, then start the race.' : '';
    }
  }
  requestAnimationFrame(frame);
}
