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
      includeAssets: ['icon.svg'],
      // Only Latin font subsets are needed offline (PT + EN).
      workbox: { globPatterns: ['**/*.{js,css,html,svg,webmanifest}', 'assets/inter-latin-*.woff2'] },
      manifest: {
        name: 'FluencyOS',
        short_name: 'FluencyOS',
        description: 'Listening e speaking em inglês, todo dia.',
        lang: 'pt-BR',
        display: 'standalone',
        start_url: './',
        theme_color: '#0F1218',
        background_color: '#0F1218',
        icons: [{ src: 'icon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any maskable' }],
      },
    }),
  ],
  test: { environment: 'node' },
})
