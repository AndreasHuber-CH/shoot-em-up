import { afterEach, beforeEach, expect, test, vi } from 'vitest';

const RUNNING = '2026-12-30T12:00:00.000Z';
const NEWER = '2026-12-30T12:05:00.000Z';
const OLDER = '2026-12-30T11:00:00.000Z';

const page = (time: string, rules = '') =>
  `<head><meta name="rules" content="${rules}"><meta name="build-time" content="${time}"></head>`;
const answer = (html: string, ok = true) => vi.fn(async () => ({ ok, text: async () => html }));

/** The module as loaded by a page that was built at this time. */
async function load(built: string | null = RUNNING) {
  vi.resetModules();
  vi.stubGlobal('document', { hidden: false, querySelector: () => (built ? { content: built } : null) });
  vi.stubGlobal('location', { href: 'https://example.com/' });
  return import('../src/game/update.svelte');
}

beforeEach(() => void vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

test.each([
  ['a newer version', page(NEWER), true],
  ['the same version', page(RUNNING), false],
  ['an older version', page(OLDER), false],
  ['a page without a time', '<head></head>', false],
])('%s', async (_, html, available) => {
  const { checkForUpdate, update } = await load();
  vi.stubGlobal('fetch', answer(html));
  await checkForUpdate();
  expect(update.available).toBe(available);
});

test('an error page is no update', async () => {
  const { checkForUpdate, update } = await load();
  vi.stubGlobal('fetch', answer(page(NEWER), false));
  await checkForUpdate();
  expect(update.available).toBe(false);
});

test('does not check again at once, but later, and again after being offline', async () => {
  const { checkForUpdate, update } = await load();
  const offline = vi.fn(() => Promise.reject(new Error('offline')));
  vi.stubGlobal('fetch', offline);
  await checkForUpdate();
  await checkForUpdate();
  expect(offline).toHaveBeenCalledTimes(1);

  vi.stubGlobal('fetch', answer(page(NEWER)));
  vi.advanceTimersByTime(11_000);
  await checkForUpdate();
  expect(update.available).toBe(true);
});

test('never checks in development', async () => {
  const { checkForUpdate } = await load(null);
  const fetch = answer(page(NEWER));
  vi.stubGlobal('fetch', fetch);
  await checkForUpdate();
  expect(fetch).not.toHaveBeenCalled();
});

test('tells which rounds can go on after the update', async () => {
  const { checkForUpdate, keepsRound } = await load();
  const { rulesId } = await import('../src/game/rules-id');
  vi.stubGlobal('fetch', answer(page(NEWER, `easy:${rulesId('easy')} hard:other`)));
  await checkForUpdate();
  expect(keepsRound('easy')).toBe(true);
  expect(keepsRound('hard')).toBe(false);
  expect(keepsRound('medium')).toBe(false); // not mentioned

  // An even newer version changes the rules while the first update is still on offer.
  vi.stubGlobal('fetch', answer(page('2026-12-30T12:10:00.000Z', 'easy:other')));
  vi.advanceTimersByTime(11_000);
  await checkForUpdate();
  expect(keepsRound('easy')).toBe(false);
});
