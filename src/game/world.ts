import {
  COLORS,
  ENEMIES,
  ENEMY_BULLET,
  FIELD,
  PLAYER,
  WORLD,
  type EnemyKind,
} from './config';
import type { Input } from './input';

export type GameState = 'menu' | 'playing' | 'paused' | 'gameover';

export interface Player {
  x: number;
  z: number;
  vx: number;
  bank: number;
  fireCd: number;
  invuln: number;
  /** > 0 for a few frames after each shot; drives the muzzle flash. */
  muzzle: number;
}

export interface Enemy {
  kind: EnemyKind;
  x: number;
  z: number;
  baseX: number;
  phase: number;
  t: number;
  hp: number;
  fireCd: number;
  flash: number;
  /** Seconds left of a staged death; > 0 means "exploding", no longer a threat or target. */
  dying: number;
  /** Countdown to the next small blast while dying. */
  popCd: number;
  dead: boolean;
}

export interface Bullet {
  x: number;
  z: number;
  vx: number;
  vz: number;
  dead: boolean;
}

export interface Particle {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  size: number;
  color: number;
  dead: boolean;
}

/** Tab skips to the next level. Only in `npm run dev`, not in production builds. */
export const SKIP_LEVEL_ENABLED = import.meta.env.DEV;

const rand =(min: number, max: number) => min + Math.random() * (max - min);

/** Remove entries flagged `dead` in place (no new array each frame). */
function compact<T extends { dead: boolean }>(arr: T[]) {
  let j = 0;
  for (let i = 0; i < arr.length; i++) if (!arr[i].dead) arr[j++] = arr[i];
  arr.length = j;
}

/**
 * The whole game simulation. It knows nothing about rendering:
 * the Threlte scene reads these arrays every frame and draws them.
 */
export class World {
  state: GameState = 'menu';
  score = 0;
  lives: number = PLAYER.lives;
  elapsed = 0;
  scroll = 0;
  /** Screen shake amount, 0..1. The camera shakes by trauma², so small hits stay subtle. */
  trauma = 0;

  player: Player = this.freshPlayer();
  enemies: Enemy[] = [];
  playerBullets: Bullet[] = [];
  enemyBullets: Bullet[] = [];
  particles: Particle[] = [];

  private spawnTimer = 0;

  constructor(private input: Input) {}

  get level() {
    return 1 + Math.floor(this.elapsed / WORLD.secondsPerLevel);
  }

  /** Grows slowly over time; drives spawn rate and enemy aggression. */
  get difficulty() {
    return 1 + this.elapsed / 60;
  }

  start() {
    this.state = 'playing';
    this.score = 0;
    this.lives = PLAYER.lives;
    this.elapsed = 0;
    this.spawnTimer = 1;
    this.trauma = 0;
    this.player = this.freshPlayer();
    this.player.invuln = 1;
    this.enemies.length = 0;
    this.playerBullets.length = 0;
    this.enemyBullets.length = 0;
  }

  /**
   * Debug helper: jump to the start of the next level. Level, difficulty and
   * which enemy types appear are all derived from `elapsed`, so this is enough.
   */
  skipLevel() {
    this.elapsed = this.level * WORLD.secondsPerLevel;
    this.spawnTimer = Math.min(this.spawnTimer, 0.5);
  }

  addTrauma(amount: number) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(dt: number) {
    const input = this.input;

    if (this.state === 'menu' || this.state === 'gameover') {
      if (input.wasPressed('Space', 'Enter')) this.start();
    } else if (input.wasPressed('KeyP', 'Escape')) {
      this.state = this.state === 'paused' ? 'playing' : 'paused';
    }

    if (this.state === 'paused') {
      input.endFrame();
      return;
    }

    this.trauma = Math.max(0, this.trauma - dt * 1.4);

    this.scroll += WORLD.scrollSpeed * dt;

    if (this.state === 'playing') {
      if (SKIP_LEVEL_ENABLED && input.wasPressed('Tab')) this.skipLevel();
      this.elapsed += dt;
      this.updatePlayer(dt);
      this.updateSpawner(dt);
    }

    this.updateEnemies(dt);
    this.updateBullets(dt);
    if (this.state === 'playing') this.handleCollisions();
    this.updateParticles(dt);

    compact(this.enemies);
    compact(this.playerBullets);
    compact(this.enemyBullets);
    compact(this.particles);

    input.endFrame();
  }

