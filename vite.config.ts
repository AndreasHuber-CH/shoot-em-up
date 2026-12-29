// @ts-expect-error The project has no Node type definitions.
import { createHash } from 'node:crypto';
// @ts-expect-error The project has no Node type definitions.
import { readdirSync, readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

/**
 * The files that decide how a round plays, besides the level.ts of every world. Not in here:
 * looks, effects and texts, because changing those must not turn existing scores gray, and modes.ts,
 * which only counts for the difficulty that was changed.
 */
const RULE_FILES = ['config', 'world', 'enemies', 'patterns', 'waves', 'bosses', 'director', 'worlds/index'].map((f) => `${f}.ts`);

/** Fills in the shared part of the rules id (see src/game/rules-id.ts) from the files that define the gameplay. */
function rulesId(): Plugin {
  let files: string[] = [];
  return {
    name: 'rules-id',
    configResolved(config) {
      const game = `${config.root}/src/game`;
      const worlds = readdirSync(`${game}/worlds`, { withFileTypes: true })
        .filter((d: { isDirectory(): boolean }) => d.isDirectory())
        .map((d: { name: string }) => `worlds/${d.name}/level.ts`)
        .sort();
      files = [...RULE_FILES, ...worlds].map((f) => `${game}/${f}`);
    },
    transform(code, id) {
      if (!id.endsWith('/src/game/rules-id.ts')) return;
      const hash = createHash('sha256');
      for (const file of files) {
        this.addWatchFile(file); // update the id when tuning the game with the dev server running
        // Same id whether git checked the files out with Windows or Unix line endings.
        hash.update(readFileSync(file, 'utf8').replace(/\r\n/g, '\n'));
      }
      return { code: code.replace('__RULES_ID__', hash.digest('hex').slice(0, 10)), map: null };
    },
  };
}

/** Writes the time of the build into index.html (see src/game/update.svelte.ts). */
function buildTime(): Plugin {
  return {
    name: 'build-time',
    apply: 'build',
    transformIndexHtml: () => [{ tag: 'meta', attrs: { name: 'build-time', content: new Date().toISOString() }, injectTo: 'head' }],
  };
}

export default defineConfig({
  plugins: [rulesId(), buildTime(), svelte()],
  // Relative asset paths, so the build works from any sub-path,
  // e.g. GitHub Pages serves it under /shoot-em-up/.
  base: './',
});
