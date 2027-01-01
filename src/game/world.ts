import {
  BOSS,
  COLORS,
  DIFFICULTY_PER_LEVEL,
  ENEMY_BULLET,
  FIELD,
  LIFE_BONUS,
  MODES,
  MULTIPLIER,
  PLAYER,
  POWERUP,
  POWERUP_COLORS,
  POWERUP_WEIGHTS,
  SCALING,
  WEAPON_DROP_AFTER,
  WEAPON_LEVELS,
  WORLD,
  type Mode,
  type PowerUpKind,
} from './config';
import type { SoundType } from '../audio/sfx';
import { createBoss, HOME_Z, moveGuard, updateBoss } from './bosses';
import { announcedBoss, newScript, nextStep, progress, updateScript, type Stage } from './director';
import { compact, Effects, ringRadius, type Ring } from './effects';
import { ENEMIES, type EnemyKind } from './enemies';
import type { Boss, BossRank, Bullet, Enemy, Player, PowerUp, ScriptState } from './entities';
import type { Input } from './input';
import { stepGun, type Attack } from './patterns';
import { ENEMY_COLORS, LOOKS, WORLDS, worldIndexForLevel } from './worlds';

export type GameState = 'menu' | 'playing' | 'paused' | 'gameover';

/** World units the ship moves per play-area width of finger movement (≈ 1:1 on screen). */
const DRAG_SCALE = 24;
/** Fastest the ship follows a finger, as a multiple of keyboard speed. */
const DRAG_MAX_SPEED = 2.5;
/**
 * Seconds before the menu and the game over screen react, so a press that was still meant for
 * the screen before doesn't skip them.
 */
const MENU_DELAY = { menu: 0.5, gameover: 1.5 };

/** Tab skips to the end boss, and then destroys it; T skips to the next part of the level. Only in `npm run dev`, not in production builds. */
export const SKIP_ENABLED = import.meta.env.DEV;

/** Kills drones and weavers outright, takes a big chunk out of another heavy. Scales with enemy health. */
const HEAVY_BLAST_DAMAGE = 6;

/** Enemies count as something to shoot at from here on down; about the top edge of the screen. */
const IN_VIEW_Z = -24;

const clampX = (x: number) => Math.max(-FIELD.halfWidth, Math.min(FIELD.halfWidth, x));

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/**
 * The whole game simulation. It knows nothing about rendering:
 * the Threlte scene reads these arrays every frame and draws them.
 */
export class World implements Stage {
  state: GameState = 'menu';
  /** Settings menu shown on top of the pause screen. Its own keys are handled by the HUD. */
  settingsOpen = false;
  /** A dialog of the HUD is open on the menu, so keys must not start a game. */
  dialogOpen = false;
  /** Seconds since `state` last changed. */
  private stateAge = 0;
  private lastState: GameState = 'menu';
  /** The difficulty of this round, and the one chosen in the menu for the next. */
  mode: Mode = 'medium';
  nextMode: Mode = 'medium';
  /** The round ended after the last level, not with the last life. */
  won = false;
  score = 0;
  /** What points are multiplied with, and seconds until the next ×2 item may drop; see MULTIPLIER. */
  multiplier = 1;
  private doubleCd = 0;
  /** ×2 items collected this game, for the HUD. */
  doubles = 0;
  lives: number = MODES.medium.lives;
  level = 1;
  /** Where we are in the script of this level. */
  script: ScriptState = newScript();
  scroll = 0;

  player: Player = this.freshPlayer();
  enemies: Enemy[] = [];
  boss: Boss | null = null;
  playerBullets: Bullet[] = [];
  enemyBullets: Bullet[] = [];
  powerUps: PowerUp[] = [];
  /** The latest pickup and how many there were this game, for the HUD message. */
  lastPickup: PowerUpKind = 'weapon';
  pickupCount = 0;
  /** Lives lost this game, for the HUD message. */
  livesLost = 0;
  readonly effects = new Effects();

  /**
   * Sounds triggered during the last update(), with the X position they happened at.
   * The world doesn't play audio itself; the scene drains this list after each step.
   */
  sounds: { type: SoundType; x: number }[] = [];

  /** Seconds until another power-up may drop. */
  private dropCd = 0;
  /** An enemy should have left a power-up, but in a bad place: the next one in a good place does. */
  private dropWaiting = false;
  /** Seconds since the last weapon upgrade dropped. Stands still while the weapon is at its maximum. */
  private weaponDropAge = 0;
  /** Seconds until any heavy may fire again. */
  private heavyFireCd = 0;

