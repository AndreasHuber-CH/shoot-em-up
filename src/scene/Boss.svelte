<!--
  The boss, put together from the simple shapes listed in the look.ts of its world.
  The meshes for all shapes exist from the start, just empty, so nothing is created or compiled
  when a boss appears, which would make phones stutter.
-->
<script lang="ts">
  import * as THREE from 'three';
  import { BREAKUP_TIME, breakupAge, flight, isLastBoss, LOOSE_PARTS } from '../game/breakup';
  import { BOSS } from '../game/config';
  import type { Boss } from '../game/entities';
  import { LOOKS, type BossLook, type BossPart, type BossShape } from '../game/worlds';
  import { getGameContext } from './context';
  import { bossMaterial, hullColor } from './hull';
  import Instances from './Instances.svelte';

  const { world } = getGameContext();

  /** All fit into a box of size 1. */
  const GEOMETRIES: Record<BossShape, THREE.BufferGeometry> = {
    box: new THREE.BoxGeometry(1, 1, 1),
    cone: new THREE.ConeGeometry(0.5, 1, 6),
    cylinder: new THREE.CylinderGeometry(0.42, 0.5, 1, 14),
    octahedron: new THREE.OctahedronGeometry(0.5, 0),
    sphere: new THREE.SphereGeometry(0.5, 12, 8),
    torus: new THREE.TorusGeometry(0.45, 0.05, 6, 24),
    hex: new THREE.CylinderGeometry(0.4, 0.5, 1, 6),
  };
  const SHAPES = Object.keys(GEOMETRIES) as BossShape[];

  interface Piece {
    part: BossPart;
    /** The copy of a mirrored part. */
    mirrored: boolean;
    color: THREE.Color;
  }

  function piecesOf(look: BossLook, shape: BossShape): Piece[] {
    const colors = {
      main: new THREE.Color(look.color).multiplyScalar(1.5),
      dark: new THREE.Color(look.color).multiplyScalar(0.6),
      glow: new THREE.Color(look.glow).multiplyScalar(2.6), // bright enough to bloom
    };
    return look.parts
      .filter((p) => p.shape === shape)
      .flatMap((part) => {
        const color = colors[part.tone ?? 'main'];
        const piece = { part, mirrored: false, color };
        return part.mirror ? [piece, { ...piece, mirrored: true }] : [piece];
      });
  }

  /** By world, rank and shape. */
  const PIECES = LOOKS.map(({ bosses }) => {
    const byShape = (look: BossLook) => Object.fromEntries(SHAPES.map((s) => [s, piecesOf(look, s)]));
    return { mid: byShape(bosses.mid), end: byShape(bosses.end) };
  });

  const NONE: Piece[] = [];
  const items = (shape: BossShape) => () => {
    const b = world.boss;
    return b ? PIECES[b.world][b.rank][shape] : NONE;
  };

  const WHITE_HOT = new THREE.Color(2.5, 2.2, 1.8);
  /** Seconds before the final explosion in which the core shrinks, as if drawing breath. */
  const IMPLOSION = 0.3;

  /** The last boss: parts fly off, while the core gets hotter and bigger. */
  function writeBreakup(b: Boss, part: BossPart, mirrored: boolean, base: THREE.Color, obj: THREE.Object3D, color: THREE.Color) {
    const age = breakupAge(b);
    const k = age / BREAKUP_TIME;
    const loose = LOOSE_PARTS.find((p) => p.part === part && p.mirrored === mirrored);
    const t = loose ? age - loose.tornAt : -1;
    if (loose && t >= 0) {
      const at = flight(loose, t);
      obj.position.set(b.x + at.x, at.y, b.z + at.z);
      obj.rotation.x += t * 4;
      obj.rotation.z += t * (mirrored ? 6 : -6);
      if (age >= loose.explodesAt) obj.scale.setScalar(0);
      color.copy(base);
      return;
    }
    const implosion = Math.max(0, 1 - (BREAKUP_TIME - age) / IMPLOSION);
    const swell = (1 + 0.25 * k) * (1 - 0.6 * implosion);
    obj.position.multiplyScalar(swell);
    obj.scale.multiplyScalar(swell);
    obj.position.x += b.x + (Math.random() - 0.5) * 0.6 * k;
    obj.position.z += b.z + (Math.random() - 0.5) * 0.6 * k;
    // Pulses faster and faster.
    const pulse = 0.5 + 0.5 * Math.sin(age * (6 + 5 * k));
    color.copy(base).lerp(WHITE_HOT, Math.max(implosion, pulse * (0.15 + 0.6 * k)));
  }

  function write({ part, mirrored, color: base }: Piece, obj: THREE.Object3D, color: THREE.Color) {
    const b = world.boss as Boss;
    const [x, y, z] = part.at;
    const [rx, ry, rz] = part.turn ?? [0, 0, 0];
    if (part.orbit) {
      // The opposite side of the circle.
      const a = part.orbit * b.t + (mirrored ? Math.PI : 0);
      obj.position.set(x * Math.cos(a) + z * Math.sin(a), y, z * Math.cos(a) - x * Math.sin(a));
      obj.rotation.set(rx, ry + a, rz, 'YXZ');
    } else {
      obj.position.set(mirrored ? -x : x, y, z);
      obj.rotation.set(rx, mirrored ? -ry : ry, mirrored ? -rz : rz, 'XYZ');
    }
    obj.scale.set(...part.size);
    if (b.dying > 0 && isLastBoss(b)) return writeBreakup(b, part, mirrored, base, obj, color);
    obj.position.x += b.x;
    obj.position.z += b.z;
    hullColor(color, base, b);
    if (b.dying > 0) {
      const k = 1 - b.dying / BOSS.deathTime;
      obj.position.x += (Math.random() - 0.5) * 0.5 * k;
      obj.position.z += (Math.random() - 0.5) * 0.5 * k;
    }
  }
</script>

{#each SHAPES as shape (shape)}
  <Instances
    geometry={GEOMETRIES[shape]}
    material={bossMaterial}
    max={12}
    items={items(shape)}
    {write}
    colored
    castShadow
  />
{/each}
