import {
  COLORS,
  ENEMIES,
  ENEMY_BULLET,
  FIELD,
  HEAVY_FIRE,
  PLAYER,
  POWERUP,
  POWERUP_COLORS,
  POWERUP_WEIGHTS,
  SCALING,
  WAVES,
  WEAPON_DROP_AFTER,
  WEAPON_LEVELS,
  WEAVER_AGGRESSION,
  WORLD,
  type EnemyKind,
  type PowerUpKind,
} from './config';
import type { SoundType } from '../audio/sfx';
import type { Input } from './input';
import { THEMES, themeIndexForLevel } from './themes';

export type GameState = 'menu' | 'playing' | 'paused' | 'gameover';

export interface Player {
  x: number;
  z: number;
  vx: number;
  bank: number;
  /** Engine throttle: 1 when pushing forward, -1 when pulling back, smoothed. */
  thrust: number;
  fireCd: number;
  invuln: number;
  /** > 0 for a few frames after each shot; drives the muzzle flash. */
  muzzle: number;
  /** Finger movement the ship still has to follow (world units); see updatePlayer. */
  dragX: number;
  dragZ: number;
  /** Index into WEAPON_LEVELS. */
  weapon: number;
  /** Volleys fired so far; times the side shots. */
  volley: number;
  /** Absorbs the next hit. */
  shield: boolean;
}

/** World units the ship moves per play-area width of finger movement (≈ 1:1 on screen). */
const DRAG_SCALE = 24;
/** Fastest the ship follows a finger, as a multiple of keyboard speed. */
const DRAG_MAX_SPEED = 2.5;
/**
 * Seconds before the menu and the game over screen react, so a press that was still meant for
 * the screen before doesn't skip them.
 */
const MENU_DELAY = { menu: 0.5, gameover: 1.5 };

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

/** A pickup drifting down the screen. */
export interface PowerUp {
  kind: PowerUpKind;
  x: number;
  z: number;
  t: number;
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

/** Expanding shockwave ring on the play plane. */
export interface Ring {
  x: number;
  z: number;
  life: number;
  maxLife: number;
  radius: number;
  color: number;
  /** Damage dealt to enemies as the wavefront passes them (0 = harmless, just visual). */
  damage: number;
  /** Whether enemies destroyed by this wave count for the score. */
  scored: boolean;
  /** Enemies this wave has already hit, so each is damaged only once. */
  hits: Enemy[];
  dead: boolean;
}

/** Current radius of an expanding ring: fast at first, slowing toward the end. */
export function ringRadius(r: Ring) {
  const t = 1 - r.life / r.maxLife;
  return 0.3 + r.radius * (1 - (1 - t) ** 3);
}

/** A chunk of wreckage that falls to the ground, bounces and scrolls away. */
export interface Debris {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rx: number;
  ry: number;
  spin: number;
  size: number;
  /** Seconds since spawn; drives the hot → cold color. */
  age: number;
  life: number;
  landed: boolean;
  dead: boolean;
}

/** A burn mark on the ground that scrolls away with it. */
export interface Scorch {
  x: number;
  z: number;
  size: number;
  rot: number;
  life: number;
  maxLife: number;
  dead: boolean;
}

/** Kills drones and weavers outright, takes a big chunk out of another heavy. Scales with enemy health. */
const HEAVY_BLAST_DAMAGE = 6;

const rand = (min: number, max: number) => min + Math.random() * (max - min);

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
  /** Settings menu shown on top of the pause screen. Its own keys are handled by the HUD. */
  settingsOpen = false;
  /** A dialog of the HUD is open on the menu, so keys must not start a game. */
  dialogOpen = false;
  /** Seconds since `state` last changed. */
  private stateAge = 0;
  private lastState: GameState = 'menu';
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
  powerUps: PowerUp[] = [];
  /** The latest pickup and how many there were this game, for the HUD message. */
  lastPickup: PowerUpKind = 'weapon';
  pickupCount = 0;
  /** Lives lost this game, for the HUD message. */
  livesLost = 0;
  particles: Particle[] = [];
  rings: Ring[] = [];
  debris: Debris[] = [];
  scorches: Scorch[] = [];
  /** One shared point light that flashes at the latest big explosion. */
  blastLight = { x: 0, z: 0, power: 0 };

