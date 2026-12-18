import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    target: 'es2020',
    lib: {
      entry: 'src/sdk/carcast-sdk.ts',
      name: 'CarCast',
      formats: ['iife'],
      fileName: () => 'carcast-sdk.js'
    }
  }
});
