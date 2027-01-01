const GAME_KEYS = new Set([
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'Space',
  'Tab', // otherwise the browser moves focus away from the game
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
]);

/** Width of the 3:4 play area in CSS pixels (it fills the window's width or height). */
const stageWidth = () => Math.min(window.innerWidth, (window.innerHeight * 3) / 4);

/**
 * After Esc, browsers refuse to capture the mouse again for a little more than a second. Keep
 * trying for this long: tries × milliseconds.
 */
const CAPTURE = { tries: 7, wait: 250 };
/** Milliseconds in which an Esc key press still belongs to the released mouse. */
const ESCAPE_TIME = 300;
/** Pixels the mouse must get away to start firing, so a trembling finger doesn't count. */
const AUTO_FIRE_DISTANCE = 8;

/**
 * Keyboard, touch and mouse state: which keys are held, which were pressed this frame,
 * and how far the finger was dragged.
 *
 * Touch uses relative dragging: one finger anywhere on the screen (also below the play
 * area) moves the ship by the same amount the finger moves, and fires while it's down.
 *
 * The mouse (or trackpad) does the same without a button, next to the keyboard. It must be captured
 * for that: its pointer is hidden then and can't leave the window.
 *
 * Holding Space always fires. Moving the mouse starts firing too, and that goes on until Space is
 * released, since nobody can tell when a finger leaves the trackpad.
 */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private touchId: number | null = null;
  private lastX = 0;
  private lastY = 0;
  private mouseLostAt = -Infinity;
  private capturing: Promise<void> | null = null;
  /** The mouse was moved, so the ship fires by itself. */
  private autoFire = false;
  /** How far the mouse got while it doesn't. */
  private moved = { x: 0, y: 0 };
  /** Called when the mouse stops steering, for example because the player pressed Esc. */
  onMouseReleased = () => {};
  /** How far the ship goes for the same movement of finger or mouse, 1 = about as far as the finger. */
  sensitivity = 1;
  /** Finger or mouse movement since the last frame, in play-area widths, with the sensitivity applied. */
  private drag = { x: 0, z: 0 };

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
    window.addEventListener('mousemove', this.onMouseMove);
    document.addEventListener('pointerlockchange', this.onMouseCapture);
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    document.removeEventListener('pointerlockchange', this.onMouseCapture);
  }

  /** True while a finger is on the screen. */
  get touching() {
    return this.touchId !== null;
  }

  /** True while the mouse is captured and steers the ship. */
  get mouse() {
    return !!document.pointerLockElement;
  }

  /**
   * Let the mouse steer. Call it soon after a click or key press, or the browser refuses. When this
   * is done, the mouse may still not be captured: not every browser can.
   */
  captureMouse() {
    return (this.capturing ??= this.tryToCapture().finally(() => (this.capturing = null)));
  }

  private async tryToCapture() {
    const page = document.documentElement;
    if (!page.requestPointerLock) return;
    for (let i = 0; i < CAPTURE.tries && !this.mouse; i++) {
      if (i > 0) await new Promise((done) => setTimeout(done, CAPTURE.wait));
      try {
        await page.requestPointerLock();
      } catch {
        // too early after Esc, or not allowed at all
      }
    }
  }

  releaseMouse() {
    if (this.mouse) document.exitPointerLock();
  }

  /** Finger or mouse movement this frame, in play-area widths (x right, z down the screen). */
  get dragDelta(): Readonly<{ x: number; z: number }> {
    return this.drag;
  }

  /** Simulate a key press, e.g. from an on-screen button. */
  press(code: string) {
    this.pressed.add(code);
  }

  isDown(...codes: string[]) {
    return codes.some((c) => this.down.has(c));
  }

  wasPressed(...codes: string[]) {
    return codes.some((c) => this.pressed.has(c));
  }

  /** -1 (left) .. 1 (right) */
  get moveX() {
    return (
      (this.isDown('ArrowRight', 'KeyD') ? 1 : 0) - (this.isDown('ArrowLeft', 'KeyA') ? 1 : 0)
    );
  }

  /** -1 (up the screen) .. 1 (down the screen) */
  get moveZ() {
    return (this.isDown('ArrowDown', 'KeyS') ? 1 : 0) - (this.isDown('ArrowUp', 'KeyW') ? 1 : 0);
  }

  get fire() {
    return this.isDown('Space') || this.touching || this.autoFire;
  }

  /** Mark a key press as handled elsewhere (e.g. by a menu) so the game doesn't also react. */
  consume(code: string) {
    this.pressed.delete(code);
  }

  /** Call once at the end of every simulation step. */
  endFrame() {
    this.pressed.clear();
    this.drag.x = 0;
    this.drag.z = 0;
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    // Some browsers also report the Esc that released the mouse. That has already paused the game.
    if (e.code === 'Escape' && performance.now() - this.mouseLostAt < ESCAPE_TIME) return;
    if (!e.repeat) this.pressed.add(e.code);
    this.down.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.down.delete(e.code);
    if (e.code === 'Space') this.stopAutoFire();
  };

  private onBlur = () => {
    this.down.clear();
    this.touchId = null;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return; // it steers without a button, see onMouseMove
    if (this.touchId !== null) return; // a second finger doesn't take over
    this.touchId = e.pointerId;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  /** Move the ship by this many pixels of finger or mouse. */
  private steer(x: number, y: number) {
    const scale = this.sensitivity / stageWidth();
    this.drag.x += x * scale;
    this.drag.z += y * scale;
  }

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerId !== this.touchId) return;
    this.steer(e.clientX - this.lastX, e.clientY - this.lastY);
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private onMouseMove = (e: MouseEvent) => {
    if (!this.mouse) return;
    this.steer(e.movementX, e.movementY);
    this.moved.x += e.movementX;
    this.moved.y += e.movementY;
    if (Math.hypot(this.moved.x, this.moved.y) > AUTO_FIRE_DISTANCE) this.autoFire = true;
  };

  private stopAutoFire() {
    this.autoFire = false;
    this.moved = { x: 0, y: 0 };
  }

  private onMouseCapture = () => {
    this.stopAutoFire();
    if (this.mouse) return;
    this.mouseLostAt = performance.now();
    this.onMouseReleased();
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerId === this.touchId) this.touchId = null;
  };
}