  /**
   * Sounds triggered during the last update(), with the X position they happened at.
   * The world doesn't play audio itself; the scene drains this list after each step.
   */
  sounds: { type: SoundType; x: number }[] = [];

  private spawnTimer = 0;
  /** Seconds until another power-up may drop. */
  private dropCd = 0;
  /** Seconds since the last weapon upgrade dropped. Stands still while the weapon is at its maximum. */
  private weaponDropAge = 0;
  /** Seconds until any heavy may fire again. */
  private heavyFireCd = 0;
  /** Fractional particles carried over between frames for the engine trail. */
  private trailAcc = 0;

  constructor(private input: Input) {}

  get level() {
    return 1 + Math.floor(this.elapsed / WORLD.secondsPerLevel);
  }

  /** Whether the menu or game over screen reacts yet; see MENU_DELAY. */
  get menuReady() {
    return (this.state === 'menu' || this.state === 'gameover') && this.stateAge > MENU_DELAY[this.state];
  }

  /** Which themed world we're in (one per level, cycling). The menu shows the first world. */
  get themeIndex() {
    return this.state === 'menu' ? 0 : themeIndexForLevel(this.level);
  }

  /** Enemy color in the current world, used for explosions and sparks. */
  private enemyColor(kind: EnemyKind) {
    return THEMES[this.themeIndex].enemies[kind];
  }

  /** Grows slowly over time; drives spawn rate and enemy aggression. */
  get difficulty() {
    return 1 + this.elapsed / 60;
  }

  /** Enemy health at the current level, relative to level 1. */
  private get hpScale() {
    return 1 + (this.level - 1) * SCALING.hpPerLevel;
  }

  private get enemyBulletSpeed() {
    const scale = 1 + (this.level - 1) * SCALING.bulletSpeedPerLevel;
    return ENEMY_BULLET.speed * Math.min(SCALING.bulletSpeedMax, scale);
  }

  start() {
    this.state = 'playing';
    this.score = 0;
    this.lives = PLAYER.lives;
    this.elapsed = 0;
    this.spawnTimer = 1;
    this.heavyFireCd = 0;
    this.trauma = 0;
    this.player = this.freshPlayer();
    this.player.invuln = 1;
    this.enemies.length = 0;
    this.playerBullets.length = 0;
    this.enemyBullets.length = 0;
    this.powerUps.length = 0;
    this.pickupCount = 0;
    this.livesLost = 0;
    this.dropCd = POWERUP.cooldown;
    this.weaponDropAge = 0;
    this.sound('start');
  }

  /** Give up a paused round. The score so far counts. */
  endRound() {
    if (this.state !== 'paused') return;
    this.state = 'gameover';
    this.enemyBullets.length = 0;
  }

  private sound(type: SoundType, x = 0) {
    this.sounds.push({ type, x });
  }

  /**
   * Debug helper: jump to the start of the next level. Level, difficulty and
   * which enemy types appear are all derived from `elapsed`, so this is enough.
   * Also drops a weapon upgrade just ahead of the ship, to keep up with the difficulty.
   */
  skipLevel() {
    this.elapsed = this.level * WORLD.secondsPerLevel;
    this.spawnTimer = Math.min(this.spawnTimer, 0.5);
    if (this.isUseful('weapon')) {
      const { x, z } = this.player;
      this.weaponDropAge = 0;
      this.powerUps.push({ kind: 'weapon', x, z: z - 6, t: 0, dead: false });
    }
  }

