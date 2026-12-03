// Mistridge Rush — keyboard + mouse input. Arrows / WASD to drive, Shift to
// drift, Space to brake, Enter to start / restart, M to mute, P to pause.
export class Input {
  constructor(canvas) {
    this.keys = {};
    this.up = false; this.down = false; this.left = false; this.right = false;
    this.drift = false;
    this.pressed = {};   // edge-triggered keys, consumed by the game loop
    this.mouse = { x: 0, y: 0, clicked: false };
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed[e.key.toLowerCase()] = true;
      this.keys[e.key.toLowerCase()] = true;
      this.sync();
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.key.toLowerCase()] = false;
      this.sync();
    });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = (e.clientX - r.left) * (1280 / r.width);
      this.mouse.y = (e.clientY - r.top) * (720 / r.height);
      this.mouse.clicked = true;
    });
    window.addEventListener('blur', () => { this.keys = {}; this.sync(); });
  }

  sync() {
    const k = this.keys;
    this.up = !!(k['arrowup'] || k['w']);
    this.down = !!(k['arrowdown'] || k['s'] || k[' ']);
    this.left = !!(k['arrowleft'] || k['a']);
    this.right = !!(k['arrowright'] || k['d']);
    this.drift = !!(k['shift']);
  }

  drive() {
    return { up: this.up, down: this.down, left: this.left, right: this.right, drift: this.drift };
  }

  // True once after the key goes down; the game loop clears it each frame.
  wasPressed(key) { return !!this.pressed[key.toLowerCase()]; }
  clearPressed() { this.pressed = {}; this.mouse.clicked = false; }
}
