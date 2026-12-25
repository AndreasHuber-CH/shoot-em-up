/**
 * Handler for on-screen buttons that act at once: keeps the press from also reaching the game,
 * where a touch would begin a drag.
 */
export const press = (action: () => void) => (e: PointerEvent) => {
  e.stopPropagation();
  e.preventDefault();
  action();
};