  constructor(private input: Input) {}

  /** Whether the menu or game over screen reacts yet; see MENU_DELAY. */
  get menuReady() {
    return (this.state === 'menu' || this.state === 'gameover') && this.stateAge > MENU_DELAY[this.state];
  }

  /** Which themed world we're in (one per level, cycling). The menu shows the first world. */
  get worldIndex() {
    return this.state === 'menu' ? 0 : worldIndexForLevel(this.level);
  }

  /** Enemy color in the current world, used for explosions and sparks. */
  private enemyColor(kind: EnemyKind) {
    return ENEMY_COLORS[this.worldIndex][kind];
  }

  /** Grows with the level and its waves; drives spawn rate and enemy aggression. */
  get difficulty() {
    return 1 + (this.level - 1 + progress(this.level, this.script)) * DIFFICULTY_PER_LEVEL;
  }

  /** Enemy health relative to the start of the game. */
  private get hpScale() {
    return (1 + (this.difficulty - 1) * SCALING.hp) * MODES[this.mode].enemyHp;
  }

  private get enemyBulletSpeed() {
    const scale = 1 + (this.difficulty - 1) * SCALING.bulletSpeed;
    return ENEMY_BULLET.speed * Math.min(SCALING.bulletSpeedMax, scale) * MODES[this.mode].bulletSpeed;
  }

  start() {
    this.state = 'playing';
    this.mode = this.nextMode;
    this.won = false;
    this.score = 0;
    this.multiplier = 1;
    this.doubleCd = rand(...MULTIPLIER.every);
    this.doubles = 0;
    this.lives = MODES[this.mode].lives;
    this.level = 1;
    this.script = newScript();
    this.boss = null;
    this.heavyFireCd = 0;
    this.effects.trauma = 0;
    this.player = this.freshPlayer();
    this.player.invuln = 1;
    this.enemies.length = 0;
    this.playerBullets.length = 0;
    this.enemyBullets.length = 0;
    this.powerUps.length = 0;
    this.pickupCount = 0;
    this.livesLost = 0;
    this.dropCd = POWERUP.cooldown;
    this.dropWaiting = false;
    this.weaponDropAge = 0;
    this.sound('start');
  }

  /** Give up a paused round. The score so far counts. */
  endRound() {
    if (this.state !== 'paused') return;
    this.state = 'gameover';
    this.enemyBullets.length = 0;
  }

  sound(type: SoundType, x = 0) {
    this.sounds.push({ type, x });
  }

  /** For the HUD: the boss that's about to appear, if any. */
  get announcedBoss() {
    return this.state === 'menu' ? null : announcedBoss(this.level, this.script);
  }

  get bossPresent() {
    return this.boss !== null;
  }

  /** The last boss is beaten. This is also a game over, just a happy one. */
  private win() {
    this.won = true;
    this.state = 'gameover';
    this.score += this.lives * LIFE_BONUS;
    this.player.invuln = 0; // or the ship could stay invisible, in the middle of blinking
    this.clearScreen(COLORS.player, false);
    this.sound('victory');
  }

  nextLevel() {
    if (this.level >= WORLDS.length) return this.win();
    this.level++;
    this.script = newScript();
    this.sound('levelUp');
  }

  /**
   * Debug helper: jump to the end boss of this level, or destroy it. The next level then starts as
   * usual, or at once if this is called again.
   */
  skipLevel() {
    const endBoss = WORLDS[this.worldIndex].level.script.length - 1;
    if (this.script.step < endBoss) {
      this.boss = null;
      this.script = { ...newScript(), step: endBoss };
    } else if (!this.destroyEndBoss()) {
      this.boss = null;
      this.nextLevel();
    }
  }

  /** Debug helper: jump to the next step of the script, for example to the boss. The end boss is destroyed. */
  private skipStep() {
    if (this.destroyEndBoss()) return;
    this.boss = null;
    if (this.script.step < WORLDS[this.worldIndex].level.script.length) nextStep(this.script);
  }

