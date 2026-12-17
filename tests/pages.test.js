// Adapted from Engawa (tests/pages.test.js).
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { appRoot, dataUrl, localeHref, pageLocale, pagePath } from '../src/i18n/pages.js'
import {
  DICTIONARIES,
  OG_LOCALE,
  PAGE_LOCALES,
  PRERENDER,
  languageHref,
  localizeHtml,
  resolveSiteUrl,
  sitemapXml,
} from '../scripts/locale-pages.js'

const SITE = 'https://example.org/tsugite/'
// Shaped like Vite's output for index.html: relative asset paths.
const BUILT = readFileSync('index.html', 'utf8').replace(
  '<script type="module" src="./src/main.js"></script>',
  '<script type="module" crossorigin src="./assets/index-abc.js"></script>',
)

describe('language page addresses', () => {
  it('puts English at the root and other languages in their own folder', () => {
    expect(pagePath('en')).toBe('')
    expect(pagePath('ja')).toBe('ja/')
    expect(pagePath('id')).toBe('id/')
  })

  it('finds the app root from any language page', () => {
    expect(appRoot('https://example.org/tsugite/#/notebook', null).href).toBe('https://example.org/tsugite/')
    expect(appRoot('https://example.org/tsugite/ja/#/notebook', 'ja').href).toBe('https://example.org/tsugite/')
    expect(appRoot('https://example.org/tsugite/id/index.html', 'id').href).toBe('https://example.org/tsugite/')
  })

  it('moves between languages and keeps the hash route', () => {
    expect(localeHref('https://example.org/tsugite/#/notebook', null, 'ja')).toBe('https://example.org/tsugite/ja/#/notebook')
    expect(localeHref('https://example.org/tsugite/ja/#/notebook', 'ja', 'id')).toBe('https://example.org/tsugite/id/#/notebook')
    expect(localeHref('https://example.org/tsugite/id/#/about', 'id', 'en')).toBe('https://example.org/tsugite/#/about')
    expect(localeHref('https://example.org/tsugite/', null, 'en')).toBe('https://example.org/tsugite/')
  })

  it('reads data files from the app root, not the language folder', () => {
    const doc = (href, locale) => ({ location: { href }, documentElement: { dataset: locale ? { locale } : {} } })
    expect(dataUrl('prompts.json', doc('https://example.org/tsugite/ja/#/notebook', 'ja'))).toBe('https://example.org/tsugite/data/prompts.json')
    expect(dataUrl('prompts.json', doc('https://example.org/tsugite/', null))).toBe('https://example.org/tsugite/data/prompts.json')
    expect(pageLocale(doc('x', 'id'))).toBe('id')
    expect(pageLocale(doc('x', null))).toBeNull()
  })
})

