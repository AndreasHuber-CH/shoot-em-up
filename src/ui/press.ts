/**
 * Handler for on-screen buttons: keeps the press from also reaching the game, where a touch
 * would count as a tap (which starts the game) or begin a drag.
 */
export const press = (action: () => void) => (e: PointerEvent) => {
  e.stopPropagation();
  e.preventDefault();
  action();
};
