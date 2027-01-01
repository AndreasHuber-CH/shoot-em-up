import * as THREE from 'three';

/**
 * How much of the fog reaches whatever flies, 0..1: see `fog.flying` in the look.ts of a world.
 * Shared by all materials below, and updated in Atmosphere.svelte.
 */
export const flyingFog = { value: 1 };

const FOG = THREE.ShaderChunk.fog_fragment;
/** The end of the line in three.js that mixes in the fog. */
export const FOG_MIX = 'fogColor, fogFactor )';

function patch<M extends THREE.Material>(material: M, mix: string) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.flyingFog = flyingFog;
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <fog_pars_fragment>', '#include <fog_pars_fragment>\nuniform float flyingFog;')
      .replace('#include <fog_fragment>', FOG.replace(FOG_MIX, mix));
  };
  material.customProgramCacheKey = () => mix;
  return material;
}

/** For things in the air: they get only a part of the fog, so they stand out from a bright one. */
export const flying = <M extends THREE.Material>(material: M) => patch(material, 'fogColor, fogFactor * flyingFog )');

/**
 * The same for additive blending. Here the fog only takes light away: its color would be added to the
 * picture, even where the effect itself is black and should be invisible.
 */
export const flyingGlow = <M extends THREE.Material>(material: M) => patch(material, 'vec3( 0.0 ), fogFactor * flyingFog )');
