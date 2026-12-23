<!--
  The scrolling ground far below the ships. Its parallax and the ships' shadows
  on it are what give the top-down view its depth.
-->
<script lang="ts">
  import { T, useTask } from '@threlte/core';
  import * as THREE from 'three';
  import { WORLD } from '../game/config';
  import { getGameContext } from './context';

  const { world, worldTask } = getGameContext();

  const y = WORLD.groundY;
  const cell = 2;
  const span = 80; // z range the buildings cycle through
  const farZ = -60;

  const grid = new THREE.GridHelper(120, 120 / cell, 0x2a1d6e, 0x17134a);
  grid.position.y = y + 0.01;

  // Low blocks scattered across the ground, like a city seen from high up.
  const count = 140;
  const blocks = Array.from({ length: count }, () => {
    const w = 0.8 + Math.random() * 2.2;
    return {
      x: (Math.random() * 2 - 1) * 30,
      z: Math.random() * span,
      w,
      d: 0.8 + Math.random() * 2.2,
      h: 0.2 + Math.random() ** 2 * 2.6,
    };
  });
  const blockMesh = new THREE.InstancedMesh(
    new THREE.BoxGeometry(1, 1, 1),
    new THREE.MeshStandardMaterial({ color: 0x241f52, roughness: 0.9, flatShading: true }),
    count,
  );
  blockMesh.castShadow = true;
  blockMesh.receiveShadow = true;
  blockMesh.frustumCulled = false;
  const obj = new THREE.Object3D();

  useTask(
    () => {
      grid.position.z = world.scroll % cell;
      for (let i = 0; i < count; i++) {
        const b = blocks[i];
        const z = ((b.z + world.scroll) % span) + farZ;
        obj.position.set(b.x, y + b.h / 2, z);
        obj.scale.set(b.w, b.h, b.d);
        obj.updateMatrix();
        blockMesh.setMatrixAt(i, obj.matrix);
      }
      blockMesh.instanceMatrix.needsUpdate = true;
    },
    { after: worldTask },
  );
</script>

<T.Mesh rotation.x={-Math.PI / 2} position.y={y} receiveShadow>
  <T.PlaneGeometry args={[160, 160]} />
  <T.MeshStandardMaterial color="#0d0b26" roughness={1} />
</T.Mesh>
<T is={grid} />
<T is={blockMesh} />
