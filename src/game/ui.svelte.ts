import type { GameState } from './world';

/** Reactive mirror of the values the HTML HUD shows. Synced from the World every frame. */
export const ui = $state({
  state: 'menu' as GameState,
  score: 0,
  lives: 0,
  level: 1,
  themeIndex: 0,
});

/** Player-adjustable graphics settings. */
export const settings = $state({
  bloom: true,
  sound: true,
  music: true,
});
