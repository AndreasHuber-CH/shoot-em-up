/**
 * Bullet patterns: pure functions that turn "where from, where to, which volley" into shots.
 * An `Attack` adds the rhythm. Any enemy or boss can use any of them.
 *
 * Patterns that change over time (spirals, bursts) take that from the volley number, so an
 * enemy only has to remember its `Gun`: a countdown and a counter.
 */
import type { SoundType } from '../audio/sfx';
import { FIELD } from './config';

export interface Shot {
  /** Radians; 0 = straight down the screen, positive = to the right. */
  angle: number;
  /** Relative to the speed of the attack; 1 if left out. */
  speed?: number;
  /** Starts this far to the side of the enemy. */
  dx?: number;
}

export interface Muzzle {
  x: number;
  z: number;
  /** Direction to the player. */
  aim: number;
  /** Counts up with every volley, from 0. */
  volley: number;
}

export type Pattern = (from: Muzzle) => Shot[];

const TAU = Math.PI * 2;
const rand = (min: number, max: number) => min + Math.random() * (max - min);
const times = <T>(n: number, f: (i: number) => T) => Array.from({ length: n }, (_, i) => f(i));
/** Offsets of `count` things `step` apart, centered on 0. */
const spreadOut = (count: number, step: number) => times(count, (i) => (i - (count - 1) / 2) * step);
/** Difference between two directions, 0..π. */
const angleBetween = (a: number, b: number) => Math.abs(((((a - b) % TAU) + TAU + Math.PI) % TAU) - Math.PI);

/** One shot straight at the player. */
export const aimed = (): Pattern => (m) => [{ angle: m.aim }];

/** `count` shots side by side, `step` radians apart, straight down the screen. */
export const fan =
  (count: number, step: number): Pattern =>
  () =>
    spreadOut(count, step).map((angle) => ({ angle }));

/** Like `fan`, but centered on the player. */
export const aimedFan =
  (count: number, step: number): Pattern =>
  (m) =>
    spreadOut(count, step).map((a) => ({ angle: m.aim + a }));

/** A fan that swings from side to side, `turn` radians further with every volley. */
export const sweep =
  (count: number, step: number, reach: number, turn: number): Pattern =>
  (m) =>
    spreadOut(count, step).map((a) => ({ angle: Math.sin(m.volley * turn) * reach + a }));

/** Shots in all directions. Every other ring is turned by half a step. */
export const ring =
  (count: number): Pattern =>
  (m) =>
    times(count, (i) => ({ angle: ((i + (m.volley % 2) / 2) / count) * TAU }));

/** A dense ring with an opening of `gap` radians, somewhere near the player but not right at them. */
export const ringWithGap =
  (count: number, gap: number): Pattern =>
  (m) => {
    const opening = Math.max(-0.9, Math.min(0.9, m.aim + (m.volley % 2 ? 1 : -1) * rand(0.15, 0.45)));
    return times(count, (i) => ({ angle: (i / count) * TAU })).filter((s) => angleBetween(s.angle, opening) > gap / 2);
  };

/** `arms` streams that turn by `turn` radians with every volley. */
export const spiral =
  (arms: number, turn: number): Pattern =>
  (m) =>
    times(arms, (i) => ({ angle: m.volley * turn + (i / arms) * TAU }));

/** Two spirals turning against each other. */
export const doubleSpiral =
  (arms: number, turn: number): Pattern =>
  (m) =>
    times(arms * 2, (i) => ({ angle: (i % 2 ? 1 : -1) * m.volley * turn + (Math.floor(i / 2) / arms) * TAU }));

/** A row across the whole field, with one opening `gap` wide to slip through. */
export const wall =
  (spacing: number, gap: number): Pattern =>
  (m) => {
    const edge = FIELD.halfWidth;
    const opening = rand(-edge + gap / 2, edge - gap / 2);
    return spreadOut(Math.floor((edge * 2) / spacing) + 1, spacing)
      .filter((x) => Math.abs(x - opening) > gap / 2)
      .map((x) => ({ angle: 0, dx: x - m.x }));
  };

/** Single drops anywhere across the field, at different speeds. */
export const rain =
  (count: number): Pattern =>
  (m) =>
    times(count, () => ({
      angle: rand(-0.12, 0.12),
      dx: rand(-FIELD.halfWidth, FIELD.halfWidth) - m.x,
      speed: rand(0.75, 1.15),
    }));

/** A pattern with its rhythm, sound and muzzle flash. */
export interface Attack {
  pattern: Pattern;
  /** Relative to the current enemy bullet speed. */
  speed: number;
  /** Volleys in a row, `every` seconds apart. */
  volleys: number;
  every: number;
  /** Seconds after such a series, [min, max]. */
  rest: readonly [number, number];
  sound: SoundType;
  /** Size of the muzzle flash. */
  flash: number;
  /** How far in front of the enemy the shots start. */
  offsetZ: number;
}

export interface Gun {
  /** Seconds until the next volley. */
  cd: number;
  /** Volleys fired so far. */
  volley: number;
}

/** Whether the gun fires now. If so, it gets ready for the next volley. */
export function stepGun(gun: Gun, attack: Attack, dt: number, blocked = false) {
  gun.cd -= dt;
  if (gun.cd > 0 || blocked) return false;
  gun.volley++;
  gun.cd = gun.volley % attack.volleys === 0 ? rand(...attack.rest) : attack.every;
  return true;
}
