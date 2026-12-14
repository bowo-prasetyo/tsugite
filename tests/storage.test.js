import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  addScrap, buildBindings, deleteDatabase, deleteFragment, deleteWork, getBindings, getFragment, getWork,
  isChain, listFragments, normalizeFragment, normalizeWork, saveVignette, setArchived, unboundFragments,
  updateScrap, worksContaining,
} from '../src/services/storage.js'

const scrap = (happened, more = {}, now) => addScrap({ parts: { happened }, ...more }, now)

beforeEach(async () => {
  await deleteDatabase()
})

describe('normalizeFragment', () => {
  const base = { id: 'a', createdAt: 1, kind: 'scrap' }
  it('joins non-empty parts into text', () => {
    const f = normalizeFragment({ ...base, parts: { happened: ' Rain ', subtleShift: 'Quiet' } })
    expect(f.text).toBe('Rain\n\nQuiet')
    expect(f.parts).toEqual({ happened: 'Rain', ordinaryDetail: '', subtleShift: 'Quiet' })
    expect(f.schemaVersion).toBe(1)
  })
  it('rejects empty scraps, unknown kinds and bad ids', () => {
    expect(normalizeFragment({ ...base, parts: { happened: '  ' } })).toBeNull()
    expect(normalizeFragment({ ...base, kind: 'poem', text: 'x' })).toBeNull()
    expect(normalizeFragment({ ...base, id: '', text: 'x' })).toBeNull()
  })
  it('accepts plain-text kinds and drops invalid seasons and senses', () => {
    const f = normalizeFragment({ ...base, kind: 'line', text: 'A line', season: { climate: 'tropical', phase: 'autumn' }, sensoryTag: 'mood' })
    expect(f.text).toBe('A line')
    expect(f.parts).toBeUndefined()
    expect(f.season).toBeNull()
    expect(f.sensoryTag).toBeNull()
  })
})

describe('normalizeWork', () => {
  it('limits a vignette to three scraps and requires a title', () => {
    const w = { id: 'w', createdAt: 1, form: 'vignette', title: 'T', fragmentIds: ['a', 'b', 'c'] }
    expect(normalizeWork(w)).not.toBeNull()
    expect(normalizeWork({ ...w, fragmentIds: ['a', 'b', 'c', 'd'] })).toBeNull()
    expect(normalizeWork({ ...w, title: ' ' })).toBeNull()
    expect(normalizeWork({ ...w, fragmentIds: ['a', 'a'] })).toBeNull()
  })
})

describe('bindings', () => {
  it('builds one binding per neighbouring pair and keeps notes by pair', () => {
    let n = 0
    const b = buildBindings('w', ['a', 'b', 'c'], { 'b>c': 'later' }, () => `id${n++}`)
    expect(b.map((x) => [x.fromFragmentId, x.toFragmentId, x.order, x.seamNote])).toEqual([
      ['a', 'b', 0, ''],
      ['b', 'c', 1, 'later'],
    ])
    expect(isChain(['a', 'b', 'c'], b)).toBe(true)
    expect(isChain(['a', 'c', 'b'], b)).toBe(false)
  })
})

describe('scraps', () => {
  it('adds, updates and lists newest first', async () => {
    const first = await scrap('one', {}, 1)
    await addScrap({ parts: { happened: 'two' } }, 2)
    await updateScrap(first.id, { parts: { happened: 'one, edited' }, sensoryTag: 'sound' }, 3)
    const list = await listFragments()
    expect(list.map((f) => f.text)).toEqual(['two', 'one, edited'])
    expect(list[1]).toMatchObject({ sensoryTag: 'sound', updatedAt: 3 })
  })
  it('refuses an empty scrap', async () => {
    await expect(addScrap({ parts: {} })).rejects.toThrow()
  })
  it('lists unbound scraps, leaving out bound and set-aside ones', async () => {
    const a = await scrap('a')
    const b = await scrap('b')
    const c = await scrap('c')
    await saveVignette({ title: 'V', fragmentIds: [a.id] })
    await setArchived(b.id, true)
    expect((await unboundFragments()).map((f) => f.id)).toEqual([c.id])
  })
})

