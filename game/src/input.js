// input.js — keyboard and mouse state, gathered in one place so the rest of
// the game just asks "is thrust held?" instead of listening to events itself.
// Also collects one-shot presses (ping, pause, mute) as edges to consume.

export class Input {
  constructor(canvas) {
    this.held = new Set();
    this.pressed = new Set();
    this.mouse = { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 };
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.code);
      this.held.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.held.delete(e.code));
    window.addEventListener('blur', () => this.held.clear());
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
    });
    canvas.addEventListener('mousedown', (e) => {
      this.mouse.down = true;
      this.mouse.clicked = true;
      const r = canvas.getBoundingClientRect();
      this.mouse.clickX = e.clientX - r.left;
      this.mouse.clickY = e.clientY - r.top;
    });
    window.addEventListener('mouseup', () => (this.mouse.down = false));
  }

  isHeld(...codes) {
    return codes.some((c) => this.held.has(c));
  }

  // True once per physical press; the main loop calls endFrame() each frame.
  wasPressed(...codes) {
    return codes.some((c) => this.pressed.has(c));
  }

  endFrame() {
    this.pressed.clear();
    this.mouse.clicked = false;
  }
}
