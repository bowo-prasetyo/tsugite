// Stones from Ishizue (docs/ISHIZUE_BRIDGE.md). The example file is the
// same one Ishizue's tests/tsugite-contract.test.js checks its exporter
// against: if either side changes the shape, one of the two tests fails.
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  IshizueFileError, fragmentIdFor, isIshizueFile, parseIshizueFile, stoneToFragment,
} from '../src/services/ishizueBridge.js'
import {
  addFragmentsIfAbsent, closeDb, deleteDatabase, getFragment, listScraps, normalizeFragment, updateScrap,
} from '../src/services/storage.js'
import { toMarkdown } from '../src/services/exporter.js'
import { locale } from '../src/i18n/index.js'

const exampleText = readFileSync('tests/fixtures/ishizue-for-tsugite.json', 'utf8')
const example = JSON.parse(exampleText)
const withFragments = (fragments, extra = {}) => JSON.stringify({ ...example, ...extra, fragments })

beforeEach(async () => {
  await deleteDatabase()
})

describe('reading a file Ishizue saved for Tsugite', () => {
  it('turns each stone into an Ishizue scrap that keeps its day and language', () => {
    const { fragments, invalid } = parseIshizueFile(exampleText, 42)
    expect(invalid).toBe(0)
    const [first, second] = example.fragments
    expect(fragments[0]).toEqual({
      id: `ishizue-${first.source.stoneId}`,
      createdAt: first.createdAt,
      updatedAt: 42,
      kind: 'ishizue',
      text: first.text,
      source: { type: 'ishizue', stoneId: first.source.stoneId },
      locale: 'en',
      archived: false,
    })
    expect(fragments[1]).toMatchObject({ locale: 'ja', text: second.text })
    // Tsugite's own normalizer keeps every field.
    for (const f of fragments) expect(normalizeFragment(f)).toMatchObject({ ...f, schemaVersion: 1 })
  })

  it('tells Ishizue files apart, and refuses what is not meant for Tsugite', () => {
    expect(isIshizueFile(example)).toBe(true)
    expect(isIshizueFile({ format: 'engawa-journal' })).toBe(false)
    const code = (text) => {
      try {
        parseIshizueFile(text)
      } catch (e) {
        return e instanceof IshizueFileError ? e.code : e
      }
    }
    expect(code('not json')).toBe('not-ishizue')
    expect(code(JSON.stringify({ app: 'ishizue', schemaVersion: 1, exportedAt: 1, stones: [] }))).toBe('backup')
    expect(code(withFragments(example.fragments, { schemaVersion: 2 }))).toBe('newer')
    expect(code(withFragments(example.fragments, { schemaVersion: 0 }))).toBe('not-ishizue')
    expect(code(JSON.stringify({ app: 'ishizue', kind: 'tsugite-fragments', schemaVersion: 1 }))).toBe('not-ishizue')
  })

  it('skips entries it cannot use, and counts them', () => {
    const good = example.fragments[0]
    const { fragments, invalid } = parseIshizueFile(
      withFragments([
        good,
        { ...good, kind: 'tile' },
        { ...good, text: '   ' },
        { ...good, createdAt: 'yesterday' },
        { ...good, source: { type: 'engawa', stoneId: 'x' } },
        { ...good, source: { type: 'ishizue', stoneId: 'x'.repeat(93) } },
        { ...good, locale: 'not-a-real-locale', source: { type: 'ishizue', stoneId: 'x'.repeat(92) } },
        null,
      ]),
    )
    expect(invalid).toBe(6)
    expect(fragments).toHaveLength(2)
    expect(fragments[1].locale).toBeNull()
    expect(fragments[1].id).toHaveLength(100)
  })

  it('brings each stone in once, keeps edits made here, and shows it as a scrap', async () => {
    const { fragments } = parseIshizueFile(exampleText)
    expect(await addFragmentsIfAbsent(fragments)).toEqual({ added: 2, already: 0, invalid: 0 })
    const id = fragmentIdFor(example.fragments[0].source.stoneId)
    await updateScrap(id, { text: 'Edited in Tsugite.' })
    expect(await addFragmentsIfAbsent(parseIshizueFile(exampleText).fragments)).toEqual({ added: 0, already: 2, invalid: 0 })
    expect((await getFragment(id)).text).toBe('Edited in Tsugite.')
    expect((await listScraps()).map((f) => f.kind)).toEqual(['ishizue', 'ishizue'])
    // Loose scraps appear in the Markdown export like any other.
    const md = toMarkdown({ fragments: await listScraps(), bindings: [], works: [] }, { labels: { scraps: 'Scraps' } })
    expect(md).toContain(example.fragments[1].text)
  })

  it('does not take a stone for anything but a line from Ishizue', () => {
    expect(stoneToFragment({ ...example.fragments[0], kind: 'scrap' })).toBeNull()
  })
})

describe('Settings: Import a backup', () => {
  afterEach(async () => {
    document.body.innerHTML = ''
    await closeDb()
  })

  async function importThrough(text) {
    locale.value = 'en'
    const { default: SettingsView } = await import('../src/views/SettingsView.vue')
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div/>' } }] })
    router.push('/settings')
    await router.isReady()
    const w = mount(SettingsView, { global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    const input = w.find('input[type="file"]')
    const file = new File([text], 'ishizue-for-tsugite.json', { type: 'application/json' })
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await new Promise((resolve) => setTimeout(resolve, 50))
    await flushPromises()
    return w
  }

  it('brings stones in from a file Ishizue saved for Tsugite', async () => {
    const w = await importThrough(exampleText)
    expect(w.find('[role="status"]').text()).toBe('Stones from Ishizue: 2 new, 0 already here, 0 skipped.')
    expect(await listScraps()).toHaveLength(2)
    w.unmount()
  })

  it('explains that an Ishizue backup is not for Tsugite, and brings nothing in', async () => {
    const backup = JSON.stringify({ app: 'ishizue', schemaVersion: 1, exportedAt: 1, stones: [{ id: 'a', text: 'x', createdAt: 1 }] })
    const w = await importThrough(backup)
    expect(w.find('[role="status"]').text()).toMatch(/Ishizue backup/)
    expect(await listScraps()).toHaveLength(0)
    w.unmount()
  })
})