describe('vignettes', () => {
  it('saves a vignette with its seam notes', async () => {
    const a = await scrap('a')
    const b = await scrap('b')
    const work = await saveVignette({ title: ' Morning ', fragmentIds: [a.id, b.id], seamNotes: { [`${a.id}>${b.id}`]: 'both swept' }, closingLine: 'Light.' })
    expect(work).toMatchObject({ title: 'Morning', form: 'vignette', content: { blocks: [], closingLine: 'Light.' } })
    const bindings = await getBindings(work.id)
    expect(bindings).toHaveLength(1)
    expect(bindings[0]).toMatchObject({ fromFragmentId: a.id, toFragmentId: b.id, seamNote: 'both swept', joint: 'plain' })
    expect((await getWork(work.id)).bindingIds).toEqual([bindings[0].id])
  })
  it('replaces bindings on edit, keeping notes of pairs that are still neighbours', async () => {
    const [a, b, c] = [await scrap('a'), await scrap('b'), await scrap('c')]
    const notes = { [`${a.id}>${b.id}`]: 'ab', [`${b.id}>${c.id}`]: 'bc' }
    const work = await saveVignette({ title: 'V', fragmentIds: [a.id, b.id, c.id], seamNotes: notes })
    await saveVignette({ id: work.id, title: 'V', fragmentIds: [c.id, a.id, b.id], seamNotes: notes })
    const bindings = await getBindings(work.id)
    expect(bindings.map((x) => x.seamNote)).toEqual(['', 'ab'])
  })
  it('refuses a missing scrap, too many scraps and an unknown id', async () => {
    const a = await scrap('a')
    await expect(saveVignette({ title: 'V', fragmentIds: ['nope'] })).rejects.toThrow()
    await expect(saveVignette({ title: 'V', fragmentIds: [a.id, 'b', 'c', 'd'] })).rejects.toThrow()
    await expect(saveVignette({ id: 'missing', title: 'V', fragmentIds: [a.id] })).rejects.toThrow()
  })
  it('deletes a vignette and its bindings but keeps the scraps', async () => {
    const [a, b] = [await scrap('a'), await scrap('b')]
    const work = await saveVignette({ title: 'V', fragmentIds: [a.id, b.id] })
    await deleteWork(work.id)
    expect(await getWork(work.id)).toBeNull()
    expect(await getBindings(work.id)).toEqual([])
    expect(await getFragment(a.id)).not.toBeNull()
  })
})

describe('deleting a scrap', () => {
  it('takes it out of its vignettes, rebuilds bindings and deletes emptied vignettes', async () => {
    const [a, b, c] = [await scrap('a'), await scrap('b'), await scrap('c')]
    const three = await saveVignette({ title: 'Three', fragmentIds: [a.id, b.id, c.id], seamNotes: { [`${a.id}>${b.id}`]: 'ab' } })
    const alone = await saveVignette({ title: 'Alone', fragmentIds: [b.id] })
    expect((await worksContaining(b.id)).map((w) => w.title).sort()).toEqual(['Alone', 'Three'])

    const result = await deleteFragment(b.id)
    expect(result).toEqual({ updated: [three.id], deleted: [alone.id] })
    expect(await getFragment(b.id)).toBeNull()
    expect((await getWork(three.id)).fragmentIds).toEqual([a.id, c.id])
    const bindings = await getBindings(three.id)
    expect(bindings).toHaveLength(1)
    expect(bindings[0]).toMatchObject({ fromFragmentId: a.id, toFragmentId: c.id, seamNote: '' })
    expect(await getWork(alone.id)).toBeNull()
  })
})
