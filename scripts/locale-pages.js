// Search-engine-friendly language pages (PHASE1.md §14), copied from Engawa.
//
// Tsugite is one app with client-side language switching, so a crawler would
// only ever see English at one address. This Vite plugin gives every language
// its own address, built from the one index.html:
//
//   ./         English (also x-default)   lang="en"
//   ./ja/      日本語                      lang="ja" data-locale="ja"
//   ./id/      Bahasa Indonesia            lang="id" data-locale="id"
//
// Each page gets its own title, description and <noscript> text from the
// language's dictionary (meta.*), a canonical link, hreflang links to the
// other languages, and Open Graph tags for link previews. A sitemap.xml lists
// the pages with their alternates. Absolute URLs need to know where the site
// lives: package.json "homepage", or TSUGITE_SITE_URL for a fork. Without
// either, those tags and the sitemap are left out and everything else works.
//
// Each page also carries a short introduction inside <div id="app"> (see
// PRERENDER below): a heading, a few sentences from the About page, and plain
// links to the other languages and to the sibling apps. Crawlers that do not
// run JavaScript read it; the app replaces it as soon as it starts.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import en from '../src/i18n/en.js'
import ja from '../src/i18n/ja.js'
import id from '../src/i18n/id.js'
import { DEFAULT_LOCALE, pagePath } from '../src/i18n/pages.js'
import { SIBLINGS, siblingUrl } from '../src/services/siblings.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

export const DICTIONARIES = { en, ja, id }
export const PAGE_LOCALES = Object.keys(DICTIONARIES)
export const OG_LOCALE = { en: 'en_US', ja: 'ja_JP', id: 'id_ID' }
export const SOCIAL_IMAGE = 'social-preview.png'
// public/social-preview.png, rendered by `npm run icons`; copied to the build by Vite.
const SOCIAL_IMAGE_SIZE = { width: 1280, height: 640 }

/** The site's public URL with a trailing slash, or null when unknown. */
export function resolveSiteUrl(env = process.env) {
  let raw = env.TSUGITE_SITE_URL
  if (raw == null) {
    try {
      raw = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')).homepage
    } catch {
      raw = null
    }
  }
  if (!raw) return null
  const url = new URL(raw)
  if (!/^https?:$/.test(url.protocol)) throw new Error(`Site URL must be http(s): ${raw}`)
  url.search = ''
  url.hash = ''
  if (!url.pathname.endsWith('/')) url.pathname += '/'
  return url.href
}

const escapeHtml = (text) =>
  String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Absolute URL of a language's page. */
export const pageUrl = (siteUrl, locale) => new URL(pagePath(locale), siteUrl).href

function replaceOnce(html, pattern, replacement, what) {
  if (!pattern.test(html)) throw new Error(`locale-pages: index.html has no ${what}`)
  return html.replace(pattern, replacement)
}

// What the introduction says, as dictionary keys. Every key is translated in
// every language, which tests/pages.test.js checks.
export const PRERENDER = {
  paragraphs: ['about.p1', 'about.p2', 'about.p3'],
  listTitle: 'about.privacyTitle',
  list: ['about.privacy1', 'about.privacy2'],
  siblingsTitle: 'about.siblingTitle',
  languagesTitle: 'appearance.language',
}

const lookup = (dict, key) => key.split('.').reduce((node, part) => (node == null ? undefined : node[part]), dict)

/** A dictionary entry as text, falling back to English. */
function text(dict, key) {
  const value = lookup(dict, key) ?? lookup(en, key)
  if (value == null) throw new Error(`locale-pages: no text for ${key}`)
  return value
}

/** Relative link from one language's page to another's. */
export const languageHref = (from, to) => (pagePath(from) ? '../' : './') + pagePath(to)

/**
 * The introduction a page shows before the app starts, and all that a crawler
 * without JavaScript sees: the page's title as a heading, a few sentences, and
 * links to the other languages and the sibling apps.
 */
export function prerenderHtml(locale) {
  const dict = DICTIONARIES[locale]
  const list = [].concat(PRERENDER.list).flatMap((key) => text(dict, key))
  const languages = PAGE_LOCALES.map((other) => {
    const current = other === locale ? ' aria-current="page"' : ''
    const name = escapeHtml(DICTIONARIES[other].meta.languageName)
    return `<li><a href="${languageHref(locale, other)}" hreflang="${other}" lang="${other}"${current}>${name}</a></li>`
  })
  const siblings = SIBLINGS.map((app) => {
    const name = escapeHtml(text(dict, `about.siblings.${app}.name`))
    const about = escapeHtml(text(dict, `about.siblings.${app}.text`))
    return `<li><a href="${siblingUrl(app, locale)}">${name}</a>: ${about}</li>`
  })
  return [
    '<div class="page prerender">',
    `<h1>${escapeHtml(dict.meta.title)}</h1>`,
    ...PRERENDER.paragraphs.map((key) => `<p>${escapeHtml(text(dict, key))}</p>`),
    `<h2>${escapeHtml(text(dict, PRERENDER.listTitle))}</h2>`,
    `<ul>${list.map((item) => `<li>${escapeHtml(item)}</li>`).join('')}</ul>`,
    `<h2>${escapeHtml(text(dict, PRERENDER.siblingsTitle))}</h2>`,
    `<ul>${siblings.join('')}</ul>`,
    `<nav aria-label="${escapeHtml(text(dict, PRERENDER.languagesTitle))}"><ul>${languages.join('')}</ul></nav>`,
    '</div>',
  ].join('\n')
}

