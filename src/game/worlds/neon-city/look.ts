import type { WorldLook } from '../types';

export const look: WorldLook = {
  name: { en: 'Neon City', fr: 'Ville Néon', de: 'Neonstadt' },
  background: 0x07061a,
  fog: { color: 0x07061a, near: 32, far: 70 },
  ground: { color: 0x0d0b26, grid: 0x2a1d6e, gridOpacity: 1 },
  scenery: {
    density: 1,
    props: [{ shape: 'box', color: 0x241f52, w: [0.8, 3], h: [0.2, 2.8], weight: 1, heightBias: 2 }],
  },
  light: {
    sky: 0x8fb8ff,
    ground: 0x1a0f2e,
    hemi: 0.9,
    sun: 0xffffff,
    sunIntensity: 2.2,
    sunPos: [10, 30, 8],
  },
  bloom: { strength: 0.65, radius: 0.42, threshold: 0.76 },
  enemies: { drone: 0xff3d7f, weaver: 0xffa62b, heavy: 0x5dff8a },
  ownEnemies: { dart: 0x2ee6ff },
  bosses: {
    mid: {
      name: { en: 'Enforcer', fr: 'Vigile', de: 'Vollstrecker' },
      color: 0xff3d7f,
      glow: 0x35ffe0,
      parts: [
        { shape: 'hex', at: [0, 0, 0], size: [3, 1, 3.4] },
        { shape: 'box', at: [2.1, 0, 0.2], size: [1.8, 0.5, 1.2], tone: 'dark', mirror: true },
        { shape: 'cylinder', at: [2.7, 0, 1], size: [0.5, 1.8, 0.5], turn: [Math.PI / 2, 0, 0], mirror: true },
        { shape: 'sphere', at: [0, 0.6, 0.4], size: [1.1, 0.8, 1.1], tone: 'glow' },
      ],
    },
    end: {
      name: { en: 'Neon Overlord', fr: 'Seigneur Néon', de: 'Neon-Herrscher' },
      color: 0xb04dff,
      glow: 0xff4fd8,
      parts: [
        { shape: 'box', at: [0, 0, 0], size: [3.6, 1.2, 3.2] },
        { shape: 'box', at: [2.8, 0, -0.3], size: [2.4, 0.8, 2.2], tone: 'dark', mirror: true },
        { shape: 'box', at: [3.9, 0.1, 0.9], size: [0.5, 0.6, 2.6], mirror: true },
        { shape: 'box', at: [1.2, 0.75, 0], size: [0.25, 0.3, 2.8], tone: 'glow', mirror: true },
        { shape: 'octahedron', at: [0, 0.8, 0.6], size: [1.3, 1, 1.3], tone: 'glow' },
      ],
    },
  },
  music: {
    // Am – F – C – G
    progression: [
      { root: 45, pad: [57, 60, 64] },
      { root: 41, pad: [57, 60, 65] },
      { root: 48, pad: [55, 60, 64] },
      { root: 43, pad: [55, 59, 62] },
    ],
    bpmOffset: 0,
    padWave: 'sawtooth',
    arpWave: 'square',
  },
};
