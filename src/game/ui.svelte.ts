import type { Mode, PowerUpKind } from './config';
import type { BossRank } from './entities';
import type { GameState } from './world';

/** Reactive mirror of the values the HTML HUD shows. Synced from the World every frame. */
export const ui = $state({
  state: 'menu' as GameState,
  /** The difficulty of this round. */
  mode: 'medium' as Mode,
  /** The round ended with a victory. */
  won: false,
  /** The round just ended: the ship explodes or flies off before the results come up. */
  ending: false,
  /** GAME OVER or VICTORY is written over the ending. */
  endingTitle: false,
  score: 0,
  /** What points are multiplied with, to one decimal. */
  multiplier: 1,
  /** ×2 items collected this game; a change restarts the animation of the multiplier. */
  doubles: 0,
  lives: 0,
  level: 1,
  worldIndex: 0,
  /** The boss on screen, and its health from 1 to 0. */
  boss: null as BossRank | null,
  bossHealth: 0,
  /** The boss that's about to appear. */
  bossWarning: null as BossRank | null,
  /** Index into WEAPON_LEVELS. */
  weapon: 0,
  lastPickup: 'weapon' as PowerUpKind,
  /** Pickups this game; a change means "show the message for lastPickup". */
  pickupCount: 0,
  /** Lives lost this game; a change means "show the life lost message". */
  livesLost: 0,
  settingsOpen: false,
  /** False while the window is in the background: rendering, animations and sound all stop then. */
  active: typeof document === 'undefined' || !document.hidden,
  menuReady: false,
  /** Show touch controls and texts. Starts from the device type, then follows the last input used. */
  touch: typeof matchMedia !== 'undefined' && matchMedia('(pointer: coarse)').matches,
});

/** Sliders go up to this many steps. */
export const SLIDER_STEPS = 10;
/** The step that plays at the volume the sounds were designed for, and the default; higher boosts. */
const DESIGN_STEP = 8;
/** Percent per step of the sensitivity. The default is the fourth step, 100%. */
export const SENSITIVITY_STEP = 25;

const DEFAULTS = {
  bloom: true,
  /** Only while playing, see take-over.svelte.ts. */
  fullscreen: true,
  /** On or off. The level stays, so it's the same again afterwards. */
  effects: true,
  music: true,
  effectsLevel: DESIGN_STEP,
  musicLevel: DESIGN_STEP,
  /** Of steering with a finger, a trackpad or the mouse. */
  sensitivityLevel: 100 / SENSITIVITY_STEP,
};
/** The two kinds of sound, each with a switch and a level. */
export type SoundKind = 'effects' | 'music';
/** Settings with a level. */
export type Slider = SoundKind | 'sensitivity';
type Settings = typeof DEFAULTS;

const STORAGE_KEY = 'shmup.settings';

function load(): Settings {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    const out = { ...DEFAULTS };
    for (const k of Object.keys(DEFAULTS) as (keyof Settings)[]) {
      if (typeof saved[k] === typeof DEFAULTS[k]) (out as Record<string, unknown>)[k] = saved[k];
    }
    // From a version where "sound" switched off everything.
    if (saved.sound === false) out.effects = out.music = false;
    return out;
  } catch {
    return { ...DEFAULTS };
  }
}

/** Player-adjustable settings, remembered in this browser. */
export const settings = $state(load());

export function saveSettings() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // storage blocked: settings just last for this session
  }
}

/** Slider step → gain factor. Squared, because loudness is perceived roughly that way. */
export const volumeGain = (step: number) => (step / DESIGN_STEP) ** 2;

export const isSoundOn = (kind: SoundKind) => settings[kind] && settings[`${kind}Level`] > 0;

/** The volume of this kind of sound as a gain factor, 1 = as designed. */
export const soundGain = (kind: SoundKind) => (isSoundOn(kind) ? volumeGain(settings[`${kind}Level`]) : 0);

export function toggleSound(kind: SoundKind) {
  const on = !isSoundOn(kind);
  settings[kind] = on;
  if (on && settings[`${kind}Level`] === 0) settings[`${kind}Level`] = DESIGN_STEP;
}

/** Choose a level up to SLIDER_STEPS. This also switches a sound on. Only sounds go down to 0. */
export function setLevel(slider: Slider, level: number) {
  const isSound = slider !== 'sensitivity';
  if (isSound) settings[slider] = true;
  settings[`${slider}Level`] = Math.max(isSound ? 0 : 1, Math.min(SLIDER_STEPS, level));
}

/** Turn it up (1) or down (-1) a step. */
export const changeLevel = (slider: Slider, step: number) => setLevel(slider, settings[`${slider}Level`] + step);

/** What finger and mouse movements are multiplied with, 1 = as designed. */
export const steeringFactor = () => (Math.max(1, Math.min(SLIDER_STEPS, settings.sensitivityLevel)) * SENSITIVITY_STEP) / 100;
