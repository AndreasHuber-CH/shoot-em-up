import type { WorldLook } from '../types';

export const look: WorldLook = {
  name: { en: 'Frozen Sea', fr: 'Mer gelée', de: 'Eismeer' },
  background: 0x0a1a2a,
  // The only bright fog. It lies on the sea, or the enemies would get as pale as the background.
  fog: { color: 0x7399b3, near: 28, far: 70, flying: 0.1 },
  ground: { color: 0x0e2a40, grid: 0x000000, gridOpacity: 0 },
  scenery: {
    density: 0.6,
    props: [
      // ice floes
      { shape: 'slab', color: 0xcfe6f2, w: [1.5, 5], h: [0.1, 0.4], weight: 5 },
      // icebergs
      { shape: 'crystal', color: 0xa8d8f0, w: [1, 2.5], h: [1, 3], weight: 1 },
    ],
  },
  light: {
    sky: 0xdff4ff,
    ground: 0x1a3a50,
    hemi: 1,
    sun: 0xeaf6ff,
    sunIntensity: 2,
    sunPos: [-8, 30, 10],
  },
  bloom: { strength: 0.45, radius: 0.4, threshold: 0.95 },
  enemies: { drone: 0xff3d6a, weaver: 0xff8a2b, heavy: 0x8a4dff },
  ownEnemies: { frost: 0x4060ff },
  bosses: {
    mid: {
      name: { en: 'Ice Warden', fr: 'Gardien des glaces', de: 'Eiswächter' },
      color: 0x5a6cff,
      glow: 0xffffff,
      parts: [
        { shape: 'octahedron', at: [0, 0, 0], size: [3.4, 1.6, 3.4] },
        { shape: 'cone', at: [2.6, 0, 0], size: [0.9, 1.8, 0.9], turn: [0, 0, -Math.PI / 2], tone: 'dark', orbit: 1, mirror: true },
        { shape: 'sphere', at: [0, 0.7, 0], size: [1, 0.8, 1], tone: 'glow' },
      ],
    },
    end: {
      name: { en: 'Frost Queen', fr: 'Reine du givre', de: 'Frostkönigin' },
      color: 0x7a3dff,
      glow: 0x9af0ff,
      parts: [
        { shape: 'octahedron', at: [0, 0, 0], size: [4.2, 2, 4.2] },
        { shape: 'octahedron', at: [3.3, 0, 0], size: [1.3, 1, 1.3], tone: 'dark', orbit: 0.8, mirror: true },
        { shape: 'octahedron', at: [0, 0, 3.3], size: [1.3, 1, 1.3], tone: 'dark', orbit: 0.8, mirror: true },
        { shape: 'torus', at: [0, 0.3, 0], size: [5.4, 5.4, 5], turn: [Math.PI / 2, 0, 0], tone: 'glow' },
      ],
    },
  },
  music: {
    // Em – C – G – D
    progression: [
      { root: 40, pad: [59, 64, 67] },
      { root: 48, pad: [60, 64, 67] },
      { root: 43, pad: [59, 62, 67] },
      { root: 50, pad: [57, 62, 66] },
    ],
    bpmOffset: -6,
    padWave: 'triangle',
    arpWave: 'triangle',
  },
};
