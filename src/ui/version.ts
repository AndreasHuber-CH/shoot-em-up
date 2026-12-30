import { i18n } from '../game/i18n.svelte';
import { builtAt } from '../game/update.svelte';

/** When the running version was built, in the current language; null in development. */
export const versionText = () =>
  builtAt && new Intl.DateTimeFormat(i18n.lang, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(builtAt));
