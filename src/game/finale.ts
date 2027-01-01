/**
 * What happens between the end of a round and its results: the ship breaks apart and explodes, or
 * flies off after a victory, with GAME OVER or VICTORY written over the game.
 *
 * A victory is celebrated from the moment the last boss explodes. The World lets the round go on for
 * a few more seconds then, so the player can still catch what the boss dropped.
 *
 * The scene also asks here about the break after every other lost life, see setback.ts.
 *
 * For the World, the round is over at once and the score is settled, apart from an extra life in the
 * way of the leaving ship. This lives outside world.ts on purpose, since every change there turns all
 * scores gray.
 */
import { breakupAge, breakupOf, flight, type Breakup } from './breakup';
import { BOSS, COLORS, LIFE_BONUS, PLAYER, POWERUP, POWERUP_COLORS, WORLD } from './config';
import type { Boss, PowerUp } from './entities';
import type { Input } from './input';
import { Setback } from './setback';
import type { World } from './world';
import { LOOKS, WORLDS } from './worlds';

/** Seconds since the last life was lost. */
export const LOST = {
  /** The wings break off one after the other. */
  wings: [0.8, 1.4],
  explosion: 2.1,
  title: 2.5,
  end: 5.1,
  /** Slow motion from the hit until the results are closed: speeding up again would feel wrong. */
  speed: 0.5,
} as const;

/** Seconds since the round was won, some time after the last boss exploded. */
export const WON = {
  title: 0,
  /** The ship leaves at full throttle. */
  launch: 0.4,
  end: 3.6,
} as const;

/** Seconds from the explosion of the last boss to VICTORY. The fireworks start at once. */
export const VICTORY_TITLE = 0.7;

/** Seconds before the results react, so a key pressed during the ending doesn't skip them. */
const RESULTS_DELAY = 0.8;

/** Beyond the top edge of the screen. */
const GONE_Z = -45;

const FIREWORKS = Object.values(POWERUP_COLORS);

const rand = (min: number, max: number) => min + Math.random() * (max - min);

export class Finale {
  /** Seconds since the round ended. */
  private t = 0;
  private over = false;
  /** Whether this round gets an ending; one given up on the pause screen doesn't. */
  private shown = false;
  private popCd = 0;
  /** The fanfare has played already, before the World says that the round is won. */
  private fanfare = false;
  /** The side of the wing that breaks off first, which is also where the ship turns. */
  private firstSide: -1 | 1 = 1;

  /** Items that the ship will fly through when it leaves. */
  private inTheWay: PowerUp[] = [];
  /** Lives among them. They count from the start, but the HUD should only show them once they're caught. */
  livesAhead = 0;

  readonly setback: Setback;

  constructor(
    private world: World,
    private input: Input,
  ) {
    this.setback = new Setback(world);
  }

  private get times() {
    return this.world.won ? WON : LOST;
  }

  /** The ending is running, so the results have to wait. */
  get running() {
    return this.shown && this.t < this.times.end;
  }

  get titleShown() {
    if (this.running) return this.t >= this.times.title;
    return this.celebrating && this.world.script.t >= VICTORY_TITLE && this.safe;
  }

  /** The last boss is destroyed, but the round still goes on for a moment. */
  private get celebrating() {
    const { state, level, script } = this.world;
    const { length } = WORLDS;
    return (state === 'playing' || state === 'paused') && level === length && script.step >= WORLDS[length - 1].level.script.length;
  }

  /** Nothing is left that could still destroy the ship, so the victory is certain. */
  private get safe() {
    const { enemies, enemyBullets } = this.world;
    return enemyBullets.length === 0 && enemies.every((e) => e.dead || e.dying > 0);
  }

  /** Whether the menu or the results react yet. */
  get menuReady() {
    return this.world.menuReady && (!this.shown || this.t > this.times.end + RESULTS_DELAY);
  }

  /** The ship is breaking apart, but its hull is still there. */
  get breaking() {
    return this.shown && !this.world.won && this.t < LOST.explosion;
  }

