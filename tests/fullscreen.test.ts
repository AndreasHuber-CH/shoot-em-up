import { expect, test } from 'vitest';
import { fullscreenGain } from '../src/game/fullscreen';

const PHONE = [412, 915];
const LAPTOP = [1536, 864];

// Screen, inside of the window, and width of the window with its frame.
test.each([
  ['upright phone', PHONE, [412, 780], 412, 1, 1],
  ['phone on its side', [915, 412], [915, 330], 915, 1.2, 1.3],
  ['upright tablet', [820, 1180], [820, 1070], 820, 1, 1.05],
  ['upright 3:4 tablet', [768, 1024], [768, 950], 768, 1.05, 1.1],
  ['laptop', LAPTOP, [1536, 730], 1536, 1.15, 1.25],
  ['laptop, page at 125%', LAPTOP, [1229, 584], 1536, 1.15, 1.25],
  ['laptop, page at 80%', LAPTOP, [1920, 912], 1536, 1.15, 1.25],
  ['laptop, small window', LAPTOP, [700, 500], 700, 1.7, 1.8],
  ['laptop, in full screen already', LAPTOP, LAPTOP, 1536, 1, 1],
])('full screen on a %s', (_, [w, h], [width, height], outer, min, max) => {
  const gain = fullscreenGain({ width: w, height: h }, { width, height }, outer);
  expect(gain).toBeGreaterThanOrEqual(min - 0.001);
  expect(gain).toBeLessThanOrEqual(max + 0.001);
});
