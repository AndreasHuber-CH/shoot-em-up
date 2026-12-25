/**
 * Every kind of enemy: its numbers, how it moves and how it attacks. A new kind is one new
 * entry here, plus its shape in scene/Enemies.svelte.
 */
import { FIELD } from './config';
import type { Enemy, Sim } from './entities';
import { aimed, fan, ring, type Attack } from './patterns';

/** The first three appear everywhere, the others each belong to one world. */
export type EnemyKind =
  | 'drone'
  | 'weaver'
  | 'heavy'
  | 'dart'
  | 'raider'
  | 'frost'
  | 'sniper'
  | 'ember'
  | 'pod'
  | 'spore';

export interface EnemyDef {
  hp: number;
  radius: number;
  speed: number;
  score: number;
  /** Seconds of a staged death (flashing, shaking, small blasts) before the final explosion. 0 = instant. */
  deathTime: number;
  /** Size of an instant explosion. */
  blast: number;
  /** Chance (0..1) to leave a power-up behind (other than a weapon upgrade, see WEAPON_DROP_AFTER). */
  dropChance: number;
  /** Health lost when ramming the player; by default everything. */
  ramDamage?: number;
  /** The way down (speed) is built in; this adds everything else. */
  move(e: Enemy, dt: number, sim: Sim): void;
  /** While true, shots bounce off. Shockwaves still work. */
  armored?(e: Enemy): boolean;
  /** When shot down by the player (not when wiped out by a bomb or a shockwave). */
  onShotDown?(e: Enemy, sim: Sim): void;
  weapon?: {
    attack: Attack;
    /** Fires from here on down, until it has passed the player. */
    startZ: number;
    /** Seconds from there to the first volley, [min, max]. */
    first: readonly [number, number];
    /** How much faster it fires at this difficulty, 1 = as in the attack. */
    aggression(difficulty: number): number;
    /** Minimum seconds between volleys of different enemies of this kind, so they don't overlap. */
    gap?: number;
  };
}

/** Values for attacks that a kind fires itself, at the right moment of its behavior. */
const SINGLE = { volleys: 1, every: 0, rest: [0, 0], offsetZ: 0 } as const;
const FROST_RING: Attack = { ...SINGLE, pattern: ring(8), speed: 0.6, sound: 'spreadShot', flash: 2 };
const SNIPER_SHOT: Attack = { ...SINGLE, pattern: aimed(), speed: 2.3, sound: 'enemyShot', flash: 2.2 };
const EMBER_RING: Attack = { ...SINGLE, pattern: ring(8), speed: 0.55, sound: 'spreadShot', flash: 2.4 };

/** Move on to the next stage of a behavior. */
function nextStage(e: Enemy) {
  e.stage++;
  e.stageT = 0;
}

const directionToPlayer = (e: Enemy, sim: Sim) => Math.atan2(sim.player.x - e.x, sim.player.z - e.z);

/** Seconds the frost orb stays open and closed. */
const FROST_CYCLE = { open: 1.7, closed: 1.1 } as const;
/** Seconds the sniper shows its line before it shoots; the direction is fixed by then. */
const SNIPER_WARNING = 0.9;
/** Whether the sniper shows its warning line, in the direction (vx, vz). */
export const sniperAims = (e: Enemy) => e.kind === 'sniper' && e.stage > 0 && e.stage < 7 && e.stage % 2 === 0;

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

