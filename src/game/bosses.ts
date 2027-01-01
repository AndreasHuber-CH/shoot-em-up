/**
 * Runs any boss from its definition (see the level.ts of each world): it flies in, moves
 * around its place at the top of the screen, and changes its attacks as it loses health.
 * Damage, drops and its end are up to world.ts.
 */
import { FIELD, MODES } from './config';
import type { Boss, BossRank, Enemy, Sim } from './entities';
import { stepGun, type Attack } from './patterns';

/** Position relative to its place, `t` seconds after it got there. Starts at 0, 0. */
export type BossMove = (t: number) => { x: number; z: number };

export interface BossPhase {
  /** Lasts until its health is down to this fraction. The last phase needs 0. */
  until: number;
  /** All of these run at the same time, each with its own rhythm. */
  attacks: BossAttack[];
}

/** An attack that starts `delay` seconds into the phase. */
export type BossAttack = Attack & { delay: number };

export interface BossDef {
  /** At level 1; grows like the health of all enemies. */
  hp: number;
  radius: number;
  move: BossMove;
  phases: BossPhase[];
}

/** Where it stops: in view, but out of the way of the player (see FIELD.playerMinZ). */
export const HOME_Z = -18.5;
/** Outside of the picture, like FIELD.spawnZ. */
const START_Z = -43;
const ENTER_SPEED = 11;
/** Attacks get a little faster with every level, up to this factor. */
const MAX_HASTE = 1.35;

// ---- movements

/** From side to side. */
export const patrol =
  (width: number, speed: number): BossMove =>
  (t) => ({ x: Math.sin(t * speed) * width, z: 0 });

/** A lying figure of eight. */
export const figureEight =
  (width: number, depth: number, speed: number): BossMove =>
  (t) => ({ x: Math.sin(t * speed) * width, z: Math.sin(t * speed * 2) * depth });

/** Nearly still, for bosses whose bullets are hard enough to dodge. */
export const hover = (): BossMove => (t) => ({ x: Math.sin(t * 0.5) * 2, z: Math.sin(t * 0.9) * 0.6 });

/** Rushes from place to place: left, middle, right, middle. */
export const rush =
  (width: number, period: number): BossMove =>
  (t) => {
    const stops = [0, -width, 0, width];
    const i = Math.floor(t / period);
    const k = Math.min(1, ((t / period) % 1) * 2.5); // moves during the first 40%, then stays
    const from = stops[i % 4];
    const to = stops[(i + 1) % 4];
    return { x: from + (to - from) * k * k * (3 - 2 * k), z: 0 };
  };

// ---- engine

const gunsFor = (phase: BossPhase) => phase.attacks.map((a) => ({ cd: a.delay, volley: 0 }));

export function createBoss(def: BossDef, rank: BossRank, world: number, hpScale: number, guards = 0): Boss {
  const hp = Math.round(def.hp * hpScale);
  const side = Math.random() < 0.5 ? 1 : -1;
  return {
    rank,
    world,
    x: 0,
    z: START_Z,
    t: 0,
    hp,
    maxHp: hp,
    phase: 0,
    guns: gunsFor(def.phases[0]),
    guards: ([side, -side] as const).slice(0, guards).map((side) => ({ side: side as -1 | 1, cd: 0 })),
    hold: 0,
    flash: 0,
    dying: 0,
    popCd: 0,
  };
}

