import { bossAttack, patrol, rush } from '../../bosses';
import { aimed, fan, sweep, wall } from '../../patterns';
import { droneColumn, droneRow, escort, heavy, raiders, stairs, weavers } from '../../waves';
import type { LevelConfig } from '../types';

/** Attacks from the side, and walls of bullets to slip through. */
export const level: LevelConfig = {
  script: [
    { waves: 'approach', seconds: 18 },
    { boss: 'mid' },
    { waves: 'ambush', seconds: 24 },
    { boss: 'end' },
  ],
  waves: {
    approach: [
      { weight: 2, wave: stairs() },
      { weight: 2, wave: droneRow() },
      { weight: 3, wave: raiders(2) },
      { weight: 1, wave: weavers(), growing: true },
    ],
    ambush: [
      { weight: 4, wave: raiders() },
      { weight: 2, wave: droneColumn() },
      { weight: 1.5, wave: weavers(), growing: true },
      { weight: 0.6, wave: heavy(), growing: true },
      { weight: 0.3, wave: escort(), growing: true },
    ],
  },
  signature: raiders(),
  bosses: {
    mid: {
      hp: 115,
      radius: 2.2,
      move: rush(6.5, 1.8),
      phases: [
        {
          until: 0.5,
          attacks: [bossAttack(sweep(2, 0.3, 0.7, 0.45), { volleys: 12, every: 0.13, rest: [1.3, 1.3], sound: 'enemyShot' })],
        },
        {
          until: 0,
          attacks: [
            bossAttack(sweep(2, 0.3, 0.8, 0.45), { volleys: 12, every: 0.12, rest: [1.4, 1.4], sound: 'enemyShot' }),
            bossAttack(fan(5, 0.26), { rest: [2.8, 2.8], delay: 2 }),
          ],
        },
      ],
    },
    end: {
      hp: 270,
      radius: 3.1,
      move: patrol(4, 0.5),
      phases: [
        { until: 0.66, attacks: [bossAttack(wall(1.6, 6.5), { speed: 0.6, rest: [2.2, 2.2] })] },
        {
          until: 0.33,
          attacks: [
            bossAttack(wall(1.6, 6.5), { speed: 0.6, rest: [2.6, 2.6] }),
            bossAttack(aimed(), { volleys: 3, every: 0.15, rest: [2.1, 2.1], delay: 2, sound: 'enemyShot' }),
          ],
        },
        { until: 0, attacks: [bossAttack(wall(1.6, 6), { speed: 0.65, volleys: 2, every: 1.5, rest: [2.2, 2.2] })] },
      ],
    },
  },
};
