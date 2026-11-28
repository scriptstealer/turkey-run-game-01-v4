// input.js — keyboard + mouse look (pointer lock) for first-person control.
// MAIZE RUN — first-person cornfield maze escape (make.fun turkey-run-game-01 v4).

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.keys = new Set();
    this.lookDX = 0; // accumulated mouse-look delta, consumed per frame
    this.pointerLocked = false;
    this.onFirstGesture = null; // called once on any key/click (audio unlock)
    this._gestured = false;

    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      this.keys.add(e.key.toLowerCase());
      this._gesture();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());

    document.addEventListener('pointerlockchange', () => {
      this.pointerLocked = document.pointerLockElement === canvas;
    });
    document.addEventListener('mousemove', (e) => {
      if (this.pointerLocked) this.lookDX += e.movementX || 0;
    });
    canvas.addEventListener('click', () => {
      this._gesture();
      if (!this.pointerLocked) {
        try { canvas.requestPointerLock(); } catch (err) { /* no pointer lock */ }
      }
    });
  }

  _gesture() {
    if (!this._gestured) {
      this._gestured = true;
      if (this.onFirstGesture) this.onFirstGesture();
    }
  }

  down(key) { return this.keys.has(key.toLowerCase()); }

  // Any of these keys counts as "pressed this frame" for menus.
  pressedAny(list) { return list.some((k) => this.keys.has(k)); }

  // Consume the accumulated mouse-look delta.
  takeLook() {
    const dx = this.lookDX;
    this.lookDX = 0;
    return dx;
  }

  clear() { this.keys.clear(); this.lookDX = 0; }
}
