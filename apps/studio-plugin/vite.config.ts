import { defineConfig } from 'vite';
import solidPlugin from '@solidjs/vite-plugin';
import { resolve } from 'node:path';

export default defineConfig({
  plugins: [solidPlugin()],
  resolve: {
    alias: {
      'solid-js/web': '@solidjs/web',
    },
  },
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
  },
  build: {
    target: 'es2022',
    outDir: 'dist',
    emptyOutDir: true,
    cssCodeSplit: false,
    lib: {
      entry: resolve(__dirname, 'src/index.tsx'),
      formats: ['es'],
      fileName: () => 'index.js',
    },
    rollupOptions: {
      output: {
        inlineDynamicImports: true,
      },
    },
  },
});