  addTrauma(amount: number) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  update(dt: number) {
    const input = this.input;
    this.sounds.length = 0;
    if (this.state !== this.lastState) {
      this.lastState = this.state;
      this.stateAge = 0;
    }
    this.stateAge += dt;

    if (this.state === 'menu') {
      if (this.menuReady && !this.dialogOpen && input.wasPressed('Space', 'Enter')) this.start();
    } else if (this.state === 'gameover') {
      // Back to the menu, never straight into a new round: the next player may take over there.
      // Not with Space, which may still be held or hammered for shooting.
      if (this.menuReady && input.wasPressed('Enter')) this.state = 'menu';
    } else if (input.wasPressed('KeyP') || (!this.settingsOpen && input.wasPressed('Escape'))) {
      this.state = this.state === 'paused' ? 'playing' : 'paused';
      this.settingsOpen = false;
      this.sound('pause');
    } else if (this.state === 'paused' && !this.settingsOpen && input.wasPressed('Enter')) {
      this.settingsOpen = true;
    }

    if (this.state === 'paused') {
      input.endFrame();
      return;
    }

    this.trauma = Math.max(0, this.trauma - dt * 1.4);

    this.scroll += WORLD.scrollSpeed * dt;

    if (this.state === 'playing') {
      const levelBefore = this.level;
      if (SKIP_LEVEL_ENABLED && input.wasPressed('Tab')) this.skipLevel();
      this.elapsed += dt;
      if (this.level > levelBefore) this.sound('levelUp');
      this.updatePlayer(dt);
      this.updateSpawner(dt);
    }

    this.updateEnemies(dt);
    this.updateBullets(dt);
    this.updatePowerUps(dt);
    if (this.state === 'playing') this.handleCollisions();
    this.updateParticles(dt);
    this.updateEffects(dt);

    compact(this.enemies);
    compact(this.playerBullets);
    compact(this.enemyBullets);
    compact(this.powerUps);
    compact(this.particles);
    compact(this.rings);
    compact(this.debris);
    compact(this.scorches);

    input.endFrame();
  }

  // ---------------------------------------------------------------- player

  private freshPlayer(): Player {
    return {
      x: 0,
      z: 5,
      vx: 0,
      bank: 0,
      thrust: 0,
      fireCd: 0,
      invuln: 0,
      muzzle: 0,
      dragX: 0,
      dragZ: 0,
      weapon: 0,
      volley: 0,
      shield: false,
    };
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

    let dx = mx * PLAYER.speed * dt;
    let dz = mz * PLAYER.speed * dt;

    // Touch: follow the finger's movement. Capped per frame so a fast swipe glides
    // instead of teleporting; the rest is caught up over the next frames.
    const drag = this.input.dragDelta;
    p.dragX += drag.x * DRAG_SCALE;
    p.dragZ += drag.z * DRAG_SCALE;
    const maxStep = PLAYER.speed * DRAG_MAX_SPEED * dt;
    const tx = Math.max(-maxStep, Math.min(maxStep, p.dragX));
    const tz = Math.max(-maxStep, Math.min(maxStep, p.dragZ));
    p.dragX -= tx;
    p.dragZ -= tz;
    dx += tx;
    dz += tz;

    const x = Math.max(-FIELD.halfWidth, Math.min(FIELD.halfWidth, p.x + dx));
    const z = Math.max(FIELD.playerMinZ, Math.min(FIELD.playerMaxZ, p.z + dz));
    // Finger movement past the edge is dropped, so moving back responds immediately.
    if (x !== p.x + dx) p.dragX = 0;
    if (z !== p.z + dz) p.dragZ = 0;
    p.vx = (x - p.x) / dt;
    mx = Math.max(-1, Math.min(1, p.vx / PLAYER.speed));
    mz = Math.max(-1, Math.min(1, (z - p.z) / dt / PLAYER.speed));
    p.x = x;
    p.z = z;

    // Smoothly roll the ship into turns.
    const targetBank = -mx * 0.6;
    p.bank += (targetBank - p.bank) * Math.min(1, dt * 10);
    // Forward/back is shown through the engine flame, not by pitching the ship:
    // from this camera angle a pitched nose reads as climbing/diving.
    p.thrust += (-mz - p.thrust) * Math.min(1, dt * 8);
    this.emitEngineTrail(p, dt);

    p.invuln = Math.max(0, p.invuln - dt);
    p.muzzle = Math.max(0, p.muzzle - dt);
    p.fireCd -= dt;
    if (this.input.fire && p.fireCd <= 0) {
      const weapon = WEAPON_LEVELS[p.weapon];
      p.fireCd = weapon.interval;
      p.muzzle = 0.05;
      this.sound('playerShot', p.x);
      const shots = weapon.core.map((x) => ({ x, angle: 0 }));
      if (p.volley++ % weapon.sideEvery === 0) {
        for (const angle of weapon.side) shots.push({ x: Math.sign(angle) * 0.7, angle });
      }
      for (const shot of shots) {
        this.playerBullets.push({
          x: p.x + shot.x,
          z: p.z - 0.8,
          vx: Math.sin(shot.angle) * PLAYER.bulletSpeed,
          vz: -Math.cos(shot.angle) * PLAYER.bulletSpeed,
          dead: false,
        });
      }
    }
  }

