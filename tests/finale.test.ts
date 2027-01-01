import { beforeEach, describe, expect, test } from 'vitest';
import { breakupOf, flight, placeOf } from '../src/game/breakup';
import { BOSS, LIFE_BONUS, POWERUP } from '../src/game/config';
import { Finale, LOST, VICTORY_TITLE, WON } from '../src/game/finale';
import type { Input } from '../src/game/input';
import { WORLDS } from '../src/game/worlds';
import { DT, inner, seedRandom, startRound } from './helpers';

/** How the very last boss falls apart. */
const LAST = breakupOf({ world: WORLDS.length - 1, rank: 'end' })!;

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
    run(LAST.time - 0.1);
    expect(world.boss).not.toBeNull();
    run(0.2);
    expect(world.boss).toBeNull();
    expect(Math.max(...LAST.parts.map((p) => p.explodesAt))).toBeLessThan(LAST.time);
  });

  test('other bosses take the usual time', () => {
    for (const rank of ['mid', 'end'] as const) {
      const { world, run } = round();
      world.spawnBoss(rank);
      inner(world).damageBoss(world.boss!, Infinity);
      run(BOSS.deathTime - 0.1);
      expect(world.boss).not.toBeNull();
      run(0.2);
      expect(world.boss).toBeNull();
    }
  });

  test('is celebrated at once, while its item can still be caught, with a single fanfare', () => {
    const { world, finale, run } = destroy();
    let fanfares = 0;
    const count = () => (fanfares += world.sounds.filter((s) => s.type === 'victory').length);
    run(LAST.time + 0.1, count);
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
    run(LAST.time + 0.1);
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

describe('how bosses fall apart', () => {
  const ENDS = WORLDS.map((w, world) => ({ name: w.look.name.en, world, breakup: breakupOf({ world, rank: 'end' })! }));

  test.each(ENDS)('$name: all loose parts explode before the core', ({ world, breakup }) => {
    const last = world === WORLDS.length - 1;
    expect(breakup).toMatchObject({ last, time: last ? 3.8 : BOSS.deathTime });
    expect(breakup.parts).toHaveLength(last ? 6 : 4);
    for (const p of breakup.parts) {
      expect(p.tornAt).toBeGreaterThan(0);
      expect(p.explodesAt).toBeGreaterThan(p.tornAt);
      expect(p.explodesAt).toBeLessThan(breakup.time - 0.2);
    }
  });

  test('bosses in the middle of a world just explode', () => {
    for (const { world } of ENDS) expect(breakupOf({ world, rank: 'mid' })).toBeNull();
  });

  test('every part is torn off where it was, and flies outwards', () => {
    for (const { breakup } of ENDS) {
      for (const p of breakup.parts) {
        for (const t of [0, 1.3, 7]) {
          const { x, z } = placeOf(p.part, p.mirrored, { t });
          expect(flight(p, { t }, 0)).toEqual({ x, y: p.part.at[1], z });
          const later = flight(p, { t }, 0.5);
          expect(Math.hypot(later.x, later.z - 0.75)).toBeGreaterThan(Math.hypot(x, z) + 2);
        }
      }
    }
  });

  test('every loose part makes an explosion when it comes off and another one at the end', () => {
    const { world, run } = round();
    world.script.waveCd = 99;
    world.spawnBoss('end');
    inner(world).damageBoss(world.boss!, Infinity);
    let sounds = 0;
    run(BOSS.deathTime - 0.1, () => (sounds += world.sounds.filter((s) => s.type === 'explosionSmall').length));
    expect(sounds).toBe(8);
  });
});

describe('items in the way of the leaving ship', () => {
  /** Wins with these items on the screen. */
  function win(items: { kind: 'life' | 'bomb'; x: number; z: number }[], lives = 3) {
    const r = round();
    r.world.level = WORLDS.length;
    Object.assign(r.world.player, { x: 2, z: 5 });
    r.world.lives = lives;
    const before = r.world.score;
    r.world.powerUps.push(...items.map((i) => ({ ...i, t: 0, dead: false })));
    r.world.nextLevel();
    r.run(DT);
    return { ...r, points: () => r.world.score - before };
  }

  test('an extra life counts at once, and shows when the ship gets there', () => {
    const { world, finale, run, points } = win([{ kind: 'life', x: 3, z: -12 }]);
    expect([world.lives, points(), finale.livesAhead, world.pickupCount]).toEqual([4, 4 * LIFE_BONUS, 1, 0]);
    let sounds = 0;
    run(WON.end, () => (sounds += world.sounds.filter((s) => s.type === 'powerUp').length));
    expect([world.lives, points(), finale.livesAhead, world.pickupCount]).toEqual([4, 4 * LIFE_BONUS, 0, 1]);
    expect(world.lastPickup).toBe('life');
    expect(world.powerUps).toEqual([]);
    expect(sounds).toBe(1);
  });

  test('others stay out of reach', () => {
    const { world, points, run } = win([
      { kind: 'life', x: 5, z: -12 },
      { kind: 'life', x: 2, z: 12 },
    ]);
    run(WON.end);
    expect([world.lives, points(), world.pickupCount]).toEqual([3, 3 * LIFE_BONUS, 0]);
  });

  test('more lives than allowed are worth the usual points', () => {
    const { world, finale, points, run } = win([{ kind: 'life', x: 2, z: -5 }], POWERUP.maxLives);
    expect([world.lives, finale.livesAhead]).toEqual([POWERUP.maxLives, 0]);
    expect(points()).toBe(POWERUP.maxLives * LIFE_BONUS + POWERUP.bonusScore);
    run(WON.end);
    expect(world.pickupCount).toBe(1);
  });
});
