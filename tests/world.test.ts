import { beforeEach, describe, expect, test } from 'vitest';
import { BOSS, LIFE_BONUS, MODES, MULTIPLIER, POWERUP, type Mode } from '../src/game/config';
import { HOME_Z } from '../src/game/bosses';
import { BOSS_WARNING_TIME } from '../src/game/director';
import { WORLDS } from '../src/game/worlds';
import { collect, DT, inner, killAt, passTime, seedRandom, startRound } from './helpers';

beforeEach(() => seedRandom(1));

describe('multiplier', () => {
  /** An enemy that stays in view and can't be destroyed; the ship is safe from it. */
  function withTarget() {
    const { world } = startRound();
    const target = world.spawnEnemy('heavy', 9, -10);
    target.hp = 1e6;
    const each = () => {
      target.z = -10;
      world.player.invuln = 1;
    };
    return { world, each };
  }

  test('every item doubles it, up to the limit', () => {
    const { world } = startRound();
    collect(world, 'double');
    expect(world.multiplier).toBe(2);
    collect(world, 'double');
    expect(world.multiplier).toBe(4);
    for (let i = 0; i < 5; i++) collect(world, 'double');
    expect(world.multiplier).toBe(MULTIPLIER.max);
  });

  test('multiplies points', () => {
    const { world } = startRound();
    killAt(world, 0, 0);
    const single = world.score;
    world.multiplier = 4;
    killAt(world, 0, 0);
    expect(single).toBeGreaterThan(0);
    expect(world.score).toBe(single * 5);
  });

  test.each([30, 60])('loses half of the extra in one half-life, at %i frames per second', (fps) => {
    const { world, each } = withTarget();
    world.multiplier = 5;
    passTime(world, MULTIPLIER.halfLife, { dt: 1 / fps, each });
    expect(world.multiplier).toBeCloseTo(3, 1);
  });

  test('ends at exactly 1', () => {
    const { world, each } = withTarget();
    world.multiplier = 2;
    passTime(world, MULTIPLIER.halfLife * 6, { each });
    expect(world.multiplier).toBe(1);
  });

  test('stands still while there is nothing to shoot at', () => {
    const { world } = startRound();
    world.multiplier = 4;
    passTime(world, 10);
    expect(world.multiplier).toBe(4);
  });

  test('no item drops while a doubling would exceed the limit, but it stays due', () => {
    const { world } = startRound();
    inner(world).doubleCd = 0;
    world.multiplier = MULTIPLIER.max / 2 + 0.1;
    killAt(world, 0, -12);
    expect(world.powerUps).toHaveLength(0);
    world.multiplier = MULTIPLIER.max / 2;
    killAt(world, 0, -12);
    expect(world.powerUps.map((u) => u.kind)).toEqual(['double']);
    expect(inner(world).doubleCd).toBeGreaterThan(0);
  });
});

describe('drops', () => {
  const nearShip = POWERUP.dropDistance - 1;

  test.each(['weapon', 'double'] as const)('a due %s item waits for a place that is high and far enough', (kind) => {
    const { world } = startRound();
    if (kind === 'weapon') inner(world).weaponDropAge = 999;
    else inner(world).doubleCd = 0;

    world.player.x = -10;
    killAt(world, 10, POWERUP.dropMaxZ + 1); // far away, but too low
    world.player.x = 0;
    world.player.z = -10;
    killAt(world, 0, -10 - nearShip); // high up, but too close
    expect(world.powerUps).toHaveLength(0);

    world.player.z = 5;
    killAt(world, 0, -12);
    expect(world.powerUps.map((u) => u.kind)).toEqual([kind]);
  });

  test('stay inside the field', () => {
    const { world } = startRound();
    inner(world).weaponDropAge = 999;
    killAt(world, 40, -12);
    expect(world.powerUps).toHaveLength(1);
    expect(world.powerUps[0].x).toBeLessThan(15);
  });
});

describe('hits', () => {
  function hit(shield: boolean) {
    const { world } = startRound();
    Object.assign(world.player, { invuln: 0, shield });
    world.multiplier = 5;
    return world;
  }

  test('a lost life keeps the multiplier, but costs a weapon level', () => {
    const world = hit(false);
    const { lives } = world;
    world.player.weapon = 2;
    inner(world).hitPlayer();
    expect(world.lives).toBe(lives - 1);
    expect(world.player.weapon).toBe(1);
    expect(world.multiplier).toBe(5);
    inner(world).hitPlayer(); // protected for a moment
    expect(world.lives).toBe(lives - 1);
  });

  test('a shield absorbs one', () => {
    const world = hit(true);
    const { lives } = world;
    inner(world).hitPlayer();
    expect(world.lives).toBe(lives);
    expect(world.player.shield).toBe(false);
  });

  test('ramming only scores with a shield', () => {
    for (const shield of [false, true]) {
      const world = hit(shield);
      const { lives } = world;
      const e = world.spawnEnemy('drone', world.player.x, world.player.z);
      inner(world).handleCollisions();
      expect(e.dead).toBe(true);
      expect(world.score > 0).toBe(shield);
      expect(world.lives).toBe(shield ? lives : lives - 1);
    }
  });

  test('the last life ends the round without a victory', () => {
    const world = hit(false);
    world.lives = 1;
    inner(world).hitPlayer();
    expect(world.state).toBe('gameover');
    expect(world.won).toBe(false);
  });
});