  // ---------------------------------------------------------------- player

  private freshPlayer(): Player {
    return { x: 0, z: 5, vx: 0, bank: 0, fireCd: 0, invuln: 0, muzzle: 0 };
  }

  private updatePlayer(dt: number) {
    const p = this.player;
    let mx = this.input.moveX;
    let mz = this.input.moveZ;
    const len = Math.hypot(mx, mz);
    if (len > 1) {
      mx /= len;
      mz /= len;
    }

    p.vx = mx * PLAYER.speed;
    p.x = Math.max(-FIELD.halfWidth, Math.min(FIELD.halfWidth, p.x + p.vx * dt));
    p.z = Math.max(FIELD.playerMinZ, Math.min(FIELD.playerMaxZ, p.z + mz * PLAYER.speed * dt));

    // Smoothly roll the ship into turns.
    const targetBank = -mx * 0.6;
    p.bank += (targetBank - p.bank) * Math.min(1, dt * 10);

    p.invuln = Math.max(0, p.invuln - dt);
    p.muzzle = Math.max(0, p.muzzle - dt);
    p.fireCd -= dt;
    if (this.input.fire && p.fireCd <= 0) {
      p.fireCd = PLAYER.fireInterval;
      p.muzzle = 0.05;
      for (const side of [-1, 1]) {
        this.playerBullets.push({
          x: p.x + side * PLAYER.gunOffsetX,
          z: p.z - 0.8,
          vx: 0,
          vz: -PLAYER.bulletSpeed,
          dead: false,
        });
      }
    }
  }

  private hitPlayer() {
    const p = this.player;
    if (p.invuln > 0) return;
    this.lives--;
    this.explode(p.x, p.z, COLORS.player, 40, 12);
    this.addTrauma(0.6);
    if (this.lives <= 0) {
      this.addTrauma(1);
      this.state = 'gameover';
      this.explode(p.x, p.z, 0xffffff, 60, 18);
      this.enemyBullets.length = 0;
    } else {
      p.invuln = PLAYER.invulnTime;
    }
  }

  // --------------------------------------------------------------- enemies

  private spawnEnemy(kind: EnemyKind, x: number, z: number, phase = 0) {
    this.enemies.push({
      kind,
      x,
      z,
      baseX: x,
      phase,
      t: 0,
      hp: ENEMIES[kind].hp,
      fireCd: rand(0.8, 2),
      flash: 0,
      dying: 0,
      popCd: 0,
      dead: false,
    });
  }

  private updateSpawner(dt: number) {
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;

    const d = this.difficulty;
    this.spawnTimer = Math.max(0.8, 2.8 - d * 0.45) * rand(0.8, 1.2);

    const patterns: { weight: number; spawn: () => void }[] = [
      { weight: 3, spawn: () => this.patternDroneColumn() },
      { weight: 2, spawn: () => this.patternDroneRow() },
    ];
    if (this.elapsed > 8) patterns.push({ weight: 2 * d, spawn: () => this.patternWeavers() });
    if (this.elapsed > 35) patterns.push({ weight: 0.7 * d, spawn: () => this.patternHeavy() });

    const total = patterns.reduce((s, p) => s + p.weight, 0);
    let r = Math.random() * total;
    for (const p of patterns) {
      r -= p.weight;
      if (r <= 0) {
        p.spawn();
        break;
      }
    }
  }

  private patternDroneColumn() {
    const x = rand(-FIELD.halfWidth + 2, FIELD.halfWidth - 2);
    const count = 5;
    for (let i = 0; i < count; i++) this.spawnEnemy('drone', x, FIELD.spawnZ - i * 2.4, i * 0.6);
  }