  /**
   * Debug helper: destroy the end boss, even if it's still on its way. That also drops a weapon
   * upgrade just ahead of the ship, to keep up with the difficulty.
   * @returns false if it isn't its turn, or it's being destroyed already
   */
  private destroyEndBoss() {
    const { script } = WORLDS[this.worldIndex].level;
    if (this.script.step !== script.length - 1 || (this.boss && this.boss.dying > 0)) return false;
    if (!this.boss) {
      this.script.bossCame = true;
      this.spawnBoss('end');
    }
    const boss = this.boss!;
    if (boss.t === 0) boss.z = HOME_Z;
    this.damageBoss(boss, Infinity);
    if (this.isUseful('weapon')) {
      const { x, z } = this.player;
      this.drop('weapon', x, z - POWERUP.dropDistance);
    }
    return true;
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
      if (this.menuReady && input.wasPressed('Enter')) {
        this.state = 'menu';
        this.boss = null;
      }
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

    this.effects.trauma = Math.max(0, this.effects.trauma - dt * 1.4);

    this.scroll += WORLD.scrollSpeed * dt;

    if (this.state === 'playing') {
      if (SKIP_ENABLED && input.wasPressed('Tab')) this.skipLevel();
      if (SKIP_ENABLED && input.wasPressed('KeyT')) this.skipStep();
      this.updatePlayer(dt);
      this.updateMultiplier(dt);
      updateScript(this, dt);
    }

    this.updateEnemies(dt);
    this.updateBoss(dt);
    this.updateBullets(dt);
    this.updatePowerUps(dt);
    if (this.state === 'playing') this.handleCollisions();
    this.effects.update(dt, (ring) => this.shockwaveDamage(ring));

    compact(this.enemies);
    compact(this.playerBullets);
    compact(this.enemyBullets);
    compact(this.powerUps);

    input.endFrame();
  }

  // ------------------------------------------------------------ multiplier

  /** Stands still while there is nothing to shoot at, so quiet moments cost nothing. */
  private updateMultiplier(dt: number) {
    const b = this.boss;
    const target = b
      ? b.t > 0 && b.dying <= 0
      : this.enemies.some((e) => !e.dead && e.dying <= 0 && e.z > IN_VIEW_Z && e.z < this.player.z);
    if (!target) return;
    this.doubleCd -= dt;
    this.multiplier = 1 + (this.multiplier - 1) * 0.5 ** (dt / MULTIPLIER.halfLife);
    if (this.multiplier < 1.05) this.multiplier = 1; // it would never quite get there
  }

  private get doubleDue() {
    return this.doubleCd <= 0 && this.multiplier <= MULTIPLIER.max / 2;
  }

