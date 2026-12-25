import type { WorldLook } from '../types';

export const look: WorldLook = {
  name: { en: 'Orbital Station', fr: 'Station orbitale', de: 'Orbitalstation' },
  background: 0x000005,
  fog: { color: 0x000005, near: 40, far: 80 },
  ground: { color: 0x1a1d24, grid: 0x4a6080, gridOpacity: 0.8 },
  scenery: {
    density: 0.7,
    props: [
      // modules
      { shape: 'box', color: 0x3a4250, w: [1.5, 4], h: [0.3, 1.6], weight: 3 },
      // antennas
      { shape: 'tower', color: 0x5a6070, w: [0.2, 0.4], h: [1.5, 3.2], weight: 1 },
      // signal lights
      { shape: 'box', color: 0x40c0ff, glow: 1.5, w: [0.15, 0.3], h: [0.1, 0.2], weight: 2 },
    ],
  },
  light: {
    sky: 0xa0b0d0,
    ground: 0x101018,
    hemi: 0.6,
    sun: 0xffffff,
    sunIntensity: 3,
    sunPos: [15, 25, -10], // harsh, from ahead
  },
  bloom: { strength: 0.75, radius: 0.4, threshold: 0.7 },
  enemies: { drone: 0xff3355, weaver: 0xffaa00, heavy: 0x00ff99 },
  ownEnemies: { sniper: 0xc070ff },
  bosses: {
    mid: {
      name: { en: 'Sentinel', fr: 'Sentinelle', de: 'Wächter' },
      color: 0xd8dde8,
      glow: 0xff3355,
      parts: [
        { shape: 'sphere', at: [0, 0, 0], size: [3.2, 1.6, 3.2] },
        { shape: 'box', at: [2.7, 0, -0.2], size: [2.2, 0.15, 1.6], tone: 'dark', mirror: true },
        { shape: 'cylinder', at: [0, 0.2, 1.7], size: [0.6, 1.8, 0.6], turn: [Math.PI / 2, 0, 0], tone: 'dark' },
        { shape: 'sphere', at: [0, 0.7, 0.6], size: [0.9, 0.6, 0.9], tone: 'glow' },
      ],
    },
    end: {
      name: { en: 'Station Core', fr: 'Noyau de la station', de: 'Stationskern' },
      color: 0x8fa3c8,
      glow: 0x00ff99,
      parts: [
        { shape: 'cylinder', at: [0, 0, 0], size: [3.4, 1.4, 3.4] },
        { shape: 'torus', at: [0, 0, 0], size: [6.4, 6.4, 6], turn: [Math.PI / 2, 0, 0], tone: 'dark' },
        { shape: 'box', at: [2.4, 0, 0], size: [1.8, 0.5, 0.6], orbit: 0.9, mirror: true },
        { shape: 'box', at: [0, 0, 2.4], size: [0.6, 0.5, 1.8], orbit: 0.9, mirror: true },
        { shape: 'sphere', at: [0, 0.7, 0], size: [1.7, 1, 1.7], tone: 'glow' },
      ],
    },
  },
  music: {
    // Cm – Ab – Eb – Bb
    progression: [
      { root: 48, pad: [55, 60, 63] },
      { root: 44, pad: [56, 60, 63] },
      { root: 51, pad: [55, 58, 63] },
      { root: 46, pad: [53, 58, 62] },
    ],
    bpmOffset: 4,
    padWave: 'sawtooth',
    arpWave: 'square',
  },
};