export const ENEMIES: Record<EnemyKind, EnemyDef> = {
  drone: {
    hp: 1,
    radius: 0.85,
    speed: 9,
    score: 100,
    deathTime: 0,
    blast: 1,
    dropChance: 0.02,
    move(e) {
      e.x = e.baseX + Math.sin(e.t * 2.2 + e.phase) * 1.4;
    },
  },

  weaver: {
    hp: 3,
    radius: 0.95,
    speed: 5.5,
    score: 250,
    deathTime: 0,
    blast: 1.3,
    dropChance: 0.055,
    move(e) {
      e.x = e.baseX + Math.sin(e.t * 1.3 + e.phase) * 5;
    },
    weapon: {
      attack: {
        pattern: aimed(),
        speed: 1,
        volleys: 1,
        every: 0,
        rest: [1.6, 2.6],
        sound: 'enemyShot',
        flash: 1.4,
        offsetZ: 0,
      },
      startZ: -24,
      first: [0.8, 2],
      aggression: (d) => clamp(Math.sqrt(d), 1.7, 2),
    },
  },

  // Opens fire early, so it can't simply be shot down first, but keeps a rhythm that leaves
  // time to dodge.
  heavy: {
    hp: 20,
    radius: 1.9,
    speed: 2.4,
    score: 1000,
    deathTime: 0.45,
    blast: 2.6,
    dropChance: 0.32,
    ramDamage: 4,
    move(e) {
      e.x = e.baseX + Math.sin(e.t * 0.4) * 3;
    },
    weapon: {
      attack: {
        pattern: fan(5, 0.22),
        speed: 0.8,
        volleys: 1,
        every: 0,
        rest: [2.4, 3],
        sound: 'spreadShot',
        flash: 2.4,
        offsetZ: 1.5,
      },
      startZ: -30,
      first: [0.5, 0.5],
      aggression: (d) => Math.min(Math.sqrt(d), 1.5),
      gap: 0.9,
    },
  },

  /** Neon City. Stops in view, then dives at where the player is. */
  dart: {
    hp: 2,
    radius: 0.8,
    speed: 0,
    score: 200,
    deathTime: 0,
    blast: 1,
    dropChance: 0.04,
    move(e, dt, sim) {
      e.stageT += dt;
      if (e.stage === 0) {
        e.z += 16 * dt;
        if (e.z > -19 + e.phase) nextStage(e);
      } else if (e.stage === 1) {
        if (e.stageT < 0.75) return;
        const a = clamp(directionToPlayer(e, sim), -0.9, 0.9);
        const speed = Math.min(26, 18 + sim.difficulty);
        e.vx = Math.sin(a) * speed;
        e.vz = Math.cos(a) * speed;
        nextStage(e);
        sim.sound('charge', e.x);
      } else {
        e.x += e.vx * dt;
        e.z += e.vz * dt;
      }
    },
  },

  /** Desert Canyon. Crosses the screen from the side and drops shots. */
  raider: {
    hp: 3,
    radius: 1,
    speed: 0.8,
    score: 300,
    deathTime: 0,
    blast: 1.3,
    dropChance: 0.06,
    move(e, dt) {
      if (e.vx === 0) e.vx = e.x > 0 ? -7.5 : 7.5;
      e.x += e.vx * dt;
      if (Math.abs(e.x) > FIELD.halfWidth + 8 && e.x * e.vx > 0) e.dead = true;
    },
    weapon: {
      attack: {
        pattern: fan(1, 0),
        speed: 0.85,
        volleys: 1,
        every: 0,
        rest: [0.75, 1.1],
        sound: 'enemyShot',
        flash: 1.4,
        offsetZ: 0.8,
      },
      startZ: -30,
      first: [0.6, 1.1],
      aggression: (d) => Math.min(Math.sqrt(d), 1.5),
    },
  },

  /** Frozen Sea. Opens and closes; can only be hurt while open, and fires a ring as it opens. */
  frost: {
    hp: 6,
    radius: 1.15,
    speed: 4,
    score: 400,
    deathTime: 0,
    blast: 1.5,
    dropChance: 0.09,
    ramDamage: 6,
    armored: (e) => e.stage % 2 === 1,
    move(e, dt, sim) {
      e.x = e.baseX + Math.sin(e.t * 0.8 + e.phase) * 2;
      e.stageT += dt;
      const open = e.stage % 2 === 0;
      if (e.stageT < (open ? FROST_CYCLE.open : FROST_CYCLE.closed)) return;
      nextStage(e);
      if (!open && sim.canFire(e, -26)) sim.fire(FROST_RING, e.x, e.z, e.gun.volley++);
    },
  },

  /** Orbital Station. Takes up a post, shows where it will shoot, then fires one fast shot. */
  sniper: {
    hp: 5,
    radius: 1,
    speed: 0,
    score: 500,
    deathTime: 0,
    blast: 1.4,
    dropChance: 0.1,
    move(e, dt, sim) {
      e.stageT += dt;
      if (e.stage === 0) {
        e.z += 12 * dt;
        if (e.z > -21 + e.phase) nextStage(e);
      } else if (e.stage >= 7) {
        e.z += 9 * dt; // three shots, then it leaves
      } else if (e.stage % 2 === 1) {
        if (e.stageT < 1) return;
        const a = directionToPlayer(e, sim);
        e.vx = Math.sin(a);
        e.vz = Math.cos(a);
        nextStage(e);
        sim.sound('charge', e.x);
      } else if (e.stageT > SNIPER_WARNING) {
        nextStage(e);
        if (sim.canFire(e, -30)) sim.fire(SNIPER_SHOT, e.x, e.z, e.gun.volley++, Math.atan2(e.vx, e.vz));
      }
    },
  },

  /** Volcano. Bursts into a ring of shots, so it's better destroyed far away. */
  ember: {
    hp: 3,
    radius: 1,
    speed: 5.5,
    score: 300,
    deathTime: 0,
    blast: 1.6,
    dropChance: 0.06,
    move(e) {
      e.x = e.baseX + Math.sin(e.t * 1.8 + e.phase) * 2.2;
    },
    onShotDown(e, sim) {
      // Right in front of the ship there would be no way out.
      const distance = Math.hypot(sim.player.x - e.x, sim.player.z - e.z);
      if (distance > 6) sim.fire(EMBER_RING, e.x, e.z, 0);
    },
  },

  /** Alien Jungle. Splits into three small ones. */
  pod: {
    hp: 5,
    radius: 1.3,
    speed: 4.2,
    score: 300,
    deathTime: 0,
    blast: 1.4,
    dropChance: 0.07,
    move(e) {
      e.x = e.baseX + Math.sin(e.t * 0.9 + e.phase) * 2.5;
    },
    onShotDown(e, sim) {
      for (const side of [-1, 0, 1]) sim.spawnEnemy('spore', e.x + side, e.z - Math.abs(side)).vx = side * 7;
    },
  },
  spore: {
    hp: 1,
    radius: 0.7,
    speed: 7,
    score: 80,
    deathTime: 0,
    blast: 0.7,
    dropChance: 0.01,
    move(e, dt) {
      e.vx *= Math.exp(-1.6 * dt);
      e.x = clamp(e.x + (e.vx + Math.sin(e.t * 5) * 3) * dt, -FIELD.halfWidth, FIELD.halfWidth);
    },
  },
};
