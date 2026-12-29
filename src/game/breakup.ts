/**
 * How the very last boss is destroyed: its parts are torn off one after the other and explode, and
 * then the core goes up. Everything follows from how far its death has come, so nothing has to be
 * kept or saved. Only looks; see finale.ts, which stretches the death and adds the explosions.
 */
import { BOSS } from './config';
import type { Boss } from './entities';
import { LOOKS, WORLDS } from './worlds';
import type { BossPart } from './worlds/types';

/** Seconds that the last boss takes to fall apart, instead of BOSS.deathTime. */
export const BREAKUP_TIME = 3.8;
/** Seconds from when a part is torn off until it explodes. */
const FLIGHT_TIME = 0.8;
/** When the first and the last part are torn off, as a share of the whole time. */
const FIRST = 0.08;
const LAST = 0.7;

const LAST_WORLD = WORLDS.length - 1;

export interface LoosePart {
  part: BossPart;
  /** The copy of a mirrored part. */
  mirrored: boolean;
  /** Where it was, relative to the boss. */
  x: number;
  z: number;
  /** Direction it flies off to. */
  dx: number;
  dz: number;
  /** Seconds into the death when it's torn off and when it explodes. */
  tornAt: number;
  explodesAt: number;
}

/** All parts but the first, which is the core. The outer ones go first. */
export const LOOSE_PARTS: LoosePart[] = LOOKS[LAST_WORLD].bosses.end.parts
  .slice(1)
  .flatMap((part) => (part.mirror ? [false, true] : [false]).map((mirrored) => ({ part, mirrored })))
  .map(({ part, mirrored }) => ({ part, mirrored, x: mirrored ? -part.at[0] : part.at[0], z: part.at[2] }))
  .sort((a, b) => Math.hypot(b.x, b.z) - Math.hypot(a.x, a.z))
  .map((p, i, all) => {
    // Parts from the middle have no direction of their own.
    const angle = Math.hypot(p.x, p.z) > 0.5 ? Math.atan2(p.z, p.x) : i * 2.4;
    const tornAt = (FIRST + ((LAST - FIRST) * i) / Math.max(1, all.length - 1)) * BREAKUP_TIME;
    return { ...p, dx: Math.cos(angle), dz: Math.sin(angle), tornAt, explodesAt: tornAt + FLIGHT_TIME };
  });

export const isLastBoss = (b: Boss) => b.world === LAST_WORLD && b.rank === 'end';

/** Seconds since it started to fall apart, 0..BREAKUP_TIME. */
export const breakupAge = (b: Boss) => (b.dying > 0 ? (1 - b.dying / BOSS.deathTime) * BREAKUP_TIME : 0);

/** Where a torn-off part is, relative to the boss, `t` seconds after it was torn off. */
export const flight = (p: LoosePart, t: number) => ({
  x: p.x + p.dx * 5 * t,
  y: p.part.at[1] + 4 * t - 4 * t * t,
  z: p.z + p.dz * 5 * t + 1.5 * t,
});
