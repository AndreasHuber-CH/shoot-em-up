/**
 * Identifies the version of the gameplay, so scores are only compared with scores made under
 * the same rules. Every difficulty has its own, made of two parts:
 * - a hash of the gameplay files, filled in by the plugin in vite.config.ts. Unlike a git hash it
 *   doesn't change with commits that don't affect the game.
 * - a hash of the numbers of this difficulty in modes.ts, so tuning one leaves the others alone.
 */
import { MODES, type Mode } from './modes.ts'; // with its extension, since vite.config.ts loads this file too

const SHARED = '__RULES_ID__';

/** FNV-1a. Short and good enough to notice a change. */
function hash(text: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
}

/** The id for a given shared part. The build uses this too, see vite.config.ts. */
export const rulesIdFrom = (shared: string, mode: Mode) => `${shared}-${hash(JSON.stringify(MODES[mode]))}`;

export const rulesId = (mode: Mode) => rulesIdFrom(SHARED, mode);
