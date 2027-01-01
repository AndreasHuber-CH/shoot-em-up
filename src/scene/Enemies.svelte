<!-- All enemies, one shape per kind, and the warning lines of the snipers. -->
<script lang="ts">
  import * as THREE from 'three';
  import { COLORS } from '../game/config';
  import { ENEMIES, sniperAims, type EnemyKind } from '../game/enemies';
  import type { Enemy } from '../game/entities';
  import { getGameContext } from './context';
  import { SHAPES } from './enemy-shapes';
  import { flyingGlow } from './fog';
  import { hullColor, hullMaterial } from './hull';
  import Instances from './Instances.svelte';
  import { look } from './look';

  const { world } = getGameContext();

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
