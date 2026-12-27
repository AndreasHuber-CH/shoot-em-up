/**
 * The things in a round, and what the enemy code may do with the simulation.
 *
 * All of these are plain data (no functions, no references to each other), because a paused
 * round is saved as JSON; see save.ts.
 */
import type { SoundType } from '../audio/sfx';
import type { Mode, PowerUpKind } from './config';
import type { Effects } from './effects';
import type { EnemyKind } from './enemies';
import type { Attack, Gun } from './patterns';

export interface Player {
  x: number;
  z: number;
  vx: number;
  bank: number;
  /** Engine throttle: 1 when pushing forward, -1 when pulling back, smoothed. */
  thrust: number;
  fireCd: number;
  invuln: number;
  /** > 0 for a few frames after each shot; drives the muzzle flash. */
  muzzle: number;
  /** Finger movement the ship still has to follow (world units); see updatePlayer. */
  dragX: number;
  dragZ: number;
  /** Index into WEAPON_LEVELS. */
  weapon: number;
  /** Volleys fired so far; times the side shots. */
  volley: number;
  /** Absorbs the next hit. */
  shield: boolean;
}

export interface Enemy {
  kind: EnemyKind;
  x: number;
  z: number;
  baseX: number;
  phase: number;
  t: number;
  hp: number;
  gun: Gun;
  /** For kinds that act in stages: which one, since when, and the direction and speed kept from it. */
  stage: number;
  stageT: number;
  vx: number;
  vz: number;
  flash: number;
  /** Seconds left of a staged death; > 0 means "exploding", no longer a threat or target. */
  dying: number;
  /** Countdown to the next small blast while dying. */
  popCd: number;
  /**
   * Guards a boss on its left (-1) or right (1) side and dies with it; 0 for all others. Worth no
   * points, or sparing the boss would pay off.
   */
  guard: -1 | 0 | 1;
  dead: boolean;
}

/** Every level has two: one halfway, one at its end. */
export type BossRank = 'mid' | 'end';

/** The one boss on screen. Its definition is in the level.ts of its world. */
export interface Boss {
  rank: BossRank;
  /** Index into WORLDS. */
  world: number;
  x: number;
  z: number;
  /** Seconds in position; stays 0 while flying in. */
  t: number;
  hp: number;
  maxHp: number;
  /** Index into the phases of its definition. */
  phase: number;
  /** One per attack of the current phase. */
  guns: Gun[];
  /** The places of its guards, and seconds until a missing one is replaced. */
  guards: { side: -1 | 1; cd: number }[];
  /** Holds fire for this many seconds. */
  hold: number;
  flash: number;
  dying: number;
  popCd: number;
}

/** Where the round is in the script of the current level; see director.ts. */
export interface ScriptState {
  /** Index into the script. */
  step: number;
  /** Seconds in this step. */
  t: number;
  /** Seconds until the next wave. */
  waveCd: number;
  bossCame: boolean;
}

export interface Bullet {
  x: number;
  z: number;
  vx: number;
  vz: number;
  dead: boolean;
}

/** A pickup drifting down the screen. */
export interface PowerUp {
  kind: PowerUpKind;
  x: number;
  z: number;
  t: number;
  dead: boolean;
}

/** The part of the World that enemies and waves work with. */
export interface Sim {
  readonly player: Player;
  readonly effects: Effects;
  readonly level: number;
  /** The difficulty the player chose. */
  readonly mode: Mode;
  /** 1 at the start, then growing slowly; drives spawn rate and enemy aggression. */
  readonly difficulty: number;
  sound(type: SoundType, x?: number): void;
  spawnEnemy(kind: EnemyKind, x: number, z: number, phase?: number): Enemy;
  /** Whether an enemy may shoot: in view (from startZ on) and still in front of the player. */
  canFire(e: Enemy, startZ: number): boolean;
  /** Fire one volley of an attack from this position, at the player unless `aim` says otherwise. */
  fire(attack: Attack, x: number, z: number, volley: number, aim?: number): void;
}
