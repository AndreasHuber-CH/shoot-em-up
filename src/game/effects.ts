/**
 * Everything that only looks good: particles, shockwave rings, wreckage, burn marks, light
 * flashes and screen shake. Nothing in here changes how a round plays, except that rings carry
 * the damage that world.ts deals as they spread.
 */
import { COLORS, FIELD, WORLD } from './config';
import type { Enemy, Player } from './entities';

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
  hitBoss: boolean;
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

const rand = (min: number, max: number) => min + Math.random() * (max - min);

/** Remove entries flagged `dead` in place (no new array each frame). */
export function compact<T extends { dead: boolean }>(arr: T[]) {
  let j = 0;
  for (let i = 0; i < arr.length; i++) if (!arr[i].dead) arr[j++] = arr[i];
  arr.length = j;
}

export class Effects {
  particles: Particle[] = [];
  rings: Ring[] = [];
  debris: Debris[] = [];
  scorches: Scorch[] = [];
  /** One shared point light that flashes at the latest big explosion. */
  blastLight = { x: 0, z: 0, power: 0 };
  /** Screen shake amount, 0..1. The camera shakes by trauma², so small hits stay subtle. */
  trauma = 0;
  /** Fractional particles carried over between frames for the engine trail. */
  /** No trail behind the ship, because it isn't there. */
  engineOff = false;
  private trailAcc = 0;

  addTrauma(amount: number) {
    this.trauma = Math.min(1, this.trauma + amount);
  }

  /** @param onWave called for every ring that deals damage, as it spreads. */
  update(dt: number, onWave: (ring: Ring) => void) {
    this.updateParticles(dt);
    this.updateRings(dt, onWave);
    this.updateGround(dt);
    this.blastLight.power *= Math.exp(-10 * dt);

    compact(this.particles);
    compact(this.rings);
    compact(this.debris);
    compact(this.scorches);
  }

  /**
   * A full explosion: particle burst, core flash, shockwave ring, debris, a scorch mark
   * on the ground and a light flash. `size` ~1 for a drone, ~2.6 for a heavy.
   * `major` blasts (the player, heavies) get a wide shockwave, strong light and big scorch;
   * minor ones keep the particles and debris but stay local so they don't flood the screen.
   */
  blast(x: number, z: number, color: number, size: number, major = false, damage = 0) {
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

  ring(x: number, z: number, color: number, radius: number, life: number, damage = 0, scored = true) {
    this.rings.push({ x, z, life, maxLife: life, radius, color, damage, scored, hits: [], hitBoss: false, dead: false });
  }

  explode(x: number, z: number, color: number, count: number, speed: number) {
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

  sparks(x: number, z: number, color: number) {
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
  muzzleFlash(x: number, z: number, size: number) {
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

  /**
   * Particles streaming out of the engine. More, faster and longer-lived at full throttle,
   * so the trail stretches out when moving forward and shrinks to a wisp when pulling back.
   */
  engineTrail(p: Player, dt: number) {
    if (this.engineOff) return;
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

  private updateRings(dt: number, onWave: (ring: Ring) => void) {
    for (const r of this.rings) {
      r.life -= dt;
      r.z += WORLD.scrollSpeed * 0.5 * dt;
      if (r.life <= 0) r.dead = true;
      else if (r.damage > 0) onWave(r);
    }
  }

  /** Wreckage and burn marks. */
  private updateGround(dt: number) {
    const scroll = WORLD.scrollSpeed;
    const floor = WORLD.groundY;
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
  }
}