  /**
   * Particles streaming out of the engine. More, faster and longer-lived at full throttle,
   * so the trail stretches out when moving forward and shrinks to a wisp when pulling back.
   */
  private emitEngineTrail(p: Player, dt: number) {
    const forward = Math.max(0, p.thrust);
    const rate = 40 + 70 * forward - 20 * Math.max(0, -p.thrust); // particles per second
    this.trailAcc += rate * dt;
    while (this.trailAcc >= 1) {
      this.trailAcc -= 1;
      const life = rand(0.18, 0.28) * (1 + forward * 0.8);
      this.particles.push({
        x: p.x + rand(-0.1, 0.1),
        y: rand(-0.05, 0.05),
        z: p.z + 1.45,
        vx: rand(-0.6, 0.6),
        vy: 0,
        vz: rand(8, 11) + 10 * forward, // shoots out backwards
        life,
        maxLife: life,
        size: rand(0.45, 0.7),
        // Dim base color: the renderer brightens particles, and the trail shouldn't bloom much.
        color: Math.random() < 0.25 ? 0x7a6a40 : 0x7a3410,
        dead: false,
      });
    }
  }

  private hitPlayer() {
    const p = this.player;
    if (p.invuln > 0) return;
    if (p.shield) {
      p.shield = false;
      p.invuln = POWERUP.shieldInvulnTime;
      this.ring(p.x, p.z, POWERUP_COLORS.shield, 3.5, 0.35);
      this.explode(p.x, p.z, POWERUP_COLORS.shield, 20, 10);
      this.sound('shieldBreak', p.x);
      this.addTrauma(0.3);
      return;
    }
    this.lives--;
    this.livesLost++;
    p.weapon = Math.max(0, p.weapon - 1);
    this.blast(p.x, p.z, COLORS.player, 1.5, true);
    this.sound('playerHit', p.x);
    this.addTrauma(0.6);
    if (this.lives <= 0) {
      this.addTrauma(1);
      this.state = 'gameover';
      this.blast(p.x, p.z, 0xffffff, 2.4, true);
      this.sound('explosionBig', p.x);
      this.sound('gameOver');
      this.enemyBullets.length = 0;
    } else {
      p.invuln = PLAYER.invulnTime;
      // Room to recover, or one bad moment would cost several lives. No points: dying must not pay off.
      this.clearScreen(COLORS.lifeLost, false);
      this.spawnTimer = Math.max(this.spawnTimer, PLAYER.respiteTime);
    }
  }

  // ------------------------------------------------------------- power-ups

  /** Whether picking this up now would do anything (otherwise it's only worth points). */
  private isUseful(kind: PowerUpKind) {
    switch (kind) {
      case 'weapon':
        return this.player.weapon < WEAPON_LEVELS.length - 1;
      case 'shield':
        return !this.player.shield;
      case 'life':
        return this.lives < POWERUP.maxLives;
      case 'bomb':
        return true;
    }
  }

