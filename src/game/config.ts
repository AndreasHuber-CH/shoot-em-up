// All tunable gameplay numbers live here.
// Coordinate system: the play field is the XZ plane at y = 0.
// "Up" on screen is -Z (enemies come from negative Z towards the player).

export const FIELD = {
  halfWidth: 10.5,
  playerMinZ: -14,
  playerMaxZ: 8,
  spawnZ: -32,
  despawnZ: 16,
  bulletMinZ: -42,
} as const;

export const PLAYER = {
  speed: 15,
  radius: 0.75,
  fireInterval: 0.11,
  bulletSpeed: 46,
  gunOffsetX: 0.55,
  lives: 3,
  invulnTime: 2.2,
} as const;

export const ENEMY_BULLET = {
  speed: 13,
  radius: 0.3,
} as const;

export type EnemyKind = 'drone' | 'weaver' | 'heavy';

export const ENEMIES: Record<
  EnemyKind,
  {
    hp: number;
    radius: number;
    speed: number;
    score: number;
    /** Seconds of a staged death (flashing, shaking, small blasts) before the final explosion. 0 = instant. */
    deathTime: number;
  }
> = {
  drone: { hp: 1, radius: 0.85, speed: 9, score: 100, deathTime: 0 },
  weaver: { hp: 3, radius: 0.95, speed: 5.5, score: 250, deathTime: 0 },
  heavy: { hp: 14, radius: 1.9, speed: 2.4, score: 1000, deathTime: 0.45 },
};

export const WORLD = {
  scrollSpeed: 7,
  groundY: -4,
  secondsPerLevel: 30,
} as const;

// Player and bullet colors stay the same in every world, for readability.
// World-specific colors (sky, ground, enemies, …) live in themes.ts.
export const COLORS = {
  player: 0x35e8ff,
  playerBullet: 0xfff27a,
  enemyBullet: 0xff4fd8,
} as const;
