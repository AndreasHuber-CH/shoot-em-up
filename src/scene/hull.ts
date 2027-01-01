import * as THREE from 'three';
import { flying } from './fog';

/** One material for all enemies, so a new kind never has to compile a shader mid-game. */
export const hullMaterial = new THREE.MeshStandardMaterial({
  color: 0xffffff,
  emissive: 0x220a18,
  flatShading: true,
  metalness: 0.2,
  roughness: 0.5,
});

/** Bosses stay at the far end, where the fog of some worlds would hide them. */
export const bossMaterial = hullMaterial.clone();
bossMaterial.fog = false;
flying(hullMaterial);

/** Color of a hull: white when just hit, flickering between white-hot and dark when about to explode. */
export function hullColor(out: THREE.Color, base: THREE.Color, o: { flash: number; dying: number }) {
  if (o.dying > 0) {
    if (Math.random() < 0.5) out.setRGB(2.5, 2.5, 2.5);
    else out.copy(base).multiplyScalar(0.35);
  } else if (o.flash > 0) out.setRGB(2.2, 2.2, 2.2);
  else out.copy(base);
}
