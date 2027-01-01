import { afterEach, describe, expect, test, vi } from 'vitest';
import { fakeStorage } from './helpers';

afterEach(() => void vi.unstubAllGlobals());

/** The module as loaded by a page with these saved settings. */
async function load(saved?: unknown) {
  vi.resetModules();
  fakeStorage(saved === undefined ? {} : { 'shmup.settings': saved });
  return import('../src/game/ui.svelte');
}

const DEFAULTS = { bloom: true, fullscreen: true, effects: true, music: true, effectsLevel: 8, musicLevel: 8, sensitivityLevel: 4 };
const OLD = { bloom: true, sound: true, music: true, masterVolume: 8, sfxVolume: 8, musicVolume: 8 };

describe('saved settings', () => {
  test.each([
    ['nothing', undefined, {}],
    ['damaged', '{oops', {}],
    ['current ones', { ...DEFAULTS, music: false, effectsLevel: 3 }, { music: false, effectsLevel: 3 }],
    ['old ones, untouched', OLD, {}],
    ['old ones: levels start over, bloom stays', { ...OLD, sfxVolume: 4, bloom: false }, { bloom: false }],
    ['old ones without sound', { ...OLD, sound: false }, { effects: false, music: false }],
    ['old ones without music', { ...OLD, music: false }, { music: false }],
  ])('%s', async (_, saved, expected) => {
    const { settings } = await load(saved);
    expect({ ...settings }).toEqual({ ...DEFAULTS, ...expected });
  });
});

describe('sound', () => {
  test('switching off and on keeps the level', async () => {
    const { settings, soundGain, toggleSound } = await load({ ...DEFAULTS, musicLevel: 4 });
    toggleSound('music');
    expect([soundGain('music'), settings.musicLevel, soundGain('effects')]).toEqual([0, 4, 1]);
    toggleSound('music');
    expect(soundGain('music')).toBe(0.25);
  });

  test('changing the level switches it on', async () => {
    const { changeLevel, isSoundOn, settings, toggleSound } = await load();
    toggleSound('effects');
    changeLevel('effects', -1);
    expect([isSoundOn('effects'), settings.effectsLevel]).toEqual([true, 7]);
  });

  test('choosing a level switches it on and stays within the bar', async () => {
    const { isSoundOn, setLevel, settings, toggleSound } = await load();
    toggleSound('music');
    setLevel('music', 3);
    expect([isSoundOn('music'), settings.musicLevel]).toEqual([true, 3]);
    setLevel('music', 99);
    expect(settings.musicLevel).toBe(10);
  });

  test('0% counts as off, and switching on goes back to the default', async () => {
    const { changeLevel, isSoundOn, settings, toggleSound } = await load();
    for (let i = 0; i < 12; i++) changeLevel('effects', -1);
    expect([isSoundOn('effects'), settings.effectsLevel]).toEqual([false, 0]);
    toggleSound('effects');
    expect([isSoundOn('effects'), settings.effectsLevel]).toEqual([true, 8]);
  });
});

test('the sensitivity starts at 100% and stays between 25% and 250%', async () => {
  const { changeLevel, setLevel, settings, steeringFactor } = await load();
  expect(steeringFactor()).toBe(1);
  changeLevel('sensitivity', 1);
  expect(steeringFactor()).toBe(1.25);
  setLevel('sensitivity', 0);
  expect(steeringFactor()).toBe(0.25);
  setLevel('sensitivity', 99);
  expect(steeringFactor()).toBe(2.5);
  settings.sensitivityLevel = -5; // damaged
  expect(steeringFactor()).toBe(0.25);
});
