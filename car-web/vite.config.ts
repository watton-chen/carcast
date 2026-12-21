import { defineConfig } from 'vite';

export default defineConfig({
  base: '/',
  plugins: [
    {
      name: 'strip-unused-draco-inline-urls',
      transform(code, id) {
        if (!id.includes('DRACOLoader.js')) return null;
        // 我们使用离线 /draco/ 下的 glTF 专用精简 WASM 解码器（245 KB），
        // 剥离 Three.js 默认静态引用的 1.3 MB 冗余 fallback JS 与双份 WASM
        return code.replace(
          /new URL\(\s*['"]\.\.\/libs\/draco\/[^'"]+['"]\s*,\s*import\.meta\.url\s*\)\.toString\(\)/g,
          "''"
        );
      }
    }
  ],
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
