import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

export default defineConfig({
  plugins: [svelte()],
  // Relative asset paths, so the build works from any sub-path,
  // e.g. GitHub Pages serves it under /shoot-em-up/.
  base: './',
});
