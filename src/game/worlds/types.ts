import type { BossDef } from '../bosses';
import type { EnemyKind } from '../enemies';
import type { BossRank } from '../entities';
import type { Lang } from '../i18n.svelte';
import type { Wave } from '../waves';

// ---- gameplay (level.ts)

/** One step of a level: waves from one of its lists for some seconds, or a boss. */
export type ScriptStep =
  | { waves: string; seconds: number; /** > 1 sends waves faster. */ pace?: number }
  | { boss: BossRank };

export interface WaveChoice {
  /** Relative chance of being picked. */
  weight: number;
  wave: Wave;
  /** The weight grows with the difficulty. */
  growing?: boolean;
}

/** How a world plays. Changing this makes earlier scores count as "older version". */
export interface LevelConfig {
  script: ScriptStep[];
  /** Lists of waves by name, for the script. */
  waves: Record<string, WaveChoice[]>;
  /** The wave of this world's own enemy, which visits the other worlds later in the game. */
  signature: Wave;
  bosses: Record<BossRank, BossDef>;
}

// ---- looks and music (look.ts)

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

export type BossShape = 'box' | 'cone' | 'cylinder' | 'octahedron' | 'sphere' | 'torus' | 'hex';

/** A piece of a boss. Sizes are in world units, y is up, +z points at the player. */
export interface BossPart {
  shape: BossShape;
  at: [x: number, y: number, z: number];
  size: [x: number, y: number, z: number];
  /** Radians around x, y, z. */
  turn?: [x: number, y: number, z: number];
  /** Main color if left out. */
  tone?: 'dark' | 'glow';
  /** Turns around the boss's center, radians per second. */
  orbit?: number;
  /** Also adds the same part on the other side. */
  mirror?: boolean;
}

export interface BossLook {
  name: Record<Lang, string>;
  color: number;
  /** Lights and engines. */
  glow: number;
  parts: BossPart[];
}

/** One chord per bar: bass root and pad voicing, as MIDI note numbers. */
export interface Chord {
  root: number;
  pad: number[];
}

/** How a world looks and sounds. Nothing in here affects the gameplay. */
export interface WorldLook {
  name: Record<Lang, string>;
  background: number;
  /** `flying` is the share of the fog that reaches whatever flies, 0..1 (default 1): less if it would hide them. */
  fog: { color: number; near: number; far: number; flying?: number };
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
  /** The enemies that appear everywhere. */
  enemies: { drone: number; weaver: number; heavy: number };
  /** This world's own enemies. They keep their color when they visit other worlds. */
  ownEnemies: Partial<Record<EnemyKind, number>>;
  bosses: Record<BossRank, BossLook>;
  music: {
    progression: Chord[];
    /** Added to the base tempo. */
    bpmOffset: number;
    padWave: OscillatorType;
    arpWave: OscillatorType;
  };
}
