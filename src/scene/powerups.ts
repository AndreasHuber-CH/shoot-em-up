import * as THREE from 'three';
import { cssColor } from '../game/color';
import { POWERUP_COLORS, type PowerUpKind } from '../game/config';

const SIZE = 128;

/** The symbol of each power-up, drawn around (0, 0) within about ±30 units. */
const ICONS: Record<PowerUpKind, (g: CanvasRenderingContext2D) => void> = {
  // Double chevron pointing up
  weapon(g) {
    for (const y of [-6, 16]) {
      g.beginPath();
      g.moveTo(-22, y + 8);
      g.lineTo(0, y - 14);
      g.lineTo(22, y + 8);
      g.stroke();
    }
  },
  shield(g) {
    g.beginPath();
    g.moveTo(0, -28);
    g.lineTo(24, -18);
    g.quadraticCurveTo(24, 16, 0, 30);
    g.quadraticCurveTo(-24, 16, -24, -18);
    g.closePath();
    g.fill();
  },
  // Starburst
  bomb(g) {
    g.beginPath();
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const r = i % 2 ? 14 : 31;
      g.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
    }
    g.closePath();
    g.fill();
  },
  // Heart
  life(g) {
    g.beginPath();
    g.moveTo(0, 28);
    g.bezierCurveTo(-46, -4, -22, -36, 0, -13);
    g.bezierCurveTo(22, -36, 46, -4, 0, 28);
    g.fill();
  },
  double(g) {
    g.font = "bold 58px 'Trebuchet MS', system-ui, sans-serif";
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText('×2', 0, 4);
  },
};

/** A round badge in the power-up's color with its symbol. */
export function powerUpTexture(kind: PowerUpKind) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZE;
  const g = canvas.getContext('2d')!;
  const color = cssColor(POWERUP_COLORS[kind]);

  g.translate(SIZE / 2, SIZE / 2);
  g.beginPath();
  g.arc(0, 0, 56, 0, Math.PI * 2);
  g.fillStyle = 'rgba(5, 4, 12, 0.85)';
  g.fill();
  g.lineWidth = 7;
  g.strokeStyle = color;
  g.stroke();

  g.fillStyle = color;
  g.lineWidth = 9;
  g.lineCap = g.lineJoin = 'round';
  ICONS[kind](g);

  // A copy of the pixels and not the canvas itself: phones may wipe canvases while the game is in the
  // background. After that the items would be invisible, and seem to appear only when they're caught.
  const texture = new THREE.DataTexture(g.getImageData(0, 0, SIZE, SIZE).data, SIZE, SIZE);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = true;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}
