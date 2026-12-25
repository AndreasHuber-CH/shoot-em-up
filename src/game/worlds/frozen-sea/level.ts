import { bossAttack, figureEight, hover } from '../../bosses';
import { aimedFan, doubleSpiral, ring } from '../../patterns';
import { droneColumn, droneV, escort, frostOrbs, heavy, pincer, weavers } from '../../waves';
import type { LevelConfig } from '../types';

/** Slow and cold: armored orbs that need timing, and wide rings. */
export const level: LevelConfig = {
  script: [
    { waves: 'drift', seconds: 20 },
    { boss: 'mid' },
    { waves: 'pack', seconds: 24 },
    { boss: 'end' },
  ],
  waves: {
    drift: [
      { weight: 2, wave: pincer() },
      { weight: 2, wave: droneV() },
      { weight: 3, wave: frostOrbs(1) },
      { weight: 1, wave: weavers(), growing: true },
    ],
    pack: [
      { weight: 3, wave: frostOrbs() },
      { weight: 2, wave: pincer() },
      { weight: 1, wave: droneColumn() },
      { weight: 1.2, wave: weavers(), growing: true },
      { weight: 0.6, wave: heavy(), growing: true },
      { weight: 0.3, wave: escort(), growing: true },
    ],
  },
  signature: frostOrbs(),
  bosses: {
    mid: {
      hp: 120,
      radius: 2.3,
      move: figureEight(6, 1.2, 0.7),
      phases: [
        { until: 0.5, attacks: [bossAttack(ring(16), { speed: 0.6, rest: [1.4, 1.4] })] },
        { until: 0, attacks: [bossAttack(ring(16), { speed: 0.6, volleys: 2, every: 0.45, rest: [1.8, 1.8] })] },
      ],
    },
    end: {
      hp: 280,
      radius: 3.2,
      move: hover(),
      phases: [
        {
          until: 0.66,
          attacks: [bossAttack(doubleSpiral(2, 0.2), { speed: 0.5, volleys: 24, every: 0.16, rest: [1.4, 1.4], sound: 'enemyShot' })],
        },
        {
          until: 0.33,
          attacks: [
            bossAttack(ring(18), { speed: 0.55, rest: [1.9, 1.9] }),
            bossAttack(aimedFan(3, 0.25), { rest: [2.4, 2.4], delay: 1.8 }),
          ],
        },
        {
          until: 0,
          attacks: [bossAttack(doubleSpiral(3, 0.17), { speed: 0.5, volleys: 26, every: 0.17, rest: [1.5, 1.5], sound: 'enemyShot' })],
        },
      ],
    },
  },
};
