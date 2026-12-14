import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { addScrap, deleteDatabase, importAll, readAll, saveLinkedVerse, saveVignette } from '../src/services/storage.js'
import { BackupError, exportFileName, parseBackup, toBackupJson, toMarkdown } from '../src/services/exporter.js'

const sortById = (list) => [...list].sort((a, b) => a.id.localeCompare(b.id))
const normalized = (all) => ({ fragments: sortById(all.fragments), bindings: sortById(all.bindings), works: sortById(all.works) })

async function seed() {
  const a = await addScrap({ parts: { happened: 'Leaves swept', ordinaryDetail: 'A bicycle' }, season: { climate: 'tropical', phase: 'wet' } }, 1000)
  const b = await addScrap({ parts: { subtleShift: 'Quieter street' } }, 2000)
  await addScrap({ parts: { happened: 'Loose scrap' } }, 3000)
  await saveVignette({ title: 'Golden crescent', fragmentIds: [a.id, b.id], seamNotes: { [`${a.id}>${b.id}`]: 'care' }, closingLine: 'Warm steel.' }, 4000)
}

beforeEach(async () => {
  await deleteDatabase()
})

describe('backup round trip', () => {
  it('restores exactly what was exported', async () => {
    await seed()
    const before = await readAll()
    const json = toBackupJson(before, 5000)
    expect(JSON.parse(json)).toMatchObject({ app: 'tsugite', schemaVersion: 1, exportedAt: '1970-01-01T00:00:05.000Z' })

    await deleteDatabase()
    const counts = await importAll(parseBackup(json))
    expect(counts).toEqual({ added: 4, updated: 0, skipped: 0, invalid: 0 })
    expect(normalized(await readAll())).toEqual(normalized(before))
  })

  it('skips unchanged records and replaces only newer copies', async () => {
    await seed()
    const data = await readAll()
    expect(await importAll(data)).toEqual({ added: 0, updated: 0, skipped: 4, invalid: 0 })
    const newer = { ...data.fragments[0], updatedAt: 9999, parts: { happened: 'Changed' } }
    const older = { ...data.fragments[1], updatedAt: 0, parts: { happened: 'Old' } }
    expect(await importAll({ fragments: [newer, older] })).toMatchObject({ updated: 1, skipped: 1 })
    const after = await readAll()
    expect(after.fragments.find((f) => f.id === newer.id).text).toBe('Changed')
    expect(after.fragments.find((f) => f.id === older.id).text).not.toBe('Old')
  })

  it('skips invalid records and works whose scraps are missing', async () => {
    const counts = await importAll({
      fragments: [{ id: 'f', createdAt: 1, kind: 'scrap', parts: { happened: 'ok' } }, { id: '', kind: 'scrap' }],
      works: [{ id: 'w', createdAt: 1, form: 'vignette', title: 'T', fragmentIds: ['f', 'gone'] }],
      bindings: [{ id: 'b' }],
    })
    expect(counts).toEqual({ added: 1, updated: 0, skipped: 0, invalid: 3 })
  })

  it('rebuilds bindings that do not match the work, keeping their notes', async () => {
    const counts = await importAll({
      fragments: [
        { id: 'f1', createdAt: 1, kind: 'scrap', parts: { happened: 'one' } },
        { id: 'f2', createdAt: 2, kind: 'scrap', parts: { happened: 'two' } },
      ],
      works: [{ id: 'w', createdAt: 3, form: 'vignette', title: 'T', fragmentIds: ['f1', 'f2'] }],
      bindings: [{ id: 'b', workId: 'w', fromFragmentId: 'f1', toFragmentId: 'f2', order: 5, seamNote: 'kept' }],
    })
    expect(counts.added).toBe(3)
    const { bindings, works } = await readAll()
    expect(bindings).toHaveLength(1)
    expect(bindings[0]).toMatchObject({ order: 0, seamNote: 'kept' })
    expect(works[0].bindingIds).toEqual([bindings[0].id])
  })
})

describe('parseBackup', () => {
  const code = (text) => {
    try {
      parseBackup(text)
    } catch (e) {
      expect(e).toBeInstanceOf(BackupError)
      return e.code
    }
    return null
  }
  it('refuses other files, newer versions and unreadable text', () => {
    expect(code('{"format":"engawa-journal","version":1,"entries":[]}')).toBe('not-tsugite')
    expect(code('{"app":"tsugite","schemaVersion":99}')).toBe('newer')
    expect(code('not json')).toBe('unreadable')
  })
  it('tolerates missing lists', () => {
    expect(parseBackup('{"app":"tsugite","schemaVersion":1}')).toEqual({ fragments: [], bindings: [], works: [] })
  })
})

describe('toMarkdown', () => {
  it('writes vignettes with seams and closing lines, then unbound scraps', async () => {
    await seed()
    const md = toMarkdown(await readAll(), { locale: 'en' })
    expect(md).toContain('# Tsugite notebook')
    expect(md).toContain('### Golden crescent')
    expect(md).toContain('Leaves swept\n\nA bicycle\n\n*— care —*\n\nQuieter street')
    expect(md).toContain('> Warm steel.')
    expect(md.indexOf('## Unbound scraps')).toBeGreaterThan(md.indexOf('Golden crescent'))
    expect(md).toContain('Loose scrap')
    expect(md.split('Leaves swept')).toHaveLength(2) // bound scraps are not repeated
  })
})

describe('linked verses', () => {
  const verse = () =>
    saveLinkedVerse(
      {
        title: 'Persimmons',
        stanzas: [
          { key: 'a', text: '塀の上\nご自由にとて\n柿いくつ', reading: 'へいのうえ\nごじゆうにとて\nかきいくつ' },
          { key: 'b', text: 'dusk on the wall\nwho took the last one' },
        ],
        notes: { 'a>b': 'the wall' },
        countAs: 'en',
      },
      5000,
    )
  it('round-trip through a backup, readings and counting language included', async () => {
    await seed()
    await verse()
    const before = await readAll()
    await deleteDatabase()
    expect(await importAll(parseBackup(toBackupJson(before)))).toMatchObject({ invalid: 0, added: 7 })
    const after = normalized(await readAll())
    expect(after).toEqual(normalized(before))
    expect(after.fragments.some((f) => f.reading === 'へいのうえ\nごじゆうにとて\nかきいくつ')).toBe(true)
    expect(after.works.find((w) => w.form === 'linked-verse').content.countAs).toBe('en')
  })
  it('appear in Markdown after vignettes, lines kept apart, and are not repeated as scraps', async () => {
    await seed()
    await verse()
    const md = toMarkdown(await readAll(), { locale: 'en' })
    expect(md.indexOf('## Linked verses')).toBeGreaterThan(md.indexOf('## Vignettes'))
    expect(md).toContain('### Persimmons')
    expect(md).toContain('塀の上  \nご自由にとて  \n柿いくつ  \n\n*the wall*\n\ndusk on the wall  \nwho took the last one  ')
    expect(md.split('dusk on the wall')).toHaveLength(2)
  })
})

describe('exportFileName', () => {
  it('uses the local date', () => {
    expect(exportFileName('json', new Date(2026, 11, 4))).toBe('tsugite-2026-12-04.json')
  })
})
