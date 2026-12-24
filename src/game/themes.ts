import type { EnemyKind } from './config';
import type { Lang } from './i18n.svelte';

/**
 * Themed worlds. Each level is played in the next world; after the last one the
 * sequence starts over (with the difficulty still rising).
 *
 * Everything here is plain data. The scene blends between two themes when the
 * world changes, and scenery is re-rolled as it scrolls back in from the top.
 */

export type PropShape = 'box' | 'rock' | 'slab' | 'tower' | 'crystal' | 'mushroom';

export interface Prop {
  shape: PropShape;
  color: number;
  /** Self-illumination; > ~0.8 starts to bloom. */
  glow?: number;
  /** [min, max] footprint width. */
  w: [number, number];
  /** [min, max] height. */
  h: [number, number];
  /** [min, max] footprint depth; defaults to the width range. */
  d?: [number, number];
  /** Relative chance of this prop being picked. */
  weight: number;
  /** > 1 biases heights toward the low end (most props small, a few tall). */
  heightBias?: number;
}

/** One chord per bar: bass root and pad voicing, as MIDI note numbers. */
export interface Chord {
  root: number;
  pad: number[];
}

export interface Theme {
  name: Record<Lang, string>;
  background: number;
  fog: { color: number; near: number; far: number };
  ground: { color: number; grid: number; gridOpacity: number };
  scenery: { props: Prop[]; /** 0..1, share of scenery slots that get a prop. */ density: number };
  light: {
    sky: number;
    ground: number;
    hemi: number;
    sun: number;
    sunIntensity: number;
    /** Sun direction (position of the directional light). Low = long shadows. */
    sunPos: [number, number, number];
  };
  bloom: { strength: number; radius: number; threshold: number };
  enemies: Record<EnemyKind, number>;
  music: {
    progression: Chord[];
    /** Added to the base tempo. */
    bpmOffset: number;
    padWave: OscillatorType;
    arpWave: OscillatorType;
  };
}

export const THEMES: Theme[] = [
  {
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
  },
  {
    name: { en: 'Desert Canyon', fr: 'Canyon du désert', de: 'Wüstencanyon' },
    background: 0x2a1a14,
    fog: { color: 0x6b4430, near: 24, far: 64 },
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
  },
  {
    name: { en: 'Frozen Sea', fr: 'Mer gelée', de: 'Eismeer' },
    background: 0x0a1a2a,
    fog: { color: 0x8fb4cc, near: 28, far: 70 },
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
  },
  {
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
  },
  {
    name: { en: 'Volcano', fr: 'Volcan', de: 'Vulkan' },
    background: 0x140604,
    fog: { color: 0x2a0c06, near: 25, far: 60 },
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
  },
  {
    name: { en: 'Alien Jungle', fr: 'Jungle extraterrestre', de: 'Alien-Dschungel' },
    background: 0x0a0418,
    fog: { color: 0x1a0a30, near: 28, far: 65 },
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
  },
];

export const themeIndexForLevel = (level: number) => (level - 1) % THEMES.length;
