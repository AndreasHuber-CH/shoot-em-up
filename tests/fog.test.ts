import { expect, test } from 'vitest';
import * as THREE from 'three';
import { flying, flyingGlow, FOG_MIX } from '../src/scene/fog';

/** The shader after the patch, as three.js would compile it. */
function shaderOf(material: THREE.Material) {
  const shader = { uniforms: {} as Record<string, unknown>, fragmentShader: THREE.ShaderLib.basic.fragmentShader };
  material.onBeforeCompile(shader as unknown as THREE.WebGLProgramParametersWithUniforms, null as unknown as THREE.WebGLRenderer);
  return shader;
}

// An update of three.js could change these parts, and the fog would silently cover everything again.
test('the fog in the shaders of three.js can still be changed', () => {
  expect(THREE.ShaderChunk.fog_fragment).toContain(FOG_MIX);
  for (const material of [flying(new THREE.MeshBasicMaterial()), flyingGlow(new THREE.MeshBasicMaterial())]) {
    const { uniforms, fragmentShader } = shaderOf(material);
    expect(uniforms).toHaveProperty('flyingFog');
    expect(fragmentShader).toContain('uniform float flyingFog;');
    expect(fragmentShader).toContain('fogFactor * flyingFog )');
    expect(fragmentShader).not.toContain('#include <fog_fragment>');
  }
});

test('both kinds get a shader of their own', () => {
  const keys = [flying(new THREE.MeshBasicMaterial()), flyingGlow(new THREE.MeshBasicMaterial())].map((m) => m.customProgramCacheKey());
  expect(new Set(keys).size).toBe(2);
});
