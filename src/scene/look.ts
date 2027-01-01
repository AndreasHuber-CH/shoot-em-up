import * as THREE from 'three';
import { ENEMIES, type EnemyKind } from '../game/enemies';
import { ENEMY_COLORS, LOOKS } from '../game/worlds';

/** Seconds for a full cross-fade between two worlds. */
export const BLEND_TIME = 3;

const KINDS = Object.keys(ENEMIES) as EnemyKind[];

/**
 * The visual parameters of a world in blendable form (THREE colors and plain numbers).
 * Scene components read the shared `look` every frame instead of hard-coded values.
 */
export class Look {
  background = new THREE.Color();
  fog = new THREE.Color();
  fogNear = 0;
  fogFar = 0;
  fogFlying = 1;
  ground = new THREE.Color();
  grid = new THREE.Color();
  gridOpacity = 0;
  sky = new THREE.Color();
  groundLight = new THREE.Color();
  hemi = 0;
  sun = new THREE.Color();
  sunIntensity = 0;
  sunPos = new THREE.Vector3();
  bloomStrength = 0;
  bloomRadius = 0;
  bloomThreshold = 0;
  enemies = Object.fromEntries(KINDS.map((k) => [k, new THREE.Color()])) as Record<
    EnemyKind,
    THREE.Color
  >;

  static fromWorld(index: number) {
    return new Look().setWorld(index);
  }

  setWorld(index: number) {
    const t = LOOKS[index];
    this.background.set(t.background);
    this.fog.set(t.fog.color);
    this.fogNear = t.fog.near;
    this.fogFar = t.fog.far;
    this.fogFlying = t.fog.flying ?? 1;
    this.ground.set(t.ground.color);
    this.grid.set(t.ground.grid);
    this.gridOpacity = t.ground.gridOpacity;
    this.sky.set(t.light.sky);
    this.groundLight.set(t.light.ground);
    this.hemi = t.light.hemi;
    this.sun.set(t.light.sun);
    this.sunIntensity = t.light.sunIntensity;
    this.sunPos.set(...t.light.sunPos);
    this.bloomStrength = t.bloom.strength;
    this.bloomRadius = t.bloom.radius;
    this.bloomThreshold = t.bloom.threshold;
    for (const k of KINDS) this.enemies[k].set(ENEMY_COLORS[index][k]);
    return this;
  }

  copy(o: Look) {
    return this.lerpLooks(o, o, 0);
  }

  /** this = mix of a and b, with k in 0..1. */
  lerpLooks(a: Look, b: Look, k: number) {
    const n = (x: number, y: number) => x + (y - x) * k;
    this.background.lerpColors(a.background, b.background, k);
    this.fog.lerpColors(a.fog, b.fog, k);
    this.fogNear = n(a.fogNear, b.fogNear);
    this.fogFar = n(a.fogFar, b.fogFar);
    this.fogFlying = n(a.fogFlying, b.fogFlying);
    this.ground.lerpColors(a.ground, b.ground, k);
    this.grid.lerpColors(a.grid, b.grid, k);
    this.gridOpacity = n(a.gridOpacity, b.gridOpacity);
    this.sky.lerpColors(a.sky, b.sky, k);
    this.groundLight.lerpColors(a.groundLight, b.groundLight, k);
    this.hemi = n(a.hemi, b.hemi);
    this.sun.lerpColors(a.sun, b.sun, k);
    this.sunIntensity = n(a.sunIntensity, b.sunIntensity);
    this.sunPos.lerpVectors(a.sunPos, b.sunPos, k);
    this.bloomStrength = n(a.bloomStrength, b.bloomStrength);
    this.bloomRadius = n(a.bloomRadius, b.bloomRadius);
    this.bloomThreshold = n(a.bloomThreshold, b.bloomThreshold);
    for (const kind of KINDS) this.enemies[kind].lerpColors(a.enemies[kind], b.enemies[kind], k);
    return this;
  }
}

/**
 * Cross-fades the shared `look` toward the active world. If the world changes again
 * mid-fade (e.g. skipping levels), the new fade starts from wherever the old one was.
 */
class LookDirector {
  readonly current = Look.fromWorld(0);
  private from = Look.fromWorld(0);
  private to = Look.fromWorld(0);
  private target = 0;
  private t = 1;

  update(worldIndex: number, dt: number) {
    if (worldIndex !== this.target) {
      this.target = worldIndex;
      this.from.copy(this.current);
      this.to.setWorld(worldIndex);
      this.t = 0;
    }
    if (this.t >= 1) return;
    this.t = Math.min(1, this.t + dt / BLEND_TIME);
    const k = this.t * this.t * (3 - 2 * this.t); // smoothstep: eases in and out
    this.current.lerpLooks(this.from, this.to, k);
  }
}

export const lookDirector = new LookDirector();
/** The blended look of the current moment. Read it, don't write it. */
export const look = lookDirector.current;
