import { createApp } from 'vue'
import './styles/sanctuary.css'
import App from './App.vue'
import { createAppRouter } from './router.js'
import { applyDocumentLang } from './i18n/index.js'

applyDocumentLang()
createApp(App).use(createAppRouter()).mount('#app')

// Offline support. The worker's scope is this app's folder (/tsugite/), never
// the origin root, which Engawa shares (design §2.3).
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' })
  })
}
