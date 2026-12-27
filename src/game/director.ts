/**
 * Plays the script of a level: which waves come for how long, and when the bosses appear.
 * The script is fixed for each world, but every wave is a random pick from one of its lists.
 */
import { MODES, WAVES, type Mode } from './config';
import { spawnGuard } from './bosses';
import type { Boss, BossRank, Enemy, ScriptState, Sim } from './entities';
import { WORLDS, worldIndexForLevel } from './worlds';
import type { ScriptStep, WaveChoice } from './worlds/types';

/** Seconds from the end of the waves to the boss. The warning shows meanwhile. */
export const BOSS_WARNING_TIME = 2.5;
/** Seconds of quiet after a boss. */
const BREATHER = 2;
/** The same after the very last boss: long enough to catch what it dropped. */
const LAST_BREATHER = 4;

export const newScript = (): ScriptState => ({ step: 0, t: 0, waveCd: 1, bossCame: false });

const secondsOf = (step: ScriptStep) => ('waves' in step ? step.seconds : 0);

/** How much of the level's waves is done, 0..1. Boss fights don't count, however long they take. */
export function progress(level: number, s: ScriptState) {
  const { script } = WORLDS[worldIndexForLevel(level)].level;
  const total = script.reduce((sum, step) => sum + secondsOf(step), 0);
  const done = script.slice(0, s.step).reduce((sum, step) => sum + secondsOf(step), 0);
  const current = s.step < script.length ? Math.min(s.t, secondsOf(script[s.step])) : 0;
  return (done + current) / total;
}

/** The boss that's about to appear, if any. */
export function announcedBoss(level: number, s: ScriptState): BossRank | null {
  const step = WORLDS[worldIndexForLevel(level)].level.script[s.step];
  return step && 'boss' in step && !s.bossCame ? step.boss : null;
}

/** In some modes, the special enemies of all worlds mix in. */
function choices(level: number, mode: Mode, list: string): WaveChoice[] {
  const own = WORLDS[worldIndexForLevel(level)].level.waves[list];
  if (!MODES[mode].mixedEnemies) return own;
  const guests = WORLDS.filter((_, i) => i !== worldIndexForLevel(level)).map((w) => ({ weight: 0.6, wave: w.level.signature }));
  return [...own, ...guests];
}

function sendWave(sim: Sim, list: string) {
  const options = choices(sim.level, sim.mode, list).map((c) => ({
    wave: c.wave,
    weight: c.weight * (c.growing ? sim.difficulty : 1),
  }));
  let r = Math.random() * options.reduce((sum, o) => sum + o.weight, 0);
  (options.find((o) => (r -= o.weight) <= 0) ?? options[0]).wave(sim);
}

/** What the director needs from the World, on top of what enemies need. */
export interface Stage extends Sim {
  readonly script: ScriptState;
  readonly boss: Boss | null;
  readonly enemies: Enemy[];
  spawnBoss(rank: BossRank): void;
  /** Or the end of the game, after the last level. */
  nextLevel(): void;
}

export function updateScript(stage: Stage, dt: number) {
  const s = stage.script;
  const { script } = WORLDS[worldIndexForLevel(stage.level)].level;
  const step = script[s.step];
  s.t += dt;

  if (!step) {
    if (s.t > (stage.level < WORLDS.length ? BREATHER : LAST_BREATHER)) stage.nextLevel();
  } else if ('waves' in step) {
    s.waveCd -= dt;
    if (s.waveCd <= 0) {
      const { base, perDifficulty, min } = WAVES.interval;
      const interval = Math.max(min, base - stage.difficulty * perDifficulty);
      s.waveCd = (interval / (step.pace ?? 1) / MODES[stage.mode].wavePace) * (0.8 + Math.random() * 0.4);
      sendWave(stage, step.waves);
    }
    if (s.t >= step.seconds) nextStep(s);
  } else if (!s.bossCame) {
    if (s.t === dt) stage.sound('bossWarning');
    if (s.t >= BOSS_WARNING_TIME) {
      s.bossCame = true;
      stage.spawnBoss(step.boss);
    }
  } else if (!stage.boss) {
    nextStep(s);
    s.waveCd = BREATHER;
  } else if (stage.boss.dying <= 0) {
    replaceGuards(stage, stage.boss, dt);
  }
}

/** Also sends the first ones, right after the boss has appeared. */
function replaceGuards(stage: Stage, boss: Boss, dt: number) {
  const rules = MODES[stage.mode].bossGuards;
  if (!rules) return;
  for (const place of boss.guards) {
    if (stage.enemies.some((e) => e.guard === place.side && !e.dead)) place.cd = rules.replacedAfter;
    else if ((place.cd -= dt) <= 0) spawnGuard(stage, boss, place.side);
  }
}

/** Go on with the next step of the script. */
export function nextStep(s: ScriptState) {
  s.step++;
  s.t = 0;
  s.waveCd = Math.max(s.waveCd, 0);
  s.bossCame = false;
}
