/** Everything flies in from outside of the picture: nothing pops up, is hit or shoots out of sight. */
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import * as THREE from 'three';
import { placeOf } from '../src/game/breakup';
import { spawnGuard } from '../src/game/bosses';
import { FIELD } from '../src/game/config';
import type { Boss, BossRank, Enemy } from '../src/game/entities';
import { LOOKS, WORLDS } from '../src/game/worlds';
import type { World } from '../src/game/world';
import { aimCamera, CAMERA, followOf } from '../src/scene/camera';
import { SHAPES } from '../src/scene/enemy-shapes';
import { passTime, seedRandom, startRound } from './helpers';

beforeEach(() => seedRandom(5));
afterEach(() => vi.restoreAllMocks());

/** Ship positions, at the edges of its area, and the camera for each. */
const SHIPS = [-FIELD.halfWidth, 0, FIELD.halfWidth].flatMap((x) => [FIELD.playerMinZ, FIELD.playerMaxZ].map((z) => ({ x, z })));
const CAMERAS = SHIPS.map((ship) => {
  const camera = new THREE.PerspectiveCamera(CAMERA.fov, 3 / 4, CAMERA.near, CAMERA.far); // 3:4 like the stage in App.svelte
  aimCamera(camera, followOf(new THREE.Vector3(), ship), new THREE.Vector3());
  camera.updateMatrixWorld();
  return camera;
});

function cornersOf(e: Enemy) {
  const obj = new THREE.Object3D();
  obj.position.set(e.x, 0, e.z);
  SHAPES[e.kind].pose(e, obj);
  obj.updateMatrix();
  const { position } = SHAPES[e.kind].geometry.attributes;
  return Array.from({ length: position.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(position, i).applyMatrix4(obj.matrix));
}

/** Of the boxes around all its parts. */
function cornersOfBoss(b: Boss) {
  const obj = new THREE.Object3D();
  return LOOKS[b.world].bosses[b.rank].parts.flatMap((part) =>
    [false, true].flatMap((mirrored) => {
      const { x, z } = placeOf(part, mirrored, b);
      obj.position.set(b.x + x, part.at[1], b.z + z);
      obj.rotation.set(...(part.turn ?? [0, 0, 0]));
      obj.scale.set(...part.size);
      if (part.shape === 'torus') obj.scale.z *= 0.1; // a thin ring
      obj.updateMatrix();
      return [-0.5, 0.5].flatMap((x) =>
        [-0.5, 0.5].flatMap((y) => [-0.5, 0.5].map((z) => new THREE.Vector3(x, y, z).applyMatrix4(obj.matrix))),
      );
    }),
  );
}

/** Whether any part of it can be seen. */
function visible(corners: THREE.Vector3[], camera: THREE.Camera) {
  const p = corners.map((c) => c.clone().project(camera));
  return p.some((c) => c.y < 1) && p.some((c) => c.x < 1) && p.some((c) => c.x > -1);
}
const neverVisible = (corners: THREE.Vector3[]) => !CAMERAS.some((c) => visible(corners, c));

const where = (e: { kind?: string; x: number; z: number }) => `${e.kind ?? 'boss'} at ${e.x.toFixed(1)}, ${e.z.toFixed(1)}`;

const WAVES = WORLDS.flatMap(({ level }, i) =>
  [...Object.values(level.waves).flat().map((w) => w.wave), level.signature].map((wave, n) => ({ name: `world ${i + 1}, wave ${n + 1}`, wave })),
);

/** Lets a round go on with the ship staying at one place, after adding something to it. */
function play(ship: { x: number; z: number }, add: (world: World) => void, seconds: number, each: (world: World) => void) {
  const { world } = startRound('brutal');
  add(world);
  passTime(world, seconds, {
    each: () => {
      Object.assign(world.player, ship, { invuln: 9 });
      each(world);
    },
  });
}

describe.each(WAVES)('$name', ({ wave }) => {
  test('starts outside of the picture', () => {
    const { world } = startRound('brutal');
    wave(world);
    expect(world.enemies.length).toBeGreaterThan(0);
    for (const e of world.enemies) expect(neverVisible(cornersOf(e)), where(e)).toBe(true);
  });

  test('is neither hit nor shoots before it can be seen', () => {
    SHIPS.forEach((ship, i) => {
      const before = new Map<Enemy, { hp: number; volley: number }>();
      let hits = 0;
      play(ship, wave, 5, (world) => {
        for (const [e, last] of before) {
          if (e.hp === last.hp && e.gun.volley === last.volley) continue;
          hits++;
          // With the ship at the side, the camera turns, and one corner shows a little less.
          const corners = cornersOf(e).map((c) => c.setZ(c.z + 1));
          expect(visible(corners, CAMERAS[i]), where(e)).toBe(true);
        }
        before.clear();
        for (const e of world.enemies) if (e.dying <= 0 && e.kind !== 'spore') before.set(e, { hp: e.hp, volley: e.gun.volley });
        // As many shots as fit, just below the top edge.
        world.playerBullets.length = 0;
        for (let x = -12; x <= 12; x += 0.5) world.playerBullets.push({ x, z: FIELD.bulletMinZ + 1, vx: 0, vz: -46, dead: false });
      });
      expect(hits).toBeGreaterThan(0);
    });
  });
});

const BOSSES = WORLDS.flatMap((_, world) => (['mid', 'end'] as BossRank[]).map((rank) => ({ world, rank })));

test.each(BOSSES)('the $rank boss of world $world flies in', ({ world: index, rank }) => {
  const { world } = startRound();
  world.level = index + 1;
  world.spawnBoss(rank);
  const boss = world.boss!;
  expect(boss.world).toBe(index);
  expect(neverVisible(cornersOfBoss(boss)), where(boss)).toBe(true);
});

test('replaced guards come in from outside of the picture', () => {
  const { world } = startRound('brutal');
  world.spawnBoss('mid');
  const boss = world.boss!;
  boss.t = 5;
  for (const side of [-1, 1] as const) spawnGuard(world, boss, side);
  for (const e of world.enemies) expect(neverVisible(cornersOf(e)), where(e)).toBe(true);
});
