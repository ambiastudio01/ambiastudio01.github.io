import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';

const STATIC_ASSETS = [
  'config',
  'assets/icons',
  'manifest.webmanifest',
  'robots.txt',
  '.nojekyll',
  'LICENSE',
];

const ROOT_DIR = import.meta.dirname;

export default defineConfig(() => {
  return {
    base: './',
    plugins: [
      {
        name: 'copy-github-pages-static-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(ROOT_DIR, 'dist');
          if (!fs.existsSync(distDir)) {
            return;
          }
          for (const entry of STATIC_ASSETS) {
            const sourcePath = path.resolve(ROOT_DIR, entry);
            const targetPath = path.resolve(distDir, entry);
            if (!fs.existsSync(sourcePath)) {
              continue;
            }
            const stat = fs.statSync(sourcePath);
            if (stat.isDirectory()) {
              fs.mkdirSync(targetPath, {recursive: true});
              fs.cpSync(sourcePath, targetPath, {recursive: true, force: true});
            } else {
              fs.mkdirSync(path.dirname(targetPath), {recursive: true});
              fs.copyFileSync(sourcePath, targetPath);
            }
          }
          // Provide 404.html matching index.html for resilient GitHub Pages routing
          const indexHtml = path.resolve(distDir, 'index.html');
          const notFoundHtml = path.resolve(distDir, '404.html');
          if (fs.existsSync(indexHtml)) {
            fs.copyFileSync(indexHtml, notFoundHtml);
          }
        },
      },
    ],
    build: {
      outDir: 'dist',
      emptyOutDir: true,
      target: 'es2020',
      sourcemap: false,
      rollupOptions: {
        output: {
          manualChunks(id: string) {
            if (id.includes('node_modules/marked') || id.includes('node_modules/dompurify')) {
              return 'markdown';
            }
            if (id.includes('node_modules/highlight.js')) {
              return 'highlight';
            }
            return undefined;
          },
        },
      },
    },
    resolve: {
      alias: {
        '@': ROOT_DIR,
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
