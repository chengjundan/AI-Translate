import { defineConfig } from 'vite';
import { resolve } from 'path';
import { copyFileSync, mkdirSync, existsSync, readdirSync, statSync } from 'fs';

// 复制目录
function copyDir(src, dest) {
  if (!existsSync(dest)) {
    mkdirSync(dest, { recursive: true });
  }
  const entries = readdirSync(src);
  for (const entry of entries) {
    const srcPath = resolve(src, entry);
    const destPath = resolve(dest, entry);
    if (statSync(srcPath).isDirectory()) {
      copyDir(srcPath, destPath);
    } else {
      copyFileSync(srcPath, destPath);
    }
  }
}

// 复制扩展文件的插件
function copyExtensionFiles() {
  return {
    name: 'copy-extension-files',
    closeBundle() {
      const distDir = resolve(__dirname, 'dist');

      // 复制 manifest.json
      copyFileSync(
        resolve(__dirname, 'manifest.json'),
        resolve(distDir, 'manifest.json')
      );

      // 复制 _locales
      if (existsSync(resolve(__dirname, '_locales'))) {
        copyDir(
          resolve(__dirname, '_locales'),
          resolve(distDir, '_locales')
        );
      }

      // 复制 public 到根目录
      if (existsSync(resolve(__dirname, 'public'))) {
        copyDir(
          resolve(__dirname, 'public'),
          distDir
        );
      }

      // 复制 src/styles 目录（包含 tooltip.css 和 common.css）
      const stylesDir = resolve(distDir, 'src/styles');
      if (!existsSync(stylesDir)) {
        mkdirSync(stylesDir, { recursive: true });
      }

      const srcStyles = resolve(__dirname, 'src/styles');
      if (existsSync(srcStyles)) {
        const styleFiles = readdirSync(srcStyles);
        for (const file of styleFiles) {
          copyFileSync(
            resolve(srcStyles, file),
            resolve(stylesDir, file)
          );
        }
      }

      console.log('Extension files copied to dist/');
    }
  };
}

export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        popup: resolve(__dirname, 'src/popup/index.html'),
        options: resolve(__dirname, 'src/options/index.html'),
        background: resolve(__dirname, 'src/background/index.js'),
        content: resolve(__dirname, 'src/content/content.js')
      },
      output: {
        entryFileNames: (chunkInfo) => {
          if (chunkInfo.name === 'background') {
            return 'src/background/index.js';
          }
          if (chunkInfo.name === 'content') {
            return 'src/content/content.js';
          }
          return 'assets/[name]-[hash].js';
        },
        chunkFileNames: 'assets/[name]-[hash].js',
        assetFileNames: 'assets/[name]-[hash][extname]'
      }
    }
  },
  plugins: [copyExtensionFiles()]
});