  /** Called when an enemy is destroyed: it leaves a weapon upgrade if one is due, or sometimes another power-up. */
  private maybeDrop(e: Enemy) {
    if (this.state !== 'playing') return;

    let kind: PowerUpKind;
    if (this.isUseful('weapon') && this.weaponDropAge >= WEAPON_DROP_AFTER[this.player.weapon]) {
      kind = 'weapon';
      this.weaponDropAge = 0;
    } else {
      if (this.dropCd > 0 || Math.random() >= ENEMIES[e.kind].dropChance) return;
      const all = Object.keys(POWERUP_WEIGHTS) as (keyof typeof POWERUP_WEIGHTS)[];
      const kinds = all.filter((k) => this.isUseful(k));
      let r = Math.random() * kinds.reduce((sum, k) => sum + POWERUP_WEIGHTS[k], 0);
      kind = kinds.find((k) => (r -= POWERUP_WEIGHTS[k]) <= 0) ?? 'bomb';
    }

    this.dropCd = POWERUP.cooldown;
    // Weavers can die outside the player's reach, so keep the drop inside the field.
    const x = Math.max(-FIELD.halfWidth, Math.min(FIELD.halfWidth, e.x));
    this.powerUps.push({ kind, x, z: e.z, t: 0, dead: false });
  }

  private updatePowerUps(dt: number) {
    this.dropCd -= dt;
    if (this.isUseful('weapon')) this.weaponDropAge += dt;
    const p = this.player;
    const reach = PLAYER.radius + POWERUP.radius;
    for (const u of this.powerUps) {
      u.t += dt;
      u.z += POWERUP.fallSpeed * dt;
      if (u.z > FIELD.despawnZ) u.dead = true;
      else if (this.state === 'playing' && Math.hypot(u.x - p.x, u.z - p.z) < reach) {
        u.dead = true;
        this.collect(u);
      }
    }
  }

  private collect(u: PowerUp) {
    const p = this.player;
    this.lastPickup = u.kind;
    this.pickupCount++;
    this.sound('powerUp', u.x);
    this.ring(p.x, p.z, POWERUP_COLORS[u.kind], 2.5, 0.3);
    this.explode(u.x, u.z, POWERUP_COLORS[u.kind], 12, 7);

    if (!this.isUseful(u.kind)) {
      this.score += POWERUP.bonusScore;
      return;
    }
    switch (u.kind) {
      case 'weapon':
        p.weapon++;
        break;
      case 'shield':
        p.shield = true;
        break;
      case 'life':
        this.lives++;
        break;
      case 'bomb':
        this.clearScreen(POWERUP_COLORS.bomb);
        this.sound('explosionBig', p.x);
        break;
    }
  }