describe('built language pages', () => {
  it('builds a page for every language the app speaks', async () => {
    const { LOCALES } = await import('../src/i18n/index.js')
    expect(PAGE_LOCALES).toEqual(LOCALES)
    for (const locale of PAGE_LOCALES) expect(OG_LOCALE[locale], locale).toMatch(/^[a-z]{2}_[A-Z]{2}$/)
  })

  it('gives each language its own lang, title, description and noscript text', () => {
    for (const locale of PAGE_LOCALES) {
      const html = localizeHtml(BUILT, locale, SITE)
      const { meta } = DICTIONARIES[locale]
      expect(html).toContain(`<title>${meta.title}</title>`)
      expect(html).toContain(`<meta name="description" content="${meta.description}" />`)
      expect(html).toContain(`<noscript>${meta.noscript}</noscript>`)
      expect(html).toContain(locale === 'en' ? '<html lang="en">' : `<html lang="${locale}" data-locale="${locale}">`)
    }
  })

  it('rewrites relative paths only for pages one folder down', () => {
    const ja = localizeHtml(BUILT, 'ja', SITE)
    expect(ja).toContain('src="../assets/index-abc.js"')
    expect(ja).toContain('href="../icon.svg"')
    expect(ja).not.toMatch(/(href|src)="\.\//)
    const en = localizeHtml(BUILT, 'en', SITE)
    expect(en).toContain('src="./assets/index-abc.js"')
  })

  it('links every language to the others with hreflang, a canonical and x-default', () => {
    const id = localizeHtml(BUILT, 'id', SITE)
    expect(id).toContain('<link rel="canonical" href="https://example.org/tsugite/id/" />')
    expect(id).toContain('<link rel="alternate" hreflang="en" href="https://example.org/tsugite/" />')
    expect(id).toContain('<link rel="alternate" hreflang="ja" href="https://example.org/tsugite/ja/" />')
    expect(id).toContain('<link rel="alternate" hreflang="id" href="https://example.org/tsugite/id/" />')
    expect(id).toContain('<link rel="alternate" hreflang="x-default" href="https://example.org/tsugite/" />')
    expect(id).toContain('<meta property="og:locale" content="id_ID" />')
    expect(id).toContain('<meta property="og:image" content="https://example.org/tsugite/social-preview.png" />')
    expect(id.indexOf('og:url')).toBeLessThan(id.indexOf('</head>'))
  })

  it('leaves out absolute links when the site URL is unknown', () => {
    const ja = localizeHtml(BUILT, 'ja', null)
    expect(ja).not.toContain('canonical')
    expect(ja).not.toContain('og:')
    expect(ja).toContain('<html lang="ja" data-locale="ja">')
  })

  it('lists every page with its alternates in the sitemap', () => {
    const xml = sitemapXml(SITE)
    for (const locale of PAGE_LOCALES) {
      expect(xml).toContain(`<loc>https://example.org/tsugite/${pagePath(locale)}</loc>`)
    }
    expect(xml.match(/<url>/g)).toHaveLength(PAGE_LOCALES.length)
    expect(xml.match(/hreflang="x-default"/g)).toHaveLength(PAGE_LOCALES.length)
  })

  it('takes the site URL from TSUGITE_SITE_URL, then package.json homepage', () => {
    expect(resolveSiteUrl({ TSUGITE_SITE_URL: 'https://fork.example/app' })).toBe('https://fork.example/app/')
    expect(resolveSiteUrl({ TSUGITE_SITE_URL: '' })).toBeNull()
    expect(resolveSiteUrl({})).toBe(JSON.parse(readFileSync('package.json', 'utf8')).homepage)
    expect(() => resolveSiteUrl({ TSUGITE_SITE_URL: 'javascript:alert(1)' })).toThrow()
  })

  it('keeps search titles and descriptions short enough to show whole', () => {
    for (const [locale, { meta }] of Object.entries(DICTIONARIES)) {
      expect(meta.title.length, `${locale} meta.title`).toBeLessThanOrEqual(60)
      expect(meta.description.length, `${locale} meta.description`).toBeLessThanOrEqual(160)
    }
  })
})

describe('introduction for crawlers', () => {
  const lookup = (dict, key) => key.split('.').reduce((node, part) => node?.[part], dict)
  const appDiv = (html) => html.slice(html.indexOf('<div id="app">'), html.indexOf('<noscript>'))

  it('puts a heading, About text and links inside the app element', () => {
    for (const locale of PAGE_LOCALES) {
      const dict = DICTIONARIES[locale]
      const intro = appDiv(localizeHtml(BUILT, locale, SITE))
      expect(intro).toContain(`<h1>${dict.meta.title}</h1>`)
      for (const key of PRERENDER.paragraphs) expect(intro).toContain(lookup(dict, key).slice(0, 40))
      expect(intro.match(/<h1>/g)).toHaveLength(1)
    }
  })

  it('links every language page to the others, relative to where it is', () => {
    expect(languageHref('en', 'ja')).toBe('./ja/')
    expect(languageHref('ja', 'en')).toBe('../')
    expect(languageHref('ja', 'id')).toBe('../id/')
    const ja = appDiv(localizeHtml(BUILT, 'ja', SITE))
    expect(ja).toContain('<a href="../" hreflang="en" lang="en">English</a>')
    expect(ja).toContain('<a href="../ja/" hreflang="ja" lang="ja" aria-current="page">日本語</a>')
    expect(ja).toContain('<a href="../id/" hreflang="id" lang="id">Bahasa Indonesia</a>')
  })

  it('links the sibling apps in the page language', () => {
    const id = appDiv(localizeHtml(BUILT, 'id', SITE))
    for (const app of ['engawa', 'ishizue', 'tsumugi', 'shikii']) {
      expect(id).toContain(`<a href="https://bowo-prasetyo.github.io/${app}/id/">`)
    }
    const en = appDiv(localizeHtml(BUILT, 'en', null))
    expect(en).toContain('<a href="https://bowo-prasetyo.github.io/engawa/">')
    expect(en).toContain('<a href="./ja/" hreflang="ja"')
  })

  it('says it in the page language, never in English by fallback', () => {
    const keys = [...PRERENDER.paragraphs, PRERENDER.listTitle, ...[].concat(PRERENDER.list), PRERENDER.siblingsTitle, PRERENDER.languagesTitle]
    for (const locale of PAGE_LOCALES) {
      for (const key of keys) expect(lookup(DICTIONARIES[locale], key), `${locale} ${key}`).toBeTruthy()
    }
  })

  it('adds no inline script or style, which the security policy would block', () => {
    const intro = appDiv(localizeHtml(BUILT, 'ja', SITE))
    expect(intro).not.toMatch(/<script|<style|style=|\son\w+=/)
  })
})

describe('language from the page address', () => {
  beforeEach(() => {
    localStorage.clear()
    history.replaceState(null, '', '/#/notebook')
    delete document.documentElement.dataset.locale
    vi.resetModules()
  })
  afterEach(() => {
    delete document.documentElement.dataset.locale
    history.replaceState(null, '', '/')
  })

  it('shows the page language even when another one was chosen before', async () => {
    localStorage.setItem('tsugite:locale', JSON.stringify('ja'))
    history.replaceState(null, '', '/id/#/notebook')
    document.documentElement.dataset.locale = 'id'
    const { locale } = await import('../src/i18n/index.js')
    expect(locale.value).toBe('id')
    // Visiting a language page does not change the saved choice.
    expect(JSON.parse(localStorage.getItem('tsugite:locale'))).toBe('ja')
  })

  it('keeps the saved choice on the root page', async () => {
    localStorage.setItem('tsugite:locale', JSON.stringify('ja'))
    const { locale } = await import('../src/i18n/index.js')
    expect(locale.value).toBe('ja')
  })

  it('moves the address to the chosen language without leaving the view', async () => {
    const meta = document.createElement('meta')
    meta.name = 'description'
    document.head.append(meta)
    const { setLocale } = await import('../src/i18n/index.js')
    setLocale('ja')
    expect(location.pathname).toBe('/ja/')
    expect(location.hash).toBe('#/notebook')
    expect(document.documentElement.dataset.locale).toBe('ja')
    expect(meta.getAttribute('content')).toBe(DICTIONARIES.ja.meta.description)
    setLocale('id')
    expect(location.pathname).toBe('/id/')
    setLocale('en')
    expect(location.pathname).toBe('/')
    expect(location.hash).toBe('#/notebook')
    expect(document.documentElement.dataset.locale).toBeUndefined()
    expect(meta.getAttribute('content')).toBe(DICTIONARIES.en.meta.description)
    meta.remove()
  })
})

describe('Back and Forward across a language switch', () => {
  beforeEach(() => {
    localStorage.clear()
    history.replaceState(null, '', '/#/about')
    delete document.documentElement.dataset.locale
    vi.resetModules()
  })
  afterEach(() => {
    delete document.documentElement.dataset.locale
    history.replaceState(null, '', '/')
  })

  it('shows the language of the address it returns to', async () => {
    const { locale, setLocale, followAddress } = await import('../src/i18n/index.js')
    setLocale('en')
    setLocale('id') // address is now /id/#/about
    history.pushState(null, '', '/id/#/notebook')
    setLocale('en') // replaced in place: /#/notebook
    history.replaceState(null, '', '/id/#/about') // as if Back had returned there
    followAddress()
    expect(locale.value).toBe('id')
    expect(document.documentElement.dataset.locale).toBe('id')
    history.replaceState(null, '', '/#/notebook') // and Forward again
    followAddress()
    expect(locale.value).toBe('en') // the saved choice at the root
    expect(document.documentElement.dataset.locale).toBeUndefined()
  })
})
