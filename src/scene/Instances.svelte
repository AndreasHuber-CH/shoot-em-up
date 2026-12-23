<!--
  Draws a list of game entities with a single InstancedMesh (one draw call).
  `write` places each item: set position/rotation/scale on `obj`, and optionally a color.
-->
<script lang="ts" generics="Item">
  import { T, useTask } from '@threlte/core';
  import * as THREE from 'three';
  import { onDestroy, untrack } from 'svelte';
  import { getGameContext } from './context';

  interface Props {
    geometry: THREE.BufferGeometry;
    material: THREE.Material;
    max: number;
    items: () => readonly Item[];
    write: (item: Item, obj: THREE.Object3D, color: THREE.Color) => void;
    colored?: boolean;
    castShadow?: boolean;
  }

  const props: Props = $props();
  const { worldTask } = getGameContext();

  // The mesh is created once; later changes to these props are intentionally ignored.
  const { geometry, material, max, castShadow, colored } = untrack(() => ({ ...props }));

  const mesh = new THREE.InstancedMesh(geometry, material, max);
  mesh.count = 0;
  mesh.frustumCulled = false; // bounds change every frame
  mesh.castShadow = castShadow ?? false;
  if (colored) {
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3);
  }

  const obj = new THREE.Object3D();
  const color = new THREE.Color();

  useTask(
    () => {
      const list = props.items();
      const n = Math.min(list.length, max);
      for (let i = 0; i < n; i++) {
        obj.position.set(0, 0, 0);
        obj.rotation.set(0, 0, 0);
        obj.scale.setScalar(1);
        color.set(0xffffff);
        props.write(list[i], obj, color);
        obj.updateMatrix();
        mesh.setMatrixAt(i, obj.matrix);
        if (mesh.instanceColor) mesh.setColorAt(i, color);
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
    { after: worldTask },
  );

  onDestroy(() => mesh.dispose());
</script>

<T is={mesh} />
