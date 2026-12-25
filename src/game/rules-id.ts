/**
 * Identifies the version of the gameplay, so scores are only compared with scores made under
 * the same rules. It's a hash of config.ts and world.ts, filled in by the plugin in
 * vite.config.ts; unlike a git hash it doesn't change with commits that don't affect the game.
 */
export const RULES_ID = '__RULES_ID__';
