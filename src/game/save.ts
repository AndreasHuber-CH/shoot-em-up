/**
 * Keeps a paused round in this browser, so it survives when the page is reloaded. Phones do that
 * on their own: they drop pages in the background to free memory.
 *
 * This lives outside world.ts on purpose, since every change there turns all scores gray.
 */
import { players, selectPlayer } from './players.svelte';
import { rulesId } from './rules-id';
import type { World } from './world';

const STORAGE_KEY = 'shmup.round';

/**
 * The parts of the World that make up a round. Effects (particles, rings, debris) are left out,
 * and so are the counters that trigger HUD messages, which would show the last one again.
 */
const FIELDS = [
  'mode',
  'score',
  'multiplier',
  'doubleCd',
  'lives',
  'level',
  'script',
  'scroll',
  'player',
  'enemies',
  'boss',
  'playerBullets',
  'enemyBullets',
  'powerUps',
  'dropCd',
  'dropWaiting',
  'weaponDropAge',
  'heavyFireCd',
];

/** Some of the fields are private: only saving needs them from outside. */
const fieldsOf = (world: World) => world as unknown as Record<string, unknown>;

/** Pause a running round and save it. Works at once, because a hidden page gets no more frames. */
export function pauseAndSave(world: World) {
  if (world.state === 'playing') world.state = 'paused';
  if (world.state !== 'paused') return;
  const fields = fieldsOf(world);
  const round = Object.fromEntries(FIELDS.map((k) => [k, fields[k]]));
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ rules: rulesId(world.mode), playerId: players.currentId, round }));
  } catch {
    // storage blocked or full: the round just lasts as long as the page
  }
}

export function clearSavedRound() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // storage blocked: nothing was saved either
  }
}

/** Continue the saved round, if there is one, on the pause screen. */
export function restoreRound(world: World) {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    // A round from another version of the game may not fit this one.
    if (!saved || saved.rules !== rulesId(saved.round.mode)) return;
    const fields = fieldsOf(world);
    const fits = (k: string) =>
      typeof saved.round?.[k] === typeof fields[k] && Array.isArray(saved.round[k]) === Array.isArray(fields[k]);
    if (!FIELDS.every(fits) || !saved.round.player || !saved.round.script) return;

    for (const k of FIELDS) fields[k] = saved.round[k];
    world.state = 'paused';
    // The score must go to whoever was playing.
    if (players.list.some((p) => p.id === saved.playerId)) selectPlayer(saved.playerId);
  } catch {
    // storage blocked or damaged: start at the menu
  }
}
