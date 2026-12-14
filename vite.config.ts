import { defineConfig, type ConfigEnv, type UserConfig } from 'vite'
// @ts-expect-error The same packaging utility runs from Node.
import { desktopHdPlugin } from './scripts/desktop/hd-package.mjs'
import react from '@vitejs/plugin-react'
import { compactMapsPlugin } from './scripts/pack-local-maps'
import path from 'path'
import mediaRelease from './src/data/media-release.json'
// @ts-expect-error The packaging utility also runs as a standalone Node ES module.
import { assertPinnedMediaRevision, MAX_DESKTOP_BYTES, MAX_WEB_BYTES, readAllPlayableFrontSpriteIds, readPlayableFrontSpriteIds, webAssetsPlugin } from './scripts/package-web-assets.mjs'
// @ts-expect-error Shared Node build utility; emitted runtime data has a typed virtual module.
import { nativeRuntimeManifestPlugin } from './scripts/native-runtime-manifest.mjs'
// @ts-expect-error Node packaging module is shared with the release checks.
import { separateDesktopResources } from './scripts/separate-desktop-resources.mjs'

// Cambia base se pubblichi su GitHub Pages sotto /Arkamon-Beta/.
// Il workflow .github/workflows/ci.yml setta GITHUB_PAGES=true al build.
export function createGameConfig({ command, mode }: ConfigEnv): UserConfig {
  const hd = mode === 'desktop-hd' || mode === 'desktop-hd-sample'
  const web = !hd && process.env.GITHUB_PAGES === 'true' && mode !== 'desktop'
  const bounded = command === 'build' && !hd
  const mediaRevision = bounded ? assertPinnedMediaRevision(process.env.VITE_MEDIA_REVISION ?? mediaRelease.revision, mediaRelease) : ''
  return {
  plugins: [react(), desktopHdPlugin(__dirname, hd, mode === 'desktop-hd-sample'), compactMapsPlugin(), nativeRuntimeManifestPlugin(__dirname), ...(bounded ? [webAssetsPlugin(__dirname, mediaRevision, mode === 'desktop'
    ? (output: string) => separateDesktopResources({ output, resources: path.resolve(__dirname, 'dist-desktop-resources'), alreadySeparated: true }) : undefined,
    mode === 'desktop' ? path.resolve(__dirname, 'dist-desktop-resources') : undefined,
    // Il tetto di 900 MiB vale per GitHub Pages; l'installer Windows porta le risorse locali senza quel limite.
    mode === 'desktop' ? MAX_DESKTOP_BYTES : MAX_WEB_BYTES, mode === 'desktop')] : [])],
  publicDir: 'public',
  define: { 'import.meta.env.VITE_MEDIA_REVISION': JSON.stringify(mediaRevision), 'import.meta.env.VITE_SPLIT_MEDIA': JSON.stringify(bounded),
    'import.meta.env.VITE_LOCAL_FRONT_SPRITE_IDS': JSON.stringify(mode === 'desktop' ? readAllPlayableFrontSpriteIds(__dirname) : readPlayableFrontSpriteIds(__dirname)) },
  base: web ? '/Arkamon-Beta/' : '/',
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      '@data': path.resolve(__dirname, './src/data'),
      '@engine': path.resolve(__dirname, './src/engine'),
      '@store': path.resolve(__dirname, './src/store'),
      '@components': path.resolve(__dirname, './src/components'),
      '@scenes': path.resolve(__dirname, './src/scenes'),
      '@types': path.resolve(__dirname, './src/types'),
    },
  },
  server: {
    port: 3000,
    open: true,
    // Reports and desktop codegen contain HTML. Building or collecting evidence
    // must not reload a live game or an unrelated animation harness.
    watch: { ignored: ['**/output/**', '**/test-results/**', '**/playwright-report/**', '**/src-tauri/target/**', '**/dist/**', '**/dist-desktop/**', '**/dist-desktop-resources/**'] },
  },
  build: {
    // Every release uses the validated package. Source videos and full atlases
    // are retained in the repository and never embedded in the executable.
    copyPublicDir: false,
    manifest: true,
    ...(hd ? { outDir: 'dist-desktop-hd' } : mode === 'desktop' ? { outDir: 'dist-desktop' } : {}),
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks: {
          react: ['react', 'react-dom'],
          motion: ['framer-motion'],
          zustand: ['zustand'],
          // Reti dei pallini delle mappe locali (5 dicembre 2026): dati senza dipendenze, in un pezzo a parte
          // caricato insieme all'ingresso, così il file d'ingresso resta nel budget di avvio.
          'local-maps': ['./src/data/localMaps.ts'],
        },
      },
    },
  },
  }
}
export default defineConfig(createGameConfig)
