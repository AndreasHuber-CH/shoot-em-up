/**
 * Plays whole rounds without a browser. This finds crashes and dead ends anywhere in the game. The
 * limits are wide on purpose: changing the balance shifts every run, and must not fail here.
 */
import { expect, test } from 'vitest';
import { MODE_LIST, MULTIPLIER } from '../src/game/config';
import type { World } from '../src/game/world';
import { WORLDS } from '../src/game/worlds';
import { DT, seedRandom, startRound, steer } from './helpers';

const MAX_MINUTES = 20;

/** What must hold at any moment. Plain checks, since expect() is slow in hundred thousands of steps. */
function problem(w: World) {
  const things = [w.player, ...w.enemies, ...w.playerBullets, ...w.enemyBullets, ...w.powerUps, ...(w.boss ? [w.boss] : [])];
  for (const o of things) if (!Number.isFinite(o.x) || !Number.isFinite(o.z)) return `position ${JSON.stringify(o)}`;
  if (!Number.isInteger(w.score)) return `score ${w.score}`;
  if (!(w.multiplier >= 1 && w.multiplier <= MULTIPLIER.max)) return `multiplier ${w.multiplier}`;
  if (things.length > 1000) return `${things.length} things on the screen`;
}

const ROUNDS = MODE_LIST.flatMap((mode) => [1, 2, 3].map((seed) => ({ mode, seed })));

test.each(ROUNDS)('a round on $mode can be won (random seed $seed)', { timeout: 60_000 }, ({ mode, seed }) => {
  seedRandom(seed);
  const { world, input } = startRound(mode);
  input.fire = true;
  let minutes = 0;
  let score = 0;
  while (world.state === 'playing' && minutes < MAX_MINUTES) {
    steer(world, input);
    world.player.invuln = 1; // nothing can hit the ship
    world.update(DT);
    minutes += DT / 60;
    const p = problem(world) ?? (world.score < score ? 'lost points' : undefined);
    if (p) expect.fail(`level ${world.level}, step ${world.script.step}, minute ${minutes.toFixed(1)}: ${p}`);
    score = world.score;
  }
  expect(world.won, `stuck in level ${world.level}, step ${world.script.step}`).toBe(true);
  expect(world.level).toBe(WORLDS.length);
  expect(minutes).toBeGreaterThan(3);
});

test('a ship that does nothing loses', () => {
  seedRandom(1);
  const { world } = startRound('brutal');
  for (let t = 0; t < 600 && world.state === 'playing'; t += DT) world.update(DT);
  expect(world.state).toBe('gameover');
  expect(world.won).toBe(false);
  expect(world.lives).toBe(0);
});
