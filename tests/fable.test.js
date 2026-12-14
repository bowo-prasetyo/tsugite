import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import {
  addScrap, deleteDatabase, deleteFragment, deleteWork, getBindings, getFragment, getWork, importAll, normalizeWork,
  readAll, saveFable, saveLinkedVerse, unboundFragments, workPath,
} from '../src/services/storage.js'
import { pickFable, walk, weave } from '../src/services/loom.js'
import { parseBackup, toBackupJson, toMarkdown } from '../src/services/exporter.js'

const data = JSON.parse(readFileSync('public/data/fables.json', 'utf8'))

beforeEach(async () => {
  await deleteDatabase()
})

async function scraps(n) {
  const out = []
  for (let i = 0; i < n; i++) out.push(await addScrap({ parts: { happened: `Moment ${i + 1}` } }, 1000 + i))
  return out.map((s) => s.id)
}

async function weaveAndSave(ids, choices = [0, 1], locale = 'en') {
  const fable = pickFable(data.fables.filter((f) => f.companion === 'quiet-elder'), ids)
  const { steps } = walk(fable, choices, ids.length)
  const { blocks, order, notes } = weave(fable, steps, ids, locale)
  return saveFable({ title: fable.title[locale], fragmentIds: order, blocks, seamNotes: notes, companionVoice: 'quiet-elder', fableId: fable.id }, 5000)
}

describe('saveFable', () => {
  it('saves the tale, with bindings in woven order carrying the turns chosen', async () => {
    const ids = await scraps(3)
    const work = await weaveAndSave(ids)
    expect(work).toMatchObject({ form: 'fable', title: 'The Well Under the Banyan', fragmentIds: ids })
    expect(work.content).toMatchObject({ companionVoice: 'quiet-elder', fableId: 'banyan-well', closingLine: '' })
    const bindings = await getBindings(work.id)
    expect(bindings.map((b) => [b.fromFragmentId, b.toFragmentId])).toEqual([[ids[0], ids[1]], [ids[1], ids[2]]])
    expect(bindings.map((b) => b.seamNote)).toEqual(['Ask what the elder thinks of it', 'Let them stay separate'])
    expect(work.content.blocks.find((b) => b.type === 'weave')).toEqual({ type: 'weave', beatId: 'first', fragmentId: ids[0], text: '' })
    expect(workPath(work)).toBe(`/loom/${work.id}`)
    expect(await unboundFragments()).toEqual([])
  })

  it('needs two or three scraps that exist, and woven blocks that match them', async () => {
    const ids = await scraps(4)
    await expect(weaveAndSave(ids.slice(0, 1))).rejects.toThrow()
    const fable = data.fables[0]
    const { steps } = walk(fable, [0, 0], 2)
    const { blocks } = weave(fable, steps, ids.slice(0, 2), 'en')
    await expect(saveFable({ title: 'T', fragmentIds: ids.slice(0, 3), blocks })).rejects.toThrow(/do not match/)
    await expect(saveFable({ title: 'T', fragmentIds: ['gone', ids[1]], blocks: weave(fable, steps, ['gone', ids[1]], 'en').blocks })).rejects.toThrow(/no longer exists/)
    expect(normalizeWork({ id: 'w', createdAt: 1, form: 'fable', title: 'T', fragmentIds: ids })).toBeNull()
  })

  it('refuses to weave a verse stanza', async () => {
    const [a] = await scraps(1)
    const verse = await saveLinkedVerse({ stanzas: [{ text: 'a stanza' }] })
    const ids = [a, verse.fragmentIds[0]]
    const fable = data.fables[0]
    const { blocks } = weave(fable, walk(fable, [0, 0], 2).steps, ids, 'en')
    await expect(saveFable({ title: 'T', fragmentIds: ids, blocks })).rejects.toThrow()
  })
})

describe('a fable and its scraps', () => {
  it('deleting a scrap leaves the tale, deleting the fable keeps the scraps', async () => {
    const ids = await scraps(3)
    const work = await weaveAndSave(ids)
    await deleteFragment(ids[1])
    const after = await getWork(work.id)
    expect(after.fragmentIds).toEqual([ids[0], ids[2]])
    expect(after.content.blocks.filter((b) => b.type === 'weave').map((b) => b.fragmentId)).toEqual(ids) // the reader marks the gap
    expect((await getBindings(work.id)).map((b) => [b.fromFragmentId, b.toFragmentId])).toEqual([[ids[0], ids[2]]])
    await deleteWork(work.id)
    expect(await getFragment(ids[0])).not.toBeNull()
    expect(await getFragment(ids[2])).not.toBeNull()
  })

  it('round-trips through a backup and appears in Markdown', async () => {
    const ids = await scraps(2)
    await weaveAndSave(ids, [1, 0], 'id')
    const before = await readAll()
    await deleteDatabase()
    await importAll(parseBackup(toBackupJson(before)))
    const after = await readAll()
    const sort = (l) => [...l].sort((a, b) => a.id.localeCompare(b.id))
    expect(sort(after.works)).toEqual(sort(before.works))
    expect(sort(after.bindings)).toEqual(sort(before.bindings))
    const md = toMarkdown(after, { locale: 'id', labels: { fables: 'Dongeng' } })
    expect(md).toContain('## Dongeng')
    expect(md).toContain('### Sumur di Bawah Beringin')
    expect(md).toContain('> Moment 1')
    expect(md).toContain('*→ Duduk diam sejenak*')
    expect(md).not.toContain('## Unbound scraps')
  })
})
