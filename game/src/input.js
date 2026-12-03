// Keyboard and mouse input, shared by the menu and the race.
// Arrows / WASD drive; Space brakes; P pauses; M mutes; R restarts.
// The mouse clicks menu cards and buttons; its position is in canvas pixels.
export class Input {
  constructor(canvas) {
    this.up = false;
    this.down = false;
    this.left = false;
    this.right = false;
    this.brake = false;
    this.mouseX = 0;
    this.mouseY = 0;
    this.clicked = false;
    this.pressedKeys = new Set();
    this.canvas = canvas;
    this.onKey = null; // (code) => void, for menu shortcuts
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      this.pressedKeys.add(e.code);
      this.syncKeys();
      if (this.onKey) this.onKey(e.code);
    });
    window.addEventListener('keyup', (e) => {
      this.pressedKeys.delete(e.code);
      this.syncKeys();
    });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
      this.clicked = true;
    });
  }

  syncKeys() {
    const k = this.pressedKeys;
    this.up = k.has('ArrowUp') || k.has('KeyW');
    this.down = k.has('ArrowDown') || k.has('KeyS');
    this.left = k.has('ArrowLeft') || k.has('KeyA');
    this.right = k.has('ArrowRight') || k.has('KeyD');
    this.brake = k.has('Space');
  }

  /** True once after a click; callers consume it each frame. */
  takeClick() {
    const c = this.clicked;
    this.clicked = false;
    return c;
  }

  wasPressed(code) {
    if (this.pressedKeys.has(code)) {
      this.pressedKeys.delete(code);
      this.syncKeys();
      return true;
    }
    return false;
  }
}
