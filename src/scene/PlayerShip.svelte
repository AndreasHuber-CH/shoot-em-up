<script lang="ts">
  import { T, useTask } from '@threlte/core';
  import * as THREE from 'three';
  import { COLORS, FIELD, PLAYER, POWERUP_COLORS, WORLD } from '../game/config';
  import { getGameContext } from './context';
  import { flying, flyingGlow } from './fog';

  const { world, finale, worldTask } = getGameContext();

  let hull = $state<THREE.Group>();
  let hullMaterial = $state<THREE.MeshStandardMaterial>();
  let flame = $state<THREE.Mesh>();
  let shield = $state<THREE.Mesh>();
  let shieldTime = 0;
  let muzzles = $state<(THREE.Mesh | undefined)[]>([]);

  const HULL_GLOW = 0.22;

  /** Around the ship while nothing can hit it. Bright in the middle; additive blending hides the black rim. */
  let halo = $state<THREE.Mesh>();
  let haloMaterial = $state<THREE.MeshBasicMaterial>();
  let haloTime = 0;
  const haloGeo = haloGeometry(2.8);
  function haloGeometry(radius: number) {
    const g = new THREE.RingGeometry(0.01, radius, 32, 8).rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    const colors: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const c = Math.max(0, 1 - Math.hypot(pos.getX(i), pos.getZ(i)) / radius) ** 2; // fades out softly
      colors.push(c, c, c);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g;
  }
  /** Seconds before the protection ends when the halo starts to flicker as a warning. */
  const HALO_WARNING = 0.5;

  /** 0..1 */
  function haloStrength(dt: number) {
    const { invuln } = world.player;
    haloTime += dt;
    if (invuln <= 0) return 0;
    if (invuln < HALO_WARNING) return Math.floor(invuln * 20) % 2 ? 0.9 : 0.1;
    return 0.65 + Math.sin(haloTime * 9) * 0.2;
  }

  /** Stays outside the ship: a light that comes and goes makes three.js rebuild its materials. */
  let engineLight = $state<THREE.PointLight>();

  /** Both wings are parts of their own, so they can break off. They turn around their middle. */
  const wings = ([-1, 1] as const).map((side) => ({
    side,
    middle: new THREE.Vector3(side * 0.8, 0, 0.45),
    velocity: new THREE.Vector3(),
    lost: false,
  }));
  let wingGroups = $state<(THREE.Group | undefined)[]>([]);
  const WING_GRAVITY = 14;

  function moveWings(dt: number) {
    wings.forEach((wing, i) => {
      const group = wingGroups[i];
      if (!group || !hull) return;
      const { side, velocity } = wing;
      const lost = finale.wingLost(side);
      if (lost && !wing.lost) velocity.set(side * 5, 6, 1).applyQuaternion(hull.quaternion);
      wing.lost = lost;
      if (!lost) {
        // In its place on the ship.
        group.position.copy(wing.middle).applyQuaternion(hull.quaternion).add(hull.position);
        group.quaternion.copy(hull.quaternion);
        group.scale.setScalar(1);
        group.visible = hull.visible;
        return;
      }
      // Tumbles to the ground and then scrolls away with it.
      group.visible = world.state !== 'menu';
      group.scale.setScalar(Math.max(0.01, finale.setback.wingSize));
      if (group.position.y > WORLD.groundY + 0.15) {
        velocity.y -= WING_GRAVITY * dt;
        group.position.addScaledVector(velocity, dt);
        group.rotateZ(-side * 5 * dt);
        group.rotateX(3 * dt);
      } else group.position.z += WORLD.scrollSpeed * dt;
    });
  }

  useTask(
    (dt) => {
      if (!hull) return;
      const p = world.player;
      const { setback } = finale;
      const { arrival } = setback;
      hull.visible = finale.shipVisible;
      hull.position.set(p.x, 0, p.z + (FIELD.despawnZ - p.z) * arrival);
      hull.rotation.set(0, finale.spin, p.bank + finale.spin * 0.4);
      // After a lost life they fly faster than the slowed down game, or they wouldn't get anywhere.
      moveWings(world.state === 'paused' ? 0 : dt * (setback.active ? 0.8 : finale.speed));
      const strength = haloStrength(dt);
      if (halo && haloMaterial) {
        halo.visible = strength > 0;
        haloMaterial.opacity = strength;
      }
      if (engineLight) {
        engineLight.position.set(hull.position.x, 0.4, hull.position.z + 1.4);
        engineLight.intensity = hull.visible ? 6 : 0;
      }
      // Flickers while it breaks apart.
      if (hullMaterial) hullMaterial.emissiveIntensity = !finale.breaking ? HULL_GLOW + strength * 0.5 : Math.random() < 0.3 ? 0.9 : 0;
      if (shield) {
        shield.visible = p.shield;
        shieldTime += dt;
        shield.scale.setScalar(1 + Math.sin(shieldTime * 5) * 0.03);
        shield.rotation.y = shieldTime * 0.8;
      }
      if (flame) {
        // Flicker, plus throttle: long and bright going forward, a small idle flame going back.
        const flicker = 0.8 + Math.random() * 0.5;
        const thrust = arrival > 0 ? 1.5 : p.thrust;
        const throttle = 1 + thrust * (thrust > 0 ? 0.9 : 0.5);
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
<T.Group bind:ref={hull}>
  <!-- fuselage -->
  <T.Mesh rotation.x={-Math.PI / 2} castShadow>
    <T.ConeGeometry args={[0.55, 2.4, 6]} />
    <T.MeshStandardMaterial oncreate={(m) => void flying(m)}
      bind:ref={hullMaterial}
      color={COLORS.player}
      emissive={COLORS.player}
      emissiveIntensity={HULL_GLOW}
      flatShading
      metalness={0.3}
      roughness={0.4}
    />
  </T.Mesh>
  <!-- cockpit -->
  <T.Mesh position={[0, 0.28, -0.1]} scale={[0.7, 0.6, 1.4]}>
    <T.SphereGeometry args={[0.3, 10, 8]} />
    <T.MeshStandardMaterial oncreate={(m) => void flying(m)} color="#e9fbff" emissive="#9ff3ff" emissiveIntensity={0.5} roughness={0.1} />
  </T.Mesh>
  <!-- engine flame -->
  <T.Mesh bind:ref={flame} position={[0, 0, 1.25]}>
    <T.SphereGeometry args={[0.28, 8, 6]} />
    <T.MeshBasicMaterial oncreate={(m) => void flying(m)} color={[1.7, 0.95, 0.3]} />
  </T.Mesh>
  <!-- muzzle flashes: the one place where the player's shots really bloom -->
  {#each [-1, 1] as side, i (side)}
    <T.Mesh
      bind:ref={muzzles[i]}
      position={[side * PLAYER.gunOffsetX, 0.05, -1.05]}
      visible={false}
    >
      <T.OctahedronGeometry args={[0.22, 0]} />
      <T.MeshBasicMaterial oncreate={(m) => void flyingGlow(m)}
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
    <T.MeshBasicMaterial oncreate={(m) => void flyingGlow(m)}
      color={POWERUP_COLORS.shield}
      wireframe
      blending={THREE.AdditiveBlending}
      transparent
      opacity={0.18}
      depthWrite={false}
    />
  </T.Mesh>
  <!-- glow while nothing can hit the ship -->
  <T.Mesh bind:ref={halo} geometry={haloGeo} position={[0, -0.3, 0]} visible={false}>
    <T.MeshBasicMaterial oncreate={(m) => void flyingGlow(m)}
      bind:ref={haloMaterial}
      color={COLORS.player}
      vertexColors
      blending={THREE.AdditiveBlending}
      transparent
      depthWrite={false}
    />
  </T.Mesh>
</T.Group>

<T.PointLight bind:ref={engineLight} color="#ff9d3c" intensity={6} distance={5} />

{#each wings as { side, middle }, i (side)}
  <T.Group bind:ref={wingGroups[i]}>
    <!-- wing -->
    <T.Mesh position={[side * 0.7 - middle.x, -0.05, 0]} castShadow>
      <T.BoxGeometry args={[1.4, 0.12, 0.75]} />
      <T.MeshStandardMaterial oncreate={(m) => void flying(m)} color="#1b6f8a" emissive={COLORS.player} emissiveIntensity={0.15} flatShading />
    </T.Mesh>
    <!-- wing tip -->
    <T.Mesh position={[side * 1.35 - middle.x, 0.15, 0.1]} castShadow>
      <T.BoxGeometry args={[0.14, 0.4, 0.9]} />
      <T.MeshStandardMaterial oncreate={(m) => void flying(m)} color={COLORS.player} emissive={COLORS.player} emissiveIntensity={0.8} />
    </T.Mesh>
  </T.Group>
{/each}
