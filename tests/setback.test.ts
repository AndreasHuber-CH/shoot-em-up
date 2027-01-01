import { beforeEach, describe, expect, test } from 'vitest';
import { MODE_LIST, type Mode } from '../src/game/config';
import { Finale, LOST } from '../src/game/finale';
import type { Input } from '../src/game/input';
import { SETBACK } from '../src/game/setback';
import { DT, inner, seedRandom, startRound } from './helpers';

beforeEach(() => seedRandom(1));

function round(mode: Mode = 'medium') {
  const { world, input } = startRound(mode);
  const finale = new Finale(world, input as unknown as Input);
  const run = (seconds: number, each = () => {}) => {
    for (let i = 0; i < Math.round(seconds / DT); i++) {
      finale.update(DT);
      each();
    }
  };
  const hit = (shield = false) => {
    Object.assign(world.player, { invuln: 0, shield });
    inner(world).hitPlayer();
    run(DT);
  };
  return { world, input, finale, run, hit };
}

/** Real seconds from now until the ship shoots. */
function firstShot({ world, input, run }: ReturnType<typeof round>) {
  input.fire = true;
  world.playerBullets.length = 0;
  let t = 0;
  while (world.playerBullets.length === 0 && t < 5) {
    run(DT);
    t += DT;
  }
  return t;
}

describe.each(MODE_LIST)('on %s', (mode) => {
  test('the ship shoots again after the break, before a new wave comes', () => {
    const r = round(mode);
    r.run(4);
    expect(r.world.enemies.length).toBeGreaterThan(0);
    r.hit();
    expect(firstShot(r)).toBeCloseTo(SETBACK.end, 1);
    expect(r.world.script.waveCd).toBeGreaterThan(0.5);
    expect(r.world.enemies.filter((e) => !e.dead && e.dying <= 0)).toEqual([]);
    expect(r.world.player.invuln).toBeGreaterThan(1);
  });

  test('the ship shoots again before a boss does', () => {
    const r = round(mode);
    r.world.script.waveCd = 99; // only the boss, no wave next to it
    r.world.enemies.length = 0;
    r.world.spawnBoss('end');
    r.run(6, () => (r.world.player.invuln = 1));
    r.hit();
    firstShot(r);
    expect(r.world.boss!.hold).toBeGreaterThan(0.5);
    expect(r.world.enemyBullets).toEqual([]);
  });
});

test('the old ship is gone, then the next one flies in', () => {
  const { finale, run, hit } = round();
  const now = () => [finale.shipVisible, finale.wingLost(1), finale.wingLost(-1), finale.setback.arrival];
  expect(now()).toEqual([true, false, false, 0]);
  hit();
  expect(now()).toEqual([false, true, true, 1]);
  expect(finale.speed).toBe(SETBACK.freezeSpeed);
  run(SETBACK.freeze + 0.05);
  expect(finale.speed).toBe(SETBACK.slowSpeed);
  run(SETBACK.arrive - SETBACK.freeze);
  expect(now().slice(0, 3)).toEqual([true, false, false]);
  expect(finale.setback.arrival).toBeGreaterThan(0.3);
  run(SETBACK.end - SETBACK.arrive);
  expect([...now(), finale.speed]).toEqual([true, false, false, 0, 1]);
});

test('steering works during the break', () => {
  const { world, input, run, hit } = round();
  hit();
  const { x } = world.player;
  input.moveX = 1;
  run(SETBACK.arrive);
  expect(world.player.x).toBeGreaterThan(x + 1);
});

test('the pause screen stops it', () => {
  const { world, finale, run, hit } = round();
  hit();
  run(0.3);
  world.state = 'paused';
  run(3);
  expect([finale.shipVisible, finale.setback.active]).toEqual([false, true]);
  world.state = 'playing';
  run(SETBACK.end - 0.3);
  expect([finale.shipVisible, finale.setback.active]).toEqual([true, false]);
});

test('a new round starts without it', () => {
  const { world, finale, run, hit } = round();
  hit();
  world.state = 'paused';
  world.endRound();
  run(DT);
  expect([finale.setback.active, finale.speed]).toEqual([false, 1]);
  world.start();
  run(DT);
  expect([finale.shipVisible, finale.setback.active]).toEqual([true, false]);
  hit();
  expect(finale.setback.active).toBe(true);
});

test('the last life has its own ending instead', () => {
  const { world, finale, hit } = round();
  world.lives = 1;
  hit();
  expect([world.state, finale.setback.active, finale.speed, finale.shipVisible]).toEqual(['gameover', false, LOST.speed, true]);
});

test('a hit on the shield is no break', () => {
  const { finale, hit } = round();
  hit(true);
  expect([finale.setback.active, finale.speed]).toEqual([false, 1]);
});
