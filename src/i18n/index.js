// Adapted from Engawa (src/i18n/index.js), without per-language pages for now
// (PHASE1.md §1): the one page follows the visitor's chosen language.
import { ref, computed } from 'vue'
import en from './en.js'
import ja from './ja.js'
import id from './id.js'
import { readSetting, writeSetting } from '../services/settings.js'

export const messages = { en, ja, id }
export const LOCALES = Object.keys(messages)

/** Pick the best supported locale from a list of BCP 47 tags. */
export function detectLocale(preferred = []) {
  for (const tag of preferred) {
    const base = String(tag).toLowerCase().split('-')[0]
    if (LOCALES.includes(base)) return base
  }
  return 'en'
}

function lookup(dict, key) {
  return key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), dict)
}

/** Replace {name} placeholders with values from params. */
export function format(template, params = {}) {
  return String(template).replace(/\{(\w+)\}/g, (match, name) =>
    Object.prototype.hasOwnProperty.call(params, name) ? String(params[name]) : match,
  )
}

const initial = readSetting('locale') ?? detectLocale(globalThis.navigator?.languages ?? [])
export const locale = ref(LOCALES.includes(initial) ? initial : 'en')

export function setLocale(next) {
  if (!LOCALES.includes(next)) return
  locale.value = next
  writeSetting('locale', next)
  applyDocumentLang()
}

export function applyDocumentLang() {
  if (!globalThis.document) return
  document.documentElement.lang = locale.value
  document.querySelector('meta[name="description"]')?.setAttribute('content', t('meta.description'))
}

/** Translate a key, falling back to English, then to the key itself. */
export function t(key, params) {
  const value = lookup(messages[locale.value], key) ?? lookup(messages.en, key)
  if (typeof value === 'string') return format(value, params)
  return value ?? key
}

/** Dates in the interface language. */
export function formatDate(ms, options = { dateStyle: 'long' }) {
  return new Intl.DateTimeFormat(locale.value, options).format(new Date(ms))
}

export function useI18n() {
  return { t, locale: computed(() => locale.value), setLocale, LOCALES, messages, formatDate }
}
