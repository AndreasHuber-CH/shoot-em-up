import { beforeEach, describe, expect, test } from 'vitest';
import { WORLDS } from '../src/game/worlds';
import { seedRandom, startRound } from './helpers';

beforeEach(() => seedRandom(1));

describe.each(WORLDS.map((w) => ({ name: w.look.name.en, level: w.level })))('$name', ({ level }) => {
  test('the script uses waves that exist, and ends with the end boss', () => {
    for (const step of level.script) {
      if ('waves' in step) {
        expect(level.waves[step.waves]?.length, step.waves).toBeGreaterThan(0);
        expect(step.seconds).toBeGreaterThan(0);
      }
    }
    expect(level.script.at(-1)).toEqual({ boss: 'end' });
  });

  test('no list of waves is left unused', () => {
    const used = level.script.flatMap((s) => ('waves' in s ? [s.waves] : []));
    expect(Object.keys(level.waves).filter((name) => !used.includes(name))).toEqual([]);
  });

  test('every wave brings enemies', () => {
    const { world } = startRound();
    const waves = [...Object.values(level.waves).flatMap((list) => list.map((c) => c.wave)), level.signature];
    for (const wave of waves) {
      world.enemies.length = 0;
      wave(world);
      expect(world.enemies.length).toBeGreaterThan(0);
      for (const e of world.enemies) expect(Number.isFinite(e.x + e.z + e.hp)).toBe(true);
    }
  });

  test.each(['mid', 'end'] as const)('the phases of the %s boss follow each other down to 0', (rank) => {
    const limits = level.bosses[rank].phases.map((p) => p.until);
    expect(limits.at(-1)).toBe(0);
    limits.forEach((until, i) => expect(until).toBeLessThan(i ? limits[i - 1] : 1));
    for (const p of level.bosses[rank].phases) expect(p.attacks.length).toBeGreaterThan(0);
  });
});
