import { bossAttack, hover, patrol } from '../../bosses';
import { aimed, aimedFan, ringWithGap, spiral } from '../../patterns';
import { darts, droneRow, droneV, escort, heavy, snipers, stairs, weavers } from '../../waves';
import type { LevelConfig } from '../types';

/** Precise enemies: snipers with warning lines, and rotating arms of fire. */
export const level: LevelConfig = {
  script: [
    { waves: 'patrol', seconds: 20 },
    { boss: 'mid' },
    { waves: 'alarm', seconds: 24 },
    { boss: 'end' },
  ],
  waves: {
    patrol: [
      { weight: 2, wave: stairs() },
      { weight: 2, wave: droneRow() },
      { weight: 2.5, wave: snipers(1) },
      { weight: 1, wave: weavers(), growing: true },
    ],
    alarm: [
      { weight: 3, wave: snipers() },
      { weight: 2, wave: droneV() },
      { weight: 1, wave: darts() },
      { weight: 1.2, wave: weavers(), growing: true },
      { weight: 0.5, wave: heavy(), growing: true },
      { weight: 0.3, wave: escort(), growing: true },
    ],
  },
  signature: snipers(),
  bosses: {
    mid: {
      hp: 105,
      radius: 2.2,
      move: patrol(6, 0.7),
      phases: [
        {
          until: 0.5,
          attacks: [bossAttack(aimed(), { speed: 1.05, volleys: 5, every: 0.12, rest: [1.2, 1.2], sound: 'enemyShot' })],
        },
        { until: 0, attacks: [bossAttack(aimedFan(3, 0.32), { volleys: 4, every: 0.14, rest: [1.5, 1.5] })] },
      ],
    },
    end: {
      hp: 290,
      radius: 3.2,
      move: hover(),
      phases: [
        {
          until: 0.66,
          attacks: [bossAttack(spiral(4, 0.12), { speed: 0.6, volleys: 36, every: 0.13, rest: [1.2, 1.2], sound: 'enemyShot' })],
        },
        {
          until: 0.33,
          attacks: [
            bossAttack(ringWithGap(28, 0.95), { speed: 0.65, rest: [2.2, 2.2] }),
            bossAttack(aimed(), { speed: 1.05, volleys: 3, every: 0.12, rest: [2, 2], delay: 2, sound: 'enemyShot' }),
          ],
        },
        {
          until: 0,
          attacks: [bossAttack(spiral(5, -0.11), { speed: 0.65, volleys: 40, every: 0.13, rest: [1.2, 1.2], sound: 'enemyShot' })],
        },
      ],
    },
  },
};
