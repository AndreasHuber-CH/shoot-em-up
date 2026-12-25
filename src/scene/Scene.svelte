<script lang="ts">
  import { T, useTask } from '@threlte/core';
  import * as THREE from 'three';
  import { music } from '../audio/music';
  import { sfx } from '../audio/sfx';
  import { COLORS, ENEMIES, WORLD, type EnemyKind, type PowerUpKind } from '../game/config';
  import { settings, ui } from '../game/ui.svelte';
  import {
    ringRadius,
    type Bullet,
    type Debris,
    type Enemy,
    type Particle,
    type PowerUp,
    type Ring,
    type Scorch,
    type World,
  } from '../game/world';
  import Atmosphere from './Atmosphere.svelte';
  import Bloom from './Bloom.svelte';
  import { setGameContext } from './context';
  import Ground from './Ground.svelte';
  import Instances from './Instances.svelte';
  import { look } from './look';
  import PlayerShip from './PlayerShip.svelte';
  import { powerUpTexture } from './powerups';

  let { world }: { world: World } = $props();

  // Step the simulation once per frame. Capping dt avoids huge jumps after a tab switch.
  const { task: worldTask } = useTask('world', (dt) => {
    world.update(Math.min(dt, 1 / 30));
    for (const s of world.sounds) sfx.play(s.type, s.x);
    music.update(world.state, world.level, world.themeIndex);
    ui.state = world.state;
    ui.score = world.score;
    ui.lives = world.lives;
    ui.level = world.level;
    ui.themeIndex = world.themeIndex;
    ui.settingsOpen = world.settingsOpen;
    ui.menuReady = world.menuReady;
    ui.weapon = world.player.weapon;
    ui.lastPickup = world.lastPickup;
    ui.pickupCount = world.pickupCount;
    ui.livesLost = world.livesLost;
  });

  // svelte-ignore state_referenced_locally
  setGameContext({ world, worldTask });

  // ---- camera: follow + screen shake

  const CAMERA_POS = new THREE.Vector3(0, 27, 19);
  const CAMERA_TARGET = new THREE.Vector3(0, 0, -4);
  const SHAKE_OFFSET = 0.9; // world units at full trauma
  const SHAKE_ROLL = 0.035; // radians at full trauma
  // How much of the player's offset from center the camera follows (0 = fixed, 1 = locked on).
  const FOLLOW_X = 0.3;
  const FOLLOW_Z = 0.12;
  // The look-at point follows less than the camera, so it also turns slightly: a bit of parallax.
  const FOLLOW_TARGET = 0.6;
  const FOLLOW_SMOOTHING = 3.5; // higher = snappier

  let camera = $state<THREE.PerspectiveCamera>();
  let shakeTime = 0;
  const offset = new THREE.Vector3();
  const target = new THREE.Vector3();
  const follow = new THREE.Vector3(); // smoothed follow offset
  const followGoal = new THREE.Vector3();

  useTask(
    (dt) => {
      if (!camera) return;
      shakeTime += dt;
      const s = world.trauma * world.trauma;
      // Sums of sines at odd frequencies: jittery but smooth, no per-frame randomness.
      const t = shakeTime;
      const n = (a: number, b: number) => (Math.sin(t * a) + Math.sin(t * b * 1.37)) * 0.5;
      offset.set(n(53, 31) * SHAKE_OFFSET * s, 0, n(47, 29) * SHAKE_OFFSET * s);

      // Follow the player while playing; glide back to center on menus.
      const p = world.player;
      const active = world.state === 'playing' || world.state === 'paused';
      followGoal.set(active ? p.x * FOLLOW_X : 0, 0, active ? (p.z - 5) * FOLLOW_Z : 0);
      follow.lerp(followGoal, 1 - Math.exp(-FOLLOW_SMOOTHING * dt));

      camera.position.copy(CAMERA_POS).add(follow).add(offset);
      target.copy(CAMERA_TARGET).addScaledVector(follow, FOLLOW_TARGET).add(offset);
      camera.lookAt(target);
      camera.rotateZ(n(37, 23) * SHAKE_ROLL * s);
    },
    { after: worldTask },
  );

  // ---- shared geometry & materials
  // Colors multiplied above 1.0 are "HDR bright" and are what the bloom pass makes glow.
  const glow = (hex: number, k: number) => new THREE.Color(hex).multiplyScalar(k);

  const enemyLook: Record<EnemyKind, { geometry: THREE.BufferGeometry; max: number }> = {
    drone: { geometry: new THREE.OctahedronGeometry(0.85, 0), max: 120 },
    weaver: { geometry: new THREE.ConeGeometry(0.9, 2, 4), max: 40 },
    heavy: { geometry: new THREE.CylinderGeometry(1.5, 1.9, 0.9, 6), max: 30 },
  };
  const enemyMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x220a18,
    flatShading: true,
    metalness: 0.2,
    roughness: 0.5,
  });

  // Bullets stay just around the bloom threshold so a screen full of them doesn't
  // light up like a Christmas tree. Their "energy" is shown by trails instead.
  const playerBulletGeo = new THREE.BoxGeometry(0.14, 0.14, 0.9);
  const playerBulletMat = new THREE.MeshBasicMaterial({ color: glow(COLORS.playerBullet, 1.15) });
  const enemyBulletGeo = new THREE.SphereGeometry(0.3, 10, 8);
  const enemyBulletMat = new THREE.MeshBasicMaterial({ color: glow(COLORS.enemyBullet, 1.1) });

  /**
   * A flat streak lying on the play plane: bright at the head (local z = 0), fading to
   * nothing and tapering at the tail (local z = -1). Additive blending makes black invisible,
   * so the vertex-color gradient is the fade.
   */
  function trailGeometry() {
    const g = new THREE.PlaneGeometry(1, 1);
    g.rotateX(-Math.PI / 2);
    g.translate(0, 0, -0.5);
    const pos = g.attributes.position;
    const colors: number[] = [];
    for (let i = 0; i < pos.count; i++) {
      const head = pos.getZ(i) > -0.5;
      if (!head) pos.setX(i, pos.getX(i) * 0.25);
      const c = head ? 1 : 0;
      colors.push(c, c, c);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g;
  }
  const trailMaterial = (hex: number, k: number) =>
    new THREE.MeshBasicMaterial({
      color: glow(hex, k),
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      transparent: true,
      depthWrite: false,
    });
  const trailGeo = trailGeometry();
  const playerTrailMat = trailMaterial(COLORS.playerBullet, 0.55);
  const enemyTrailMat = trailMaterial(COLORS.enemyBullet, 0.5);

  /** Orient a trail so its tail points opposite to the bullet's velocity. */
  function writeTrail(b: Bullet, obj: THREE.Object3D, width: number, length: number) {
    obj.position.set(b.x, -0.02, b.z);
    obj.rotation.set(0, Math.atan2(b.vx, b.vz), 0);
    obj.scale.set(width, 1, length);
  }
  const writePlayerTrail = (b: Bullet, obj: THREE.Object3D) => writeTrail(b, obj, 0.22, 3.2);
  const writeEnemyTrail = (b: Bullet, obj: THREE.Object3D) => writeTrail(b, obj, 0.5, 1.8);

  const particleGeo = new THREE.OctahedronGeometry(0.22, 0);
  const particleMat = new THREE.MeshBasicMaterial({
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });

  const enemiesOf = (kind: EnemyKind) => () => world.enemies.filter((e) => e.kind === kind);

  function writeEnemy(e: Enemy, obj: THREE.Object3D, color: THREE.Color) {
    obj.position.set(e.x, 0, e.z);
    switch (e.kind) {
      case 'drone':
        obj.rotation.set(0, e.t * 3, 0);
        obj.scale.set(1, 0.6, 1);
        break;
      case 'weaver':
        // Cone points at the player (+Z) and leans into its sideways motion.
        obj.rotation.set(Math.PI / 2, 0, Math.cos(e.t * 1.3 + e.phase) * 0.6);
        break;
      case 'heavy':
        obj.rotation.set(0, e.t * 0.5, 0);
        break;
    }
    if (e.dying > 0) {
      // Wreck: rattles in place, swells slightly and flickers between white-hot and dark.
      const k = 1 - e.dying / ENEMIES[e.kind].deathTime; // 0 → 1 over the death
      obj.position.x += (Math.random() - 0.5) * 0.35;
      obj.position.z += (Math.random() - 0.5) * 0.35;
      obj.rotation.x = (Math.random() - 0.5) * 0.25;
      obj.scale.multiplyScalar(1 + k * 0.15);
      if (Math.random() < 0.5) color.setRGB(2.5, 2.5, 2.5);
      else color.copy(look.enemies[e.kind]).multiplyScalar(0.35);
    } else if (e.flash > 0) {
      color.setRGB(2.2, 2.2, 2.2);
      obj.scale.multiplyScalar(1.12);
    } else {
      color.copy(look.enemies[e.kind]);
    }
  }

  const writePlayerBullet = (b: Bullet, obj: THREE.Object3D) => {
    obj.position.set(b.x, 0, b.z);
    obj.rotation.set(0, Math.atan2(b.vx, b.vz), 0);
  };

  let pulse = 0;
  useTask((dt) => (pulse += dt), { after: worldTask });
  const writeEnemyBullet = (b: Bullet, obj: THREE.Object3D) => {
    obj.position.set(b.x, 0, b.z);
    obj.scale.setScalar(1 + Math.sin(pulse * 20 + b.x) * 0.15);
  };

  // ---- power-ups: icon plates facing the camera

  const powerUpGeo = new THREE.PlaneGeometry(2.2, 2.2);
  const powerUpMats = (['weapon', 'shield', 'bomb', 'life'] satisfies PowerUpKind[]).map((kind) => ({
    kind,
    material: new THREE.MeshBasicMaterial({
      map: powerUpTexture(kind),
      color: new THREE.Color(1.25, 1.25, 1.25), // slight glow
      transparent: true,
      depthWrite: false,
      fog: false,
    }),
  }));
  const CAMERA_TILT = -Math.atan2(CAMERA_POS.y, CAMERA_POS.z - CAMERA_TARGET.z);
  function writePowerUp(u: PowerUp, obj: THREE.Object3D) {
    obj.position.set(u.x, 0.5, u.z);
    obj.rotation.set(CAMERA_TILT, 0, Math.sin(u.t * 3) * 0.15);
    obj.scale.setScalar(1 + Math.sin(u.t * 6) * 0.08);
  }

  // ---- explosion effects

  const ringGeo = new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
  function writeRing(r: Ring, obj: THREE.Object3D, color: THREE.Color) {
    const t = 1 - r.life / r.maxLife; // 0 → 1
    obj.position.set(r.x, 0.1, r.z);
    obj.scale.setScalar(ringRadius(r)); // same radius the shockwave damages with
    color.set(r.color).multiplyScalar((1 - t) * 1.6);
  }

  const debrisGeo = new THREE.DodecahedronGeometry(0.18, 0);
  const debrisMat = new THREE.MeshLambertMaterial({ flatShading: true });
  const HOT = new THREE.Color(3, 1.4, 0.4);
  const COLD = new THREE.Color(0.12, 0.1, 0.16);
  function writeDebris(d: Debris, obj: THREE.Object3D, color: THREE.Color) {
    obj.position.set(d.x, d.y, d.z);
    obj.rotation.set(d.rx, d.ry, 0);
    obj.scale.setScalar(d.size * Math.min(1, d.life / 0.5)); // shrink away at the end
    color.copy(HOT).lerp(COLD, Math.min(1, d.age / 0.9)); // glowing hot, cools down
  }

  /** Dark in the middle, no effect (white) at the rim; multiply blending darkens the ground. */
  function scorchGeometry() {
    const g = new THREE.CircleGeometry(1, 24).rotateX(-Math.PI / 2);
    const colors: number[] = [];
    for (let i = 0; i < g.attributes.position.count; i++) {
      const c = i === 0 ? 0.15 : 1; // vertex 0 is the center
      colors.push(c, c, c);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    return g;
  }
  const scorchGeo = scorchGeometry();
  const scorchMat = new THREE.MeshBasicMaterial({
    vertexColors: true,
    blending: THREE.MultiplyBlending,
    premultipliedAlpha: true,
    transparent: true,
    depthWrite: false,
    fog: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  function writeScorch(s: Scorch, obj: THREE.Object3D) {
    const age = s.maxLife - s.life;
    obj.position.set(s.x, WORLD.groundY + 0.02, s.z);
    obj.rotation.set(0, s.rot, 0);
    // Pops in quickly, slowly shrinks away during the last 1.5 s.
    obj.scale.setScalar(s.size * Math.min(1, 0.6 + age * 3) * Math.min(1, s.life / 1.5));
  }

  let blastLight = $state<THREE.PointLight>();
  useTask(
    () => {
      if (!blastLight) return;
      const b = world.blastLight;
      blastLight.position.set(b.x, 1.5, b.z);
      blastLight.intensity = b.power;
    },
    { after: worldTask },
  );

  function writeParticle(p: Particle, obj: THREE.Object3D, color: THREE.Color) {
    const k = p.life / p.maxLife;
    obj.position.set(p.x, p.y, p.z);
    obj.rotation.set(p.x, p.z, 0);
    obj.scale.setScalar(p.size * (0.3 + k));
    color.set(p.color).multiplyScalar(k * 2);
  }
</script>

<!-- Tilted perspective camera: this is what makes the top-down view "2.5D". -->
<T.PerspectiveCamera bind:ref={camera} makeDefault fov={48} near={1} far={120} />

<Atmosphere />

{#if settings.bloom}
  <Bloom />
{/if}

<Ground />
<PlayerShip />

{#each Object.entries(enemyLook) as [kind, look] (kind)}
  <Instances
    geometry={look.geometry}
    material={enemyMaterial}
    max={look.max}
    items={enemiesOf(kind as EnemyKind)}
    write={writeEnemy}
    colored
    castShadow
  />
{/each}

{#each powerUpMats as { kind, material } (kind)}
  <Instances
    geometry={powerUpGeo}
    {material}
    max={10}
    items={() => world.powerUps.filter((u) => u.kind === kind)}
    write={writePowerUp}
  />
{/each}

<T.PointLight bind:ref={blastLight} color="#ffb070" intensity={0} distance={22} decay={1.5} />

<Instances geometry={scorchGeo} material={scorchMat} max={80} items={() => world.scorches} write={writeScorch} />
<Instances
  geometry={debrisGeo}
  material={debrisMat}
  max={400}
  items={() => world.debris}
  write={writeDebris}
  colored
  castShadow
/>
<Instances geometry={ringGeo} material={ringMat} max={80} items={() => world.rings} write={writeRing} colored />

<Instances
  geometry={trailGeo}
  material={playerTrailMat}
  max={300}
  items={() => world.playerBullets}
  write={writePlayerTrail}
/>
<Instances
  geometry={trailGeo}
  material={enemyTrailMat}
  max={800}
  items={() => world.enemyBullets}
  write={writeEnemyTrail}
/>
<Instances
  geometry={playerBulletGeo}
  material={playerBulletMat}
  max={300}
  items={() => world.playerBullets}
  write={writePlayerBullet}
/>
<Instances
  geometry={enemyBulletGeo}
  material={enemyBulletMat}
  max={800}
  items={() => world.enemyBullets}
  write={writeEnemyBullet}
/>
<Instances
  geometry={particleGeo}
  material={particleMat}
  max={1500}
  items={() => world.particles}
  write={writeParticle}
  colored
/>
