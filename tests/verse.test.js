import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  MAX_VERSE_STANZAS, addScrap, deleteDatabase, deleteWork, getBindings, getFragment, getWork, listFragments, listScraps,
  normalizeFragment, normalizeWork, saveLinkedVerse, saveVignette, unboundFragments,
} from '../src/services/storage.js'
import { appendLine, cardStanzas, cardsFor, defaultCountAs, loadData, pullableLines, tilesFor } from '../src/services/verse.js'
import { climateFamily, currentPhase } from '../src/services/seasons.js'

beforeEach(async () => {
  await deleteDatabase()
})

const save = (stanzas, more = {}, now = 1000) => saveLinkedVerse({ stanzas, ...more }, now)
const texts = async (work) => Promise.all(work.fragmentIds.map(async (id) => (await getFragment(id))?.text))

describe('normalizing verse records', () => {
  it('keeps a reading and a pulled source', () => {
    const f = normalizeFragment({ id: 's', createdAt: 1, kind: 'line', text: '柿', reading: ' かき ', source: { type: 'scrap', fragmentId: 'x', other: 1 } })
    expect(f.reading).toBe('かき')
    expect(f.source).toEqual({ type: 'scrap', fragmentId: 'x' })
    expect(normalizeFragment({ id: 's', createdAt: 1, kind: 'line', text: 'x' }).reading).toBeUndefined()
  })
  it('limits a linked verse to twelve stanzas and keeps its counting language', () => {
    const ids = (n) => Array.from({ length: n }, (_, i) => `f${i}`)
    const w = { id: 'w', createdAt: 1, form: 'linked-verse', title: 'T', content: { countAs: 'id' } }
    expect(normalizeWork({ ...w, fragmentIds: ids(MAX_VERSE_STANZAS) }).content.countAs).toBe('id')
    expect(normalizeWork({ ...w, fragmentIds: ids(MAX_VERSE_STANZAS + 1) })).toBeNull()
    expect(normalizeWork({ ...w, fragmentIds: ids(2), content: { countAs: 'fr' } }).content.countAs).toBe('en')
    expect(normalizeWork({ ...w, form: 'vignette', fragmentIds: ids(2) }).content.countAs).toBeUndefined()
  })
})

