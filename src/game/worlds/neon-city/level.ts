import { bossAttack, figureEight, patrol } from '../../bosses';
import { aimedFan, fan, ringWithGap } from '../../patterns';
import { darts, droneColumn, droneRow, droneV, escort, heavy, weavers } from '../../waves';
import type { LevelConfig } from '../types';

/** The first level: a gentle start, then dives and fans. */
export const level: LevelConfig = {
  script: [
    { waves: 'calm', seconds: 20 },
    { boss: 'mid' },
    { waves: 'hard', seconds: 22 },
    { boss: 'end' },
  ],
  waves: {
    calm: [
      { weight: 3, wave: droneColumn() },
      { weight: 2, wave: droneRow() },
      { weight: 2, wave: weavers(), growing: true },
    ],
    hard: [
      { weight: 2, wave: droneV() },
      { weight: 1, wave: droneColumn() },
      { weight: 3, wave: darts() },
      { weight: 1.5, wave: weavers(), growing: true },
      { weight: 0.7, wave: heavy(), growing: true },
      { weight: 0.3, wave: escort(), growing: true },
    ],
  },
  signature: darts(),
  bosses: {
    mid: {
      hp: 110,
      radius: 2.2,
      move: patrol(6, 0.8),
      phases: [
        { until: 0.5, attacks: [bossAttack(fan(5, 0.24), { rest: [1.5, 1.5] })] },
        { until: 0, attacks: [bossAttack(aimedFan(3, 0.2), { volleys: 2, every: 0.3, rest: [1.7, 1.7] })] },
      ],
    },
    end: {
      hp: 260,
      radius: 3,
      move: figureEight(5, 0.7, 0.5),
      phases: [
        { until: 0.66, attacks: [bossAttack(fan(7, 0.22), { rest: [1.4, 1.4] })] },
        { until: 0.33, attacks: [bossAttack(ringWithGap(26, 1), { speed: 0.6, rest: [1.9, 1.9] })] },
        {
          until: 0,
          attacks: [
            bossAttack(ringWithGap(26, 1), { speed: 0.6, rest: [2.6, 2.6] }),
            bossAttack(aimedFan(3, 0.2), { volleys: 2, every: 0.25, rest: [2.3, 2.3], delay: 1.8 }),
          ],
        },
      ],
    },
  },
};
