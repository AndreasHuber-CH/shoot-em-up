import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { MODES } from '../src/game/modes';
import { players, selectPlayer } from '../src/game/players.svelte';
import { clearSavedRound, pauseAndSave, restoreRound } from '../src/game/save';
import { DT, fakeStorage, newWorld, seedRandom, startRound, steer } from './helpers';

/**
 * Not saved on purpose: they belong to the page rather than the round, trigger HUD messages that
 * would show again, or are only decoration.
 */
const NOT_SAVED = [
  'input',
  'state',
  'stateAge',
  'lastState',
  'settingsOpen',
  'dialogOpen',
  'nextMode',
  'won',
  'doubles',
  'lastPickup',
  'pickupCount',
  'livesLost',
  'effects',
  'sounds',
];

let storage: Map<string, string>;

beforeEach(() => {
  seedRandom(1);
  storage = fakeStorage();
  players.list = ['a', 'b'].map((id) => ({ id, name: id, avatar: '🚀', mode: 'medium' }));
  selectPlayer('a');
  storage.clear();
});
afterEach(() => void vi.unstubAllGlobals());

const KEY = 'shmup.round';
const saved = () => JSON.parse(storage.get(KEY)!);

/** A round in the middle of the fight, saved. */
function saveRound() {
  const { world, input } = startRound('hard');
  input.fire = true;
  for (let t = 0; t < 12; t += DT) {
    steer(world, input);
    world.player.invuln = 1;
    world.update(DT);
  }
  world.spawnBoss('mid');
  world.multiplier = 3;
  pauseAndSave(world);
  return world;
}

const roundOf = (world: object) =>
  JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(world).filter(([k]) => !NOT_SAVED.includes(k)))));

test('every field of the world is saved, or left out on purpose', () => {
  const world = saveRound();
  // A new field fails here: add it to FIELDS in save.ts if a restored round needs it, otherwise to NOT_SAVED.
  expect([...Object.keys(saved().round), ...NOT_SAVED].sort()).toEqual(Object.keys(world).sort());
});

test('a paused round comes back the same, for whoever was playing', () => {
  const before = saveRound();
  expect(before.enemies.length + before.playerBullets.length).toBeGreaterThan(0);
  selectPlayer('b');

  const { world, input } = newWorld();
  restoreRound(world);
  expect(world.state).toBe('paused');
  expect(roundOf(world)).toEqual(roundOf(before));
  expect(players.currentId).toBe('a');

  input.press('KeyP');
  for (let i = 0; i < 60; i++) world.update(DT);
  expect(world.state).toBe('playing');
});

test('only a change to its own difficulty makes a round unusable', () => {
  saveRound(); // on hard
  const restored = () => {
    const { world } = newWorld();
    restoreRound(world);
    return world.state === 'paused';
  };
  const { brutal, hard } = MODES;
  MODES.brutal = { ...brutal, lives: 9 };
  expect(restored()).toBe(true);
  MODES.hard = { ...hard, lives: 9 };
  expect(restored()).toBe(false);
  Object.assign(MODES, { brutal, hard });
});

test('a saved round can be cleared', () => {
  saveRound();
  clearSavedRound();
  expect(storage.has(KEY)).toBe(false);
});

test('nothing is saved from the menu', () => {
  pauseAndSave(newWorld().world);
  expect(storage.has(KEY)).toBe(false);
});

test.each<[string, (s: any) => unknown]>([
  ['from other rules', (s) => ({ ...s, rules: 'old' })],
  ['without a player', (s) => ({ ...s, round: { ...s.round, player: null } })],
  ['with a missing field', (s) => ({ ...s, round: { ...s.round, enemies: undefined } })],
  ['with a wrong type', (s) => ({ ...s, round: { ...s.round, enemies: {} } })],
  ['that is no JSON', () => '{'],
])('ignores a round %s', (_, change) => {
  saveRound();
  const changed = change(saved());
  storage.set(KEY, typeof changed === 'string' ? changed : JSON.stringify(changed));
  const { world } = newWorld();
  restoreRound(world);
  expect(world.state).toBe('menu');
  expect(world.enemies).toEqual([]);
});
