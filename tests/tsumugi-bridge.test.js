// Thread entries from Tsumugi (docs/TSUMUGI_BRIDGE.md). The example file is
// the same one Tsumugi's tests/tsugite-contract.test.js checks its exporter
// against: if either side changes the shape, one of the two tests fails.
import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import {
  STRANDS, TsumugiFileError, fragmentIdFor, isTsumugiFile, parseTsumugiFile, threadToFragment,
} from '../src/services/tsumugiBridge.js'
import { isIshizueFile } from '../src/services/ishizueBridge.js'
import {
  addFragmentsIfAbsent, closeDb, deleteDatabase, getFragment, importAll, isScrap, listScraps, normalizeFragment, readAll, updateScrap,
} from '../src/services/storage.js'
import { parseBackup, toBackupJson, toMarkdown } from '../src/services/exporter.js'
import { locale, messages } from '../src/i18n/index.js'

const exampleText = readFileSync('tests/fixtures/tsumugi-for-tsugite.json', 'utf8')
const example = JSON.parse(exampleText)
const withFragments = (fragments, extra = {}) => JSON.stringify({ ...example, ...extra, fragments })
const code = (text) => {
  try {
    parseTsumugiFile(text)
  } catch (e) {
    return e instanceof TsumugiFileError ? e.code : e
  }
}

beforeEach(async () => {
  await deleteDatabase()
})

describe('the example file (the contract)', () => {
  it('has the shape Tsumugi promises', () => {
    expect(Object.keys(example).sort()).toEqual(['app', 'exportedAt', 'fragments', 'kind', 'schemaVersion'])
    expect(example).toMatchObject({ app: 'tsumugi', kind: 'tsugite-fragments', schemaVersion: 1 })
    for (const f of example.fragments) {
      expect(Object.keys(f).sort()).toEqual(['createdAt', 'kind', 'locale', 'source', 'text'])
      expect(Object.keys(f.source).sort()).toEqual(['strand', 'threadId', 'type'])
      expect(f.kind).toBe('line')
      expect(f.text.length).toBeGreaterThan(0)
      expect(f.text.length).toBeLessThanOrEqual(280)
      expect(f.source.threadId).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/)
    }
    // Newest first, and every strand and language appears once.
    const times = example.fragments.map((f) => f.createdAt)
    expect(times).toEqual([...times].sort((a, b) => b - a))
    expect(example.fragments.map((f) => f.source.strand).sort()).toEqual([...STRANDS].sort())
    expect(example.fragments.map((f) => f.locale).sort()).toEqual(['en', 'id', 'ja'])
  })
})

describe('reading a file Tsumugi saved for Tsugite', () => {
  it('turns each entry into a Tsumugi scrap that keeps its day, language and strand', () => {
    const { fragments, invalid } = parseTsumugiFile(exampleText, 42)
    expect(invalid).toBe(0)
    const [first] = example.fragments
    expect(fragments[0]).toEqual({
      id: `tsumugi-${first.source.threadId}`,
      createdAt: first.createdAt,
      updatedAt: 42,
      kind: 'tsumugi',
      text: first.text,
      source: { type: 'tsumugi', threadId: first.source.threadId, strand: 'reflection' },
      locale: 'en',
      archived: false,
    })
    expect(fragments.map((f) => [f.locale, f.source.strand])).toEqual([['en', 'reflection'], ['ja', 'outward'], ['id', 'inward']])
    // Tsugite's own normalizer keeps every field, so a backup keeps them too.
    for (const f of fragments) {
      expect(normalizeFragment(f)).toMatchObject({ ...f, schemaVersion: 1 })
      expect(isScrap(f)).toBe(true)
    }
  })

  it('tells Tsumugi files apart from Ishizue’s, and refuses what is not meant for Tsugite', () => {
    expect(isTsumugiFile(example)).toBe(true)
    expect(isIshizueFile(example)).toBe(false)
    expect(isTsumugiFile({ app: 'ishizue', kind: 'tsugite-fragments' })).toBe(false)
    expect(code('not json')).toBe('not-tsumugi')
    expect(code(JSON.stringify({ app: 'tsumugi', schemaVersion: 2, exportedAt: 1, threads: [], compass: [], waymarks: [] }))).toBe('backup')
    expect(code(withFragments(example.fragments, { schemaVersion: 2 }))).toBe('newer')
    expect(code(withFragments(example.fragments, { schemaVersion: 0 }))).toBe('not-tsumugi')
    expect(code(JSON.stringify({ app: 'tsumugi', kind: 'tsugite-fragments', schemaVersion: 1 }))).toBe('not-tsumugi')
    expect(code(JSON.stringify({ app: 'tsumugi', kind: 'something-else', schemaVersion: 1, fragments: [] }))).toBe('not-tsumugi')
  })

  it('skips entries it cannot use, and counts them', () => {
    const good = example.fragments[0]
    const { fragments, invalid } = parseTsumugiFile(
      withFragments([
        good,
        { ...good, kind: 'tile' },
        { ...good, text: '   ' },
        { ...good, createdAt: 'yesterday' },
        { ...good, createdAt: -1 },
        { ...good, source: { type: 'ishizue', threadId: 'x' } },
        { ...good, source: { type: 'tsumugi', stoneId: 'x' } },
        { ...good, source: { type: 'tsumugi', threadId: 'x'.repeat(93) } },
        { ...good, locale: 'not-a-real-locale', source: { type: 'tsumugi', threadId: 'x'.repeat(92), strand: 'sideways' } },
        null,
      ]),
    )
    expect(invalid).toBe(8)
    expect(fragments).toHaveLength(2)
    // An unknown strand or language keeps the words, without saying which.
    expect(fragments[1].locale).toBeNull()
    expect(fragments[1].source).toEqual({ type: 'tsumugi', threadId: 'x'.repeat(92) })
    expect(fragments[1].id).toHaveLength(100)
  })

  it('trims the words, and takes nothing but a line from Tsumugi', () => {
    expect(threadToFragment({ ...example.fragments[0], text: '  words  ' }).text).toBe('words')
    expect(threadToFragment({ ...example.fragments[0], kind: 'scrap' })).toBeNull()
    expect(fragmentIdFor('abc')).toBe('tsumugi-abc')
  })

  it('brings each entry in once, keeps edits made here, and shows it as a scrap', async () => {
    const { fragments } = parseTsumugiFile(exampleText)
    expect(await addFragmentsIfAbsent(fragments)).toEqual({ added: 3, already: 0, invalid: 0 })
    const id = fragmentIdFor(example.fragments[0].source.threadId)
    await updateScrap(id, { text: 'Edited in Tsugite.' })
    expect(await addFragmentsIfAbsent(parseTsumugiFile(exampleText).fragments)).toEqual({ added: 0, already: 3, invalid: 0 })
    expect((await getFragment(id)).text).toBe('Edited in Tsugite.')
    expect((await getFragment(id)).source).toEqual({ type: 'tsumugi', threadId: example.fragments[0].source.threadId, strand: 'reflection' })
    expect((await listScraps()).map((f) => f.kind)).toEqual(['tsumugi', 'tsumugi', 'tsumugi'])
    // Loose scraps appear in the Markdown export like any other.
    const md = toMarkdown({ fragments: await listScraps(), bindings: [], works: [] }, { labels: { scraps: 'Scraps' } })
    expect(md).toContain(example.fragments[1].text)
  })

  it('keeps the thread id and strand through a Tsugite backup', async () => {
    await addFragmentsIfAbsent(parseTsumugiFile(exampleText).fragments)
    const file = toBackupJson(await readAll())
    await deleteDatabase()
    await importAll(parseBackup(file))
    const restored = await getFragment(fragmentIdFor(example.fragments[2].source.threadId))
    expect(restored).toMatchObject({ kind: 'tsumugi', locale: 'id', source: { type: 'tsumugi', threadId: example.fragments[2].source.threadId, strand: 'inward' } })
  })
})

