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

/** Keyboard state: which keys are held, and which were pressed this frame. */
export class Input {
  private down = new Set<string>();
  private pressed = new Set<string>();

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  dispose() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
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
    return this.isDown('Space');
  }

  /** Mark a key press as handled elsewhere (e.g. by a menu) so the game doesn't also react. */
  consume(code: string) {
    this.pressed.delete(code);
  }

  /** Call once at the end of every simulation step. */
  endFrame() {
    this.pressed.clear();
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
  };
}
