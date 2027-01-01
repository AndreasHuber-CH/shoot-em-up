import type { Input } from '../game/input';
import { ui } from '../game/ui.svelte';
import type { World } from '../game/world';

/**
 * For buttons that lead into the game by acting like a key: whoever clicks them probably steers with
 * the mouse. So go on only once it's captured, or the ship would be without control.
 */
export async function play(world: World, input: Input, code: string) {
  if (ui.touch) return input.press(code);
  const before = world.state;
  await input.captureMouse();
  if (world.state === before && ui.active && !world.dialogOpen) input.press(code);
  else if (world.state !== 'playing') input.releaseMouse();
}
