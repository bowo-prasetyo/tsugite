import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { VitePWA } from 'vite-plugin-pwa'
import { localePages, SOCIAL_IMAGE } from './scripts/locale-pages.js'

// Strict Content Security Policy (design §2.4, PHASE1.md §9), copied from
// Engawa. Nothing leaves the origin, so everything is 'self'. Added only to
// the production build because the dev server injects inline styles for HMR.
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data: blob:",
  "font-src 'self'",
  "connect-src 'self'",
  "media-src 'self'",
  "worker-src 'self'",
  "manifest-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ')

function contentSecurityPolicy() {
  return {
    name: 'tsugite-csp',
    apply: 'build',
    transformIndexHtml(html) {
      return html.replace(
        '<meta charset="UTF-8" />',
        `<meta charset="UTF-8" />\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
      )
    },
  }
}

export default defineConfig({
  // Relative base: works at https://<user>.github.io/<repo>/ and any other path.
  base: './',
  plugins: [
    vue(),
    contentSecurityPolicy(),
    localePages(),
    VitePWA({
      registerType: 'autoUpdate',
      // Registered in src/main.js instead: the language pages live one folder
      // down, and the worker must still come from (and cover) the app root.
      injectRegister: false,
      includeAssets: ['icon.svg', 'icon-32.png', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png'],
      manifest: {
        id: './',
        name: 'Tsugite 継手',
        short_name: 'Tsugite',
        description: 'A quiet studio for binding everyday fragments. No accounts, no tracking.',
        start_url: './',
        scope: './',
        display: 'standalone',
        background_color: '#f7f4eb',
        theme_color: '#1f2d4a', // kon indigo, the icon tile (docs/BRAND.md)
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        // Cache names start with "tsugite-" and include this worker's scope, so
        // they never collide with Engawa's on the shared origin (design §2.3).
        cacheId: 'tsugite',
        cleanupOutdatedCaches: true,
        // A new release takes over at once. The plugin only sets these itself
        // when it injects its own registration, which Tsugite does not (see
        // injectRegister above); without them a new version waits until every
        // Tsugite tab is closed. src/services/updates.js then brings open pages
        // up to date.
        skipWaiting: true,
        clientsClaim: true,
        // Precache everything, fonts and prompts included, so Tsugite works fully offline.
        globPatterns: ['**/*.{js,css,html,svg,png,json,woff2}'],
        // Only for link previews on other sites; not needed offline.
        globIgnores: [SOCIAL_IMAGE],
      },
    }),
  ],
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.js'],
  },
})
