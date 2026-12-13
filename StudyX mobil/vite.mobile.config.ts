import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const desktopSrc = path.resolve(__dirname, '../worktrees/StudyX-desktop/src');

export default defineConfig({
  root: path.resolve(__dirname, 'app'),
  base: './',
  resolve: {
    alias: {
      '@': desktopSrc,
    },
  },
  build: {
    outDir: path.resolve(__dirname, 'dist'),
    emptyOutDir: true,
    target: 'es2022',
    chunkSizeWarningLimit: 4500,
  },
});