  private addPoints(points: number) {
    this.score += Math.round(points * this.multiplier);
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
    this.effects.engineTrail(p, dt);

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

  private hitPlayer() {
    const p = this.player;
    if (p.invuln > 0) return;
    if (p.shield) {
      p.shield = false;
      p.invuln = POWERUP.shieldInvulnTime;
      this.effects.ring(p.x, p.z, POWERUP_COLORS.shield, 3.5, 0.35);
      this.effects.explode(p.x, p.z, POWERUP_COLORS.shield, 20, 10);
      this.sound('shieldBreak', p.x);
      this.effects.addTrauma(0.3);
      return;
    }
    this.lives--;
    this.livesLost++;
    p.weapon = Math.max(0, p.weapon - 1);
    this.effects.blast(p.x, p.z, COLORS.player, 1.5, true);
    this.sound('playerHit', p.x);
    this.effects.addTrauma(0.6);
    if (this.lives <= 0) {
      this.effects.addTrauma(1);
      this.state = 'gameover';
      this.effects.blast(p.x, p.z, 0xffffff, 2.4, true);
      this.sound('explosionBig', p.x);
      this.sound('gameOver');
      this.enemyBullets.length = 0;
    } else {
      p.invuln = PLAYER.invulnTime;
      // Room to recover, or one bad moment would cost several lives. No points: dying must not pay off.
      this.clearScreen(COLORS.lifeLost, false);
      this.script.waveCd = Math.max(this.script.waveCd, PLAYER.respiteTime);
      if (this.boss) this.boss.hold = PLAYER.respiteTime;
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
      case 'double':
        return true;
    }
  }

  /** Called when an enemy is destroyed: it leaves a weapon upgrade if one is due, or sometimes another power-up. */
  private maybeDrop(e: Enemy) {
    if (this.state !== 'playing') return;

    const { x, z } = this.player;
    const goodPlace = e.z < POWERUP.dropMaxZ && Math.hypot(clampX(e.x) - x, e.z - z) > POWERUP.dropDistance;

    let kind: PowerUpKind = 'weapon';
    if (this.weaponDue) {
      if (!goodPlace) return; // stays due
    } else if (this.doubleDue && goodPlace) {
      this.drop('double', e.x, e.z);
      return; // comes on top of the other items, without delaying them
    } else {
      if (this.dropCd > 0) return;
      this.dropWaiting ||= Math.random() < ENEMIES[e.kind].dropChance;
      if (!this.dropWaiting || !goodPlace) return;
      this.dropWaiting = false;
      const all = Object.keys(POWERUP_WEIGHTS) as (keyof typeof POWERUP_WEIGHTS)[];
      const kinds = all.filter((k) => this.isUseful(k));
      let r = Math.random() * kinds.reduce((sum, k) => sum + POWERUP_WEIGHTS[k], 0);
      kind = kinds.find((k) => (r -= POWERUP_WEIGHTS[k]) <= 0) ?? 'bomb';
    }

    this.dropCd = POWERUP.cooldown;
    this.drop(kind, e.x, e.z);
  }

  /** Time since the last weapon upgrade dropped as a share of the wait for the next one; 0 at the maximum. */
  private get weaponWait() {
    return this.isUseful('weapon') ? this.weaponDropAge / (WEAPON_DROP_AFTER[this.player.weapon] * MODES[this.mode].weaponWait) : 0;
  }

  private get weaponDue() {
    return this.weaponWait >= 1;
  }

  private drop(kind: PowerUpKind, x: number, z: number) {
    if (kind === 'weapon') this.weaponDropAge = 0;
    if (kind === 'double') this.doubleCd = rand(...MULTIPLIER.every);
    // Enemies can die outside the player's reach, so keep the drop inside the field.
    x = clampX(x);
    this.powerUps.push({ kind, x, z, t: 0, dead: false });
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
    this.effects.ring(p.x, p.z, POWERUP_COLORS[u.kind], 2.5, 0.3);
    this.effects.explode(u.x, u.z, POWERUP_COLORS[u.kind], 12, 7);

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
      case 'double':
        this.multiplier = Math.min(MULTIPLIER.max, this.multiplier * 2);
        this.doubles++;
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
    this.clearBullets();
    this.dropCd = POWERUP.cooldown; // its kills don't drop anything, so bombs can't chain (a due weapon upgrade still comes)
    this.effects.ring(x, z, color, POWERUP.bombRadius, 1.05, POWERUP.bombDamage, scored);
    this.effects.blastLight = { x, z, power: 90 };
    this.effects.addTrauma(0.6);
  }

  private clearBullets() {
    for (const b of this.enemyBullets) {
      b.dead = true;
      this.effects.sparks(b.x, b.z, COLORS.enemyBullet);
    }
  }

  // --------------------------------------------------------------- enemies

  spawnEnemy(kind: EnemyKind, x: number, z: number, phase = 0) {
    const { hp, weapon } = ENEMIES[kind];
    const e: Enemy = {
      kind,
      x,
      z,
      baseX: x,
      phase,
      t: 0,
      hp: Math.max(1, Math.round(hp * this.hpScale)),
      gun: { cd: weapon ? rand(...weapon.first) : 0, volley: 0 },
      stage: 0,
      stageT: 0,
      vx: 0,
      vz: 0,
      flash: 0,
      dying: 0,
      popCd: 0,
      guard: 0,
      dead: false,
    };
    this.enemies.push(e);
    return e;
  }

  private updateEnemies(dt: number) {
    this.heavyFireCd -= dt;

    for (const e of this.enemies) {
      const stats = ENEMIES[e.kind];
      e.t += dt;
      e.flash = Math.max(0, e.flash - dt);

      if (e.dying > 0) {
        this.updateDying(e, dt);
        continue;
      }

      if (e.guard && this.boss) {
        moveGuard(e, this.boss, dt);
        if (e.stage > 0) this.updateGun(e, dt);
        continue;
      }

      e.z += stats.speed * dt;

      stats.move(e, dt, this);
      this.updateGun(e, dt);

      if (e.z > FIELD.despawnZ) e.dead = true;
    }
  }

  /** Only shoot while well in view and in front of the player. */
  canFire(e: Enemy, startZ: number) {
    return (
      this.state === 'playing' && e.z > startZ && e.z < this.player.z - 2 && Math.abs(e.x) < FIELD.halfWidth + 2
    );
  }

  private updateGun(e: Enemy, dt: number) {
    const weapon = ENEMIES[e.kind].weapon;
    if (!weapon || !this.canFire(e, weapon.startZ)) return;
    const waiting = !!weapon.gap && this.heavyFireCd > 0;
    const rate = weapon.aggression(this.difficulty) * MODES[this.mode].fireRate;
    if (!stepGun(e.gun, weapon.attack, dt * rate, waiting)) return;
    if (weapon.gap) this.heavyFireCd = weapon.gap;
    this.fire(weapon.attack, e.x, e.z, e.gun.volley - 1);
  }

  /**
   * Staged death for big enemies: the wreck stops, flickers and shakes (see Scene.svelte)
   * while small blasts pop across its body, then it goes up in one big explosion.
   */
  private updateDying(e: Enemy, dt: number) {
    const stats = ENEMIES[e.kind];
    e.dying -= dt;
    e.z += WORLD.scrollSpeed * 0.25 * dt; // drift slowly with the ground, as if losing power

    this.popBlasts(e, stats.radius, this.enemyColor(e.kind), dt);

    if (e.dying <= 0) {
      e.dead = true;
      this.effects.blast(e.x, e.z, this.enemyColor(e.kind), stats.blast, true, HEAVY_BLAST_DAMAGE * this.hpScale);
      this.sound('explosionBig', e.x);
      this.effects.ring(e.x, e.z, 0xffffff, 9, 0.6); // second, wider ring
      this.effects.addTrauma(0.45);
      this.maybeDrop(e);
    }
  }

  /** Small blasts all over something that is about to explode. */
  private popBlasts(o: Enemy | Boss, radius: number, color: number, dt: number) {
    o.popCd -= dt;
    if (o.popCd > 0) return;
    o.popCd = rand(0.05, 0.09);
    const a = Math.random() * Math.PI * 2;
    const r = Math.random() * radius;
    const px = o.x + Math.cos(a) * r;
    const pz = o.z + Math.sin(a) * r;
    this.effects.explode(px, pz, Math.random() < 0.5 ? 0xffffff : color, 8, 6);
    this.sound('pop', px);
    this.effects.ring(px, pz, color, 1.4, 0.22);
    this.effects.addTrauma(0.07);
  }

  fire(attack: Attack, x: number, z: number, volley: number, aim?: number) {
    z += attack.offsetZ;
    aim ??= Math.atan2(this.player.x - x, this.player.z - z);
    this.effects.muzzleFlash(x, z, attack.flash);
    this.sound(attack.sound, x);
    const speed = this.enemyBulletSpeed * attack.speed;
    for (const shot of attack.pattern({ x, z, aim, volley })) {
      const v = speed * (shot.speed ?? 1);
      this.enemyBullets.push({
        x: x + (shot.dx ?? 0),
        z,
        vx: Math.sin(shot.angle) * v,
        vz: Math.cos(shot.angle) * v,
        dead: false,
      });
    }
  }

  /** @param shot by the player's guns, not by ramming or a shockwave. */
  private damageEnemy(e: Enemy, amount: number, scored = true, shot = false) {
    e.hp -= amount;
    e.flash = 0.07;
    if (e.hp > 0) this.sound('hit', e.x);
    if (e.hp <= 0 && !e.dead && e.dying <= 0) {
      const stats = ENEMIES[e.kind];
      // Blasts can still kill enemies after the game ended, but the final score is settled.
      if (scored && !e.guard && this.state === 'playing') this.addPoints(stats.score);
      if (stats.deathTime > 0) {
        e.dying = stats.deathTime;
        e.popCd = 0;
      } else {
        e.dead = true;
        this.effects.blast(e.x, e.z, this.enemyColor(e.kind), stats.blast);
        this.sound('explosionSmall', e.x);
        this.maybeDrop(e);
        if (shot) stats.onShotDown?.(e, this);
      }
    }
  }

  // ------------------------------------------------------------------ boss

  private bossDef(b: Boss) {
    return WORLDS[b.world].level.bosses[b.rank];
  }

  spawnBoss(rank: BossRank) {
    const world = this.worldIndex;
    const hpScale = (1 + (this.difficulty - 1) * BOSS.hpScaling) * MODES[this.mode].enemyHp;
    this.boss = createBoss(WORLDS[world].level.bosses[rank], rank, world, hpScale, MODES[this.mode].bossGuards?.count);
  }

  private updateBoss(dt: number) {
    const b = this.boss;
    if (!b) return;
    const def = this.bossDef(b);
    const { color } = LOOKS[b.world].bosses[b.rank];

    if (b.dying > 0) {
      b.dying -= dt;
      this.popBlasts(b, def.radius, color, dt);
      if (b.dying > 0) return;
      this.boss = null;
      this.effects.blast(b.x, b.z, color, 3.6, true);
      this.effects.ring(b.x, b.z, 0xffffff, 16, 0.9);
      this.effects.addTrauma(0.8);
      this.sound('explosionBig', b.x);
      if (b.rank === 'end' && this.state === 'playing') this.dropFirstUseful(b, ['life', 'shield', 'bomb']);
      return;
    }

    const newPhase = updateBoss(b, def, dt, this, this.state === 'playing');
    if (this.state !== 'playing') return;
    if (newPhase) {
      this.effects.blast(b.x, b.z, color, 1.8, true);
      this.sound('explosionBig', b.x);
      this.effects.addTrauma(0.3);
      if (this.weaponWait >= BOSS.weaponWait) this.dropFromBoss(b, 'weapon');
      else this.dropFirstUseful(b, ['shield', 'bomb']);
    } else if (this.weaponDue) {
      // There may be nothing else to destroy, and the fight must not depend on luck.
      this.dropFromBoss(b, 'weapon');
    } else if (this.doubleDue) {
      this.dropFromBoss(b, 'double');
    }
  }

  private dropFirstUseful(b: Boss, kinds: PowerUpKind[]) {
    this.dropFromBoss(b, kinds.find((k) => this.isUseful(k)) ?? 'bomb');
  }

  /** Bosses drop at once. If the player is close, the item starts further up, behind the boss. */
  private dropFromBoss(b: Boss, kind: PowerUpKind) {
    this.drop(kind, b.x, Math.min(b.z, this.player.z - POWERUP.dropDistance));
  }

  private damageBoss(b: Boss, amount: number) {
    b.hp = Math.max(0, b.hp - amount);
    b.flash = 0.07;
    this.sound('hit', b.x);
    if (b.hp > 0) return;
    b.dying = BOSS.deathTime;
    this.clearBullets();
    for (const e of this.enemies) if (e.guard && !e.dead) this.damageEnemy(e, Infinity);
    this.effects.addTrauma(0.5);
    if (this.state === 'playing') this.addPoints(BOSS.score[b.rank]);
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
          if (ENEMIES[e.kind].armored?.(e)) {
            this.sound('armor', e.x);
            this.effects.sparks(b.x, b.z, 0xffffff);
          } else {
            this.damageEnemy(e, 1, true, true);
            this.effects.sparks(b.x, b.z, this.enemyColor(e.kind));
          }
          break;
        }
      }
    }

    // The boss stays out of the player's reach, so the two can't collide.
    const boss = this.boss;
    if (boss) {
      const r = this.bossDef(boss).radius;
      for (const b of this.playerBullets) {
        if (b.dead || boss.dying > 0) continue;
        if (Math.abs(b.x - boss.x) < r && Math.abs(b.z - boss.z) < r * 0.7 + 0.4) {
          b.dead = true;
          this.damageBoss(boss, 1);
          this.effects.sparks(b.x, b.z, LOOKS[boss.world].bosses[boss.rank].color);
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
        // Points only with a shield: losing a life must not pay off.
        this.damageEnemy(e, ENEMIES[e.kind].ramDamage ?? e.hp, p.shield);
        this.hitPlayer();
        if (this.state !== 'playing') return;
      }
    }
  }

  /** Damaging shockwaves hurt every enemy the wavefront has reached (but never the player). */
  private shockwaveDamage(r: Ring) {
    const reach = ringRadius(r);
    for (const e of this.enemies) {
      if (e.dead || e.dying > 0 || r.hits.includes(e)) continue;
      const d = Math.hypot(e.x - r.x, e.z - r.z) - ENEMIES[e.kind].radius;
      if (d <= reach) {
        r.hits.push(e);
        this.effects.sparks(e.x, e.z, this.enemyColor(e.kind));
        this.damageEnemy(e, r.damage, r.scored);
      }
    }

    // Losing a life (not scored) doesn't hurt the boss: dying must not pay off.
    const b = this.boss;
    if (!b || b.dying > 0 || r.hitBoss || !r.scored) return;
    if (Math.hypot(b.x - r.x, b.z - r.z) - this.bossDef(b).radius <= reach) {
      r.hitBoss = true;
      this.damageBoss(b, Math.min(r.damage, b.maxHp * BOSS.bombDamage));
    }
  }
}
