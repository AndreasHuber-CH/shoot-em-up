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
 * Keyboard and touch state: which keys are held, which were pressed this frame,
 * and how far the finger was dragged.
 *
 * Touch uses relative dragging: one finger anywhere on the screen (also below the play
 * area) moves the ship by the same amount the finger moves, and fires while it's down.
 * A touch also counts as a 'Tap' press, used to start the game.
 */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();
  private touchId: number | null = null;
  private lastX = 0;
  private lastY = 0;
  /** Finger movement since the last frame, in play-area widths. */
  private drag = { x: 0, z: 0 };

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    window.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointermove', this.onPointerMove);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    window.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointermove', this.onPointerMove);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
  }

  /** True while a finger is on the screen. */
  get touching() {
    return this.touchId !== null;
  }

  /** Finger movement this frame, in play-area widths (x right, z down the screen). */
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
    return this.isDown('Space') || this.touching;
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
    if (!e.repeat) this.pressed.add(e.code);
    this.down.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.down.delete(e.code);
  };

  private onBlur = () => {
    this.down.clear();
    this.touchId = null;
  };

  private onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return; // mouse clicks are for buttons only
    this.pressed.add('Tap');
    if (this.touchId !== null) return; // a second finger doesn't take over
    this.touchId = e.pointerId;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerId !== this.touchId) return;
    const w = stageWidth();
    this.drag.x += (e.clientX - this.lastX) / w;
    this.drag.z += (e.clientY - this.lastY) / w;
    this.lastX = e.clientX;
    this.lastY = e.clientY;
  };

  private onPointerUp = (e: PointerEvent) => {
    if (e.pointerId === this.touchId) this.touchId = null;
  };
}