  /** Wipes out all enemy bullets at once, and the enemies as the shockwave reaches them. */
  private clearScreen(color: number, scored = true) {
    const { x, z } = this.player;
    this.dropCd = POWERUP.cooldown; // its kills don't drop anything, so bombs can't chain (a due weapon upgrade still comes)
    for (const b of this.enemyBullets) {
      b.dead = true;
      this.sparks(b.x, b.z, COLORS.enemyBullet);
    }
    this.ring(x, z, color, POWERUP.bombRadius, 0.9, POWERUP.bombDamage, scored);
    this.blastLight = { x, z, power: 90 };
    this.addTrauma(0.6);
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
      hp: Math.round(ENEMIES[kind].hp * this.hpScale),
      fireCd: kind === 'heavy' ? HEAVY_FIRE.firstDelay : rand(0.8, 2),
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
    const { base, perDifficulty, min } = WAVES.interval;
    this.spawnTimer = Math.max(min, base - d * perDifficulty) * rand(0.8, 1.2);

    const patterns: { weight: number; spawn: () => void }[] = [
      { weight: 3, spawn: () => this.patternDroneColumn() },
      { weight: 2, spawn: () => this.patternDroneRow() },
    ];
    if (this.elapsed > WAVES.weaversFrom) patterns.push({ weight: 2 * d, spawn: () => this.patternWeavers() });
    if (this.elapsed > WAVES.heaviesFrom) patterns.push({ weight: 0.7 * d, spawn: () => this.patternHeavy() });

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
    const { min, max } = WEAVER_AGGRESSION;
    const weaverAggression = Math.max(min, Math.min(max, aggression));
    this.heavyFireCd -= dt;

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

      // Only shoot while well in view and in front of the player.
      const startZ = e.kind === 'heavy' ? HEAVY_FIRE.startZ : -24;
      const inRange = e.z > startZ && e.z < this.player.z - 2;
      if (canFire && inRange) {
        if (e.kind === 'weaver') {
          e.fireCd -= dt * weaverAggression;
          if (e.fireCd <= 0) {
            e.fireCd = rand(1.6, 2.6);
            this.fireAimed(e.x, e.z);
          }
        } else if (e.kind === 'heavy') {
          e.fireCd -= dt * Math.min(aggression, HEAVY_FIRE.maxAggression);
          if (e.fireCd <= 0 && this.heavyFireCd <= 0) {
            e.fireCd = rand(...HEAVY_FIRE.interval);
            this.heavyFireCd = HEAVY_FIRE.gap;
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
      const color = Math.random() < 0.5 ? 0xffffff : this.enemyColor(e.kind);
      const px = e.x + Math.cos(a) * r;
      const pz = e.z + Math.sin(a) * r;
      this.explode(px, pz, color, 8, 6);
      this.sound('pop', px);
      this.ring(px, pz, this.enemyColor(e.kind), 1.4, 0.22);
      this.addTrauma(0.07);
    }

    if (e.dying <= 0) {
      e.dead = true;
      this.blast(e.x, e.z, this.enemyColor(e.kind), 2.6, true, HEAVY_BLAST_DAMAGE * this.hpScale);
      this.sound('explosionBig', e.x);
      this.ring(e.x, e.z, 0xffffff, 9, 0.6); // second, wider ring
      this.addTrauma(0.45);
      this.maybeDrop(e);
    }
  }

  private fireAimed(x: number, z: number) {
    const dx = this.player.x - x;
    const dz = this.player.z - z;
    const len = Math.hypot(dx, dz) || 1;
    const speed = this.enemyBulletSpeed;
    this.muzzleFlash(x, z, 1.4);
    this.sound('enemyShot', x);
    this.enemyBullets.push({
      x,
      z,
      vx: (dx / len) * speed,
      vz: (dz / len) * speed,
      dead: false,
    });
  }

  private fireSpread(x: number, z: number, count: number, step: number) {
    this.muzzleFlash(x, z + 1.5, 2.4);
    this.sound('spreadShot', x);
    const speed = this.enemyBulletSpeed * 0.8;
    for (let i = 0; i < count; i++) {
      const a = (i - (count - 1) / 2) * step;
      this.enemyBullets.push({
        x,
        z: z + 1.5,
        vx: Math.sin(a) * speed,
        vz: Math.cos(a) * speed,
        dead: false,
      });
    }
  }

  private damageEnemy(e: Enemy, amount: number, scored = true) {
    e.hp -= amount;
    e.flash = 0.07;
    if (e.hp > 0) this.sound('hit', e.x);
    if (e.hp <= 0 && !e.dead && e.dying <= 0) {
      const stats = ENEMIES[e.kind];
      // Blasts can still kill enemies after the game ended, but the final score is settled.
      if (scored && this.state === 'playing') this.score += stats.score;
      if (stats.deathTime > 0) {
        e.dying = stats.deathTime;
        e.popCd = 0;
      } else {
        e.dead = true;
        this.blast(e.x, e.z, this.enemyColor(e.kind), e.kind === 'weaver' ? 1.3 : 1);
        this.sound('explosionSmall', e.x);
        this.maybeDrop(e);
      }
    }
  }

  // --------------------------------------------------------------- bullets

  private updateBullets(dt: number) {
    const limitX = FIELD.halfWidth + 6;
    for (const b of this.playerBullets) {
      b.x += b.vx * dt;
      b.z += b.vz * dt;
      if (b.z < FIELD.bulletMinZ || Math.abs(b.x) > limitX) b.dead = true;
    }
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
          this.sparks(b.x, b.z, this.enemyColor(e.kind));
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
        this.damageEnemy(e, e.kind === 'heavy' ? 4 : e.hp);
        this.hitPlayer();
        if (this.state !== 'playing') return;
      }
    }
  }

  // ------------------------------------------------------------- particles

