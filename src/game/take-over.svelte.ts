import { untrack } from 'svelte';
import { enterFullscreen, fullscreenHelps, isFullscreen, leaveFullscreen } from './fullscreen';
import type { Input } from './input';
import { pauseAndSave } from './save';
import { settings, ui } from './ui.svelte';
import type { World } from './world';

/**
 * While playing, the game takes over the mouse and, if it's switched on and worth it, the whole
 * screen. The menus give both back. Call this while a component is being created.
 *
 * Browsers only allow either soon after a click or key press and may refuse at first, so App.svelte
 * calls the returned functions on every one of them.
 */
export function createTakeOver(world: World, input: Input) {
  // Esc releases a captured mouse. The browser keeps that key press to itself, so pause here.
  input.onMouseReleased = () => pauseAndSave(world);

  /** Full screen also stays during the ending, but not on the menus. */
  const wantsFullscreen = $derived(settings.fullscreen && (ui.state === 'playing' || (ui.ending && ui.state !== 'paused')));

  /** Decided when play starts or goes on, so turning the phone doesn't switch in the middle of it. */
  let fullscreenPays = false;

  /** The mouse steers next to the keyboard. */
  async function takeMouse() {
    if (ui.state !== 'playing' || ui.touch || input.mouse) return;
    await input.captureMouse();
    if (world.state !== 'playing') input.releaseMouse();
  }

  /** Mouse first: switching to full screen uses up the click or key press that the browser asks for. */
  async function takeBoth() {
    await takeMouse();
    if (!fullscreenPays || !settings.fullscreen || ui.state !== 'playing') return;
    await enterFullscreen();
    if (!wantsFullscreen) leaveFullscreen(); // paused in the meantime
  }

  function toggleFullscreen() {
    if (isFullscreen() || fullscreenHelps()) settings.fullscreen = !settings.fullscreen;
  }

  /** The player closed it, for example with Esc or a swipe. Pause, or it would come back at the next touch. */
  function onFullscreenChange() {
    if (!isFullscreen() && wantsFullscreen) pauseAndSave(world);
  }

  // The mouse steers while playing, but the menus need its pointer.
  $effect(() => {
    if (ui.state === 'playing') untrack(takeMouse);
    else input.releaseMouse();
  });

  // The menus are for quickly doing something else, so they give the screen back.
  $effect(() => {
    if (wantsFullscreen) {
      untrack(() => {
        fullscreenPays = isFullscreen() || fullscreenHelps();
        takeBoth();
      });
    } else leaveFullscreen();
  });

  return { takeMouse, takeBoth, toggleFullscreen, onFullscreenChange };
}
