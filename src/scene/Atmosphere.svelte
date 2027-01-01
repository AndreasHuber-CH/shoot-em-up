<!--
  Sky, fog and lights, driven by the blended look of the current world.
-->
<script lang="ts">
  import { T, useTask, useThrelte } from '@threlte/core';
  import * as THREE from 'three';
  import { getGameContext } from './context';
  import { flyingFog } from './fog';
  import { look, lookDirector } from './look';

  const { world, worldTask } = getGameContext();
  const { scene } = useThrelte();

  const background = new THREE.Color();
  const fog = new THREE.Fog(0x000000, 30, 70);
  scene.background = background;
  scene.fog = fog;

  let hemi = $state<THREE.HemisphereLight>();
  let sun = $state<THREE.DirectionalLight>();

  useTask(
    (dt) => {
      lookDirector.update(world.worldIndex, dt);
      background.copy(look.background);
      fog.color.copy(look.fog);
      fog.near = look.fogNear;
      fog.far = look.fogFar;
      flyingFog.value = look.fogFlying;
      if (hemi) {
        hemi.color.copy(look.sky);
        hemi.groundColor.copy(look.groundLight);
        hemi.intensity = look.hemi;
      }
      if (sun) {
        sun.color.copy(look.sun);
        sun.intensity = look.sunIntensity;
        sun.position.copy(look.sunPos);
      }
    },
    { after: worldTask },
  );
</script>

<T.HemisphereLight bind:ref={hemi} />
<T.DirectionalLight
  bind:ref={sun}
  castShadow
  oncreate={(light) => {
    const cam = light.shadow.camera;
    cam.left = -30;
    cam.right = 30;
    cam.top = 30;
    cam.bottom = -40;
    cam.far = 90;
    cam.updateProjectionMatrix();
    light.shadow.mapSize.set(2048, 2048);
    light.shadow.bias = -0.0005;
  }}
/>