  /** How fast the game runs, 1 = normal. */
  get speed() {
    return this.shown && !this.world.won ? LOST.speed : this.setback.speed;
  }

  get shipVisible() {
    const { state, won, player } = this.world;
    if (state === 'playing' || state === 'paused') return !this.setback.shipGone;
    return this.breaking || (state === 'gameover' && won && player.z > GONE_Z);
  }

  /** Whether the wing on the left (-1) or right (1) side has broken off. */
  wingLost(side: number) {
    if (this.setback.shipGone) return true;
    return this.shown && !this.world.won && this.t >= LOST.wings[side === this.firstSide ? 0 : 1];
  }

  /** How far the broken ship has turned, in radians: faster and faster. */
  get spin() {
    return this.breaking ? -this.firstSide * 1.1 * this.t ** 2 : 0;
  }

  /** Steps the world, and the ending on top of it. */
  update(dt: number) {
    const { world, setback } = this;
    const step = dt * this.speed;
    if (this.shown && !this.menuReady) this.input.consume('Enter');
    const boss = world.state === 'playing' && world.boss && world.boss.dying > 0 ? world.boss : null;
    const breakup = boss && breakupOf(boss);
    const age = breakup ? breakupAge(boss, breakup) : 0;
    if (breakup?.last) {
      // The World counts down its usual time. Giving back a part of every step stretches it.
      boss!.dying += step * (1 - BOSS.deathTime / breakup.time);
      boss!.popCd += step * 0.5; // fewer small blasts, or they would hide the parts
    }
    setback.before(step);
    world.update(step);
    setback.after(dt);
    if (breakup && world.state === 'playing') this.breakBoss(boss!, breakup, age);

    if (world.state !== 'gameover') {
      this.over = this.shown = false;
      if (!this.celebrating) this.fanfare = false;
      else if (world.state === 'playing') {
        this.fireworks(dt);
        if (this.titleShown && !this.fanfare) {
          this.fanfare = true;
          world.sound('victory');
        }
      }
      return;
    }
    if (!this.over) this.begin();
    else if (this.running) {
      const before = this.t;
      this.t += dt;
      const reached = (time: number) => before < time && this.t >= time;
      if (world.won) this.flyOff(dt);
      else this.breakApart(dt, reached);
    } else this.t += dt;
  }

  private begin() {
    const { world } = this;
    this.over = true;
    this.shown = world.won || world.lives <= 0;
    this.t = 0;
    this.popCd = 0;
    if (world.won && this.fanfare) world.sounds = world.sounds.filter((s) => s.type !== 'victory');
    this.firstSide = Math.random() < 0.5 ? -1 : 1;
    this.inTheWay = [];
    this.livesAhead = 0;
    if (world.won) this.catchItems();
    world.player.muzzle = 0; // or a flash of the last shot would stay
    // The fire of the hit clears quickly, or its glow would hide the ship breaking apart.
    if (this.breaking) for (const q of world.effects.particles) q.life *= 0.4;
  }

  /**
   * The World doesn't collect anything after the end, but flying right through an extra life without
   * getting it would be a bad surprise. The score is recorded right away, so this must count now.
   */
  private catchItems() {
    const { world } = this;
    const { player: p } = world;
    const reach = PLAYER.radius + POWERUP.radius;
    this.inTheWay = world.powerUps.filter((u) => !u.dead && Math.abs(u.x - p.x) < reach && u.z < p.z + reach);
    for (const u of this.inTheWay) {
      if (u.kind !== 'life') continue;
      if (world.lives < POWERUP.maxLives) {
        world.lives++;
        world.score += LIFE_BONUS;
        this.livesAhead++;
      } else world.score += POWERUP.bonusScore;
    }
  }

  /** Shows that an item was caught, as soon as the ship gets there. */
  private showCaught() {
    const { world } = this;
    const { effects, player: p } = world;
    for (const u of this.inTheWay) {
      if (u.dead || u.z < p.z - PLAYER.radius) continue;
      u.dead = true;
      if (u.kind === 'life' && this.livesAhead > 0) this.livesAhead--;
      world.lastPickup = u.kind;
      world.pickupCount++;
      world.sound('powerUp', u.x);
      effects.ring(u.x, u.z, POWERUP_COLORS[u.kind], 2.5, 0.3);
      effects.explode(u.x, u.z, POWERUP_COLORS[u.kind], 12, 7);
    }
  }

