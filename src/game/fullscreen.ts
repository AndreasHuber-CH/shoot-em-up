/** Full screen while playing, if it's switched on in the settings. See App.svelte. */
const page = typeof document === 'undefined' ? null : document;

/** Not every browser can, for example those on an iPhone. The option is hidden there. */
export const canFullscreen = !!page?.fullscreenEnabled;

export const isFullscreen = () => !!page?.fullscreenElement;

/** Call it soon after a click or key press, or the browser refuses. */
export async function enterFullscreen() {
  if (!page || !canFullscreen || isFullscreen()) return;
  try {
    await page.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    // refused: the game goes on in the window
  }
}

export async function leaveFullscreen() {
  if (!page || !isFullscreen()) return;
  try {
    await page.exitFullscreen();
  } catch {
    // just closed by the player
  }
}
