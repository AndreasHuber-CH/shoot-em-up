import * as THREE from 'three';

/** Tilted, this is what makes the top-down view "2.5D". */
export const CAMERA = { fov: 48, near: 1, far: 120 } as const;
export const CAMERA_POS = new THREE.Vector3(0, 27, 19);
export const CAMERA_TARGET = new THREE.Vector3(0, 0, -4);

// How much of the player's offset from center the camera follows (0 = fixed, 1 = locked on).
const FOLLOW_X = 0.3;
const FOLLOW_Z = 0.12;
// The look-at point follows less than the camera, so it also turns slightly: a bit of parallax.
const FOLLOW_TARGET = 0.6;

/** How far the camera moves for a ship at this position. */
export const followOf = (out: THREE.Vector3, ship: { x: number; z: number }) =>
  out.set(ship.x * FOLLOW_X, 0, (ship.z - 5) * FOLLOW_Z);

const target = new THREE.Vector3();
/** @param offset moves everything, for the screen shake */
export function aimCamera(camera: THREE.Camera, follow: THREE.Vector3, offset: THREE.Vector3) {
  camera.position.copy(CAMERA_POS).add(follow).add(offset);
  target.copy(CAMERA_TARGET).addScaledVector(follow, FOLLOW_TARGET).add(offset);
  camera.lookAt(target);
}
