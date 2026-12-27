// All tunable gameplay numbers live here.
// Coordinate system: the play field is the XZ plane at y = 0.
// "Up" on screen is -Z (enemies come from negative Z towards the player).

/** The difficulty the player chooses. Not to be confused with `difficulty`, which rises during a round. */
export type Mode = 'easy' | 'medium' | 'hard' | 'brutal';

interface ModeRules {
  /** At the start of a round. */
  lives: number;
  /** The factors apply on top of everything else, also of the upper limits (e.g. bulletSpeedMax). */
  enemyHp: number;
  bulletSpeed: number;
  /** How often enemies and bosses fire. */
  fireRate: number;
  /** How quickly the waves follow each other. */
  wavePace: number;
  /** Time between weapon upgrades, see WEAPON_DROP_AFTER. */
  weaponWait: number;
  /** The special enemies of all worlds mix, instead of staying in their own. */
  mixedEnemies: boolean;
  /**
   * Shooters that stay beside a boss, so its patterns alone don't become routine: how many, and
   * after how many seconds each one is replaced when it's destroyed.
   */
  bossGuards: { count: 1 | 2; replacedAfter: number } | null;
}

export const MODES: Record<Mode, ModeRules> = {
  easy: { lives: 4, enemyHp: 0.8, bulletSpeed: 0.8, fireRate: 0.7, wavePace: 0.8, weaponWait: 0.75, mixedEnemies: false, bossGuards: null },
  medium: { lives: 3, enemyHp: 1, bulletSpeed: 1, fireRate: 1, wavePace: 1, weaponWait: 1, mixedEnemies: false, bossGuards: null },
  hard: { lives: 3, enemyHp: 1.1, bulletSpeed: 1.12, fireRate: 1.25, wavePace: 1.15, weaponWait: 1.1, mixedEnemies: false, bossGuards: { count: 1, replacedAfter: 6 } },
  brutal: { lives: 3, enemyHp: 1.2, bulletSpeed: 1.25, fireRate: 1.5, wavePace: 1.3, weaponWait: 1.25, mixedEnemies: true, bossGuards: { count: 2, replacedAfter: 4 } },
};

/** From easy to hard. */
export const MODE_LIST = Object.keys(MODES) as Mode[];

/**
 * Collecting a ×2 doubles what points are multiplied with. From there it sinks towards 1, always
 * by the same share of what's above 1: a high multiplier drops fast, a small one lingers.
 */
export const MULTIPLIER = {
  /** Seconds between two ×2 items, [min, max]. Bosses drop them too. */
  every: [10, 18],
  /** Seconds until half of what's above 1 is gone. */
  halfLife: 12,
  /** No new items above half of this, so none is wasted. */
  max: 16,
} as const;

/** Points for every life left after the last level. */
export const LIFE_BONUS = 20000;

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

/**
 * `difficulty` starts at 1 and grows by this much per level, evenly over the waves of the level.
 * Boss fights don't add to it, so taking long for a boss doesn't make the game harder.
 */
export const DIFFICULTY_PER_LEVEL = 1.5;

export const WAVES = {
  /** Seconds between waves: base - perDifficulty * difficulty, but at least min. */
  interval: { base: 1.5, perDifficulty: 0.16, min: 0.8 },
} as const;

/** How enemies get tougher as the difficulty grows, without an upper limit on their health. */
export const SCALING = {
  /** Extra health per point of difficulty, as a fraction of the base value in enemies.ts. */
  hp: 0.12,
  /** Extra enemy bullet speed per point of difficulty, up to the maximum factor. */
  bulletSpeed: 0.04,
  bulletSpeedMax: 1.5,
} as const;

/** What all bosses have in common. Each one is defined in the level.ts of its world. */
export const BOSS = {
  score: { mid: 5000, end: 15000 },
  /** Like SCALING.hp, but slower: otherwise the fights get long rather than hard. */
  hpScaling: 0.07,
  /** Share of its full health that a bomb takes. */
  bombDamage: 0.15,
  /**
   * Each new phase of a boss drops a power-up. It's a weapon upgrade if at least this share of the
   * wait for the next one (WEAPON_DROP_AFTER) is over.
   */
  weaponWait: 0.5,
  /** Seconds of its staged death. */
  deathTime: 1.8,
} as const;

export type PowerUpKind = 'weapon' | 'shield' | 'bomb' | 'life' | 'double';

/**
 * Weapon upgrades don't depend on luck: once this many seconds have passed since the last one
 * dropped, the next enemy destroyed in a suitable place (see POWERUP.dropMaxZ) leaves one.
 * One entry per weapon level, except the last.
 */
export const WEAPON_DROP_AFTER = [25, 45, 70];

/** Relative chance of the other kinds when something drops. Kinds that would do nothing are skipped. For ×2 items, see MULTIPLIER. */
export const POWERUP_WEIGHTS: Record<Exclude<PowerUpKind, 'weapon' | 'double'>, number> = {
  shield: 3,
  bomb: 2,
  life: 0.6,
};

export const POWERUP = {
  /** Generous, so grabbing one doesn't need precision. */
  radius: 1.1,
  fallSpeed: 5,
  /**
   * Enemies only leave something in the upper half of the screen (above this Z) and this far from
   * the ship. Otherwise it would be picked up at once, before the player has even seen it.
   */
  dropMaxZ: -5,
  dropDistance: 10,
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

export const WORLD = {
  scrollSpeed: 7,
  groundY: -4,
} as const;

// Player and bullet colors stay the same in every world, for readability.
// World-specific colors (sky, ground, enemies, …) live in worlds/<name>/look.ts.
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
  double: 0xb98cff,
};
