import { resolve } from 'node:path';
import { defineConfig } from 'electron-vite';

export default defineConfig({
  // Всё, кроме electron и модулей Node, попадает в сборку: установщику не нужны node_modules.
  main: { build: { externalizeDeps: false, rollupOptions: { input: resolve('src/main/index.ts') } } },
  preload: {
    build: {
      externalizeDeps: false,
      rollupOptions: { input: resolve('src/preload/index.ts'), output: { format: 'cjs', entryFileNames: '[name].cjs' } },
    },
  },
  renderer: {
    root: 'src/renderer',
    build: { rollupOptions: { input: resolve('src/renderer/index.html') } },
  },
});
