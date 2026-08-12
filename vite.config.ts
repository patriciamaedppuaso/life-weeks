import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  server: {
    // Fixed, dedicated port so restarting the dev server never silently lands on
    // a different port. Browser storage (IndexedDB included) is scoped to
    // protocol+host+port — a port that drifts between restarts (e.g. Vite's
    // default fallback to 5174/5175/... when 5173 is taken by another project)
    // makes every restart look like a brand new site with no saved settings.
    port: 5180,
    strictPort: true,
    // Bind on the LAN so the phone can reach it at http://<your-computer-ip>:5180
    // for the installed home-screen PWA, at that same stable address every time.
    host: true,
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg'],
      manifest: {
        name: 'Life in Weeks',
        short_name: 'LifeWeeks',
        description: 'Your life as a GitHub-style activity grid, one cell per week.',
        theme_color: '#0F6E56',
        background_color: '#ffffff',
        display: 'standalone',
        start_url: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico}'],
      },
    }),
  ],
})
