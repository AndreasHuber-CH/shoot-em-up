/**
 * Notices when a newer version of the game was published. Browsers and the web server may keep the
 * page for a while, and phones reopen it without loading anything, so an old version can stay
 * around for long.
 *
 * Every build writes its time into index.html (see vite.config.ts). The page itself is what's
 * checked, not a separate version file: that one could arrive before the page it announces.
 *
 * It also has the rules ids of the new version, because a paused round only survives the update if
 * its rules stay the same (see save.ts).
 */
import type { Mode } from './modes';
import { rulesId } from './rules-id';

/** Milliseconds between two checks, at least. */
const MIN_INTERVAL = 10_000;
/** Milliseconds between checks while a screen that offers updates stays open. */
const WATCH_INTERVAL = 5 * 60_000;

/** When the game in this HTML was built, as an ISO time; null in development. */
export const buildTimeOf = (html: string) => /<meta name="build-time" content="([^"]+)"/.exec(html)?.[1] ?? null;

/** The rules id of every difficulty in this HTML. */
const rulesOf = (html: string): Partial<Record<string, string>> =>
  Object.fromEntries((/<meta name="rules" content="([^"]+)"/.exec(html)?.[1] ?? '').split(' ').map((entry) => entry.split(':')));

/** When the running version was built. */
export const builtAt =
  typeof document === 'undefined' ? null : (document.querySelector<HTMLMetaElement>('meta[name="build-time"]')?.content ?? null);

export const update = $state({ available: false, rules: {} as Partial<Record<string, string>> });

/** Whether a round of this difficulty can go on after the update. If in doubt, it can't. */
export const keepsRound = (mode: Mode) => update.rules[mode] === rulesId(mode);

let lastCheck = -Infinity;

/**
 * Look for a newer version, unless that was done just now. This goes on after one was found: the
 * next one may have other rules.
 */
export async function checkForUpdate() {
  if (!builtAt || Date.now() - lastCheck < MIN_INTERVAL) return;
  lastCheck = Date.now();
  try {
    // 'reload' skips the browser's cache and also refreshes it, so the update gets the new page.
    const response = await fetch(location.href, { cache: 'reload' });
    if (!response.ok) return;
    const html = await response.text();
    const published = buildTimeOf(html);
    // Only newer ones: some servers may still deliver the version before this one.
    if (published && Date.parse(published) > Date.parse(builtAt)) Object.assign(update, { available: true, rules: rulesOf(html) });
  } catch {
    // offline: the next check may work
  }
}

/** Check now and from time to time, until the returned function is called. */
export function watchForUpdate() {
  checkForUpdate();
  const timer = setInterval(checkForUpdate, WATCH_INTERVAL);
  return () => clearInterval(timer);
}

export const applyUpdate = () => location.reload();
