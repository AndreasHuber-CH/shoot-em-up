import type { WorldLook } from '../types';

export const look: WorldLook = {
  name: { en: 'Volcano', fr: 'Volcan', de: 'Vulkan' },
  background: 0x140604,
  // Too dark to see the enemies in it.
  fog: { color: 0x2a0c06, near: 25, far: 60, flying: 0.1 },
  ground: { color: 0x1a1210, grid: 0x000000, gridOpacity: 0 },
  scenery: {
    density: 0.6,
    props: [
      // black rock
      { shape: 'rock', color: 0x2a2220, w: [1, 3.5], h: [0.4, 2.2], weight: 4 },
      // lava streams
      {
        shape: 'box',
        color: 0xff4a10,
        glow: 2,
        w: [0.6, 1.5],
        h: [0.03, 0.06],
        d: [3, 8],
        weight: 2,
      },
      // vents
      { shape: 'crystal', color: 0x3a2a26, w: [0.5, 1.2], h: [0.5, 1.5], weight: 2 },
    ],
  },
  light: {
    sky: 0xff7040,
    ground: 0x200804,
    hemi: 0.6,
    sun: 0xff9050,
    sunIntensity: 1.6,
    sunPos: [0, 30, 15],
  },
  bloom: { strength: 0.8, radius: 0.45, threshold: 0.7 },
  enemies: { drone: 0x40e0ff, weaver: 0xffe040, heavy: 0xc060ff },
  ownEnemies: { ember: 0xffffff },
  bosses: {
    mid: {
      name: { en: 'Magma Beast', fr: 'Bête de magma', de: 'Magmabestie' },
      color: 0xe8f0ff,
      glow: 0xffc040,
      parts: [
        { shape: 'octahedron', at: [0, 0, 0], size: [3.6, 1.8, 3] },
        { shape: 'cone', at: [1.7, 0.2, 1], size: [0.8, 2, 0.8], turn: [Math.PI / 2, 0, -0.5], tone: 'dark', mirror: true },
        { shape: 'sphere', at: [0.6, 0.6, 0.8], size: [0.6, 0.5, 0.6], tone: 'glow', mirror: true },
      ],
    },
    end: {
      name: { en: 'Lava Titan', fr: 'Titan de lave', de: 'Lavatitan' },
      color: 0xd8a8ff,
      glow: 0x40e0ff,
      parts: [
        { shape: 'hex', at: [0, 0, 0], size: [4.6, 1.8, 4] },
        { shape: 'octahedron', at: [3.1, 0, 0.4], size: [2.2, 1.6, 2.2], tone: 'dark', mirror: true },
        { shape: 'cone', at: [2.9, 0.4, 2], size: [0.8, 1.8, 0.8], turn: [Math.PI / 2, 0, 0], mirror: true },
        { shape: 'cylinder', at: [0, 1, 0], size: [2, 0.4, 2], tone: 'glow' },
        { shape: 'sphere', at: [1, 0.9, 1.4], size: [0.6, 0.5, 0.6], tone: 'glow', mirror: true },
      ],
    },
  },
  music: {
    // F#m – D – E – C# (harmonic minor)
    progression: [
      { root: 42, pad: [57, 61, 66] },
      { root: 50, pad: [57, 62, 66] },
      { root: 52, pad: [56, 59, 64] },
      { root: 49, pad: [56, 61, 65] },
    ],
    bpmOffset: 6,
    padWave: 'sawtooth',
    arpWave: 'sawtooth',
  },
};
