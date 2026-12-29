import { vi } from 'vitest';
import type { Mode, PowerUpKind } from '../src/game/config';
import type { Boss, Enemy, PowerUp } from '../src/game/entities';
import type { Input } from '../src/game/input';
import { World } from '../src/game/world';

export const DT = 1 / 60;

/** Makes Math.random repeatable (mulberry32). */
export function seedRandom(a: number) {
  vi.spyOn(Math, 'random').mockImplementation(() => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  });
}

/** Stands in for the browser's storage. */
export function fakeStorage(content: Record<string, unknown> = {}) {
  const data = new Map(Object.entries(content).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  });
  return data;
}

/** Stands in for keyboard and touch. */
export class FakeInput {
  moveX = 0;
  moveZ = 0;
  fire = false;
  dragDelta = { x: 0, z: 0 };
  private pressed = new Set<string>();
  press(code: string) {
    this.pressed.add(code);
  }
  wasPressed(...codes: string[]) {
    return codes.some((c) => this.pressed.has(c));
  }
  consume(code: string) {
    this.pressed.delete(code);
  }
  endFrame() {
    this.pressed.clear();
  }
}

/** Private parts of the World that the tests set up or trigger directly. */
interface Inner {
  doubleCd: number;
  dropCd: number;
  weaponDropAge: number;
  hitPlayer(): void;
  handleCollisions(): void;
  damageEnemy(e: Enemy, amount: number): void;
  damageBoss(b: Boss, amount: number): void;
  collect(u: PowerUp): void;
}
export const inner = (world: World) => world as unknown as Inner;

export const newWorld = (input = new FakeInput()) => ({ input, world: new World(input as unknown as Input) });

export function startRound(mode: Mode = 'medium') {
  const round = newWorld();
  round.world.nextMode = mode;
  round.world.start();
  return round;
}

/** Let time pass without waves, so only what the test put there is on the screen. */
export function passTime(world: World, seconds: number, { dt = DT, each = () => {} } = {}) {
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    world.script.waveCd = 99;
    world.script.t = 0;
    each();
    world.update(dt);
  }
}

export const collect = (world: World, kind: PowerUpKind) => inner(world).collect({ kind, x: 0, z: 0, t: 0, dead: false });

/** Destroys a new drone at this position. */
export const killAt = (world: World, x: number, z: number) => inner(world).damageEnemy(world.spawnEnemy('drone', x, z), 99);

/** Moves the ship below the next target. It doesn't dodge. */
export function steer(world: World, input: FakeInput) {
  const p = world.player;
  let target: { x: number; z: number } | null = world.boss;
  if (!target) {
    for (const e of world.enemies) {
      if (!e.dead && e.dying <= 0 && e.z < p.z && e.z > -30 && (!target || e.z > target.z)) target = e;
    }
  }
  const dx = (target?.x ?? 0) - p.x;
  input.moveX = Math.abs(dx) < 0.3 ? 0 : Math.sign(dx);
}
