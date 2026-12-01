import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ command }) => ({
  plugins: [
    react(),
    tailwindcss(),
    // The service worker is generated for production builds only: keying off the
    // command (rather than the mode) means `vite` never loads the plugin or its
    // virtual modules, so dev keeps plain HMR and no stale precache.
    ...(command === 'build'
      ? [
          VitePWA({
            // We drive registration from the app so the update prompt can be a real
            // piece of UI. `skipWaiting` stays off: an open studio is never swapped
            // out from under a recording.
            registerType: 'prompt',
            injectRegister: false,
            // public/manifest.json is hand-written and linked from index.html.
            manifest: false,
            includeAssets: ['icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png'],
            workbox: {
              globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
              maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
              navigateFallback: 'index.html',
              cleanupOutdatedCaches: true,
              clientsClaim: true,
              skipWaiting: false,
              runtimeCaching: [
                {
                  // MediaPipe wasm + the selfie segmenter model: fetched on demand by
                  // the blur/virtual modes, then served from cache forever.
                  urlPattern: /\/wasm\/[^/]+\.(?:js|wasm)$|\/models\/[^/]+\.tflite$/,
                  handler: 'CacheFirst',
                  options: {
                    cacheName: 'openboom-ml-assets',
                    expiration: { maxEntries: 24, maxAgeSeconds: 60 * 60 * 24 * 365 },
                    cacheableResponse: { statuses: [0, 200] },
                  },
                },
                {
                  urlPattern: /\/icons\/[^/]+\.(?:png|svg)$/,
                  handler: 'CacheFirst',
                  options: {
                    cacheName: 'openboom-icons',
                    expiration: { maxEntries: 24, maxAgeSeconds: 60 * 60 * 24 * 90 },
                    cacheableResponse: { statuses: [0, 200] },
                  },
                },
              ],
            },
          }),
        ]
      : []),
  ],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
  },
  worker: {
    format: 'es',
  },
}))
