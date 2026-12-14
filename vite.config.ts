import { defineConfig, type Plugin } from 'vite';
import path from 'node:path';
import fs from 'node:fs';

/**
 * GitHub Pages static armor:
 * - relative asset base for project pages
 * - emit .nojekyll and 404.html SPA fallback
 */
function ghPagesPlugin(): Plugin {
  return {
    name: 'gh-pages-static',
    apply: 'build',
    closeBundle() {
      const dist = path.resolve(process.cwd(), 'dist');
      if (!fs.existsSync(dist)) return;
      fs.writeFileSync(path.join(dist, '.nojekyll'), '');
      const index = path.join(dist, 'index.html');
      if (fs.existsSync(index)) {
        fs.copyFileSync(index, path.join(dist, '404.html'));
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [ghPagesPlugin()],
  build: {
    target: 'es2020',
  },
});