  private patternDroneRow() {
    const count = 6;
    const span = FIELD.halfWidth * 1.6;
    for (let i = 0; i < count; i++) {
      const x = -span / 2 + (span * i) / (count - 1);
      this.spawnEnemy('drone', x, FIELD.spawnZ - Math.abs(i - (count - 1) / 2) * 1.5);
    }
  }

  private patternWeavers() {
    const count = Math.random() < 0.5 ? 2 : 3;
    for (let i = 0; i < count; i++) {
      const x = (i - (count - 1) / 2) * 5;
      this.spawnEnemy('weaver', x, FIELD.spawnZ - i * 1.5, i * Math.PI);
    }
  }

  private patternHeavy() {
    this.spawnEnemy('heavy', rand(-6, 6), FIELD.spawnZ - 2);
  }

  private updateEnemies(dt: number) {
    const canFire = this.state === 'playing';
    const aggression = Math.sqrt(this.difficulty);

    for (const e of this.enemies) {
      const stats = ENEMIES[e.kind];
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt);

      if (e.dying > 0) {
        this.updateDying(e, dt);
        continue;
      }

      e.z += stats.speed * dt;

      switch (e.kind) {
        case 'drone':
          e.x = e.baseX + Math.sin(e.t * 2.2 + e.phase) * 1.4;
          break;
        case 'weaver':
          e.x = e.baseX + Math.sin(e.t * 1.3 + e.phase) * 5;
          break;
        case 'heavy':
          e.x = e.baseX + Math.sin(e.t * 0.4) * 3;
          break;
      }

      // Only shoot while on screen and in front of the player.
      const onScreen = e.z > -24 && e.z < this.player.z - 2;
      if (canFire && onScreen && e.kind !== 'drone') {
        e.fireCd -= dt * aggression;
        if (e.fireCd <= 0) {
          if (e.kind === 'weaver') {
            e.fireCd = rand(1.6, 2.6);
            this.fireAimed(e.x, e.z);
          } else {
            e.fireCd = rand(1.4, 2);
            this.fireSpread(e.x, e.z, 5, 0.22);
          }
        }
      }

      if (e.z > FIELD.despawnZ) e.dead = true;
    }
  }

  /**
   * Staged death for big enemies: the wreck stops, flickers and shakes (see Scene.svelte)
   * while small blasts pop across its body, then it goes up in one big explosion.
   */
  private updateDying(e: Enemy, dt: number) {
    const stats = ENEMIES[e.kind];
    e.dying -= dt;
    e.z += WORLD.scrollSpeed * 0.25 * dt; // drift slowly with the ground, as if losing power

    e.popCd -= dt;
    if (e.popCd <= 0) {
      e.popCd = rand(0.05, 0.09);
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * stats.radius;
      const color = Math.random() < 0.5 ? 0xffffff : stats.color;
      this.explode(e.x + Math.cos(a) * r, e.z + Math.sin(a) * r, color, 8, 6);
      this.addTrauma(0.07);
    }

    if (e.dying <= 0) {
      e.dead = true;
      this.explode(e.x, e.z, stats.color, 80, 15);
      this.explode(e.x, e.z, 0xffffff, 30, 8);
      this.addTrauma(0.45);
    }
  }

  private fireAimed(x: number, z: number) {
    const dx = this.player.x - x;
    const dz = this.player.z - z;
    const len = Math.hypot(dx, dz) || 1;
    this.muzzleFlash(x, z, 1.4);
    this.enemyBullets.push({
      x,
      z,
      vx: (dx / len) * ENEMY_BULLET.speed,
      vz: (dz / len) * ENEMY_BULLET.speed,
      dead: false,
    });
  }

  private fireSpread(x: number, z: number, count: number, step: number) {
    this.muzzleFlash(x, z + 1.5, 2.4);
    for (let i = 0; i < count; i++) {
      const a = (i - (count - 1) / 2) * step;
      this.enemyBullets.push({
        x,
        z: z + 1.5,
        vx: Math.sin(a) * ENEMY_BULLET.speed * 0.8,
        vz: Math.cos(a) * ENEMY_BULLET.speed * 0.8,
        dead: false,
      });
    }
  }

  private damageEnemy(e: Enemy, amount: number) {
    e.hp -= amount;
    e.flash = 0.07;
    if (e.hp <= 0 && !e.dead && e.dying <= 0) {
      const stats = ENEMIES[e.kind];
      this.score += stats.score;
      if (stats.deathTime > 0) {
        e.dying = stats.deathTime;
        e.popCd = 0;
      } else {
        e.dead = true;
        this.explode(e.x, e.z, stats.color, 22, 9);
      }
    }
  }

  // --------------------------------------------------------------- bullets

  private updateBullets(dt: number) {
    for (const b of this.playerBullets) {
      b.z += b.vz * dt;
      if (b.z < FIELD.bulletMinZ) b.dead = true;
    }
    const limitX = FIELD.halfWidth + 6;
    for (const b of this.enemyBullets) {
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      if (b.z > FIELD.despawnZ || b.z < FIELD.bulletMinZ || Math.abs(b.x) > limitX) b.dead = true;
    }
  }

  private handleCollisions() {
    const p = this.player;

    for (const b of this.playerBullets) {
      if (b.dead) continue;
      for (const e of this.enemies) {
        if (e.dead || e.dying > 0) continue;
        const r = ENEMIES[e.kind].radius;
        if (Math.abs(b.x - e.x) < r && Math.abs(b.z - e.z) < r + 0.4) {
          b.dead = true;
          this.damageEnemy(e, 1);
          this.sparks(b.x, b.z, ENEMIES[e.kind].color);
          break;
        }
      }
    }

    for (const b of this.enemyBullets) {
      if (b.dead) continue;
      const r = PLAYER.radius * 0.6 + ENEMY_BULLET.radius; // forgiving hitbox
      if ((b.x - p.x) ** 2 + (b.z - p.z) ** 2 < r * r) {
        b.dead = true;
        this.hitPlayer();
        if (this.state !== 'playing') return;
      }
    }

    for (const e of this.enemies) {
      if (e.dead || e.dying > 0) continue;
      const r = PLAYER.radius + ENEMIES[e.kind].radius * 0.8;
      if ((e.x - p.x) ** 2 + (e.z - p.z) ** 2 < r * r && p.invuln <= 0) {
        this.damageEnemy(e, e.kind === 'heavy' ? 4 : 99);
        this.hitPlayer();
        if (this.state !== 'playing') return;
      }
    }
  }

  // ------------------------------------------------------------- particles

  private explode(x: number, z: number, color: number, count: number, speed: number) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(0.3, 1) * speed;
      const life = rand(0.4, 0.9);
      this.particles.push({
        x,
        y: 0,
        z,
        vx: Math.cos(a) * s,
        vy: rand(-2, 6),
        vz: Math.sin(a) * s,
        life,
        maxLife: life,
        size: rand(0.6, 1.4),
        color: Math.random() < 0.3 ? 0xffffff : color,
        dead: false,
      });
    }
  }

  private sparks(x: number, z: number, color: number) {
    for (let i = 0; i < 3; i++) {
      const life = rand(0.1, 0.25);
      this.particles.push({
        x,
        y: 0,
        z,
        vx: rand(-6, 6),
        vy: rand(0, 4),
        vz: rand(-2, 6),
        life,
        maxLife: life,
        size: 0.5,
        color,
        dead: false,
      });
    }
  }

  /** A brief bright blob where an enemy shot comes out. */
  private muzzleFlash(x: number, z: number, size: number) {
    this.particles.push({
      x,
      y: 0.2,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0.09,
      maxLife: 0.09,
      size,
      color: COLORS.enemyBullet,
      dead: false,
    });
  }

  private updateParticles(dt: number) {
    const drag = Math.exp(-3 * dt);
    for (const q of this.particles) {
      q.life -= dt;
      if (q.life <= 0) {
        q.dead = true;
        continue;
      }
      q.vx *= drag;
      q.vy *= drag;
      q.vz *= drag;
      q.x += q.vx * dt;
      q.y += q.vy * dt;
      q.z += (q.vz + WORLD.scrollSpeed * 0.5) * dt;
    }
  }
}
