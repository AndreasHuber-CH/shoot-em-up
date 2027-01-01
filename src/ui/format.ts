import type { BossRank } from '../game/entities';
import { i18n, t } from '../game/i18n.svelte';
import { ui } from '../game/ui.svelte';
import { LOOKS } from '../game/worlds';

/** 1250 as "0001250". */
export const scoreText = (n: number) => n.toString().padStart(7, '0');

/** "Move: WASD" with the colon spacing of the current language. */
export const labeled = (label: string, value: string) => `${label}${t().colon}${value}`;

/** Name of a boss of the current world. */
export const bossName = (rank: BossRank) => LOOKS[ui.worldIndex].bosses[rank].name[i18n.lang];
