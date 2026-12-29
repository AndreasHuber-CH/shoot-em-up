<script lang="ts">
  import { Canvas } from '@threlte/core';
  import { onDestroy, untrack } from 'svelte';
  import { music } from './audio/music';
  import { sfx } from './audio/sfx';
  import { Finale } from './game/finale';
  import { Input } from './game/input';
  import { i18n, toggleLang } from './game/i18n.svelte';
  import { recordScore } from './game/players.svelte';
  import { clearSavedRound, pauseAndSave, restoreRound } from './game/save';
  import { saveSettings, settings, ui, volumeGain } from './game/ui.svelte';
  import { checkForUpdate } from './game/update.svelte';
  import { World } from './game/world';
  import Scene from './scene/Scene.svelte';
  import AudioDebug from './ui/AudioDebug.svelte';
  import Hud from './ui/Hud.svelte';

  /** Milliseconds between checks for a new version while the menu stays open. */
  const UPDATE_INTERVAL = 5 * 60_000;

  /** Add ?debug to the URL to see audio diagnostics, e.g. on a phone. */
  const debug = new URLSearchParams(location.search).has('debug');

  const input = new Input();
  const world = new World(input);
  const finale = new Finale(world, input);
  restoreRound(world);

  // Esc releases a captured mouse. The browser keeps that key press to itself, so pause here.
  input.onMouseReleased = () => pauseAndSave(world);
  onDestroy(() => input.dispose());

  /** The mouse steers next to the keyboard. The browser may refuse at first, so every key press and click tries again. */
  async function useMouse() {
    if (ui.state !== 'playing' || ui.touch || input.mouse) return;
    await input.captureMouse();
    if (world.state !== 'playing') input.releaseMouse();
  }

  function onPointer(e: PointerEvent) {
    if (e.type === 'pointerdown') {
      ui.touch = e.pointerType !== 'mouse';
      ui.active = true; // in case the browser didn't report the focus
      useMouse();
    }
    if (ui.active) sfx.unlock(); // iOS only unlocks audio inside a touch/click handler
  }

  // Leaving the game (another tab or app, a locked phone, a reload) pauses and saves the round.
  function onLeave() {
    pauseAndSave(world);
    ui.active = false;
  }
  const onReturn = () => (ui.active = !document.hidden);
  function onVisibility() {
    if (document.hidden) onLeave();
    // On a computer, a visible window may still be in the background. Phones don't always report focus.
    else if (ui.touch || document.hasFocus()) onReturn();
  }

  function onKeyDown(e: KeyboardEvent) {
    ui.active = true;
    sfx.unlock(); // audio may only start after a user gesture
    ui.touch = false;
    if (e.repeat) return;
    if (e.code !== 'KeyP' && e.code !== 'Escape') useMouse(); // these two are about to pause
    // Toggles go by the letter printed on the key (e.key), so they match the help text
    // on any layout: on AZERTY, M sits where QWERTY has the comma.
    const key = e.key.toLowerCase();
    if (key === 'b') settings.bloom = !settings.bloom;
    if (key === 'm') settings.sound = !settings.sound;
    if (key === 'n') settings.music = !settings.music;
    if (key === 'l') toggleLang();
  }

  $effect(() => {
    document.documentElement.lang = i18n.lang;
  });

  // The mouse steers while playing, but the menus need its pointer.
  $effect(() => {
    if (ui.state === 'playing') untrack(useMouse);
    else input.releaseMouse();
  });

  // Only a paused round is kept: once it goes on or ends, the saved one is out of date.
  $effect(() => {
    if (ui.state === 'paused') pauseAndSave(world);
    else if (ui.state !== 'menu') clearSavedRound();
  });

  $effect(() => {
    if (ui.state === 'gameover') untrack(() => recordScore(ui.score, ui.level, ui.mode, ui.won));
  });

  // Only in the menu, where an update interrupts nothing.
  $effect(() => {
    if (ui.state !== 'menu' || !ui.active) return;
    untrack(checkForUpdate);
    const timer = setInterval(checkForUpdate, UPDATE_INTERVAL);
    return () => clearInterval(timer);
  });

  $effect(() => {
    sfx.setActive(ui.active);
    music.setActive(ui.active);
  });

  $effect(() => {
    sfx.muted = !settings.sound;
    sfx.volume = volumeGain(settings.sfxVolume);
    sfx.setMasterVolume(volumeGain(settings.masterVolume));
    music.setEnabled(settings.sound && settings.music);
    music.setVolume(volumeGain(settings.musicVolume));
    saveSettings();
  });
</script>

<svelte:window
  onkeydown={onKeyDown}
  onpointerdown={onPointer}
  onpointerup={onPointer}
  onblur={onLeave}
  onfocus={onReturn}
  onpagehide={onLeave}
  onpageshow={onVisibility}
/>
<svelte:document onvisibilitychange={onVisibility} />

<main>
  <!-- Portrait play area, like a classic vertical shooter. -->
  <div class="stage">
    <Canvas shadows renderMode="always">
      <Scene {world} {finale} />
    </Canvas>
    <Hud {world} {input} />
  </div>
</main>
{#if debug}
  <AudioDebug />
{/if}

<style>
  main {
    height: 100%;
    display: grid;
    place-items: center;
  }

  /* Tall phone screens: play area at the top, so the empty space below is
     room for the thumb (dragging works anywhere on the screen). */
  @media (max-aspect-ratio: 3/4) {
    main {
      place-items: start center;
      padding-top: env(safe-area-inset-top);
      box-sizing: border-box;
    }
  }

  .stage {
    position: relative;
    aspect-ratio: 3 / 4;
    height: min(100dvh, calc(100vw * 4 / 3));
    overflow: hidden;
    box-shadow: 0 0 60px rgba(53, 232, 255, 0.15);
  }
</style>