describe('boss guards', () => {
  /** At the end boss of level 1, right after it appeared; the ship can't be hit. */
  function bossFight(mode: Mode) {
    const { world } = startRound(mode);
    world.script.step = WORLDS[0].level.script.length - 1;
    const guards = () => world.enemies.filter((e) => e.guard);
    const run = (seconds: number, check = () => {}) => {
      for (let t = 0; t < seconds; t += DT) {
        world.player.invuln = 1;
        world.update(DT);
        check();
      }
    };
    run(BOSS_WARNING_TIME + 0.1);
    return { world, guards, run, boss: world.boss! };
  }

  test('none on easier difficulties', () => {
    const { run, guards } = bossFight('medium');
    run(20, () => expect(guards()).toHaveLength(0));
  });

  test.each(['hard', 'brutal'] as const)('arrive around the boss and stay beside it on %s', (mode) => {
    const { world, run, guards, boss } = bossFight(mode);
    const { count } = MODES[mode].bossGuards!;
    let before = guards().map((e) => ({ x: e.x, z: e.z }));
    run(40, () => {
      expect(guards()).toHaveLength(count); // never more, however long they live
      guards().forEach((e, i) => {
        expect(Math.hypot(e.x - before[i].x, e.z - before[i].z)).toBeLessThan(0.6); // no jumps
        expect(Math.abs(e.x - boss.x) > 5 || Math.abs(e.z - boss.z) > 3.5).toBe(true); // around it, not through
        if (e.stage > 0) expect(e.z).toBeGreaterThan(boss.z - 1);
        expect(e.z).toBeLessThan(-8);
      });
      before = guards().map((e) => ({ x: e.x, z: e.z }));
    });
    expect(guards().every((e) => e.stage > 0)).toBe(true);
    expect(world.enemyBullets.length).toBeGreaterThan(0);
  });

  test('are replaced one by one, some time after they were destroyed', () => {
    const { world, run, guards } = bossFight('brutal');
    const { replacedAfter } = MODES.brutal.bossGuards!;
    run(3);
    const [first, second] = guards();
    inner(world).damageEnemy(first, 99);
    run(2);
    inner(world).damageEnemy(second, 99);
    run(replacedAfter - 2.2);
    expect(guards()).toHaveLength(0);
    run(0.4);
    expect(guards().map((e) => e.guard)).toEqual([first.guard]);
    run(2);
    expect(guards().map((e) => e.guard)).toEqual([first.guard, second.guard]);
  });

  test('give no points and die with the boss', () => {
    const { world, run, guards, boss } = bossFight('brutal');
    run(1);
    const [first, second] = guards();
    inner(world).damageEnemy(first, 99);
    expect(first.dead).toBe(true);
    expect(world.score).toBe(0);

    inner(world).damageBoss(boss, Infinity);
    expect(second.dead).toBe(true);
    expect(world.score).toBe(BOSS.score.end);
  });
});

describe('round', () => {
  test('is won after the last level, with a bonus per life', () => {
    const { world, input } = startRound();
    for (let i = 1; i < WORLDS.length; i++) world.nextLevel();
    expect(world.level).toBe(WORLDS.length);
    expect(world.state).toBe('playing');

    world.score = 1000;
    world.multiplier = 4; // doesn't apply to the bonus
    world.nextLevel();
    expect(world.won).toBe(true);
    expect(world.state).toBe('gameover');
    expect(world.score).toBe(1000 + world.lives * LIFE_BONUS);

    input.press('Enter'); // too early, probably still meant for the game
    world.update(0.1);
    expect(world.state).toBe('gameover');
    passTime(world, 2);
    input.press('Enter');
    world.update(0.1);
    expect(world.state).toBe('menu');
  });

  describe('the keys to skip ahead while developing', () => {
    const skipper = () => {
      const { world, input } = startRound();
      const press = (key: string) => {
        input.press(key);
        world.update(DT);
      };
      return { world, press };
    };

    test.each(['Tab', 'KeyT'])('%s destroys the end boss, and the next level follows', (key) => {
      const { world, press } = skipper();
      press('Tab');
      expect([world.level, world.announcedBoss]).toEqual([1, 'end']);
      press(key);
      expect(world.level).toBe(1);
      expect(world.boss!.dying).toBeGreaterThan(1);
      expect(world.boss!.z).toBe(HOME_Z);
      for (let i = 0; i < 60 * 6 && world.level === 1; i++) world.update(DT);
      expect([world.level, world.script.step, world.boss]).toEqual([2, 0, null]);
    });

    test('a third Tab goes on at once, up to the victory', () => {
      const { world, press } = skipper();
      for (const _ of WORLDS) for (let i = 0; i < 3; i++) press('Tab');
      expect(world.won).toBe(true);
    });
  });

  test('nothing moves while paused', () => {
    const { world, input } = startRound();
    world.spawnEnemy('heavy', 0, -10);
    input.press('KeyP');
    world.update(0.1);
    expect(world.state).toBe('paused');

    const parts = () => JSON.stringify([world.player, world.enemies, world.script, world.scroll]);
    const before = parts();
    input.moveX = 1;
    for (let i = 0; i < 60; i++) world.update(0.1);
    expect(parts()).toBe(before);

    input.press('KeyP');
    world.update(0.1);
    expect(world.state).toBe('playing');
    expect(parts()).not.toBe(before);
  });

  test('uses the difficulty chosen in the menu, and keeps it', () => {
    const { world } = startRound('brutal');
    world.nextMode = 'easy';
    world.update(0.1);
    expect(world.mode).toBe('brutal');
  });
});
