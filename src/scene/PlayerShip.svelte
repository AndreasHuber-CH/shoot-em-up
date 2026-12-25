<script lang="ts">
  import { T, useTask } from '@threlte/core';
  import * as THREE from 'three';
  import { COLORS, PLAYER, POWERUP_COLORS } from '../game/config';
  import { getGameContext } from './context';

  const { world, worldTask } = getGameContext();

  let ship = $state<THREE.Group>();
  let flame = $state<THREE.Mesh>();
  let shield = $state<THREE.Mesh>();
  let shieldTime = 0;
  let muzzles = $state<(THREE.Mesh | undefined)[]>([]);

  useTask(
    (dt) => {
      if (!ship) return;
      const p = world.player;
      const blinking = p.invuln > 0 && Math.floor(p.invuln * 14) % 2 === 0;
      const alive = world.state === 'playing' || world.state === 'paused' || (world.state === 'gameover' && world.won);
      ship.visible = alive && !blinking;
      ship.position.set(p.x, 0, p.z);
      ship.rotation.z = p.bank;
      if (shield) {
        shield.visible = p.shield;
        shieldTime += dt;
        shield.scale.setScalar(1 + Math.sin(shieldTime * 5) * 0.03);
        shield.rotation.y = shieldTime * 0.8;
      }
      if (flame) {
        // Flicker, plus throttle: long and bright going forward, a small idle flame going back.
        const flicker = 0.8 + Math.random() * 0.5;
        const throttle = 1 + p.thrust * (p.thrust > 0 ? 0.9 : 0.5);
        flame.scale.set(flicker * (0.85 + throttle * 0.15), flicker, flicker * throttle * 1.3);
        flame.position.z = 1.25 + (throttle - 1) * 0.3; // stretch backwards, away from the hull
      }

      // Muzzle flashes: visible for a few frames after each shot, with random size/spin
      // so consecutive shots don't look identical.
      for (const m of muzzles) {
        if (!m) continue;
        m.visible = p.muzzle > 0;
        if (m.visible) {
          const s = 0.7 + Math.random() * 0.6;
          m.scale.set(s, s, s * 2.2);
          m.rotation.z = Math.random() * Math.PI;
        }
      }
    },
    { after: worldTask },
  );
</script>

<!-- The ship points towards -Z (up the screen). -->
<T.Group bind:ref={ship}>
  <!-- fuselage -->
  <T.Mesh rotation.x={-Math.PI / 2} castShadow>
    <T.ConeGeometry args={[0.55, 2.4, 6]} />
    <T.MeshStandardMaterial
      color={COLORS.player}
      emissive={COLORS.player}
      emissiveIntensity={0.22}
      flatShading
      metalness={0.3}
      roughness={0.4}
    />
  </T.Mesh>
  <!-- wings -->
  <T.Mesh position={[0, -0.05, 0.45]} castShadow>
    <T.BoxGeometry args={[2.8, 0.12, 0.75]} />
    <T.MeshStandardMaterial color="#1b6f8a" emissive={COLORS.player} emissiveIntensity={0.15} flatShading />
  </T.Mesh>
  <!-- wing tips -->
  {#each [-1, 1] as side (side)}
    <T.Mesh position={[side * 1.35, 0.15, 0.55]} castShadow>
      <T.BoxGeometry args={[0.14, 0.4, 0.9]} />
      <T.MeshStandardMaterial color={COLORS.player} emissive={COLORS.player} emissiveIntensity={0.8} />
    </T.Mesh>
  {/each}
  <!-- cockpit -->
  <T.Mesh position={[0, 0.28, -0.1]} scale={[0.7, 0.6, 1.4]}>
    <T.SphereGeometry args={[0.3, 10, 8]} />
    <T.MeshStandardMaterial color="#e9fbff" emissive="#9ff3ff" emissiveIntensity={0.5} roughness={0.1} />
  </T.Mesh>
  <!-- engine flame -->
  <T.Mesh bind:ref={flame} position={[0, 0, 1.25]}>
    <T.SphereGeometry args={[0.28, 8, 6]} />
    <T.MeshBasicMaterial color={[1.7, 0.95, 0.3]} />
  </T.Mesh>
  <!-- muzzle flashes: the one place where the player's shots really bloom -->
  {#each [-1, 1] as side, i (side)}
    <T.Mesh
      bind:ref={muzzles[i]}
      position={[side * PLAYER.gunOffsetX, 0.05, -1.05]}
      visible={false}
    >
      <T.OctahedronGeometry args={[0.22, 0]} />
      <T.MeshBasicMaterial
        color={[3, 2.6, 1.2]}
        blending={THREE.AdditiveBlending}
        transparent
        depthWrite={false}
      />
    </T.Mesh>
  {/each}
  <!-- shield bubble, while one is active -->
  <T.Mesh bind:ref={shield} visible={false}>
    <T.IcosahedronGeometry args={[1.9, 1]} />
    <T.MeshBasicMaterial
      color={POWERUP_COLORS.shield}
      wireframe
      blending={THREE.AdditiveBlending}
      transparent
      opacity={0.18}
      depthWrite={false}
    />
  </T.Mesh>
  <T.PointLight position={[0, 0.4, 1.4]} color="#ff9d3c" intensity={6} distance={5} />
</T.Group>