/** @returns whether it just went into a new phase. */
export function updateBoss(b: Boss, def: BossDef, dt: number, sim: Sim, mayFire: boolean) {
  b.flash = Math.max(0, b.flash - dt);
  if (b.z < HOME_Z && b.t === 0) {
    b.z = Math.min(HOME_Z, b.z + ENTER_SPEED * dt);
    return false;
  }
  b.t += dt;
  const at = def.move(b.t);
  b.x = at.x;
  b.z = HOME_Z + at.z;

  const phase = def.phases.findIndex((p) => b.hp > b.maxHp * p.until);
  const changed = phase > b.phase;
  if (changed) {
    b.phase = phase;
    b.guns = gunsFor(def.phases[phase]);
  }

  if (b.hold > 0) b.hold -= dt;
  else if (mayFire) {
    const haste = Math.min(MAX_HASTE, 1 + (sim.level - 1) * 0.04) * MODES[sim.mode].fireRate;
    def.phases[b.phase].attacks.forEach((attack, i) => {
      if (stepGun(b.guns[i], attack, dt * haste)) sim.fire(attack, b.x, b.z, b.guns[i].volley - 1);
    });
  }
  return changed;
}

// ---- guards

const GUARD = {
  /** Distance to the side of the boss. */
  beside: 7.5,
  /** How far in front of the boss it stays, and how much further it advances now and then. */
  ahead: 2,
  advance: 5,
  /** Never closer to the player than this. */
  maxZ: -9,
} as const;

const clamp = (v: number, limit: number) => Math.max(-limit, Math.min(limit, v));

/**
 * How the first ones arrive: hidden behind the boss at first, then in a wide curve around it to
 * their place. A Bezier curve, relative to the boss.
 */
const ARRIVAL = { wait: 0.8, seconds: 2.3, x: [2.5, 13, 13, GUARD.beside], z: [-9, -7, 5, GUARD.ahead] } as const;

const curve = ([a, b, c, d]: readonly [number, number, number, number], u: number) =>
  a * (1 - u) ** 3 + 3 * b * u * (1 - u) ** 2 + 3 * c * u ** 2 * (1 - u) + d * u ** 3;

/** Later ones come in from the side of the screen. */
export function spawnGuard(sim: Sim, b: Boss, side: -1 | 1) {
  const arriving = b.t === 0;
  const x = arriving ? ARRIVAL.x[0] : FIELD.halfWidth + 7;
  const e = sim.spawnEnemy('weaver', side * x, arriving ? b.z + ARRIVAL.z[0] : HOME_Z + 5);
  e.guard = side;
  e.stage = arriving ? 0 : 1;
}

/** Stage 0 is the arrival. In stage 1, it follows the boss, sways a little and advances now and then. */
export function moveGuard(e: Enemy, b: Boss, dt: number) {
  const before = e.x;
  if (e.stage === 0) {
    e.stageT += dt;
    const k = Math.max(0, Math.min(1, (e.stageT - ARRIVAL.wait) / ARRIVAL.seconds));
    const u = k * k * (3 - 2 * k);
    e.x = clamp(b.x + e.guard * curve(ARRIVAL.x, u), FIELD.halfWidth + 1.5);
    e.z = b.z + curve(ARRIVAL.z, u);
    if (k === 1) {
      e.stage = 1;
      e.t = 0;
    }
  } else {
    const x = clamp(b.x + e.guard * (GUARD.beside + Math.sin(e.t * 1.3)), FIELD.halfWidth);
    // Where the boss leaves no room at the edge of the screen, it gets out of the way to the front.
    const missing = Math.max(0, GUARD.beside - Math.abs(x - b.x));
    const z = b.z + GUARD.ahead + missing * 1.5 + (GUARD.advance / 2) * (1 - Math.cos(e.t * 0.8));
    e.x += clamp((x - e.x) * 3, 14) * dt;
    e.z += clamp((Math.min(GUARD.maxZ, z) - e.z) * 3, 8) * dt;
  }
  // Smoothed, for the direction it points in.
  e.vx += ((e.x - before) / dt - e.vx) * Math.min(1, dt * 8);
}

/** An attack with the usual values for a boss; give only what's different. */
export const bossAttack = (pattern: Attack['pattern'], options: Partial<BossAttack> = {}): BossAttack => ({
  pattern,
  speed: 0.75,
  volleys: 1,
  every: 0,
  rest: [1.6, 1.6],
  sound: 'spreadShot',
  flash: 3,
  offsetZ: 1.5,
  delay: 0.8,
  ...options,
});
