/**
 * How the end bosses are destroyed: parts are torn off one after the other and explode, and then the
 * core goes up. The very last boss loses everything and takes its time, the others only lose their
 * outermost parts. Everything follows from how far the death has come, so nothing has to be kept or
 * saved. Only looks; see finale.ts, which stretches the last death and adds the explosions.
 */
import { BOSS } from './config';
import type { Boss } from './entities';
import { LOOKS } from './worlds';
import type { BossPart } from './worlds/types';

const LAST_WORLD = LOOKS.length - 1;

export interface LoosePart {
  part: BossPart;
  /** The copy of a mirrored part. */
  mirrored: boolean;
  /** Seconds into the death when it's torn off and when it explodes. */
  tornAt: number;
  explodesAt: number;
  /** Where it flies to if it comes from the middle and has no direction of its own. */
  fallbackAngle: number;
}

export interface Breakup {
  /** The very last boss. */
  last: boolean;
  /** Seconds from the last hit until the core explodes. */
  time: number;
  parts: LoosePart[];
}

/**
 * - count: how many parts are torn off, the outer ones first
 * - flight: seconds from when a part is torn off until it explodes
 * - from, to: when the first and the last part are torn off, as a share of the whole time
 */
const LAST_BOSS = { time: 3.8, count: Infinity, flight: 0.8, from: 0.08, to: 0.7 };
/** Not longer than any other boss, so the game keeps its pace. */
const END_BOSS = { time: BOSS.deathTime, count: 4, flight: 0.5, from: 0.11, to: 0.5 };

/** Where a part is, relative to the boss. Some circle around it, and stop when it's hit for the last time. */
export function placeOf(part: BossPart, mirrored: boolean, b: Pick<Boss, 't'>) {
  const [x, , z] = part.at;
  if (!part.orbit) return { x: mirrored ? -x : x, z, angle: 0 };
  // The copy is on the opposite side of the circle.
  const angle = part.orbit * b.t + (mirrored ? Math.PI : 0);
  return { x: x * Math.cos(angle) + z * Math.sin(angle), z: z * Math.cos(angle) - x * Math.sin(angle), angle };
}

const distance = ({ part }: { part: BossPart }) => Math.hypot(part.at[0], part.at[2]);

const BREAKUPS: Breakup[] = LOOKS.map((look, world) => {
  const last = world === LAST_WORLD;
  const { time, count, flight, from, to } = last ? LAST_BOSS : END_BOSS;
  const parts = look.bosses.end.parts
    .slice(1) // the first one is the core
    .flatMap((part) => (part.mirror ? [false, true] : [false]).map((mirrored) => ({ part, mirrored })))
    .sort((a, b) => distance(b) - distance(a))
    .slice(0, count)
    .map((p, i, all) => {
      const tornAt = (from + ((to - from) * i) / Math.max(1, all.length - 1)) * time;
      return { ...p, tornAt, explodesAt: tornAt + flight, fallbackAngle: i * 2.4 };
    });
  return { last, time, parts };
});

/** How this boss falls apart, or null if it just explodes. */
export const breakupOf = (b: Pick<Boss, 'world' | 'rank'>) => (b.rank === 'end' ? BREAKUPS[b.world] : null);

/** Seconds since the boss started to fall apart, 0..time. */
export const breakupAge = (b: Boss, { time }: Breakup) => (b.dying > 0 ? (1 - b.dying / BOSS.deathTime) * time : 0);

/** Where a torn-off part is, relative to the boss, `t` seconds after it was torn off. */
export function flight(p: LoosePart, b: Pick<Boss, 't'>, t: number) {
  const { x, z } = placeOf(p.part, p.mirrored, b);
  const angle = Math.hypot(x, z) > 0.5 ? Math.atan2(z, x) : p.fallbackAngle;
  return {
    x: x + Math.cos(angle) * 5 * t,
    y: p.part.at[1] + 4 * t - 4 * t * t,
    z: z + Math.sin(angle) * 5 * t + 1.5 * t,
  };
}
