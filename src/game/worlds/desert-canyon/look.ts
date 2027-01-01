import type { WorldLook } from '../types';

export const look: WorldLook = {
  name: { en: 'Desert Canyon', fr: 'Canyon du désert', de: 'Wüstencanyon' },
  background: 0x2a1a14,
  // Close to the color of the ground, so enemies would disappear in it.
  fog: { color: 0x6b4430, near: 24, far: 64, flying: 0.1 },
  ground: { color: 0x8a5a36, grid: 0x000000, gridOpacity: 0 },
  scenery: {
    density: 0.55,
    props: [
      // mesas
      { shape: 'rock', color: 0xa0623a, w: [2, 5], h: [0.6, 3.2], weight: 3, heightBias: 1.5 },
      // scattered boulders
      { shape: 'rock', color: 0x7a4a2c, w: [0.5, 1.5], h: [0.2, 0.8], weight: 4 },
    ],
  },
  light: {
    sky: 0xffd2a0,
    ground: 0x5a3020,
    hemi: 0.8,
    sun: 0xffb070,
    sunIntensity: 2.8,
    sunPos: [22, 14, 4], // low evening sun: long shadows
  },
  bloom: { strength: 0.5, radius: 0.4, threshold: 0.9 },
  enemies: { drone: 0xff4a2e, weaver: 0xffe14a, heavy: 0x7a5cff },
  ownEnemies: { raider: 0x35c8a0 },
  bosses: {
    mid: {
      name: { en: 'Sand Skimmer', fr: 'Rase-sable', de: 'Sandgleiter' },
      color: 0x2fd0c0,
      glow: 0xff5a2e,
      parts: [
        { shape: 'cone', at: [0, 0, 0.3], size: [2.4, 4.2, 1.2], turn: [Math.PI / 2, 0, 0] },
        { shape: 'box', at: [1.9, 0, -0.8], size: [2.4, 0.3, 1.2], turn: [0, 0.4, 0], tone: 'dark', mirror: true },
        { shape: 'sphere', at: [0, 0.5, -0.3], size: [0.9, 0.7, 1.3], tone: 'glow' },
      ],
    },
    end: {
      name: { en: 'Canyon Crusher', fr: 'Broyeur du canyon', de: 'Canyonbrecher' },
      color: 0x5aa8ff,
      glow: 0xffd23d,
      parts: [
        { shape: 'hex', at: [0, 0, 0], size: [4.4, 1.6, 4] },
        { shape: 'cylinder', at: [2.6, 0, 0], size: [1.4, 3.6, 1.4], turn: [Math.PI / 2, 0, 0], tone: 'dark', mirror: true },
        { shape: 'cone', at: [1.2, 0, 2.3], size: [0.9, 1.8, 0.9], turn: [Math.PI / 2, 0, 0], mirror: true },
        { shape: 'cylinder', at: [0, 1, 0], size: [1.8, 0.5, 1.8], tone: 'glow' },
      ],
    },
  },
  music: {
    // Dm – Eb – Dm – C (Phrygian flavor)
    progression: [
      { root: 50, pad: [57, 62, 65] },
      { root: 51, pad: [58, 63, 67] },
      { root: 50, pad: [57, 62, 65] },
      { root: 48, pad: [55, 60, 64] },
    ],
    bpmOffset: -4,
    padWave: 'sawtooth',
    arpWave: 'sawtooth',
  },
};
