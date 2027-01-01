import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

const MONTH_SECONDS = 30 * 24 * 60 * 60

// https://vite.dev/config/
export default defineConfig({
  base: './', // relative paths so the build works on GitHub Pages
  plugins: [
    react(),
    VitePWA({
      registerType: 'prompt', // UpdatePrompt.jsx registers it and asks before reloading
      injectRegister: false,
      manifest: false, // it's public/manifest.webmanifest
      workbox: {
        globPatterns: ['**/*.{js,css,html,png,webmanifest}'],
        // Open Food Facts and OpenCV are left out on purpose: barcode lookups
        // are private, and OpenCV is about 10 MB.
        runtimeCaching: [
          {
            // Network first: mealdb.js treats each response as fresh for a day,
            // so it must not be handed an old copy while online.
            urlPattern: /^https:\/\/www\.themealdb\.com\/api\//,
            handler: 'NetworkFirst',
            options: {
              cacheName: 'mealdb-api',
              expiration: { maxEntries: 300, maxAgeSeconds: MONTH_SECONDS },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            urlPattern: /^https:\/\/www\.themealdb\.com\/images\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'mealdb-images',
              // CORS, because browsers count unreadable responses as several MB each
              fetchOptions: { mode: 'cors', credentials: 'omit' },
              expiration: { maxEntries: 200, maxAgeSeconds: MONTH_SECONDS, purgeOnQuotaError: true },
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
})
