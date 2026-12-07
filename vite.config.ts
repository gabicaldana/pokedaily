import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { readFileSync } from 'node:fs';
import { fileURLToPath, URL } from 'node:url';

/** Public path. GitHub Pages serves the app from /pokedaily/ (set in the deploy workflow). */
const base = process.env.BASE_PATH ?? '/';

const DAY = 24 * 60 * 60;

const { version } = JSON.parse(
  readFileSync(new URL('./package.json', import.meta.url), 'utf8'),
) as {
  version: string;
};

export default defineConfig({
  base,
  define: { __APP_VERSION__: JSON.stringify(version) },
  plugins: [
    react(),
    VitePWA({
      // Show an "update available" prompt instead of swapping versions mid-use.
      registerType: 'prompt',
      includeAssets: ['favicon.svg', 'icons/apple-touch-icon.png'],
      manifest: {
        name: 'PokéDaily',
        short_name: 'PokéDaily',
        description: 'Um Pokémon novo para você a cada dia, com sua Pokédex pessoal.',
        lang: 'pt-BR',
        start_url: base,
        scope: base,
        display: 'standalone',
        orientation: 'portrait',
        background_color: '#f2f0df',
        theme_color: '#f2f0df',
        categories: ['entertainment', 'games'],
        icons: [
          { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
          {
            src: 'icons/maskable-512.png',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'maskable',
          },
        ],
      },
      workbox: {
        // App shell + latin font subsets (other scripts' subsets load on demand).
        globPatterns: ['**/*.{js,css,html,svg,png}', '**/*-latin-*.woff2'],
        maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
        navigateFallback: `${base}index.html`,
        cleanupOutdatedCaches: true,
        runtimeCaching: [
          {
            // Pokémon data barely changes: serve from cache, refresh in background.
            urlPattern: ({ url }) => url.origin === 'https://pokeapi.co',
            handler: 'StaleWhileRevalidate',
            options: {
              cacheName: 'pokeapi',
              expiration: { maxEntries: 600, maxAgeSeconds: 60 * DAY },
              cacheableResponse: { statuses: [200] },
            },
          },
          {
            // Sprites and artwork are immutable.
            urlPattern: ({ url }) =>
              url.origin === 'https://raw.githubusercontent.com' &&
              url.pathname.startsWith('/PokeAPI/sprites/'),
            handler: 'CacheFirst',
            options: {
              cacheName: 'pokemon-images',
              expiration: { maxEntries: 800, maxAgeSeconds: 180 * DAY },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            urlPattern: ({ request }) => request.destination === 'font',
            handler: 'CacheFirst',
            options: {
              cacheName: 'fonts',
              expiration: { maxEntries: 60, maxAgeSeconds: 365 * DAY },
            },
          },
        ],
      },
      devOptions: { enabled: false },
    }),
  ],
  server: {
    // Native fs events occasionally miss rapid successive saves on Windows; polling is reliable.
    watch: { usePolling: true, interval: 250 },
  },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
