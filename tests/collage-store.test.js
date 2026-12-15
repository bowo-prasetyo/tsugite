import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { parseBackup, toBackupJson } from '../src/services/exporter.js'
import {
  DEFAULT_COLLAGE, addScrap, deleteDatabase, deleteFragment, getBindings, getWork, importAll, jointsByPair,
  normalizeCollage, normalizeWork, readAll, saveCollage, saveLinkedVerse, saveVignette,
} from '../src/services/storage.js'

const scrap = (happened) => addScrap({ parts: { happened } })
const jointOf = (bindings, from, to) => bindings.find((b) => b.fromFragmentId === from && b.toFragmentId === to)?.joint

beforeEach(async () => {
  await deleteDatabase()
})

async function vignette() {
  const [a, b, c] = [await scrap('Leaves swept'), await scrap('A bicycle bell'), await scrap('Warm steel')]
  const work = await saveVignette({ title: 'Morning', fragmentIds: [a.id, b.id, c.id], seamNotes: { [`${a.id}>${b.id}`]: 'tidying' } }, 1000)
  return { a, b, c, work, bindings: await getBindings(work.id) }
}

describe('normalizeCollage', () => {
  it('is absent until someone lays a work out', () => {
    expect(normalizeCollage(undefined)).toBeNull()
    expect(normalizeCollage('washi')).toBeNull()
  })
  it('fills defaults and drops what it does not know', () => {
    expect(normalizeCollage({})).toEqual(DEFAULT_COLLAGE)
    expect(normalizeCollage({ paper: 'gold-leaf', layout: 'scatter', showNotes: false, sound: 'night-train', extra: 1 })).toEqual({
      paper: 'washi', layout: 'scatter', showNotes: false, sound: 'night-train',
    })
  })
  it('travels with a work', () => {
    const w = normalizeWork({ id: 'w', createdAt: 1, form: 'vignette', title: 'T', fragmentIds: ['a'], content: { collage: { paper: 'sumi' } } })
    expect(w.content.collage).toEqual({ ...DEFAULT_COLLAGE, paper: 'sumi' })
    expect(normalizeWork({ id: 'w', createdAt: 1, form: 'vignette', title: 'T', fragmentIds: ['a'] }).content.collage).toBeUndefined()
  })
})

describe('saveCollage', () => {
  it('keeps the arrangement on the work and each joint on its binding', async () => {
    const { a, b, c, work, bindings } = await vignette()
    await saveCollage(work.id, { collage: { paper: 'hinoki', layout: 'stagger', sound: 'rain-on-paper' }, joints: { [bindings[0].id]: 'gold', [bindings[1].id]: 'notch' } }, 2000)
    const saved = await getWork(work.id)
    expect(saved.content.collage).toEqual({ paper: 'hinoki', layout: 'stagger', showNotes: true, sound: 'rain-on-paper' })
    expect(saved.updatedAt).toBe(2000)
    const after = await getBindings(work.id)
    expect(jointOf(after, a.id, b.id)).toBe('gold')
    expect(jointOf(after, b.id, c.id)).toBe('notch')
    expect(jointOf(after, a.id, b.id) && after[0].seamNote).toBe('tidying') // notes untouched
  })
  it('ignores unknown joints and bindings of other works', async () => {
    const { work, bindings } = await vignette()
    await saveCollage(work.id, { collage: {}, joints: { [bindings[0].id]: 'glitter', elsewhere: 'gold' } })
    expect((await getBindings(work.id)).map((b) => b.joint)).toEqual(['plain', 'plain'])
  })
  it('refuses a work that does not exist', async () => {
    await expect(saveCollage('nope', { collage: {} })).rejects.toThrow('Work not found')
  })
})

describe('a collage survives later edits', () => {
  it('re-saving a vignette keeps its arrangement and the joints of pairs that remain', async () => {
    const { a, b, c, work, bindings } = await vignette()
    await saveCollage(work.id, { collage: { paper: 'sumi' }, joints: { [bindings[0].id]: 'gold', [bindings[1].id]: 'indigo' } })
    // Swap the last two: a>b stays a pair, b>c becomes c>b.
    await saveVignette({ id: work.id, title: 'Morning, again', fragmentIds: [a.id, b.id, c.id], closingLine: 'Done.' }, 3000)
    let after = await getBindings(work.id)
    expect(jointOf(after, a.id, b.id)).toBe('gold')
    expect(jointOf(after, b.id, c.id)).toBe('indigo')
    expect((await getWork(work.id)).content).toMatchObject({ closingLine: 'Done.', collage: { paper: 'sumi' } })
    await saveVignette({ id: work.id, title: 'Morning', fragmentIds: [a.id, c.id, b.id] }, 4000)
    after = await getBindings(work.id)
    expect(jointOf(after, a.id, c.id)).toBe('plain')
    expect(jointOf(after, c.id, b.id)).toBe('plain')
  })
  it('deleting a scrap keeps the joints of the pairs left', async () => {
    const { a, b, c, work, bindings } = await vignette()
    await saveCollage(work.id, { collage: {}, joints: { [bindings[0].id]: 'notch' } })
    await deleteFragment(c.id)
    const after = await getBindings(work.id)
    expect(after).toHaveLength(1)
    expect(jointOf(after, a.id, b.id)).toBe('notch')
    expect((await getWork(work.id)).content.collage).toEqual(DEFAULT_COLLAGE)
  })
  it('editing a linked verse keeps its arrangement and joints', async () => {
    const verse = await saveLinkedVerse({ title: 'Persimmons', stanzas: [{ key: 'a', text: 'on the wall' }, { key: 'b', text: 'take one' }] }, 1000)
    const [first] = await getBindings(verse.id)
    await saveCollage(verse.id, { collage: { layout: 'scatter' }, joints: { [first.id]: 'gold' } })
    const ids = verse.fragmentIds
    await saveLinkedVerse({ id: verse.id, title: 'Persimmons', stanzas: [{ id: ids[0], text: 'on the old wall' }, { id: ids[1], text: 'take one' }] }, 2000)
    expect((await getBindings(verse.id))[0].joint).toBe('gold')
    expect((await getWork(verse.id)).content.collage.layout).toBe('scatter')
  })
})

describe('backups', () => {
  it('carry the arrangement and the joints', async () => {
    const { work, bindings } = await vignette()
    await saveCollage(work.id, { collage: { paper: 'hinoki', showNotes: false }, joints: { [bindings[1].id]: 'gold' } })
    const before = await readAll()
    await deleteDatabase()
    await importAll(parseBackup(toBackupJson(before)))
    expect((await getWork(work.id)).content.collage).toEqual({ ...DEFAULT_COLLAGE, paper: 'hinoki', showNotes: false })
    expect((await getBindings(work.id)).map((b) => b.joint)).toEqual(['plain', 'gold'])
  })
})

describe('jointsByPair', () => {
  it('remembers only joints that are not plain', () => {
    expect(jointsByPair([
      { fromFragmentId: 'a', toFragmentId: 'b', joint: 'gold' },
      { fromFragmentId: 'b', toFragmentId: 'c', joint: 'plain' },
    ])).toEqual({ 'a>b': 'gold' })
  })
})
