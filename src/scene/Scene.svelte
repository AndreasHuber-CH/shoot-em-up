<script lang="ts">
  import { T, useTask, useThrelte } from '@threlte/core';
  import * as THREE from 'three';
  import { COLORS, ENEMIES, type EnemyKind } from '../game/config';
  import { ui } from '../game/ui.svelte';
  import type { Bullet, Enemy, Particle, World } from '../game/world';
  import { setGameContext } from './context';
  import Ground from './Ground.svelte';
  import Instances from './Instances.svelte';
  import PlayerShip from './PlayerShip.svelte';

  let { world }: { world: World } = $props();

  const { scene } = useThrelte();
  scene.background = new THREE.Color(COLORS.background);
  scene.fog = new THREE.Fog(COLORS.background, 32, 70);

  // Step the simulation once per frame. Capping dt avoids huge jumps after a tab switch.
  const { task: worldTask } = useTask('world', (dt) => {
    world.update(Math.min(dt, 1 / 30));
    ui.state = world.state;
    ui.score = world.score;
    ui.lives = world.lives;
    ui.level = world.level;
  });

  // svelte-ignore state_referenced_locally
  setGameContext({ world, worldTask });

  // ---- shared geometry & materials

  const enemyLook: Record<EnemyKind, { geometry: THREE.BufferGeometry; max: number }> = {
    drone: { geometry: new THREE.OctahedronGeometry(0.85, 0), max: 120 },
    weaver: { geometry: new THREE.ConeGeometry(0.9, 2, 4), max: 40 },
    heavy: { geometry: new THREE.CylinderGeometry(1.5, 1.9, 0.9, 6), max: 10 },
  };
  const enemyMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: 0x220a18,
    flatShading: true,
    metalness: 0.2,
    roughness: 0.5,
  });

  const playerBulletGeo = new THREE.BoxGeometry(0.16, 0.16, 1.1);
  const playerBulletMat = new THREE.MeshBasicMaterial({ color: COLORS.playerBullet });
  const enemyBulletGeo = new THREE.SphereGeometry(0.32, 10, 8);
  const enemyBulletMat = new THREE.MeshBasicMaterial({ color: COLORS.enemyBullet });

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
    if (e.flash > 0) {
      color.setRGB(4, 4, 4);
      obj.scale.multiplyScalar(1.12);
    } else {
      color.set(ENEMIES[e.kind].color);
    }
  }

  const writePlayerBullet = (b: Bullet, obj: THREE.Object3D) => obj.position.set(b.x, 0, b.z);

  let pulse = 0;
  useTask((dt) => (pulse += dt), { after: worldTask });
  const writeEnemyBullet = (b: Bullet, obj: THREE.Object3D) => {
    obj.position.set(b.x, 0, b.z);
    obj.scale.setScalar(1 + Math.sin(pulse * 20 + b.x) * 0.15);
  };

  function writeParticle(p: Particle, obj: THREE.Object3D, color: THREE.Color) {
    const k = p.life / p.maxLife;
    obj.position.set(p.x, p.y, p.z);
    obj.rotation.set(p.x, p.z, 0);
    obj.scale.setScalar(p.size * (0.3 + k));
    color.set(p.color).multiplyScalar(k * 1.5);
  }
</script>

<!-- Tilted perspective camera: this is what makes the top-down view "2.5D". -->
<T.PerspectiveCamera
  makeDefault
  position={[0, 27, 19]}
  fov={48}
  near={1}
  far={120}
  oncreate={(cam) => cam.lookAt(0, 0, -4)}
/>

<T.HemisphereLight args={['#8fb8ff', '#1a0f2e', 0.9]} />
<T.DirectionalLight
  position={[10, 30, 8]}
  intensity={2.2}
  castShadow
  oncreate={(light) => {
    const cam = light.shadow.camera;
    cam.left = -30;
    cam.right = 30;
    cam.top = 30;
    cam.bottom = -40;
    cam.far = 80;
    cam.updateProjectionMatrix();
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.bias = -0.0005;
  }}
/>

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
  max={400}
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
