// @ts-expect-error The project has no Node type definitions.
import { createHash } from 'node:crypto';
// @ts-expect-error The project has no Node type definitions.
import { readFileSync } from 'node:fs';
import { defineConfig, type Plugin } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

/** Fills in RULES_ID (see src/game/rules-id.ts) from the files that define the gameplay. */
function rulesId(): Plugin {
  let files: string[] = [];
  return {
    name: 'rules-id',
    configResolved(config) {
      files = ['config.ts', 'world.ts'].map((f) => `${config.root}/src/game/${f}`);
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

export default defineConfig({
  plugins: [rulesId(), svelte()],
  // Relative asset paths, so the build works from any sub-path,
  // e.g. GitHub Pages serves it under /shoot-em-up/.
  base: './',
});
