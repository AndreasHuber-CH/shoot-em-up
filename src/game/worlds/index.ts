/**
 * The themed worlds, in playing order. Each level is played in the next one; after the last
 * the sequence starts over, with the difficulty still rising.
 *
 * A world is a folder with two files of data: `level.ts` (script, waves, bosses) and `look.ts`
 * (colors, scenery, music, boss shapes). To add one, copy a folder and list it here.
 */
import type { EnemyKind } from '../enemies';
import { level as neonCityLevel } from './neon-city/level';
import { look as neonCityLook } from './neon-city/look';
import { level as desertCanyonLevel } from './desert-canyon/level';
import { look as desertCanyonLook } from './desert-canyon/look';
import { level as frozenSeaLevel } from './frozen-sea/level';
import { look as frozenSeaLook } from './frozen-sea/look';
import { level as orbitalStationLevel } from './orbital-station/level';
import { look as orbitalStationLook } from './orbital-station/look';
import { level as volcanoLevel } from './volcano/level';
import { look as volcanoLook } from './volcano/look';
import { level as alienJungleLevel } from './alien-jungle/level';
import { look as alienJungleLook } from './alien-jungle/look';
import type { LevelConfig, WorldLook } from './types';

export const WORLDS: { level: LevelConfig; look: WorldLook }[] = [
  { level: neonCityLevel, look: neonCityLook },
  { level: desertCanyonLevel, look: desertCanyonLook },
  { level: frozenSeaLevel, look: frozenSeaLook },
  { level: orbitalStationLevel, look: orbitalStationLook },
  { level: volcanoLevel, look: volcanoLook },
  { level: alienJungleLevel, look: alienJungleLook },
];

export const LOOKS = WORLDS.map((w) => w.look);

export const worldIndexForLevel = (level: number) => (level - 1) % WORLDS.length;

const ownColors = Object.assign({}, ...LOOKS.map((l) => l.ownEnemies));
/** For each world, the color of every kind of enemy. */
export const ENEMY_COLORS: Record<EnemyKind, number>[] = LOOKS.map((l) => ({ ...ownColors, ...l.enemies }));

export type * from './types';
