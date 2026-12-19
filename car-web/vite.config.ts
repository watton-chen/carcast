import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  esbuild: {
    drop: ['debugger'],
    legalComments: 'none'
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: 'es2020',
    minify: 'esbuild',
    cssMinify: 'esbuild'
  }
});