/** Head tags that need the site's absolute URL. */
function linkTags(locale, siteUrl, dict) {
  const tags = [`<link rel="canonical" href="${pageUrl(siteUrl, locale)}" />`]
  for (const other of PAGE_LOCALES) {
    tags.push(`<link rel="alternate" hreflang="${other}" href="${pageUrl(siteUrl, other)}" />`)
  }
  tags.push(`<link rel="alternate" hreflang="x-default" href="${pageUrl(siteUrl, DEFAULT_LOCALE)}" />`)
  const image = new URL(SOCIAL_IMAGE, siteUrl).href
  const og = {
    'og:type': 'website',
    'og:site_name': dict.brand.name,
    'og:title': dict.meta.title,
    'og:description': dict.meta.description,
    'og:url': pageUrl(siteUrl, locale),
    'og:locale': OG_LOCALE[locale],
    'og:image': image,
    'og:image:width': SOCIAL_IMAGE_SIZE.width,
    'og:image:height': SOCIAL_IMAGE_SIZE.height,
    'og:image:alt': `${dict.brand.name} · ${dict.brand.tagline}`,
  }
  for (const [property, content] of Object.entries(og)) {
    tags.push(`<meta property="${property}" content="${escapeHtml(content)}" />`)
  }
  for (const other of PAGE_LOCALES) {
    if (other !== locale) tags.push(`<meta property="og:locale:alternate" content="${OG_LOCALE[other]}" />`)
  }
  tags.push('<meta name="twitter:card" content="summary_large_image" />')
  return tags
}

/**
 * Turn the built index.html into one language's page: language attributes,
 * localized title, description and <noscript>, link tags, and (for pages in
 * a folder) relative paths that reach back to the app root.
 */
export function localizeHtml(html, locale, siteUrl) {
  const dict = DICTIONARIES[locale]
  if (!dict) throw new Error(`locale-pages: unknown locale ${locale}`)
  const nested = pagePath(locale) !== ''
  let out = replaceOnce(
    html,
    /<html lang="[^"]*">/,
    nested ? `<html lang="${locale}" data-locale="${locale}">` : `<html lang="${locale}">`,
    '<html lang> tag',
  )
  out = replaceOnce(out, /<title>[^<]*<\/title>/, `<title>${escapeHtml(dict.meta.title)}</title>`, '<title>')
  out = replaceOnce(
    out,
    /<meta name="description" content="[^"]*" \/>/,
    `<meta name="description" content="${escapeHtml(dict.meta.description)}" />`,
    'meta description',
  )
  out = replaceOnce(out, /<noscript>[^<]*<\/noscript>/, `<noscript>${escapeHtml(dict.meta.noscript)}</noscript>`, '<noscript>')
  out = replaceOnce(out, /<div id="app"><\/div>/, () => `<div id="app">\n${prerenderHtml(locale)}\n</div>`, '<div id="app">')
  if (nested) out = out.replace(/\b(href|src)="\.\//g, '$1="../')
  if (siteUrl) {
    const tags = linkTags(locale, siteUrl, dict).map((tag) => `    ${tag}\n`).join('')
    out = replaceOnce(out, /\s*<\/head>/, `\n${tags}  </head>`, '</head>')
  }
  return out
}

/** sitemap.xml listing every language's page with its alternates. */
export function sitemapXml(siteUrl) {
  const alternates = [
    ...PAGE_LOCALES.map((l) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${pageUrl(siteUrl, l)}"/>`),
    `    <xhtml:link rel="alternate" hreflang="x-default" href="${pageUrl(siteUrl, DEFAULT_LOCALE)}"/>`,
  ].join('\n')
  const urls = PAGE_LOCALES.map((l) => `  <url>\n    <loc>${pageUrl(siteUrl, l)}</loc>\n${alternates}\n  </url>`)
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">',
    ...urls,
    '</urlset>',
    '',
  ].join('\n')
}

/** Vite plugin: localized pages in the build, and at /ja/ and /id/ in dev. */
export function localePages({ siteUrl = resolveSiteUrl() } = {}) {
  const others = PAGE_LOCALES.filter((l) => pagePath(l) !== '')
  return {
    name: 'tsugite-locale-pages',
    enforce: 'post',
    configureServer(server) {
      server.middlewares.use(async (req, res, next) => {
        const match = /^\/([a-z]{2})\/(?:index\.html)?(?:\?.*)?$/.exec(req.url ?? '')
        if (!match || !others.includes(match[1])) return next()
        try {
          const source = readFileSync(join(server.config.root, 'index.html'), 'utf8')
          const html = await server.transformIndexHtml(req.url, localizeHtml(source, match[1], null))
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(html)
        } catch (error) {
          next(error)
        }
      })
    },
    generateBundle(_, bundle) {
      const index = bundle['index.html']
      if (!index) return
      const built = String(index.source)
      index.source = localizeHtml(built, DEFAULT_LOCALE, siteUrl)
      for (const locale of others) {
        this.emitFile({ type: 'asset', fileName: `${pagePath(locale)}index.html`, source: localizeHtml(built, locale, siteUrl) })
      }
      if (siteUrl) {
        this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(siteUrl) })
      }
    },
  }
}