describe('saveLinkedVerse', () => {
  it('saves stanzas as fragments, in order, bound into a chain with link notes', async () => {
    const work = await save(
      [{ key: 'a', text: 'rain on the tin roof\nthe whole house a drum\nwe listen' }, { key: 'b', text: 'a cat under the stairs\nwaits it out' }],
      { notes: { 'a>b': 'the noise' }, countAs: 'en', locale: 'en' },
    )
    expect(work.form).toBe('linked-verse')
    expect(work.title).toBe('rain on the tin roof')
    expect(await texts(work)).toEqual(['rain on the tin roof\nthe whole house a drum\nwe listen', 'a cat under the stairs\nwaits it out'])
    const [first] = await Promise.all(work.fragmentIds.map(getFragment))
    expect(first).toMatchObject({ kind: 'line', source: { type: 'verse' }, locale: 'en' })
    const bindings = await getBindings(work.id)
    expect(bindings).toHaveLength(1)
    expect(bindings[0]).toMatchObject({ fromFragmentId: work.fragmentIds[0], toFragmentId: work.fragmentIds[1], seamNote: 'the noise' })
  })

  it('drops empty stanzas and refuses a verse with none', async () => {
    const work = await save([{ text: '  ' }, { text: 'one line' }, { text: '' }])
    expect(work.fragmentIds).toHaveLength(1)
    await expect(save([{ text: ' ' }])).rejects.toThrow()
    expect(await listFragments()).toHaveLength(1)
  })

  it('edits, reorders and keeps link notes by pair', async () => {
    const work = await save([{ key: 'a', text: 'A' }, { key: 'b', text: 'B' }, { key: 'c', text: 'C' }], { notes: { 'a>b': 'ab', 'b>c': 'bc' } })
    const [a, b, c] = work.fragmentIds
    const before = await getFragment(a)
    // Swap the last two: a>c is new, c>b reverses b>c, so neither keeps a note; only an unchanged pair would.
    const edited = await saveLinkedVerse(
      { id: work.id, title: work.title, stanzas: [{ id: a, key: a, text: 'A' }, { id: c, key: c, text: 'C changed' }, { id: b, key: b, text: 'B' }], notes: { [`${a}>${c}`]: 'ac' } },
      2000,
    )
    expect(edited.id).toBe(work.id)
    expect(edited.createdAt).toBe(work.createdAt)
    expect(edited.fragmentIds).toEqual([a, c, b])
    expect((await getBindings(work.id)).map((x) => x.seamNote)).toEqual(['ac', ''])
    expect((await getFragment(a)).updatedAt).toBe(before.updatedAt) // unchanged stanza keeps its time
    expect(await getFragment(c)).toMatchObject({ text: 'C changed', updatedAt: 2000 })
  })

  it('deletes stanzas taken out, and keeps a title left as it was', async () => {
    const work = await save([{ key: 'a', text: 'A' }, { key: 'b', text: 'B' }], { title: 'Named' })
    const [a, b] = work.fragmentIds
    const edited = await saveLinkedVerse({ id: work.id, title: 'Named', stanzas: [{ id: a, text: 'A' }] }, 2000)
    expect(edited.fragmentIds).toEqual([a])
    expect(edited.title).toBe('Named')
    expect(await getFragment(b)).toBeNull()
    expect(await getBindings(work.id)).toEqual([])
  })

  it('never takes over a fragment that is not one of its stanzas', async () => {
    const scrap = await addScrap({ parts: { happened: 'My scrap' } })
    const work = await save([{ id: scrap.id, text: 'Overwritten?' }])
    expect(work.fragmentIds).not.toContain(scrap.id)
    expect((await getFragment(scrap.id)).text).toBe('My scrap')
    await deleteWork(work.id)
    expect(await getFragment(scrap.id)).not.toBeNull()
  })

  it('refuses an unknown or non-verse id, and too many stanzas', async () => {
    await expect(saveLinkedVerse({ id: 'nope', stanzas: [{ text: 'x' }] })).rejects.toThrow()
    const s = await addScrap({ parts: { happened: 'x' } })
    const vignette = await saveVignette({ title: 'V', fragmentIds: [s.id] })
    await expect(saveLinkedVerse({ id: vignette.id, stanzas: [{ text: 'x' }] })).rejects.toThrow()
    await expect(save(Array.from({ length: MAX_VERSE_STANZAS + 1 }, (_, i) => ({ text: `l${i}` })))).rejects.toThrow()
    expect((await getWork(vignette.id)).form).toBe('vignette')
  })

  it('remembers where a stanza was pulled from', async () => {
    const work = await save([{ text: 'first frost', source: { type: 'tile', tileId: 'first-frost' } }])
    expect((await getFragment(work.fragmentIds[0])).source).toEqual({ type: 'tile', tileId: 'first-frost' })
  })
})

describe('deleting a linked verse', () => {
  it('deletes its stanzas, but not stanzas another work uses, nor scraps', async () => {
    const work = await save([{ key: 'a', text: 'A' }, { key: 'b', text: 'B' }])
    const [a, b] = work.fragmentIds
    // A second work sharing stanza b (e.g. from a merged backup).
    const other = await save([{ text: 'C' }])
    const { importAll } = await import('../src/services/storage.js')
    await importAll({ works: [{ ...other, fragmentIds: [...other.fragmentIds, b], updatedAt: 9999 }] })
    await deleteWork(work.id)
    expect(await getWork(work.id)).toBeNull()
    expect(await getFragment(a)).toBeNull()
    expect(await getFragment(b)).not.toBeNull()
  })
})

describe('call-and-response cards', () => {
  const card = {
    id: 'persimmon-wall',
    deck: 'neighbours',
    text: { en: 'one\ntwo\nthree', ja: '塀の上\nご自由にとて\n柿いくつ', id: 'satu\ndua\ntiga' },
    reading: { ja: 'へいのうえ\nごじゆうにとて\nかきいくつ' },
  }
  it('save the opening verse and the answer as a bound pair', async () => {
    const work = await saveLinkedVerse({ stanzas: cardStanzas(card, 'ja', 'しずかな夕べ\nだれもいない'), locale: 'ja' })
    const [hokku, answer] = await Promise.all(work.fragmentIds.map(getFragment))
    expect(hokku).toMatchObject({ kind: 'tile', source: { type: 'card', tileId: 'persimmon-wall' }, reading: card.reading.ja, text: card.text.ja })
    expect(answer).toMatchObject({ kind: 'line', text: 'しずかな夕べ\nだれもいない' })
    expect(work.title).toBe('塀の上')
    expect(await getBindings(work.id)).toHaveLength(1)
  })
  it('use the interface language, with no Japanese reading for other languages', () => {
    const [hokku] = cardStanzas(card, 'id', 'x')
    expect(hokku.text).toBe('satu\ndua\ntiga')
    expect(hokku.reading).toBe('')
  })
})

