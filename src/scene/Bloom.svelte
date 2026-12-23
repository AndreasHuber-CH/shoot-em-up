<!--
  Bloom post-processing: bright pixels (bullets, flames, explosions, hit flashes)
  bleed light into their surroundings, which makes the neon look actually glow.
  While mounted, it takes over rendering from Threlte's default render task.
-->
<script lang="ts">
  import { useTask, useThrelte } from '@threlte/core';
  import * as THREE from 'three';
  import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
  import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
  import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
  import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
  import { onMount } from 'svelte';

  interface Props {
    /** How strong the glow is. */
    strength?: number;
    /** How far the glow spreads (0..1). */
    radius?: number;
    /** Brightness above which pixels start to glow. */
    threshold?: number;
  }

  let { strength = 0.65, radius = 0.42, threshold = 0.76 }: Props = $props();

  const { renderer, scene, camera, size, renderStage, autoRender } = useThrelte();

  // The composer renders into half-float buffers, so colors brighter than 1.0
  // survive until the bloom pass. OutputPass applies tone mapping + sRGB at the end.
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera.current);
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(256, 256), 0, 0, 0);
  composer.addPass(renderPass);
  composer.addPass(bloomPass);
  composer.addPass(new OutputPass());

  $effect(() => {
    bloomPass.strength = strength;
    bloomPass.radius = radius;
    bloomPass.threshold = threshold;
  });

  $effect(() => {
    renderPass.camera = $camera;
  });

  $effect(() => {
    composer.setPixelRatio(renderer.getPixelRatio());
    composer.setSize($size.width, $size.height);
  });

  onMount(() => {
    const before = autoRender.current;
    autoRender.set(false);
    return () => {
      autoRender.set(before);
      composer.dispose();
    };
  });

  useTask((dt) => composer.render(dt), { stage: renderStage, autoInvalidate: false });
</script>
