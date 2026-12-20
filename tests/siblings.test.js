// Links to the sibling apps: on the About page, and where a feature already
// involves Engawa or Ishizue. Plain links, in the visitor's language.
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { routes } from '../src/router.js'
import AboutView from '../src/views/AboutView.vue'
import SettingsView from '../src/views/SettingsView.vue'
import { instrumentsUrl, siblingUrl } from '../src/services/siblings.js'
import { closeDb, deleteDatabase } from '../src/services/storage.js'
import { locale } from '../src/i18n/index.js'

async function mountAt(component, path) {
  const router = createRouter({ history: createMemoryHistory(), routes })
  router.push(path)
  await router.isReady()
  const wrapper = mount(component, { global: { plugins: [router] } })
  await flushPromises()
  return wrapper
}

beforeEach(async () => {
  locale.value = 'en'
  await deleteDatabase()
})
afterEach(async () => {
  locale.value = 'en'
  await closeDb()
})

describe('sibling links', () => {
  it('point to each app on the shared site, in a language page where there is one', () => {
    expect(siblingUrl('engawa')).toBe('https://bowo-prasetyo.github.io/engawa/')
    expect(siblingUrl('engawa', 'ja')).toBe('https://bowo-prasetyo.github.io/engawa/ja/')
    expect(siblingUrl('engawa', 'id')).toBe('https://bowo-prasetyo.github.io/engawa/id/')
    expect(siblingUrl('engawa', 'fr')).toBe('https://bowo-prasetyo.github.io/engawa/')
    // Ishizue, like the others, has a page per language.
    expect(siblingUrl('ishizue', 'ja')).toBe('https://bowo-prasetyo.github.io/ishizue/ja/')
    // Tsumugi has a page per language, like Engawa.
    expect(siblingUrl('tsumugi', 'id')).toBe('https://bowo-prasetyo.github.io/tsumugi/id/')
    expect(siblingUrl('tsumugi', 'en')).toBe('https://bowo-prasetyo.github.io/tsumugi/')
    expect(siblingUrl('shikii', 'ja')).toBe('https://bowo-prasetyo.github.io/shikii/ja/')
    expect(siblingUrl('shikii', 'en')).toBe('https://bowo-prasetyo.github.io/shikii/')
  })

  it.each([
    ['en', ''],
    ['ja', 'ja/'],
    ['id', 'id/'],
  ])('About names all four siblings with a link each (%s)', async (lang, page) => {
    locale.value = lang
    const w = await mountAt(AboutView, '/about')
    const links = w.findAll('.siblings a')
    expect(links.map((a) => a.attributes('href'))).toEqual([
      `https://bowo-prasetyo.github.io/engawa/${page}`,
      `https://bowo-prasetyo.github.io/ishizue/${page}`,
      `https://bowo-prasetyo.github.io/tsumugi/${page}`,
      `https://bowo-prasetyo.github.io/shikii/${page}`,
    ])
    for (const a of links) expect(a.attributes('target')).toBeUndefined()
  })

  it('the Ishizue panel in Settings links to Ishizue', async () => {
    locale.value = 'ja'
    const w = await mountAt(SettingsView, '/settings')
    await vi.waitFor(async () => {
      await flushPromises()
      expect(w.find('a[href="https://bowo-prasetyo.github.io/ishizue/ja/"]').text()).toBe('礎を開く')
    })
  })

  it('link to Instruments in the visitor language, with no parameters', () => {
    expect(instrumentsUrl()).toBe('https://bowo-prasetyo.github.io/projects/')
    expect(instrumentsUrl('en')).toBe('https://bowo-prasetyo.github.io/projects/')
    expect(instrumentsUrl('id')).toBe('https://bowo-prasetyo.github.io/projects/id/')
    expect(instrumentsUrl('ja')).toBe('https://bowo-prasetyo.github.io/projects/ja/')
    expect(instrumentsUrl('fr')).toBe('https://bowo-prasetyo.github.io/projects/')
  })
})
