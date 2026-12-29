/**
 * Notices when a newer version of the game was published. Browsers and the web server may keep the
 * page for a while, and phones reopen it without loading anything, so an old version can stay
 * around for long.
 *
 * Every build writes its time into index.html (see vite.config.ts). The page itself is what's
 * checked, not a separate version file: that one could arrive before the page it announces.
 */

/** Milliseconds between two checks, at least. */
const MIN_INTERVAL = 60_000;

/** When the game in this HTML was built, as an ISO time; null in development. */
export const buildTimeOf = (html: string) => /<meta name="build-time" content="([^"]+)"/.exec(html)?.[1] ?? null;

/** When the running version was built. */
export const builtAt =
  typeof document === 'undefined' ? null : (document.querySelector<HTMLMetaElement>('meta[name="build-time"]')?.content ?? null);

export const update = $state({ available: false });

let lastCheck = -Infinity;

/** Look for a newer version, unless that was done just now. */
export async function checkForUpdate() {
  if (!builtAt || update.available || Date.now() - lastCheck < MIN_INTERVAL) return;
  lastCheck = Date.now();
  try {
    // 'reload' skips the browser's cache and also refreshes it, so the update gets the new page.
    const response = await fetch(location.href, { cache: 'reload' });
    if (!response.ok) return;
    const published = buildTimeOf(await response.text());
    // Only newer ones: some servers may still deliver the version before this one.
    if (published && Date.parse(published) > Date.parse(builtAt)) update.available = true;
  } catch {
    // offline: the next check may work
  }
}

export const applyUpdate = () => location.reload();
