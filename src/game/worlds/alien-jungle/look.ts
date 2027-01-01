import type { WorldLook } from '../types';

export const look: WorldLook = {
  name: { en: 'Alien Jungle', fr: 'Jungle extraterrestre', de: 'Alien-Dschungel' },
  background: 0x0a0418,
  // Too dark to see the enemies in it.
  fog: { color: 0x1a0a30, near: 28, far: 65, flying: 0.1 },
  ground: { color: 0x120a20, grid: 0x000000, gridOpacity: 0 },
  scenery: {
    density: 0.65,
    props: [
      // glowing mushrooms
      { shape: 'mushroom', color: 0x9a40ff, glow: 1.2, w: [0.8, 2.2], h: [0.8, 2.4], weight: 2 },
      { shape: 'mushroom', color: 0x30ff9a, glow: 1, w: [0.6, 1.6], h: [0.6, 1.8], weight: 1 },
      // plants
      { shape: 'crystal', color: 0x1a4a2a, glow: 0.2, w: [0.3, 0.8], h: [0.6, 1.8], weight: 4 },
    ],
  },
  light: {
    sky: 0x9060ff,
    ground: 0x0a2010,
    hemi: 0.8,
    sun: 0xc0a0ff,
    sunIntensity: 1.4,
    sunPos: [-12, 28, 6],
  },
  bloom: { strength: 0.8, radius: 0.45, threshold: 0.68 },
  enemies: { drone: 0xff5a3d, weaver: 0xffe03d, heavy: 0x3dc8ff },
  ownEnemies: { pod: 0xff8a2b, spore: 0xffb36b },
  bosses: {
    mid: {
      name: { en: 'Spore Mother', fr: 'Mère des spores', de: 'Sporenmutter' },
      color: 0xff7a4d,
      glow: 0x7dff5a,
      parts: [
        { shape: 'sphere', at: [0, 0, 0], size: [3.4, 2, 3.4] },
        { shape: 'sphere', at: [2.2, 0, 0], size: [1, 0.9, 1], tone: 'dark', orbit: 1.4, mirror: true },
        { shape: 'sphere', at: [0, 0, 2.2], size: [1, 0.9, 1], tone: 'dark', orbit: 1.4, mirror: true },
        { shape: 'sphere', at: [0.7, 0.8, 0.8], size: [0.6, 0.6, 0.6], tone: 'glow', mirror: true },
      ],
    },
    end: {
      name: { en: 'Hive Mind', fr: 'Esprit de la ruche', de: 'Schwarmgeist' },
      color: 0xff4f6a,
      glow: 0xffe03d,
      parts: [
        { shape: 'sphere', at: [0, 0.1, -0.3], size: [4.4, 2.4, 3.8] },
        { shape: 'cone', at: [2.9, 0, 0.9], size: [0.9, 3, 0.9], turn: [Math.PI / 2, 0, -0.6], tone: 'dark', mirror: true },
        { shape: 'cone', at: [1.4, 0, 1.9], size: [0.8, 2.6, 0.8], turn: [Math.PI / 2, 0, -0.2], tone: 'dark', mirror: true },
        { shape: 'torus', at: [0, 0.8, -0.2], size: [3, 3, 3], turn: [Math.PI / 2, 0, 0], tone: 'glow' },
        { shape: 'sphere', at: [0, 1, -0.2], size: [1, 0.8, 1], tone: 'glow' },
      ],
    },
  },
  music: {
    // G – A – Bm – A (Lydian, dreamy)
    progression: [
      { root: 43, pad: [55, 59, 62] },
      { root: 45, pad: [57, 61, 64] },
      { root: 47, pad: [54, 59, 62] },
      { root: 45, pad: [57, 61, 64] },
    ],
    bpmOffset: -2,
    padWave: 'triangle',
    arpWave: 'triangle',
  },
};
