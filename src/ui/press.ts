/**
 * Call this when something acts as soon as it's pressed. If that closes a screen, lifting the finger
 * would otherwise click whatever is underneath, for example the play button.
 */
export function swallowClick() {
  const stop = (e: MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
  };
  window.addEventListener('click', stop, { capture: true, once: true });
  // There may be no click at all, and the next one is meant.
  setTimeout(() => window.addEventListener('pointerdown', () => window.removeEventListener('click', stop, true), { capture: true, once: true }));
}

/**
 * Handler for on-screen buttons that act at once: keeps the press from also reaching the game,
 * where a touch would begin a drag.
 */
export const press = (action: () => void) => (e: PointerEvent) => {
  e.stopPropagation();
  e.preventDefault();
  swallowClick();
  action();
};

/**
 * For buttons that start or end something: these act on a full click (press and release on the
 * button), so a swipe across the screen can't trigger them. This keeps them from taking the
 * keyboard focus, where ENTER or SPACE would click them again.
 */
export const noFocus = (e: PointerEvent) => e.preventDefault();
