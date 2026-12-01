/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  base: './',
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'icon-192.png', 'icon-512.png'],
      // Only Latin font subsets are needed offline (PT + EN).
      workbox: { globPatterns: ['**/*.{js,css,html,svg,webmanifest}', 'assets/inter-latin-*.woff2', 'assets/nunito-latin-*.woff2'] },
      manifest: {
        name: 'FluencyOS',
        short_name: 'FluencyOS',
        description: 'Listening e speaking em inglês, todo dia.',
        lang: 'pt-BR',
        display: 'standalone',
        id: './',
        start_url: './',
        scope: './',
        orientation: 'portrait',
        categories: ['education'],
        theme_color: '#0F1218',
        background_color: '#0F1218',
        // PNGs are what Android packagers (PWABuilder) and older launchers need; the SVG stays for crisp scaling.
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' },
        ],
      },
    }),
  ],
  test: { environment: 'node' },
})
