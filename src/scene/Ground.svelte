<!--
  The scrolling ground far below the ships. Its parallax and the ships' shadows
  on it are what give the top-down view its depth.

  Scenery works like a conveyor belt of slots: each slot scrolls toward the camera and,
  once it passes below the screen, jumps back to the far end and picks a new prop from
  the *current* world. So when the world changes, the new scenery flies in from the top
  while the old scenery scrolls away.
-->
<script lang="ts">
  import { T, useTask } from '@threlte/core';
  import * as THREE from 'three';
  import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
  import { WORLD } from '../game/config';
  import { THEMES, type Prop, type PropShape } from '../game/themes';
  import { getGameContext } from './context';
  import { look } from './look';

  const { world, worldTask } = getGameContext();

  const y = WORLD.groundY;
  const cell = 2;
  const span = 80; // z range the scenery cycles through
  const farZ = -62;
  const nearZ = farZ + span;
  const SLOTS = 170;

  // ---- ground plane + grid

  const groundMat = new THREE.MeshStandardMaterial({ roughness: 1 });

  // White grid lines, tinted and faded through the material so they can blend per world.
  const grid = new THREE.GridHelper(120, 120 / cell, 0xffffff, 0xffffff);
  grid.position.y = y + 0.01;
  const gridMat = grid.material as THREE.LineBasicMaterial;
  gridMat.transparent = true;
  gridMat.depthWrite = false;

  // ---- prop shapes (all unit-sized with their base at y = 0)

  function mushroom() {
    const stem = new THREE.CylinderGeometry(0.12, 0.18, 0.7, 6).translate(0, 0.35, 0);
    const cap = new THREE.SphereGeometry(0.5, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)
      .scale(1, 0.6, 1)
      .translate(0, 0.68, 0);
    return mergeGeometries([stem, cap])!;
  }

  const SHAPES: Record<PropShape, THREE.BufferGeometry> = {
    box: new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0),
    rock: new THREE.DodecahedronGeometry(0.6, 0).scale(1, 0.85, 1).translate(0, 0.3, 0),
    slab: new THREE.CylinderGeometry(0.55, 0.6, 1, 6).translate(0, 0.5, 0),
    tower: new THREE.CylinderGeometry(0.3, 0.5, 1, 8).translate(0, 0.5, 0),
    crystal: new THREE.ConeGeometry(0.45, 1, 5).translate(0, 0.5, 0),
    mushroom: mushroom(),
  };
  const shapeNames = Object.keys(SHAPES) as PropShape[];

  /**
   * Standard lit material plus a per-instance "glow" attribute: emissive = color × glow.
   * Lets lava streams, signal lights and mushrooms glow while rocks next to them don't,
   * all in one draw call per shape.
   */
  const sceneryMat = new THREE.MeshStandardMaterial({ roughness: 0.85, flatShading: true });
  sceneryMat.onBeforeCompile = (shader) => {
    shader.vertexShader =
      'attribute float instanceGlow;\nvarying float vGlow;\n' +
      shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = instanceGlow;');
    shader.fragmentShader =
      'varying float vGlow;\n' +
      shader.fragmentShader.replace(
        'vec3 totalEmissiveRadiance = emissive;',
        `#if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA )
          vec3 totalEmissiveRadiance = emissive + vColor.rgb * vGlow;
        #else
          vec3 totalEmissiveRadiance = emissive + vec3( vGlow );
        #endif`,
      );
  };

  const meshes = {} as Record<PropShape, THREE.InstancedMesh>;
  const glows = {} as Record<PropShape, THREE.InstancedBufferAttribute>;
  for (const shape of shapeNames) {
    const geometry = SHAPES[shape];
    const glow = new THREE.InstancedBufferAttribute(new Float32Array(SLOTS), 1);
    geometry.setAttribute('instanceGlow', glow);
    const mesh = new THREE.InstancedMesh(geometry, sceneryMat, SLOTS);
    mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SLOTS * 3), 3);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    mesh.frustumCulled = false;
    mesh.count = 0;
    meshes[shape] = mesh;
    glows[shape] = glow;
  }

  // ---- scenery slots

  interface Slot {
    x: number;
    z: number;
    prop: Prop | null; // null = empty slot (sparser worlds)
    w: number;
    h: number;
    d: number;
    rot: number;
    color: THREE.Color;
  }

  const rand = (r: [number, number]) => r[0] + Math.random() * (r[1] - r[0]);

  function pickProp(themeIndex: number): Prop | null {
    const { props, density } = THEMES[themeIndex].scenery;
    if (Math.random() > density) return null;
    const total = props.reduce((s, p) => s + p.weight, 0);
    let r = Math.random() * total;
    for (const p of props) {
      r -= p.weight;
      if (r <= 0) return p;
    }
    return props[props.length - 1];
  }

  function reroll(s: Slot, themeIndex: number) {
    s.x = (Math.random() * 2 - 1) * 30;
    s.prop = pickProp(themeIndex);
    if (!s.prop) return;
    const p = s.prop;
    s.w = rand(p.w);
    s.d = rand(p.d ?? p.w);
    const hk = Math.random() ** (p.heightBias ?? 1);
    s.h = p.h[0] + hk * (p.h[1] - p.h[0]);
    // Boxes stay grid-aligned like buildings; natural shapes get a random turn.
    s.rot = p.shape === 'box' ? 0 : Math.random() * Math.PI * 2;
    // Slight per-prop color variation so a field of rocks isn't uniform.
    s.color.set(p.color).multiplyScalar(0.85 + Math.random() * 0.3);
  }

  const slots: Slot[] = Array.from({ length: SLOTS }, () => {
    const s: Slot = { x: 0, z: farZ + Math.random() * span, prop: null, w: 1, h: 1, d: 1, rot: 0, color: new THREE.Color() };
    reroll(s, 0);
    return s;
  });

  const obj = new THREE.Object3D();
  let lastScroll = world.scroll;

  useTask(
    () => {
      groundMat.color.copy(look.ground);
      gridMat.color.copy(look.grid);
      gridMat.opacity = look.gridOpacity;
      grid.visible = look.gridOpacity > 0.01;
      grid.position.z = world.scroll % cell;

      const moved = world.scroll - lastScroll;
      lastScroll = world.scroll;
      const themeIndex = world.themeIndex;

      for (const shape of shapeNames) meshes[shape].count = 0;

      for (const s of slots) {
        s.z += moved;
        if (s.z > nearZ) {
          s.z -= span;
          reroll(s, themeIndex);
        }
        const p = s.prop;
        if (!p) continue;
        const mesh = meshes[p.shape];
        const i = mesh.count++;
        obj.position.set(s.x, y, s.z);
        obj.rotation.set(0, s.rot, 0);
        obj.scale.set(s.w, s.h, s.d);
        obj.updateMatrix();
        mesh.setMatrixAt(i, obj.matrix);
        mesh.setColorAt(i, s.color);
        glows[p.shape].setX(i, p.glow ?? 0);
      }

      for (const shape of shapeNames) {
        const mesh = meshes[shape];
        mesh.instanceMatrix.needsUpdate = true;
        mesh.instanceColor!.needsUpdate = true;
        glows[shape].needsUpdate = true;
      }
    },
    { after: worldTask },
  );
</script>

<T.Mesh rotation.x={-Math.PI / 2} position.y={y} receiveShadow material={groundMat}>
  <T.PlaneGeometry args={[160, 160]} />
</T.Mesh>
<T is={grid} />
{#each shapeNames as shape (shape)}
  <T is={meshes[shape]} />
{/each}
