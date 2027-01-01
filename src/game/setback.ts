/**
 * A short break after a lost life: the ship bursts in slow motion, and after a moment the next one
 * flies in from below. Nothing shoots until it's there.
 *
 * This lives outside world.ts on purpose, like finale.ts: every change there turns all scores gray.
 * It isn't saved either, so a restored round simply goes on with a whole ship.
 */
import type { World } from './world';

/**
 * Seconds since the hit, in real time. The ship must be able to shoot before anything new arrives:
 * that takes PLAYER.respiteTime, but counted in the slowed down time of the World.
 */
export const SETBACK = {
  /** Almost a standstill, so the hit sinks in. */
  freeze: 0.15,
  /** The next ship comes into view, and the game gets back to its normal speed. */
  arrive: 0.8,
  /** It's in its place and shoots. */
  end: 1.3,
  freezeSpeed: 0.1,
  slowSpeed: 0.35,
  /** The torn-off wings shrink away during the last seconds before the next ship comes. */
  wingsFade: 0.25,
} as const;

export class Setback {
  /** Seconds since the life was lost. */
  private t = Infinity;
  private livesLost = 0;

  constructor(private world: World) {}

  get active() {
    return this.t < SETBACK.end;
  }

  /** How fast the game runs, 1 = normal. */
  get speed() {
    const { freeze, arrive, end, freezeSpeed, slowSpeed } = SETBACK;
    if (this.t < freeze) return freezeSpeed;
    if (this.t < arrive) return slowSpeed;
    if (this.t < end) return slowSpeed + ((1 - slowSpeed) * (this.t - arrive)) / (end - arrive);
    return 1;
  }

  /** The old ship is gone, and the next one isn't there yet. */
  get shipGone() {
    return this.t < SETBACK.arrive;
  }

  /** Size of the torn-off wings, 1 = normal. */
  get wingSize() {
    return this.shipGone ? Math.min(1, (SETBACK.arrive - this.t) / SETBACK.wingsFade) : 1;
  }

  /** How far the next ship still has to fly: 1 = it's below the screen, 0 = in its place. */
  get arrival() {
    if (!this.active) return 0;
    return Math.min(1, (SETBACK.end - this.t) / (SETBACK.end - SETBACK.arrive)) ** 3;
  }

  /** Call before every step of the World, with the time that it will take. */
  before(step: number) {
    const { player, effects } = this.world;
    effects.engineOff = this.active;
    if (!this.active) return;
    player.muzzle = 0;
    player.fireCd = Math.max(player.fireCd, step + 1e-6);
  }

  /** Call after every step of the World, with the real time. */
  after(dt: number) {
    const { world } = this;
    if (world.state === 'paused') return;
    // The last life has an ending of its own.
    if (world.state !== 'playing') this.t = Infinity;
    else if (world.livesLost > this.livesLost) {
      this.t = 0;
      const { x, z } = world.player;
      world.effects.blast(x, z, 0xff8a2b, 1.6);
    } else if (world.livesLost < this.livesLost) this.t = Infinity; // a new round
    else this.t += dt;
    this.livesLost = world.livesLost;
  }
}