describe('stanzas stay out of the scrap lists', () => {
  it('are not on the workbench, in the notebook or in the binder', async () => {
    const scrap = await addScrap({ parts: { happened: 'A scrap' } })
    await save([{ text: 'A stanza' }])
    expect((await unboundFragments()).map((f) => f.id)).toEqual([scrap.id])
    expect((await listScraps()).map((f) => f.id)).toEqual([scrap.id])
    expect(await listFragments()).toHaveLength(2)
  })
})

describe('the pull-from panel', () => {
  it('splits Phase 1 scraps into lines and sentences', async () => {
    await addScrap({ parts: { happened: 'Leaves swept. A bicycle passed!', ordinaryDetail: '猫が寝ていた。雨の音' } })
    const [scrap] = await listScraps()
    expect(pullableLines(scrap.text)).toEqual(['Leaves swept.', 'A bicycle passed!', '猫が寝ていた。', '雨の音'])
  })
  it('appends to a stanza on a new line', () => {
    expect(appendLine('', 'first')).toBe('first')
    expect(appendLine('first\n', 'second')).toBe('first\nsecond')
  })
  it('filters tiles by climate and phase', () => {
    const tiles = [
      { id: 'frost', kind: 'season', climate: 'temperate', phases: ['late-autumn'] },
      { id: 'rain', kind: 'season', climate: 'tropical', phases: ['wet'] },
      { id: 'bell', kind: 'sense', sense: 'sound' },
    ]
    const ids = (r) => ({ season: r.season.map((t) => t.id), sense: r.sense.map((t) => t.id) })
    expect(ids(tilesFor(tiles, null))).toEqual({ season: [], sense: ['bell'] })
    expect(ids(tilesFor(tiles, 'temperate-south'))).toEqual({ season: ['frost'], sense: ['bell'] })
    expect(ids(tilesFor(tiles, 'temperate-north', 'spring'))).toEqual({ season: [], sense: ['bell'] })
    expect(ids(tilesFor(tiles, 'tropical', 'wet'))).toEqual({ season: ['rain'], sense: ['bell'] })
  })
  it('orders cards for the climate first, then seasonless ones', () => {
    const cards = [{ id: 't', season: { climate: 'tropical' } }, { id: 'n' }, { id: 'm', season: { climate: 'temperate' } }]
    expect(cardsFor(cards, 'tropical').map((c) => c.id)).toEqual(['t', 'n'])
    expect(cardsFor(cards, 'temperate-north').map((c) => c.id)).toEqual(['m', 'n'])
    expect(cardsFor(cards, null).map((c) => c.id)).toEqual(['n', 't', 'm'])
  })
  it('loads data files and does not cache a failure', async () => {
    let calls = 0
    const failing = async () => ((calls += 1), { ok: false })
    expect(await loadData('x.json', failing, 'x')).toEqual([])
    expect(await loadData('x.json', async () => ({ ok: true, json: async () => [{ id: 'a' }] }), 'x')).toEqual([{ id: 'a' }])
    expect(calls).toBe(1)
  })
})

describe('seasons for tiles', () => {
  it('maps climates to tile families', () => {
    expect(climateFamily('temperate-north')).toBe('temperate')
    expect(climateFamily('temperate-south')).toBe('temperate')
    expect(climateFamily('tropical')).toBe('tropical')
    expect(climateFamily('mars')).toBeNull()
  })
  it('gives the phase of the month, six months on in the south, and none in the tropics', () => {
    expect(currentPhase('temperate-north', new Date(2026, 2, 10))).toBe('early-spring')
    expect(currentPhase('temperate-north', new Date(2026, 1, 10))).toBe('late-winter')
    expect(currentPhase('temperate-north', new Date(2026, 11, 14))).toBe('early-winter')
    expect(currentPhase('temperate-south', new Date(2026, 11, 14))).toBe('early-summer')
    expect(currentPhase('tropical', new Date(2026, 11, 14))).toBeNull()
    expect(currentPhase(null)).toBeNull()
  })
  it('counts Latin text as Indonesian only in the Indonesian interface', () => {
    expect(defaultCountAs('id')).toBe('id')
    expect(defaultCountAs('ja')).toBe('en')
  })
})
