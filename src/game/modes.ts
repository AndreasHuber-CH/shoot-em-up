/**
 * The difficulties, apart from the rest of config.ts: changing the numbers of one only turns its own
 * scores gray, see rules-id.ts.
 */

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
