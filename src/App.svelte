<script lang="ts">
  import { Canvas } from '@threlte/core';
  import { onDestroy } from 'svelte';
  import { music } from './audio/music';
  import { sfx } from './audio/sfx';
  import { Input } from './game/input';
  import { settings } from './game/ui.svelte';
  import { World } from './game/world';
  import Scene from './scene/Scene.svelte';
  import Hud from './ui/Hud.svelte';

  const input = new Input();
  const world = new World(input);

  onDestroy(() => input.dispose());

  function onKeyDown(e: KeyboardEvent) {
    sfx.unlock(); // audio may only start after a user gesture
    if (e.repeat) return;
    if (e.code === 'KeyB') settings.bloom = !settings.bloom;
    if (e.code === 'KeyM') settings.sound = !settings.sound;
    if (e.code === 'KeyN') settings.music = !settings.music;
  }

  $effect(() => {
    sfx.muted = !settings.sound;
    music.setEnabled(settings.sound && settings.music);
  });
</script>

<svelte:window onkeydown={onKeyDown} />

<main>
  <!-- Portrait play area, like a classic vertical shooter. -->
  <div class="stage">
    <Canvas shadows renderMode="always">
      <Scene {world} />
    </Canvas>
    <Hud />
  </div>
</main>

<style>
  main {
    height: 100%;
    display: grid;
    place-items: center;
  }

  .stage {
    position: relative;
    aspect-ratio: 3 / 4;
    height: min(100vh, calc(100vw * 4 / 3));
    overflow: hidden;
    box-shadow: 0 0 60px rgba(53, 232, 255, 0.15);
  }
</style>