describe('Settings and the scrap page', () => {
  afterEach(async () => {
    document.body.innerHTML = ''
    await closeDb()
  })

  async function mountAt(path, component) {
    locale.value = 'en'
    const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:p(.*)*', component: { template: '<div/>' } }] })
    router.push(path)
    await router.isReady()
    const w = mount(component, { props: path.startsWith('/scrap/') ? { id: path.slice(7) } : {}, global: { plugins: [router] }, attachTo: document.body })
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 30))
    await flushPromises()
    return w
  }

  async function importThrough(text) {
    const { default: SettingsView } = await import('../src/views/SettingsView.vue')
    const w = await mountAt('/settings', SettingsView)
    const input = w.find('input[type="file"]')
    const file = new File([text], 'tsumugi-for-tsugite.json', { type: 'application/json' })
    Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
    await input.trigger('change')
    await new Promise((resolve) => setTimeout(resolve, 50))
    await flushPromises()
    return w
  }

  it('brings entries in from a file Tsumugi saved for Tsugite', async () => {
    const w = await importThrough(exampleText)
    expect(w.find('[role="status"]').text()).toBe('Entries from Tsumugi: 3 new, 0 already here, 0 skipped.')
    expect(await listScraps()).toHaveLength(3)
    expect(w.text()).toContain(messages.en.settings.tsumugiHint)
    expect(w.find('a[href="https://bowo-prasetyo.github.io/tsumugi/"]').exists()).toBe(true)
    w.unmount()
  })

  it('explains that a Tsumugi backup is not for Tsugite, and brings nothing in', async () => {
    const backup = JSON.stringify({ app: 'tsumugi', schemaVersion: 2, exportedAt: 1, threads: [{ id: 'a', createdAt: 1, inwardNote: 'private' }], compass: [], waymarks: [] })
    const w = await importThrough(backup)
    expect(w.find('[role="status"]').text()).toMatch(/Tsumugi backup/)
    expect(await listScraps()).toHaveLength(0)
    w.unmount()
  })

  it('asks for a reload when the file is from a newer Tsumugi', async () => {
    const w = await importThrough(withFragments(example.fragments, { schemaVersion: 2 }))
    expect(w.find('[role="status"]').text()).toMatch(/newer version of Tsumugi/)
    expect(await listScraps()).toHaveLength(0)
    w.unmount()
  })

  it('says on the scrap page which strand the words were', async () => {
    await addFragmentsIfAbsent(parseTsumugiFile(exampleText).fragments)
    const { default: ScrapView } = await import('../src/views/ScrapView.vue')
    const w = await mountAt(`/scrap/${fragmentIdFor(example.fragments[1].source.threadId)}`, ScrapView)
    expect(w.text()).toContain('Brought in from Tsumugi: an outward step.')
    w.unmount()
  })
})
