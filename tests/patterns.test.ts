import { beforeEach, expect, test } from 'vitest';
import { bossAttack } from '../src/game/bosses';
import { FIELD } from '../src/game/config';
import { aimed, ringWithGap, stepGun, wall } from '../src/game/patterns';
import { seedRandom } from './helpers';

beforeEach(() => seedRandom(1));

const TRIES = 500;

/** The widest space between neighbors, and its center. */
function widestGap(positions: number[]) {
  const sorted = [...positions].sort((a, b) => a - b);
  let best = { size: 0, center: 0 };
  for (let i = 1; i < sorted.length; i++) {
    const size = sorted[i] - sorted[i - 1];
    if (size > best.size) best = { size, center: sorted[i - 1] + size / 2 };
  }
  return best;
}

test('a wall always leaves its opening within the field', () => {
  const pattern = wall(1.5, 5);
  for (let volley = 0; volley < TRIES; volley++) {
    const x = Math.sin(volley) * 6; // wherever the boss is
    const shots = pattern({ x, z: 0, aim: 0, volley }).map((s) => x + (s.dx ?? 0));
    expect(shots.length).toBeGreaterThan(5);
    expect(widestGap([-FIELD.halfWidth, ...shots, FIELD.halfWidth]).size).toBeGreaterThanOrEqual(5);
  }
});

test('a ring with a gap leaves it near the player', () => {
  const pattern = ringWithGap(24, 1.2);
  for (let volley = 0; volley < TRIES; volley++) {
    const aim = Math.sin(volley) * 0.6;
    const angles = pattern({ x: 0, z: 0, aim, volley }).map((s) => s.angle);
    expect(angles.length).toBeGreaterThan(12);
    // Twice around, so a gap across angle 0 isn't cut in half.
    const gap = widestGap([...angles.map((a) => a - Math.PI * 2), ...angles]);
    expect(gap.size).toBeGreaterThanOrEqual(1.2);
    expect(Math.cos(gap.center - aim)).toBeGreaterThan(Math.cos(0.8));
  }
});

test('a gun fires its series, then rests', () => {
  const attack = bossAttack(aimed(), { volleys: 3, every: 0.5, rest: [2, 2] });
  const gun = { cd: 1, volley: 0 };
  const times: number[] = [];
  for (let i = 1; i <= 24; i++) if (stepGun(gun, attack, 0.25)) times.push(i / 4);
  expect(times).toEqual([1, 1.5, 2, 4, 4.5, 5]);
});

test('a blocked gun fires as soon as it may', () => {
  const attack = bossAttack(aimed());
  const gun = { cd: 0.5, volley: 0 };
  expect(stepGun(gun, attack, 1, true)).toBe(false);
  expect(stepGun(gun, attack, 0.1)).toBe(true);
});
