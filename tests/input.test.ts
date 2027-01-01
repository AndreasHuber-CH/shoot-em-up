import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { Input } from '../src/game/input';

/** A page of 900 × 800 pixels, so the play area is 600 wide. The browser may refuse to capture the mouse. */
function openPage({ refusals = 0, supported = true } = {}) {
  const window = Object.assign(new EventTarget(), { innerWidth: 900, innerHeight: 800 });
  const document = Object.assign(new EventTarget(), {
    pointerLockElement: null as object | null,
    documentElement: {} as { requestPointerLock?: () => Promise<void> },
    exitPointerLock() {
      document.pointerLockElement = null;
      document.dispatchEvent(new Event('pointerlockchange'));
    },
  });
  const request = vi.fn(async () => {
    if (refusals-- > 0) throw new Error('refused');
    document.pointerLockElement = document.documentElement;
    document.dispatchEvent(new Event('pointerlockchange'));
  });
  if (supported) document.documentElement.requestPointerLock = request;
  vi.stubGlobal('window', window);
  vi.stubGlobal('document', document);
  const send = (type: string, values: object) => window.dispatchEvent(Object.assign(new Event(type), values));
  return { input: new Input(), document, request, send };
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test('the mouse only steers and fires while it is captured', async () => {
  const { input, send } = openPage();
  send('mousemove', { movementX: 60, movementY: 30 });
  expect(input.dragDelta).toEqual({ x: 0, z: 0 });
  expect(input.fire).toBe(false);

  await input.captureMouse();
  send('mousemove', { movementX: 60, movementY: 30 });
  send('mousemove', { movementX: 60, movementY: -90 });
  expect(input.dragDelta.x).toBeCloseTo(0.2);
  expect(input.dragDelta.z).toBeCloseTo(-0.1);
  expect(input.fire).toBe(true);

  input.releaseMouse();
  expect(input.fire).toBe(false);
});

test('holding Space always fires, and releasing it stops', async () => {
  const { input, send } = openPage();
  for (const mouse of [false, true]) {
    if (mouse) {
      await input.captureMouse();
      send('mousemove', { movementX: 20, movementY: 0 });
      expect(input.fire).toBe(true);
    }
    send('keydown', { code: 'Space' });
    expect(input.fire).toBe(true);
    if (mouse) send('mousemove', { movementX: 20, movementY: 0 });
    send('keyup', { code: 'Space' });
    expect(input.fire).toBe(false);
  }
});

test('the mouse fires once it clearly moves, not when a resting finger trembles', async () => {
  const { input, send } = openPage();
  await input.captureMouse();
  for (let i = 0; i < 50; i++) send('mousemove', { movementX: i % 2 ? 2 : -2, movementY: 0 });
  expect(input.fire).toBe(false);
  send('mousemove', { movementX: 5, movementY: 0 });
  send('mousemove', { movementX: 5, movementY: 0 });
  expect(input.fire).toBe(true);
});

test('arrow keys steer while the mouse is captured', async () => {
  const { input, send } = openPage();
  await input.captureMouse();
  send('keydown', { code: 'ArrowLeft' });
  expect(input.moveX).toBe(-1);
});
test('capturing is tried again, since browsers refuse it right after Esc', async () => {
  const { input, request } = openPage({ refusals: 3 });
  const done = input.captureMouse();
  await vi.runAllTimersAsync();
  await done;
  expect(input.mouse).toBe(true);
  expect(request).toHaveBeenCalledTimes(4);
});

test.each([{ refusals: 99 }, { supported: false }])('gives up when it is impossible: %o', async (page) => {
  const { input } = openPage(page);
  const done = input.captureMouse();
  await vi.runAllTimersAsync();
  await done;
  expect(input.mouse).toBe(false);
});

test('the Esc that released the mouse is not also a key press', async () => {
  const { input, document, send } = openPage();
  await input.captureMouse();
  document.exitPointerLock();
  send('keydown', { code: 'Escape' });
  expect(input.wasPressed('Escape')).toBe(false);
  vi.advanceTimersByTime(1000);
  send('keydown', { code: 'Escape' });
  expect(input.wasPressed('Escape')).toBe(true);
});

test('a finger steers and fires while it is down', () => {
  const { input, send } = openPage();
  const finger = { pointerId: 1, pointerType: 'touch' };
  send('pointerdown', { ...finger, clientX: 100, clientY: 100 });
  send('pointermove', { ...finger, clientX: 160, clientY: 100 });
  expect(input.dragDelta.x).toBeCloseTo(0.1);
  expect(input.fire).toBe(true);
  send('pointerup', finger);
  expect(input.fire).toBe(false);
});

test('a higher sensitivity steers further, but firing starts at the same movement', async () => {
  const { input, send } = openPage();
  input.sensitivity = 2;
  const finger = { pointerId: 1, pointerType: 'touch' };
  send('pointerdown', { ...finger, clientX: 100, clientY: 100 });
  send('pointermove', { ...finger, clientX: 160, clientY: 130 });
  expect(input.dragDelta.x).toBeCloseTo(0.2);
  expect(input.dragDelta.z).toBeCloseTo(0.1);
  send('pointerup', finger);
  input.endFrame();

  await input.captureMouse();
  send('mousemove', { movementX: 6, movementY: 0 });
  expect(input.dragDelta.x).toBeCloseTo(0.02);
  expect(input.fire).toBe(false);
  send('mousemove', { movementX: 6, movementY: 0 });
  expect(input.fire).toBe(true);
});
