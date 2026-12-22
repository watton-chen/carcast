import { defineConfig } from 'vite';

export default defineConfig({
  publicDir: false,
  build: {
    outDir: 'sdk-pkg/dist',
    emptyOutDir: true,
    target: 'es2020',
    lib: {
      entry: 'src/sdk/carcast-sdk.ts',
      name: 'CarCast',
      formats: ['es', 'iife'],
      fileName: (format) => (format === 'es' ? 'carcast-sdk.es.js' : 'carcast-sdk.iife.js')
    }
  }
});
