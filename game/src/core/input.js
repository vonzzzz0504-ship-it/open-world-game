// Hands on the keyboard and mouse, turned into what the player means. Works with the pointer locked
// or, where a page may not lock it, by dragging to look.
import { CAMERA } from '../config.js';

/** Browsers report one false leap of the mouse as the pointer locks; motion this soon after is not the player's. */
const LOCK_SETTLES = 120;
const STOPPED = new Set(['Space', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export class Input {
  constructor(canvas) {
    this.canvas = canvas;
    this.down = new Set();
    this.pressed = new Set();
    this.mouse = new Set();
    this.lookX = 0;
    this.lookY = 0;
    this.active = false;
    this.canLock = true;
    this.lockedAt = -Infinity;
    window.addEventListener('keydown', (event) => {
      if (this.active && STOPPED.has(event.code)) event.preventDefault();
      if (!event.repeat) this.pressed.add(event.code);
      this.down.add(event.code);
    });
    window.addEventListener('keyup', (event) => this.down.delete(event.code));
    window.addEventListener('blur', () => this.release());
    window.addEventListener('mousemove', (event) => {
      if (!this.active || !(this.locked || this.mouse.size)) return;
      if (event.timeStamp - this.lockedAt < LOCK_SETTLES) return;
      this.lookX += event.movementX;
      this.lookY += event.movementY;
    });
    canvas.addEventListener('mousedown', (event) => {
      if (!this.active) return;
      if (!this.locked && this.canLock) this.lock();
      else this.mouse.add(event.button);
    });
    window.addEventListener('mouseup', (event) => this.mouse.delete(event.button));
    window.addEventListener('contextmenu', (event) => event.preventDefault());
    document.addEventListener('pointerlockchange', (event) => { this.lockedAt = event.timeStamp; });
    document.addEventListener('pointerlockerror', () => { this.canLock = false; });
  }

  get locked() {
    return document.pointerLockElement === this.canvas;
  }

  lock() {
    this.lockedAt = performance.now();
    try {
      this.canvas.requestPointerLock()?.catch?.(() => { this.canLock = false; });
    } catch {
      this.canLock = false;
    }
  }

  unlock() {
    if (this.locked) document.exitPointerLock();
  }

  release() {
    this.down.clear();
    this.mouse.clear();
  }

  held(...codes) {
    return codes.some((code) => this.down.has(code));
  }

  /** True once for each press of a key. */
  took(...codes) {
    const hit = codes.some((code) => this.pressed.has(code));
    codes.forEach((code) => this.pressed.delete(code));
    return hit;
  }

  /** What the player is asking for this frame; mouse travel is spent by reading it. */
  read(dt) {
    const turn = (this.held('ArrowRight') ? 1 : 0) - (this.held('ArrowLeft') ? 1 : 0);
    const tilt = (this.held('ArrowDown') ? 1 : 0) - (this.held('ArrowUp') ? 1 : 0);
    const buttons = this.locked;
    const wish = {
      x: (this.held('KeyD') ? 1 : 0) - (this.held('KeyA') ? 1 : 0),
      y: (this.held('KeyW') ? 1 : 0) - (this.held('KeyS') ? 1 : 0),
      run: this.held('ShiftLeft', 'ShiftRight'),
      jump: this.took('Space'),
      hold: this.held('Space'),
      act: this.took('KeyF'),
      acting: this.held('KeyF'),
      haul: (this.held('KeyE') || (buttons && this.mouse.has(2)) ? 1 : 0) - (this.held('KeyQ') || (buttons && this.mouse.has(0)) ? 1 : 0),
      lookX: this.lookX * CAMERA.sensitivity + turn * 1.9 * dt,
      lookY: this.lookY * CAMERA.sensitivity * 0.8 + tilt * 1.1 * dt,
    };
    this.lookX = 0;
    this.lookY = 0;
    return wish;
  }

  /** Forget presses nobody asked about, at the end of a frame. */
  settle() {
    this.pressed.clear();
  }
}
