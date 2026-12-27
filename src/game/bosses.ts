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
const HOME_Z = -18.5;
const START_Z = -40;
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

/** The first ones arrive beside the boss, later ones come in from the side of the screen. */
export function spawnGuard(sim: Sim, b: Boss, side: -1 | 1) {
  const arriving = b.t === 0;
  sim.spawnEnemy('weaver', side * (arriving ? GUARD.beside : FIELD.halfWidth + 5), arriving ? b.z : HOME_Z + 5).guard = side;
}

/** Follows the boss, sways a little and advances now and then. */
export function moveGuard(e: Enemy, b: Boss, dt: number) {
  if (b.t === 0) {
    e.t = 0;
    e.z = b.z;
    return;
  }
  const x = clamp(b.x + e.guard * (GUARD.beside + Math.sin(e.t * 1.3)), FIELD.halfWidth);
  // Where the boss leaves no room at the edge of the screen, it gets out of the way to the front.
  const missing = Math.max(0, GUARD.beside - Math.abs(x - b.x));
  const z = b.z + GUARD.ahead + missing * 1.5 + (GUARD.advance / 2) * (1 - Math.cos(e.t * 0.8));
  e.x += clamp((x - e.x) * 3, 14) * dt;
  e.z += clamp((Math.min(GUARD.maxZ, z) - e.z) * 3, 8) * dt;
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
