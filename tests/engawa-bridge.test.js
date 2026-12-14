// The Engawa bridge reads Engawa's database on the shared origin. It must
// never create, upgrade or change it (docs/ENGAWA_BRIDGE.md §4).
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { openDB, deleteDB } from 'idb'
import {
  EngawaFileError, fragmentIdFor, normalizeReflection, parseEngawaExport, readEngawaJournal, reflectionToFragment,
} from '../src/services/engawaBridge.js'
import { addFragmentsIfAbsent, deleteDatabase, getFragment, normalizeFragment, updateScrap } from '../src/services/storage.js'

// Shaped like Engawa's own database (its storage.js, DB_VERSION 2).
async function seedEngawa(entries, { lock = false } = {}) {
  const db = await openDB('engawa', 2, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) database.createObjectStore('entries', { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
      if (oldVersion < 2) database.createObjectStore('meta', { keyPath: 'id' })
    },
  })
  for (const e of entries) await db.put('entries', e)
  if (lock) await db.put('meta', { id: 'lock', lock: { v: 1 } })
  db.close()
}

const plain = (id, createdAt, text, extra = {}) => ({ id, createdAt, updatedAt: createdAt, mood: 'grateful', promptId: null, text, encrypted: false, ...extra })
const sealed = (id) => ({ id, createdAt: 5, updatedAt: 5, encrypted: true, iv: 'AAAAAAAAAAAAAAAA', data: 'c2VhbGVk' })
const names = async () => (await indexedDB.databases()).map((d) => d.name)
const withoutDatabasesList = { open: (...args) => indexedDB.open(...args) } // like a browser without indexedDB.databases()

beforeEach(async () => {
  await deleteDB('engawa')
  await deleteDatabase()
})

describe('looking for Engawa in this browser', () => {
  it('finds nothing, and creates nothing, when Engawa has never been used', async () => {
    expect(await readEngawaJournal()).toEqual({ status: 'none' })
    expect(await names()).not.toContain('engawa')
  })

  it('creates nothing even when the browser cannot list databases', async () => {
    expect(await readEngawaJournal(withoutDatabasesList)).toEqual({ status: 'none' })
    expect(await names()).not.toContain('engawa')
    // Engawa can still create its database from scratch afterwards.
    await seedEngawa([plain('a', 1, 'still works')])
    expect((await readEngawaJournal()).reflections).toHaveLength(1)
  })

  it('reads plain reflections newest first and counts sealed ones without opening them', async () => {
    await seedEngawa([plain('a', 1, ' Older '), plain('b', 2, 'Newer'), sealed('c'), { id: 'bad', text: 'no date' }])
    const result = await readEngawaJournal()
    expect(result).toEqual({
      status: 'ok',
      reflections: [
        { id: 'b', createdAt: 2, text: 'Newer' },
        { id: 'a', createdAt: 1, text: 'Older' },
      ],
      sealed: 1,
    })
  })

  it('works the same without a database list', async () => {
    await seedEngawa([plain('a', 1, 'Hello')])
    expect((await readEngawaJournal(withoutDatabasesList)).reflections).toEqual([{ id: 'a', createdAt: 1, text: 'Hello' }])
  })

  it('leaves Engawa’s database exactly as it was', async () => {
    await seedEngawa([plain('a', 1, 'Hello'), sealed('c')], { lock: true })
    const before = await openDB('engawa')
    const snapshot = { version: before.version, entries: await before.getAll('entries'), meta: await before.getAll('meta') }
    before.close()

    await readEngawaJournal()
    await readEngawaJournal(withoutDatabasesList)

    const after = await openDB('engawa')
    expect({ version: after.version, entries: await after.getAll('entries'), meta: await after.getAll('meta') }).toEqual(snapshot)
    after.close()
  })

  it('does not hold Engawa’s database open: Engawa can still upgrade', async () => {
    await seedEngawa([plain('a', 1, 'Hello')])
    await readEngawaJournal()
    const upgraded = await openDB('engawa', 3, { upgrade(db) { db.createObjectStore('later') } })
    expect(upgraded.version).toBe(3)
    upgraded.close()
  })

  it('reports nothing found when the database has an unexpected shape', async () => {
    const db = await openDB('engawa', 1, { upgrade(database) { database.createObjectStore('other') } })
    db.close()
    expect(await readEngawaJournal()).toEqual({ status: 'none' })
  })
})

describe('Engawa export files', () => {
  const file = (data) => JSON.stringify(data)

  it('reads a plain export', () => {
    const result = parseEngawaExport(file({ format: 'engawa-journal', version: 1, exportedAt: 'x', entries: [plain('a', 1, 'Hi'), plain('b', 3, 'Later')] }))
    expect(result.reflections.map((r) => r.id)).toEqual(['b', 'a'])
    expect(result.sealed).toBe(0)
  })

  it('refuses locked copies, newer versions and other files', () => {
    const code = (text) => {
      try {
        parseEngawaExport(text)
      } catch (e) {
        expect(e).toBeInstanceOf(EngawaFileError)
        return e.code
      }
      return null
    }
    expect(code(file({ format: 'engawa-journal', version: 2, lock: {}, entries: [] }))).toBe('locked')
    expect(code(file({ format: 'engawa-journal', version: 3, entries: [] }))).toBe('newer')
    expect(code(file({ app: 'tsugite', schemaVersion: 1 }))).toBe('not-engawa')
    expect(code('not json')).toBe('not-engawa')
  })
})

describe('bringing reflections in', () => {
  it('turns a reflection into an engawa fragment that keeps its date', () => {
    const f = normalizeFragment(reflectionToFragment({ id: 'r1', createdAt: 100, text: 'Rain' }, 500))
    expect(f).toMatchObject({ id: 'engawa-r1', kind: 'engawa', text: 'Rain', createdAt: 100, updatedAt: 500, source: { type: 'engawa', entryId: 'r1' } })
    expect(f.parts).toBeUndefined()
  })

  it('brings each reflection in only once and never overwrites edits', async () => {
    const r = { id: 'r1', createdAt: 100, text: 'Rain' }
    expect(await addFragmentsIfAbsent([reflectionToFragment(r)])).toEqual({ added: 1, already: 0, invalid: 0 })
    await updateScrap(fragmentIdFor(r), { text: 'Rain, edited in Tsugite' })
    expect(await addFragmentsIfAbsent([reflectionToFragment(r)])).toEqual({ added: 0, already: 1, invalid: 0 })
    expect((await getFragment('engawa-r1')).text).toBe('Rain, edited in Tsugite')
  })

  it('rejects malformed reflections', () => {
    expect(normalizeReflection({ id: 'x', createdAt: 1, text: '   ' })).toBeNull()
    expect(normalizeReflection({ id: 'x'.repeat(101), createdAt: 1, text: 'a' })).toBeNull()
    expect(normalizeReflection({ id: 'x', createdAt: 1, text: 'a', encrypted: true })).toBeNull()
  })
})
