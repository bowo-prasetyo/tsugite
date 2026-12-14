// Adapted from Engawa (src/i18n/index.js), with its per-language pages (PHASE1.md §14).
import { ref, computed } from 'vue'
import en from './en.js'
import ja from './ja.js'
import id from './id.js'
import { readSetting, writeSetting } from '../services/settings.js'
import { appRoot, pageLocale, localeHref } from './pages.js'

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

// A language's own page (./ja/, ./id/) shows that language, whatever was
// chosen before: it is what a search result or a shared link promised. The
// root page keeps the saved choice, then the browser's languages.
const initial =
  pageLocale() ?? readSetting('locale') ?? detectLocale(globalThis.navigator?.languages ?? [])
export const locale = ref(LOCALES.includes(initial) ? initial : 'en')

export function setLocale(next) {
  if (!LOCALES.includes(next)) return
  locale.value = next
  writeSetting('locale', next)
  applyDocumentLang()
  showLocaleInAddress(next)
}

/**
 * Move the address to the chosen language's page without reloading, so a
 * reload, bookmark or shared link keeps the language. The hash route stays.
 */
function showLocaleInAddress(next) {
  const doc = globalThis.document
  if (!doc?.location || !globalThis.history?.replaceState) return
  const from = pageLocale(doc)
  const href = localeHref(doc.location.href, from, next)
  if (href !== doc.location.href) {
    try {
      history.replaceState(history.state, '', href)
    } catch {
      return // e.g. a file:// copy, where the address cannot change
    }
  }
  if (next === 'en') delete doc.documentElement.dataset.locale
  else doc.documentElement.dataset.locale = next
}

/**
 * Back and Forward can cross a language switch, because the switch replaced
 * the address in place. Follow the address: a language page shows its
 * language; the root shows the saved choice.
 */
const rootHref = globalThis.document?.location ? appRoot(location.href, pageLocale()).href : null

export function followAddress() {
  const doc = globalThis.document
  if (!rootHref || !doc.location.href.startsWith(rootHref)) return
  const folder = /^([a-z]{2})\//.exec(doc.location.href.slice(rootHref.length))?.[1]
  const page = folder && folder !== 'en' && LOCALES.includes(folder) ? folder : null
  if (page) doc.documentElement.dataset.locale = page
  else delete doc.documentElement.dataset.locale
  const shown = page ?? readSetting('locale') ?? locale.value
  if (LOCALES.includes(shown) && shown !== locale.value) {
    locale.value = shown
    applyDocumentLang()
  }
}

if (rootHref) addEventListener('popstate', followAddress)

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