  /**
   * A full explosion: particle burst, core flash, shockwave ring, debris, a scorch mark
   * on the ground and a light flash. `size` ~1 for a drone, ~2.6 for a heavy.
   * `major` blasts (the player, heavies) get a wide shockwave, strong light and big scorch;
   * minor ones keep the particles and debris but stay local so they don't flood the screen.
   */
  private blast(x: number, z: number, color: number, size: number, major = false, damage = 0) {
    this.explode(x, z, color, Math.round(16 * size), 7 + 3 * size);

    // White-hot core: one big, very short particle the bloom picks up.
    this.particles.push({
      x,
      y: 0.3,
      z,
      vx: 0,
      vy: 0,
      vz: 0,
      life: 0.1,
      maxLife: 0.1,
      size: 3.5 * size,
      color: 0xffffff,
      dead: false,
    });

    if (major) this.ring(x, z, color, 1 + 2.2 * size, 0.3 + 0.08 * size, damage);
    else this.ring(x, z, color, 0.6 + 0.7 * size, 0.2);

    const pieces = Math.round(3 * size * size);
    for (let i = 0; i < pieces; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(3, 9) * Math.sqrt(size);
      this.debris.push({
        x,
        y: 0,
        z,
        vx: Math.cos(a) * s,
        vy: rand(3, 11),
        vz: Math.sin(a) * s,
        rx: Math.random() * 6,
        ry: Math.random() * 6,
        spin: rand(-12, 12),
        size: rand(0.6, 1.4) * (0.7 + size * 0.2),
        age: 0,
        life: rand(3, 4.5),
        landed: false,
        dead: false,
      });
    }

    const life = 4 + size;
    this.scorches.push({
      x,
      z,
      size: (major ? 1.1 : 0.6) * size,
      rot: Math.random() * Math.PI * 2,
      life,
      maxLife: life,
      dead: false,
    });

    const power = (major ? 35 : 6) * size;
    if (power >= this.blastLight.power * 0.5) this.blastLight = { x, z, power };
  }

  private ring(x: number, z: number, color: number, radius: number, life: number, damage = 0, scored = true) {
    this.rings.push({ x, z, life, maxLife: life, radius, color, damage, scored, hits: [], dead: false });
  }

  /** Damaging shockwaves hurt every enemy the wavefront has reached (but never the player). */
  private shockwaveDamage(r: Ring) {
    const reach = ringRadius(r);
    for (const e of this.enemies) {
      if (e.dead || e.dying > 0 || r.hits.includes(e)) continue;
      const d = Math.hypot(e.x - r.x, e.z - r.z) - ENEMIES[e.kind].radius;
      if (d <= reach) {
        r.hits.push(e);
        this.sparks(e.x, e.z, this.enemyColor(e.kind));
        this.damageEnemy(e, r.damage, r.scored);
      }
    }
  }

  private updateEffects(dt: number) {
    const scroll = WORLD.scrollSpeed;
    const floor = WORLD.groundY;

    for (const r of this.rings) {
      r.life -= dt;
      r.z += scroll * 0.5 * dt;
      if (r.life <= 0) r.dead = true;
      else if (r.damage > 0) this.shockwaveDamage(r);
    }

    for (const d of this.debris) {
      d.age += dt;
      d.life -= dt;
      if (d.life <= 0 || d.z > FIELD.despawnZ + 12) {
        d.dead = true;
        continue;
      }
      if (d.landed) {
        d.z += scroll * dt; // lies on the ground, which scrolls
        continue;
      }
      d.vy -= 30 * dt; // gravity
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.z += (d.vz + scroll * 0.6) * dt;
      d.rx += d.spin * dt;
      d.ry += d.spin * 0.7 * dt;
      const bottom = floor + 0.12 * d.size;
      if (d.y <= bottom) {
        d.y = bottom;
        if (d.vy < -6) {
          d.vy *= -0.3; // bounce
          d.vx *= 0.5;
          d.vz *= 0.5;
          d.spin *= 0.5;
        } else {
          d.landed = true;
        }
      }
    }

    for (const s of this.scorches) {
      s.life -= dt;
      s.z += scroll * dt;
      if (s.life <= 0 || s.z > FIELD.despawnZ + 12) s.dead = true;
    }

    this.blastLight.power *= Math.exp(-10 * dt);
  }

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
