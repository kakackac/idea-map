import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'

const FONTS =
  '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Gaegu:wght@400;700&family=Nanum+Pen+Script&family=IBM+Plex+Sans+KR:wght@400;700&display=swap">'

/**
 * `npm run build:preview` — the whole app as one HTML file (dist-preview/index.html) for sharing a quick look.
 * Differences from the real build: fonts come from Google Fonts, and the route is kept in memory.
 */
export default defineConfig({
  mode: 'preview',
  plugins: [
    react(),
    viteSingleFile(),
    {
      name: 'preview-fonts',
      enforce: 'pre',
      resolveId(id, importer) {
        if (id === './fonts' && importer?.endsWith('/src/main.tsx')) return fileURLToPath(new URL('./src/fonts.preview.ts', import.meta.url))
      },
      transformIndexHtml: (html) => html.replace('</title>', '</title>' + FONTS).replace(/<link rel="icon"[^>]*>/, ''),
    },
  ],
  build: { outDir: 'dist-preview' },
})
