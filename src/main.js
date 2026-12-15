import { createApp } from 'vue'
import './styles/sanctuary.css'
import App from './App.vue'
import { createAppRouter } from './router.js'
import { applyDocumentLang } from './i18n/index.js'
import { appRoot, pageLocale } from './i18n/pages.js'
import { watchForUpdates } from './services/updates.js'

applyDocumentLang()
createApp(App).use(createAppRouter()).mount('#app')

// Offline support. The worker lives at the app root (/tsugite/) and covers
// every language's page, including ./ja/ and ./id/, which are one folder
// down. It is never registered at the origin root, which Engawa shares
// (design §2.3).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    const root = appRoot(location.href, pageLocale())
    const registration = navigator.serviceWorker.register(new URL('sw.js', root), { scope: root.pathname })
    registration.catch(() => {}) // Tsugite still works online without the worker.
    watchForUpdates({ registration }) // before the worker can take over
  })
}
