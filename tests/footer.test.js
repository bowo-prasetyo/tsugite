// The footer's plain links to every language page and to the sibling apps
// (PHASE1.md §14): ordinary <a href> that search engines can follow.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'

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

async function mountFooter() {
  const i18n = await import('../src/i18n/index.js')
  const { default: SiteFooter } = await import('../src/components/SiteFooter.vue')
  return { i18n, w: mount(SiteFooter) }
}

describe('site footer', () => {
  it('links to every language page, marking the current one', async () => {
    const { w } = await mountFooter()
    const links = w.findAll('a[hreflang]')
    expect(links.map((a) => [a.attributes('hreflang'), new URL(a.attributes('href')).pathname])).toEqual([
      ['en', '/'],
      ['ja', '/ja/'],
      ['id', '/id/'],
    ])
    expect(links[0].attributes('aria-current')).toBe('page')
    expect(links[1].attributes('lang')).toBe('ja')
    expect(links[1].text()).toBe('日本語')
  })

  it('switches language in place on a plain click, keeping the view', async () => {
    const { i18n, w } = await mountFooter()
    await w.find('a[hreflang="id"]').trigger('click', { button: 0 })
    expect(i18n.locale.value).toBe('id')
    expect(location.pathname).toBe('/id/')
    expect(location.hash).toBe('#/notebook')
    expect(new URL(w.find('a[hreflang="en"]').attributes('href')).pathname).toBe('/')
    expect(w.find('a[hreflang="id"]').attributes('aria-current')).toBe('page')
  })

  it('leaves a click for a new tab or window to the browser', async () => {
    const { i18n, w } = await mountFooter()
    const link = w.find('a[hreflang="ja"]').element
    let followed = null
    link.addEventListener('click', (event) => {
      followed = !event.defaultPrevented
      event.preventDefault() // jsdom cannot open the page itself
    })
    link.dispatchEvent(new MouseEvent('click', { button: 0, ctrlKey: true, bubbles: true, cancelable: true }))
    expect(followed).toBe(true)
    expect(i18n.locale.value).toBe('en')
  })

  it('links the four siblings in the visitor language', async () => {
    const { i18n, w } = await mountFooter()
    i18n.setLocale('ja')
    await w.vm.$nextTick()
    const siblings = w.findAll('a:not([hreflang]):not(.instruments-link)').map((a) => a.attributes('href'))
    expect(siblings).toEqual([
      'https://bowo-prasetyo.github.io/engawa/ja/',
      'https://bowo-prasetyo.github.io/ishizue/ja/',
      'https://bowo-prasetyo.github.io/tsumugi/ja/',
      'https://bowo-prasetyo.github.io/shikii/ja/',
    ])
  })

  it.each([
    ['en', 'https://bowo-prasetyo.github.io/projects/', 'Instruments, all apps by Bowo Prasetyo'],
    ['ja', 'https://bowo-prasetyo.github.io/projects/ja/', 'Instruments：Bowo Prasetyo のアプリ一覧'],
    ['id', 'https://bowo-prasetyo.github.io/projects/id/', 'Instruments, semua aplikasi Bowo Prasetyo'],
  ])('links to Instruments, the page of all the apps, in the visitor language (%s)', async (lang, href, label) => {
    const { i18n, w } = await mountFooter()
    i18n.setLocale(lang)
    await w.vm.$nextTick()
    const link = w.find('.instruments a')
    expect(link.attributes('href')).toBe(href)
    expect(link.text()).toBe(label)
    expect(link.attributes('target')).toBeUndefined()
    expect(link.find('svg').attributes('aria-hidden')).toBe('true')
  })
})
