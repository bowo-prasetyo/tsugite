import { ref } from 'vue'

/** True once a new version has taken over but this page still runs the old one. */
export const updateReady = ref(false)

const HOUR = 60 * 60 * 1000

/**
 * Keep an open page in step with new releases.
 *
 * The service worker serves the saved copy of Tsugite straight away and
 * fetches any newer version in the background; that version takes over at
 * once (skipWaiting and clientsClaim), but the page already on screen keeps
 * running the old code. So when a new version takes over:
 * - if nothing has been typed on this page yet, reload into it quietly;
 * - otherwise set `updateReady`, so a notice can offer a reload, and never
 *   throw away a half-written scrap or verse.
 * The very first install changes nothing: that page is already the newest.
 * A page left open asks for updates again when it comes back into view,
 * at most once an hour. `registration` may be the promise register() returns.
 */
export function watchForUpdates({
  container = navigator.serviceWorker,
  registration,
  reload = () => location.reload(),
  target = globalThis,
  doc = globalThis.document,
  now = () => Date.now(),
} = {}) {
  const hadController = Boolean(container.controller)
  let typed = false
  let reloading = false
  let lastCheck = now()

  const onInput = () => { typed = true }
  const onChange = () => {
    if (!hadController || reloading) return
    if (typed) {
      updateReady.value = true
      return
    }
    reloading = true
    reload()
  }
  const onVisible = () => {
    if (doc.visibilityState !== 'visible' || now() - lastCheck < HOUR) return
    lastCheck = now()
    Promise.resolve(registration).then((r) => r?.update?.()).catch(() => {})
  }

  target.addEventListener('input', onInput, true)
  container.addEventListener('controllerchange', onChange)
  doc.addEventListener('visibilitychange', onVisible)
  return () => {
    target.removeEventListener('input', onInput, true)
    container.removeEventListener('controllerchange', onChange)
    doc.removeEventListener('visibilitychange', onVisible)
  }
}
