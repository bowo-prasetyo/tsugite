// Each language has its own address so search engines can find and index it
// (PHASE1.md §14, copied from Engawa). English lives at the app root; every other language has a
// folder named after its code: ./ja/, ./id/. All of them are built from the
// one index.html (scripts/locale-pages.js), so the app itself is identical.
//
// This module has no imports, so the build script can use it under Node.

export const DEFAULT_LOCALE = 'en'

/** Folder of a language's page, relative to the app root ('' for English). */
export function pagePath(locale) {
  return !locale || locale === DEFAULT_LOCALE ? '' : `${locale}/`
}

/** The language a page was built for (<html data-locale>), or null at the root. */
export function pageLocale(doc = globalThis.document) {
  return doc?.documentElement?.dataset?.locale || null
}

/** The app root for a page URL: one folder up on a language page. */
export function appRoot(href, locale) {
  return new URL(pagePath(locale) ? '../' : './', href)
}

/** The same view (hash route included) on another language's page. */
export function localeHref(href, fromLocale, toLocale) {
  const url = new URL(pagePath(toLocale), appRoot(href, fromLocale))
  url.hash = new URL(href).hash
  return url.href
}

/** Absolute URL of a file in public/data, correct from any language's page. */
export function dataUrl(name, doc = globalThis.document) {
  return new URL(`data/${name}`, appRoot(doc.location.href, pageLocale(doc))).href
}
