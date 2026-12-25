import { bossAttack, patrol, rush } from '../../bosses';
import { aimedFan, fan, rain, ringWithGap } from '../../patterns';
import { droneColumn, droneV, embers, escort, heavy, pincer, weavers } from '../../waves';
import type { LevelConfig } from '../types';

/** Fire from above: embers that burst, and raining lava. */
export const level: LevelConfig = {
  script: [
    { waves: 'smoke', seconds: 20 },
    { boss: 'mid' },
    { waves: 'eruption', seconds: 25 },
    { boss: 'end' },
  ],
  waves: {
    smoke: [
      { weight: 2, wave: droneV() },
      { weight: 2, wave: pincer() },
      { weight: 2.5, wave: embers(2) },
      { weight: 1, wave: weavers(), growing: true },
    ],
    eruption: [
      { weight: 3.5, wave: embers() },
      { weight: 2, wave: droneColumn() },
      { weight: 1.2, wave: weavers(), growing: true },
      { weight: 0.5, wave: heavy(), growing: true },
      { weight: 0.3, wave: escort(), growing: true },
    ],
  },
  signature: embers(),
  bosses: {
    mid: {
      hp: 115,
      radius: 2.3,
      move: rush(6, 2),
      phases: [
        {
          until: 0.5,
          attacks: [bossAttack(rain(2), { speed: 0.6, volleys: 9, every: 0.28, rest: [1.2, 1.2], sound: 'enemyShot' })],
        },
        {
          until: 0,
          attacks: [
            bossAttack(rain(2), { speed: 0.6, volleys: 9, every: 0.3, rest: [1.2, 1.2], sound: 'enemyShot' }),
            bossAttack(aimedFan(3, 0.28), { rest: [2.2, 2.2], delay: 1.5 }),
          ],
        },
      ],
    },
    end: {
      hp: 300,
      radius: 3.3,
      move: patrol(4.5, 0.55),
      phases: [
        { until: 0.66, attacks: [bossAttack(rain(3), { speed: 0.6, volleys: 12, every: 0.3, rest: [1.2, 1.2], sound: 'enemyShot' })] },
        { until: 0.33, attacks: [bossAttack(fan(9, 0.22), { speed: 0.7, volleys: 2, every: 0.6, rest: [1.7, 1.7] })] },
        {
          until: 0,
          attacks: [
            bossAttack(rain(2), { speed: 0.6, volleys: 10, every: 0.36, rest: [1.4, 1.4], sound: 'enemyShot' }),
            bossAttack(ringWithGap(24, 1.2), { speed: 0.55, rest: [3.4, 3.4], delay: 1.5 }),
          ],
        },
      ],
    },
  },
};
