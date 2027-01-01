<!-- All enemies, one shape per kind, and the warning lines of the snipers. -->
<script lang="ts">
  import * as THREE from 'three';
  import { COLORS } from '../game/config';
  import { ENEMIES, sniperAims, type EnemyKind } from '../game/enemies';
  import type { Enemy } from '../game/entities';
  import { getGameContext } from './context';
  import { flyingGlow } from './fog';
  import { hullColor, hullMaterial } from './hull';
  import Instances from './Instances.svelte';
  import { look } from './look';

  const { world } = getGameContext();

  interface Shape {
    geometry: THREE.BufferGeometry;
    /** Most of them drawn at once. */
    max: number;
    /** Turns and stretches it; its position is set already. */
    pose(e: Enemy, obj: THREE.Object3D): void;
  }

  /** A cone lying on the play plane, pointing down the screen at rotation 0. */
  const lyingCone = (radius: number, length: number, sides: number) =>
    new THREE.ConeGeometry(radius, length, sides).rotateX(Math.PI / 2);

  const SHAPES: Record<EnemyKind, Shape> = {
    drone: {
      geometry: new THREE.OctahedronGeometry(0.85, 0),
      max: 120,
      pose(e, obj) {
        obj.rotation.set(0, e.t * 3, 0);
        obj.scale.set(1, 0.6, 1);
      },
    },
    weaver: {
      geometry: new THREE.ConeGeometry(0.9, 2, 4),
      max: 40,
      // Points at the player (+Z) and leans into its sideways motion.
      pose(e, obj) {
        const turn = e.guard ? -Math.max(-0.9, Math.min(0.9, e.vx * 0.07)) : Math.cos(e.t * 1.3 + e.phase) * 0.6;
        obj.rotation.set(Math.PI / 2, 0, turn);
      },
    },
    heavy: {
      geometry: new THREE.CylinderGeometry(1.5, 1.9, 0.9, 6),
      max: 30,
      pose: (e, obj) => obj.rotation.set(0, e.t * 0.5, 0),
    },
    dart: {
      geometry: lyingCone(0.6, 2.4, 3),
      max: 40,
      pose(e, obj) {
        // Trembles before it dives.
        const shake = e.stage === 1 ? Math.sin(e.t * 60) * 0.12 : 0;
        obj.rotation.set(0, e.stage === 2 ? Math.atan2(e.vx, e.vz) : shake, 0);
      },
    },
    raider: {
      geometry: lyingCone(1, 2.2, 3),
      max: 40,
      pose(e, obj) {
        obj.rotation.set(0, e.vx < 0 ? -Math.PI / 2 : Math.PI / 2, 0);
        obj.scale.set(1.2, 0.6, 1);
      },
    },
    frost: {
      geometry: new THREE.IcosahedronGeometry(1.15, 0),
      max: 30,
      pose(e, obj) {
        obj.rotation.set(e.t, e.t * 0.7, 0);
        obj.scale.setScalar(ENEMIES.frost.armored!(e) ? 0.85 : 1.1);
      },
    },
    sniper: {
      geometry: new THREE.CylinderGeometry(0.25, 0.9, 2.2, 6).rotateX(Math.PI / 2),
      max: 30,
      pose: (e, obj) => obj.rotation.set(0, Math.atan2(e.vx, e.vz), 0),
    },
    ember: {
      geometry: new THREE.DodecahedronGeometry(0.95, 0),
      max: 40,
      pose(e, obj) {
        obj.rotation.set(e.t * 2, e.t, 0);
        obj.scale.setScalar(1 + Math.sin(e.t * 9) * 0.12);
      },
    },
    pod: {
      geometry: new THREE.SphereGeometry(1.3, 9, 6),
      max: 40,
      pose(e, obj) {
        obj.rotation.set(0, e.t, 0);
        obj.scale.set(1 + Math.sin(e.t * 5) * 0.08, 0.8, 1 - Math.sin(e.t * 5) * 0.08);
      },
    },
    spore: {
      geometry: new THREE.SphereGeometry(0.65, 7, 5),
      max: 80,
      pose: (e, obj) => obj.rotation.set(0, e.t * 4, 0),
    },
  };
  const KINDS = Object.keys(SHAPES) as EnemyKind[];

  const base = new THREE.Color();
  function write(e: Enemy, obj: THREE.Object3D, color: THREE.Color) {
    const def = ENEMIES[e.kind];
    obj.position.set(e.x, 0, e.z);
    SHAPES[e.kind].pose(e, obj);
    base.copy(look.enemies[e.kind]);
    if (def.armored?.(e)) base.multiplyScalar(0.3);
    hullColor(color, base, e);
    if (e.dying > 0) {
      // Wreck: rattles in place and swells slightly.
      const k = 1 - e.dying / def.deathTime; // 0 → 1 over the death
      obj.position.x += (Math.random() - 0.5) * 0.35;
      obj.position.z += (Math.random() - 0.5) * 0.35;
      obj.rotation.x = (Math.random() - 0.5) * 0.25;
      obj.scale.multiplyScalar(1 + k * 0.15);
    } else if (e.flash > 0) obj.scale.multiplyScalar(1.12);
  }

  // ---- warning lines: where a sniper is about to shoot

  const LINE_LENGTH = 50;
  const lineGeometry = new THREE.PlaneGeometry(0.14, LINE_LENGTH).rotateX(-Math.PI / 2).translate(0, 0, LINE_LENGTH / 2);
  const lineMaterial = flyingGlow(new THREE.MeshBasicMaterial({
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
  }));
  function writeLine(e: Enemy, obj: THREE.Object3D, color: THREE.Color) {
    obj.position.set(e.x, -0.05, e.z);
    obj.rotation.set(0, Math.atan2(e.vx, e.vz), 0);
    color.set(COLORS.enemyBullet).multiplyScalar(0.35 + 0.35 * Math.abs(Math.sin(e.stageT * 14)));
  }
</script>

{#each KINDS as kind (kind)}
  <Instances
    geometry={SHAPES[kind].geometry}
    material={hullMaterial}
    max={SHAPES[kind].max}
    items={() => world.enemies.filter((e) => e.kind === kind)}
    {write}
    colored
    castShadow
  />
{/each}

<Instances
  geometry={lineGeometry}
  material={lineMaterial}
  max={20}
  items={() => world.enemies.filter(sniperAims)}
  write={writeLine}
  colored
/>
