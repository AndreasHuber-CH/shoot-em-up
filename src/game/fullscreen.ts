/** Full screen while playing, if it's switched on in the settings and makes the game bigger. See take-over.svelte.ts. */
import { innerHeight, innerWidth, outerWidth } from 'svelte/reactivity/window';

const page = typeof document === 'undefined' ? null : document;

/** Not every browser can, for example those on an iPhone. */
const supported = !!page?.fullscreenEnabled;

/** Less than this isn't worth it: the picture jumps with every switch, and the browser shows a hint over it. */
const MIN_GAIN = 1.1;

interface Size {
  width: number;
  height: number;
}
/** Height of the play area, see .stage in App.svelte. */
const stageHeight = ({ width, height }: Size) => Math.min(height, (width * 4) / 3);

/**
 * How many times bigger the play area would be in full screen. Nothing changes on an upright phone,
 * for example, where it fills the whole width already.
 * @param outerWidth of the window. Unlike its inner size, it doesn't depend on the zoom of the page.
 */
export function fullscreenGain(screen: Size, inner: Size, outerWidth: number) {
  const zoom = outerWidth / inner.width || 1;
  return stageHeight(screen) / (stageHeight(inner) * zoom);
}

/** Whether it's worth it right now. The option is hidden otherwise. Reactive: changes with the window. */
export function fullscreenHelps() {
  const inner = { width: innerWidth.current ?? 0, height: innerHeight.current ?? 0 };
  if (!supported || !inner.width || !inner.height) return false;
  return fullscreenGain(window.screen, inner, outerWidth.current ?? 0) >= MIN_GAIN;
}

export const isFullscreen = () => !!page?.fullscreenElement;

/** Call it soon after a click or key press, or the browser refuses. */
export async function enterFullscreen() {
  if (!page || !supported || isFullscreen()) return;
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
