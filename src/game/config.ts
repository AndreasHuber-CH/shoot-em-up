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
  bulletSpeed: 46,
  gunOffsetX: 0.55,
  lives: 3,
  invulnTime: 2.2,
  /** Losing a life clears the screen like a bomb. No new enemies arrive for this many seconds. */
  respiteTime: 1.5,
} as const;

interface WeaponLevel {
  /** Seconds between volleys. */
  interval: number;
  /** Sideways offsets of the shots that go straight ahead, in every volley. */
  core: number[];
  /** Angles (radians, 0 = straight ahead) of the side shots. */
  side: number[];
  /** The side shots join every n-th volley. */
  sideEvery: number;
}

/**
 * Every level aims at least as well as the one before: the straight core never gets weaker,
 * and side shots come on top, for coverage.
 */
export const WEAPON_LEVELS: WeaponLevel[] = [
  // twin
  { interval: 0.11, core: [-PLAYER.gunOffsetX, PLAYER.gunOffsetX], side: [], sideEvery: 1 },
  // triple
  { interval: 0.14, core: [-0.7, 0, 0.7], side: [], sideEvery: 1 },
  // spread
  { interval: 0.14, core: [-0.7, 0, 0.7], side: [-0.14, 0.14], sideEvery: 3 },
  // wide spread
  { interval: 0.14, core: [-0.7, 0, 0.7], side: [-0.3, -0.14, 0.14, 0.3], sideEvery: 4 },
];

/** Enemy waves; `difficulty` starts at 1 and grows by 1 per minute. */
export const WAVES = {
  /** Seconds between waves: base - perDifficulty * difficulty, but at least min. */
  interval: { base: 1.5, perDifficulty: 0.16, min: 0.8 },
  /** Seconds into the game when these enemies start to appear. */
  weaversFrom: 4,
  heaviesFrom: 20,
} as const;

/** Weavers shoot faster as the difficulty grows, within these limits (1 = every 1.6 to 2.6 s). */
export const WEAVER_AGGRESSION = { min: 1.7, max: 2 } as const;

/**
 * Heavies open fire early, so they can't simply be shot down first, but keep a rhythm that
 * leaves time to dodge.
 */
export const HEAVY_FIRE = {
  /** They may fire from here on; other enemies start further down the screen. */
  startZ: -30,
  /** Seconds from there to the first volley. */
  firstDelay: 0.5,
  /** Seconds between volleys (min, max), before the speed-up with difficulty. */
  interval: [2.4, 3],
  /** Limit for that speed-up. */
  maxAggression: 1.5,
  /** Minimum seconds between volleys of different heavies, so their fans don't overlap. */
  gap: 0.9,
} as const;

/** How enemies get tougher with each level, without an upper limit on their health. */
export const SCALING = {
  /** Extra health per level, as a fraction of the base value in ENEMIES. */
  hpPerLevel: 0.06,
  /** Extra enemy bullet speed per level, up to the maximum factor. */
  bulletSpeedPerLevel: 0.02,
  bulletSpeedMax: 1.5,
} as const;

export type PowerUpKind = 'weapon' | 'shield' | 'bomb' | 'life';

/**
 * Weapon upgrades don't depend on luck: once this many seconds have passed since the last one
 * dropped, the next destroyed enemy leaves one. One entry per weapon level, except the last.
 */
export const WEAPON_DROP_AFTER = [25, 45, 70];

/** Relative chance of the other kinds when something drops. Kinds that would do nothing are skipped. */
export const POWERUP_WEIGHTS: Record<Exclude<PowerUpKind, 'weapon'>, number> = {
  shield: 3,
  bomb: 2,
  life: 0.6,
};

export const POWERUP = {
  /** Generous, so grabbing one doesn't need precision. */
  radius: 1.1,
  fallSpeed: 5,
  /** Minimum seconds between drops. Weapon upgrades that are due don't wait for it. */
  cooldown: 6,
  maxLives: 5,
  /** Points for a pickup that has no effect (e.g. a second shield). */
  bonusScore: 500,
  /** Short protection after the shield broke. */
  shieldInvulnTime: 1,
  bombDamage: Infinity,
  /** Reaches the top of the screen from the ship's starting position. */
  bombRadius: 40,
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
    /** Chance (0..1) to leave a power-up behind (other than a weapon upgrade, see WEAPON_DROP_AFTER). */
    dropChance: number;
  }
> = {
  drone: { hp: 1, radius: 0.85, speed: 9, score: 100, deathTime: 0, dropChance: 0.02 },
  weaver: { hp: 3, radius: 0.95, speed: 5.5, score: 250, deathTime: 0, dropChance: 0.055 },
  heavy: { hp: 20, radius: 1.9, speed: 2.4, score: 1000, deathTime: 0.45, dropChance: 0.32 },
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
  /** Losing a life; must not look like the bomb. */
  lifeLost: 0xff1f3d,
} as const;

export const POWERUP_COLORS: Record<PowerUpKind, number> = {
  weapon: 0xfff27a,
  shield: 0x35e8ff,
  bomb: 0xff8a2b,
  life: 0x6dff8a,
};
