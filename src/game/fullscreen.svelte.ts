/** Full screen. Not remembered like the settings: browsers only allow it right after a click or key press. */
const page = typeof document === 'undefined' ? null : document;

export const fullscreen = $state({
  /** Not every browser can, for example those on an iPhone. The option is hidden there. */
  supported: !!page?.fullscreenEnabled,
  /** Follows the browser, where Esc also ends it. */
  on: !!page?.fullscreenElement,
});

page?.addEventListener('fullscreenchange', () => (fullscreen.on = !!page.fullscreenElement));

/** On a touch screen, call it when the finger is lifted: browsers refuse it before. */
export async function toggleFullscreen() {
  if (!page || !fullscreen.supported) return;
  try {
    if (page.fullscreenElement) await page.exitFullscreen();
    else await page.documentElement.requestFullscreen({ navigationUI: 'hide' });
  } catch {
    // refused: everything stays as it is
  }
}
