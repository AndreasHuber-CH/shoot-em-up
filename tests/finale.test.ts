import { beforeEach, describe, expect, test } from 'vitest';
import { BREAKUP_TIME, LOOSE_PARTS } from '../src/game/breakup';
import { BOSS } from '../src/game/config';
import { Finale, LOST, VICTORY_TITLE, WON } from '../src/game/finale';
import type { Input } from '../src/game/input';
import { WORLDS } from '../src/game/worlds';
import { DT, inner, seedRandom, startRound } from './helpers';

beforeEach(() => seedRandom(1));

function round() {
  const { world, input } = startRound();
  const finale = new Finale(world, input as unknown as Input);
  const run = (seconds: number, each = () => {}) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      each();
      finale.update(DT);
    }
  };
  run(DT);
  return { world, input, finale, run };
}

function lose() {
  const r = round();
  r.world.lives = 1;
  Object.assign(r.world.player, { invuln: 0, shield: false });
  inner(r.world).hitPlayer();
  r.run(DT);
  return r;
}

describe('the last life', () => {
  test('costs one wing after the other, then the ship, before the results', () => {
    const { finale, run } = lose();
    const wings = () => [-1, 1].filter((side) => finale.wingLost(side)).length;
    expect([finale.running, finale.shipVisible, finale.titleShown, wings()]).toEqual([true, true, false, 0]);
    run(LOST.wings[0] + 0.1);
    expect(wings()).toBe(1);
    run(LOST.wings[1] - LOST.wings[0]);
    expect([wings(), finale.shipVisible]).toEqual([2, true]);
    run(LOST.explosion - LOST.wings[1]);
    expect([finale.shipVisible, finale.titleShown]).toEqual([false, false]);
    run(LOST.title - LOST.explosion);
    expect([finale.titleShown, finale.running]).toEqual([true, true]);
    run(LOST.end - LOST.title);
    expect([finale.titleShown, finale.running]).toEqual([false, false]);
  });

  test('slows the game down for good, until the menu', () => {
    const { world, input, finale, run } = lose();
    run(LOST.end + 2, () => expect(finale.speed).toBe(LOST.speed));
    input.press('Enter');
    run(DT);
    expect([world.state, finale.speed]).toEqual(['menu', 1]);
  });

  test('Enter only works on the results', () => {
    const { world, input, finale, run } = lose();
    run(LOST.end + 0.3, () => input.press('Enter'));
    expect([world.state, finale.menuReady]).toEqual(['gameover', false]);
    run(1);
    expect(finale.menuReady).toBe(true);
    input.press('Enter');
    run(DT);
    expect(world.state).toBe('menu');
  });

  test('the next round starts with a whole ship', () => {
    const { world, finale, run } = lose();
    run(LOST.end + 2);
    world.start();
    run(DT);
    expect([finale.shipVisible, finale.wingLost(1), finale.wingLost(-1), finale.speed]).toEqual([true, false, false, 1]);
  });
});

describe('the last boss', () => {
  function destroy() {
    const r = round();
    const { world } = r;
    world.level = WORLDS.length;
    world.script.step = WORLDS[WORLDS.length - 1].level.script.length - 1;
    world.script.bossCame = true;
    world.spawnBoss('end');
    inner(world).damageBoss(world.boss!, Infinity);
    return r;
  }

  test('takes longer to fall apart than others, and its parts explode before it does', () => {
    const { world, run } = destroy();
    run(BREAKUP_TIME - 0.1);
    expect(world.boss).not.toBeNull();
    run(0.2);
    expect(world.boss).toBeNull();
    expect(Math.max(...LOOSE_PARTS.map((p) => p.explodesAt))).toBeLessThan(BREAKUP_TIME);
  });

  test('other bosses take the usual time', () => {
    const { world, run } = round();
    world.spawnBoss('end');
    inner(world).damageBoss(world.boss!, Infinity);
    run(BOSS.deathTime + 0.1);
    expect(world.boss).toBeNull();
  });

  test('is celebrated at once, while its item can still be caught, with a single fanfare', () => {
    const { world, finale, run } = destroy();
    let fanfares = 0;
    const count = () => (fanfares += world.sounds.filter((s) => s.type === 'victory').length);
    run(BREAKUP_TIME + 0.1, count);
    expect(world.powerUps).toHaveLength(1);
    const { particles } = world.effects;
    run(VICTORY_TITLE + 0.1, count);
    expect(particles.length).toBeGreaterThan(0);
    expect([world.state, finale.titleShown]).toEqual(['playing', true]);
    let gaps = 0;
    run(5, () => {
      count();
      if (!finale.titleShown) gaps++;
    });
    expect([world.won, gaps, fanfares]).toEqual([true, 0, 1]);
  });

  test('VICTORY waits while something could still destroy the ship', () => {
    const { world, finale, run } = destroy();
    run(BREAKUP_TIME + 0.1);
    const e = world.spawnEnemy('heavy', 9, -20);
    run(VICTORY_TITLE + 0.2);
    expect(finale.titleShown).toBe(false);
    expect(world.enemyBullets.length).toBeGreaterThan(0);
    e.dead = true;
    world.enemyBullets.length = 0;
    run(DT);
    expect(finale.titleShown).toBe(true);
  });
});

test('after a victory, the ship flies off and the score stays', () => {
  const { world, finale, run } = round();
  for (let i = 0; i < WORLDS.length; i++) world.nextLevel();
  const { score } = world;
  run(WON.title + 0.1);
  expect([finale.titleShown, finale.shipVisible, finale.speed]).toEqual([true, true, 1]);
  run(WON.end);
  expect([finale.running, finale.shipVisible, world.score]).toEqual([false, false, score]);
});

test('a round given up on the pause screen goes straight to the results', () => {
  const { world, finale, run } = round();
  world.state = 'paused';
  world.endRound();
  run(DT);
  expect([world.state, finale.running, finale.shipVisible]).toEqual(['gameover', false, false]);
});
