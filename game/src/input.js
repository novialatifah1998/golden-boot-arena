// Keyboard and mouse input. Movement is WASD or the arrow keys; Space shoots,
// Shift or X passes, Enter starts / restarts, P pauses, M mutes, R restarts.
// A mouse click shoots the ball toward the click point. The game also reads a
// touch drag on the canvas as movement, with a tap as a shot.
export class Input {
  constructor(canvas) {
    this.keys = new Set();
    this.pressed = new Set(); // edge-triggered keys, consumed once per frame
    this.mouse = { x: 0, y: 0, clicked: false, down: false };
    this.touch = { active: false, x: 0, y: 0 };
    this.canvas = canvas;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
      this.keys.add(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key);
    });
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.touch.active = false;
    });

    canvas.addEventListener('mousedown', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = e.clientX - r.left;
      this.mouse.y = e.clientY - r.top;
      this.mouse.down = true;
      this.mouse.clicked = true;
    });
    window.addEventListener('mouseup', () => {
      this.mouse.down = false;
    });

    canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const t = e.touches[0];
      this.touch.active = true;
      this.touch.x = t.clientX - r.left;
      this.touch.y = t.clientY - r.top;
    }, { passive: false });
    canvas.addEventListener('touchmove', (e) => {
      e.preventDefault();
      const r = canvas.getBoundingClientRect();
      const t = e.touches[0];
      this.touch.x = t.clientX - r.left;
      this.touch.y = t.clientY - r.top;
    }, { passive: false });
    canvas.addEventListener('touchend', (e) => {
      e.preventDefault();
      if (this.touch.active) this.mouse.clicked = true;
      this.touch.active = false;
    }, { passive: false });
  }

  /** A unit movement vector from the keys (or a touch drag), or null. */
  moveVector() {
    let x = 0;
    let y = 0;
    if (this.keys.has('a') || this.keys.has('ArrowLeft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('ArrowRight')) x += 1;
    if (this.keys.has('w') || this.keys.has('ArrowUp')) y -= 1;
    if (this.keys.has('s') || this.keys.has('ArrowDown')) y += 1;
    if (x === 0 && y === 0 && this.touch.active) {
      // A touch drag steers toward the finger; the canvas-to-logical mapping is
      // applied by the caller through touchTarget().
      return { touch: true };
    }
    if (x === 0 && y === 0) return null;
    const len = Math.hypot(x, y);
    return { x: x / len, y: y / len };
  }

  /** True once when the key was pressed since the last frame. */
  wasPressed(key) {
    return this.pressed.has(key);
  }

  /** The mouse click point in canvas pixels, if one happened since last frame. */
  clickPoint() {
    if (!this.mouse.clicked) return null;
    this.mouse.clicked = false;
    return { x: this.mouse.x, y: this.mouse.y };
  }

  endFrame() {
    this.pressed.clear();
  }
}
