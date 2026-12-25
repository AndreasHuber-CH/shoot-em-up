import { bossAttack, figureEight, hover } from '../../bosses';
import { aimedFan, doubleSpiral, ringWithGap, spiral } from '../../patterns';
import { droneRow, escort, heavy, pods, raiders, stairs, weavers } from '../../waves';
import type { LevelConfig } from '../types';

/** Everything multiplies: pods that split, and spirals of spores. */
export const level: LevelConfig = {
  script: [
    { waves: 'undergrowth', seconds: 20 },
    { boss: 'mid' },
    { waves: 'swarm', seconds: 26 },
    { boss: 'end' },
  ],
  waves: {
    undergrowth: [
      { weight: 2, wave: stairs() },
      { weight: 1.5, wave: droneRow() },
      { weight: 3, wave: pods(1) },
      { weight: 1, wave: weavers(), growing: true },
    ],
    swarm: [
      { weight: 3.5, wave: pods() },
      { weight: 1, wave: stairs(8) },
      { weight: 1, wave: raiders() },
      { weight: 1.2, wave: weavers(), growing: true },
      { weight: 0.5, wave: heavy(), growing: true },
      { weight: 0.3, wave: escort(), growing: true },
    ],
  },
  signature: pods(),
  bosses: {
    mid: {
      hp: 135,
      radius: 2.3,
      move: figureEight(5.5, 1.2, 0.6),
      phases: [
        {
          until: 0.5,
          attacks: [bossAttack(spiral(3, 0.24), { speed: 0.6, volleys: 24, every: 0.13, rest: [1.2, 1.2], sound: 'enemyShot' })],
        },
        {
          until: 0,
          attacks: [bossAttack(spiral(5, -0.2), { speed: 0.6, volleys: 24, every: 0.16, rest: [1.3, 1.3], sound: 'enemyShot' })],
        },
      ],
    },
    end: {
      hp: 290,
      radius: 3.3,
      move: hover(),
      phases: [
        {
          until: 0.66,
          attacks: [bossAttack(spiral(6, 0.14), { speed: 0.55, volleys: 30, every: 0.17, rest: [1.2, 1.2], sound: 'enemyShot' })],
        },
        {
          until: 0.33,
          attacks: [
            bossAttack(ringWithGap(28, 1), { speed: 0.6, volleys: 2, every: 1.1, rest: [2.5, 2.5] }),
            bossAttack(aimedFan(3, 0.25), { rest: [3, 3], delay: 2.4 }),
          ],
        },
        {
          until: 0,
          attacks: [bossAttack(doubleSpiral(3, 0.15), { speed: 0.5, volleys: 26, every: 0.2, rest: [1.4, 1.4], sound: 'enemyShot' })],
        },
      ],
    },
  },
};
