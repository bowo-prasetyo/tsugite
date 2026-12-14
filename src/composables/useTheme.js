// Copied from Engawa (src/composables/useTheme.js).
import { ref, watchEffect } from 'vue'
import { readSetting, writeSetting } from '../services/settings.js'

export const THEMES = ['auto', 'day', 'night']
const theme = ref(THEMES.includes(readSetting('theme')) ? readSetting('theme') : 'auto')

watchEffect(() => {
  if (!globalThis.document) return
  const root = document.documentElement
  if (theme.value === 'auto') root.removeAttribute('data-theme')
  else root.dataset.theme = theme.value
})

export function useTheme() {
  function setTheme(next) {
    if (!THEMES.includes(next)) return
    theme.value = next
    writeSetting('theme', next)
  }
  return { theme, setTheme, THEMES }
}
