import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import pkg from './package.json' with { type: 'json' };

// 不引 @types/node，只取构建时需要的一个环境变量
const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env || {};

// 打成一个 IIFE 脚本 + 一个 CSS：外壳把它们当作界面包的 js / css 注入页面（不支持 ES module 和动态加载）。
export default defineConfig({
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    // 发测试版时 CI 会带上构建号（例如 2.0.0-alpha.1+15），每次发布版本号都不同，手机才认得出有更新
    __MI_UI_VERSION__: JSON.stringify(env.MI_UI_VERSION || pkg.version),
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
    emptyOutDir: true,
    cssCodeSplit: false,
    assetsInlineLimit: Number.MAX_SAFE_INTEGER,
    lib: {
      entry: 'src/main.tsx',
      name: 'MiWorldUI',
      formats: ['iife'],
      fileName: () => 'mi-ui.js',
      cssFileName: 'mi-ui',
    },
  },
});