  /** Explosions for everything that happened to a boss that falls apart in this step. The last one gets bigger ones. */
  private breakBoss(b: Boss, { last, time, parts }: Breakup, before: number) {
    const { world } = this;
    const { effects } = world;
    const { color, glow } = LOOKS[b.world].bosses[b.rank];
    const now = world.boss ? breakupAge(b, { last, time, parts }) : time;
    const reached = (at: number) => before < at && now >= at;
    const size = last ? 1 : 0.7;

    for (const p of parts) {
      if (reached(p.tornAt)) {
        const at = flight(p, b, 0);
        effects.blast(b.x + at.x, b.z + at.z, glow, 0.9 * size);
        effects.addTrauma(0.35 * size);
        world.sound('explosionSmall', b.x + at.x);
      }
      if (reached(p.explodesAt)) {
        const at = flight(p, b, p.explodesAt - p.tornAt);
        effects.blast(b.x + at.x, b.z + at.z, color, 1.3 * size);
        effects.addTrauma(0.2 * size);
        world.sound('explosionSmall', b.x + at.x);
      }
    }

    if (world.boss || !last) return;
    // On top of the explosion that every boss gets.
    effects.blast(b.x, b.z, glow, 4.5, true);
    effects.ring(b.x, b.z, color, 26, 1.3);
    effects.addTrauma(1);
  }

  private breakApart(dt: number, reached: (time: number) => boolean) {
    const { world } = this;
    const { effects, player: p } = world;

    LOST.wings.forEach((time, i) => {
      if (!reached(time)) return;
      const side = i === 0 ? this.firstSide : -this.firstSide;
      effects.blast(p.x + side * 0.7, p.z + 0.4, 0xff8a2b, 0.5);
      effects.addTrauma(0.35);
      world.sound('explosionSmall', p.x);
    });

    if (reached(LOST.explosion)) {
      effects.blast(p.x, p.z, COLORS.player, 3.2, true);
      effects.ring(p.x, p.z, 0xffffff, 16, 0.9);
      effects.addTrauma(1);
      world.sound('explosionBig', p.x);
    }
    if (!this.breaking) return;

    // Without power, it glides on a little and falls back.
    p.x += p.vx * 0.25 * Math.exp(-2 * this.t) * dt;
    p.z += WORLD.scrollSpeed * 0.15 * dt;
    p.thrust = -1;

    this.popCd -= dt;
    if (this.popCd > 0) return;
    this.popCd = rand(0.08, 0.16);
    const x = p.x + rand(-0.9, 0.9);
    const z = p.z + rand(-0.9, 0.9);
    effects.sparks(x, z, 0xff8a2b); // small, so the ship stays visible
    world.sound('pop', x);
  }

  private flyOff(dt: number) {
    const { world } = this;
    const { effects, player: p } = world;
    const flying = this.t - WON.launch;
    if (p.z > GONE_Z) {
      p.bank *= Math.exp(-6 * dt);
      p.thrust += ((flying > 0 ? 1 : -0.6) - p.thrust) * Math.min(1, dt * 6);
      p.z += (flying > 0 ? -40 * flying : 1.5) * dt; // first back a little, to gather speed
      effects.engineTrail(p, dt);
      this.showCaught();
    }
    this.fireworks(dt);
  }

  private fireworks(dt: number) {
    const { world } = this;
    const { effects } = world;
    this.popCd -= dt;
    if (this.popCd > 0) return;
    this.popCd = rand(0.18, 0.34);
    const x = rand(-9, 9);
    const z = rand(-20, 2);
    const color = FIREWORKS[Math.floor(Math.random() * FIREWORKS.length)];
    effects.explode(x, z, color, 26, 13);
    effects.ring(x, z, color, 3.5, 0.45);
    world.sound('pop', x);
  }
}
