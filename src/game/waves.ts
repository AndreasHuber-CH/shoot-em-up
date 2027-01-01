/** Formations: each wave brings a group of enemies in from the top of the screen. */
import { FIELD } from './config';
import type { Sim } from './entities';

export type Wave = (sim: Sim) => void;

const rand = (min: number, max: number) => min + Math.random() * (max - min);

export const droneColumn =
  (count = 5): Wave =>
  (sim) => {
    const x = rand(-FIELD.halfWidth + 2, FIELD.halfWidth - 2);
    for (let i = 0; i < count; i++) sim.spawnEnemy('drone', x, FIELD.spawnZ - i * 2.4, i * 0.6);
  };

/** A wide row, the middle first. */
export const droneRow =
  (count = 6): Wave =>
  (sim) => {
    const span = FIELD.halfWidth * 1.6;
    for (let i = 0; i < count; i++) {
      const x = -span / 2 + (span * i) / (count - 1);
      sim.spawnEnemy('drone', x, FIELD.spawnZ - Math.abs(i - (count - 1) / 2) * 1.5);
    }
  };

/** Two or three weavers crossing each other. */
export const weavers = (): Wave => (sim) => {
  const count = Math.random() < 0.5 ? 2 : 3;
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * 5;
    sim.spawnEnemy('weaver', x, FIELD.spawnZ - i * 1.5, i * Math.PI);
  }
};

export const heavy = (): Wave => (sim) => {
  sim.spawnEnemy('heavy', rand(-6, 6), FIELD.spawnZ - 2);
};

/** An arrowhead flying in tip first. */
export const droneV =
  (wings = 3): Wave =>
  (sim) => {
    const x = rand(-4, 4);
    for (let i = -wings; i <= wings; i++) sim.spawnEnemy('drone', x + i * 1.9, FIELD.spawnZ - Math.abs(i) * 1.8);
  };

/** Two columns down both sides at once. */
export const pincer =
  (count = 4): Wave =>
  (sim) => {
    for (const side of [-1, 1]) {
      for (let i = 0; i < count; i++) sim.spawnEnemy('drone', side * 7.5, FIELD.spawnZ - i * 2.2, i * 0.6);
    }
  };

/** A diagonal line, one after the other from left to right or back. */
export const stairs =
  (count = 6): Wave =>
  (sim) => {
    const side = Math.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < count; i++) {
      sim.spawnEnemy('drone', side * (-8 + (16 * i) / (count - 1)), FIELD.spawnZ - i * 2);
    }
  };

/** A heavy with drones around it. */
export const escort = (): Wave => (sim) => {
  const x = rand(-4, 4);
  sim.spawnEnemy('heavy', x, FIELD.spawnZ - 2);
  for (const dx of [-5, -3, 3, 5]) sim.spawnEnemy('drone', x + dx, FIELD.spawnZ - 1);
};

/** Neon City */
export const darts =
  (count = 3): Wave =>
  (sim) => {
    const x = rand(-3, 3);
    for (let i = 0; i < count; i++) {
      sim.spawnEnemy('dart', x + (i - (count - 1) / 2) * 5, FIELD.spawnZ - i * 3, i % 2 ? -3 : 0);
    }
  };

/** Desert Canyon: all from the same side, at different heights. */
export const raiders =
  (count = 3): Wave =>
  (sim) => {
    const side = Math.random() < 0.5 ? 1 : -1;
    for (let i = 0; i < count; i++) sim.spawnEnemy('raider', side * (FIELD.halfWidth + 9 + i * 3.5), -23 + i * 3.5);
  };

/** Frozen Sea */
export const frostOrbs =
  (count = 2): Wave =>
  (sim) => {
    const x = rand(-2, 2);
    for (let i = 0; i < count; i++) {
      sim.spawnEnemy('frost', x + (i - (count - 1) / 2) * 7, FIELD.spawnZ - 2 - i * 3, i * 2);
    }
  };

/** Orbital Station */
export const snipers =
  (count = 2): Wave =>
  (sim) => {
    const x = rand(-2, 2);
    for (let i = 0; i < count; i++) {
      sim.spawnEnemy('sniper', x + (i - (count - 1) / 2) * 9, FIELD.spawnZ - i * 6, i % 2 ? -2 : 0);
    }
  };

/** Volcano */
export const embers =
  (count = 3): Wave =>
  (sim) => {
    const x = rand(-2, 2);
    for (let i = 0; i < count; i++) {
      sim.spawnEnemy('ember', x + (i - (count - 1) / 2) * 5, FIELD.spawnZ - 1.5 - i * 2.5, i * 2);
    }
  };

/** Alien Jungle */
export const pods =
  (count = 2): Wave =>
  (sim) => {
    const x = rand(-2, 2);
    for (let i = 0; i < count; i++) {
      sim.spawnEnemy('pod', x + (i - (count - 1) / 2) * 7, FIELD.spawnZ - 2 - i * 3, i * 2);
    }
  };
