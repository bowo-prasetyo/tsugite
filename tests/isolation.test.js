// Tsugite, Engawa, Ishizue, Tsumugi and Shikii share an origin, and with it IndexedDB,
// localStorage and Cache Storage. Clearing Tsugite must leave all four
// neighbors' data intact (design §2.3).
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, it } from 'vitest'
import { openDB } from 'idb'
import { addScrap, closeDb, listFragments } from '../src/services/storage.js'
import { writeSetting } from '../src/services/settings.js'
import { clearAllTsugiteData, isClearableCache } from '../src/services/clear.js'

function fakeCaches(names) {
  const set = new Set(names)
  return {
    keys: async () => [...set],
    delete: async (name) => set.delete(name),
    names: () => [...set].sort(),
  }
}

async function seedEngawa() {
  const db = await openDB('engawa', 2, {
    upgrade(database) {
      database.createObjectStore('entries', { keyPath: 'id' })
      database.createObjectStore('meta', { keyPath: 'id' })
    },
  })
  await db.put('entries', { id: 'e1', createdAt: 1, updatedAt: 1, text: 'An Engawa journal entry' })
  db.close()
  localStorage.setItem('engawa:locale', '"ja"')
  localStorage.setItem('engawa:theme', '"night"')
  localStorage.setItem('unrelated', 'keep me')
}

const ISHIZUE_STONE = { schemaVersion: 1, id: 's1', createdAt: 1, updatedAt: 1, text: 'My breath does not have to rush.', pinned: true, locale: 'en' }

async function seedIshizue() {
  const db = await openDB('ishizue', 1, {
    upgrade(database) {
      database.createObjectStore('stones', { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
    },
  })
  await db.put('stones', ISHIZUE_STONE)
  db.close()
  localStorage.setItem('ishizue:cadence', '"box"')
  localStorage.setItem('ishizue:locale', '"id"')
}

const TSUMUGI_THREAD = { schemaVersion: 1, id: 't1', createdAt: 1, updatedAt: 1, waymarkId: null, inwardNote: 'I was rushing.', outwardStep: 'I listened.', reflection: '', locale: 'en' }

async function seedTsumugi() {
  const db = await openDB('tsumugi', 1, {
    upgrade(database) {
      database.createObjectStore('threads', { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
      database.createObjectStore('compass', { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
    },
  })
  await db.put('threads', TSUMUGI_THREAD)
  db.close()
  localStorage.setItem('tsumugi:focusMood', '"neighborly"')
  localStorage.setItem('tsumugi:logLock', '{"salt":"c2FsdA==","hash":"aGFzaA==","iterations":1000}')
}

const SHIKII_NOTE = { schemaVersion: 1, id: 'n1', createdAt: 1, updatedAt: 1, kind: 'observation', thresholdId: null, context: 'Shoes by the step.', takeaway: '', locale: 'en' }

async function seedShikii() {
  const db = await openDB('shikii', 1, {
    upgrade(database) {
      database.createObjectStore('notes', { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
      database.createObjectStore('postures', { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
    },
  })
  await db.put('notes', SHIKII_NOTE)
  db.close()
  localStorage.setItem('shikii:situation', '"repair"')
  localStorage.setItem('shikii:notesLock', '{"salt":"c2FsdA==","hash":"aGFzaA==","iterations":1000}')
}

beforeEach(() => {
  localStorage.clear() // test setup only: the app itself never does this
})

describe('clear all Tsugite data', () => {
  it('removes Tsugite’s database, keys and data caches, and nothing of Engawa’s, Ishizue’s, Tsumugi’s or Shikii’s', async () => {
    await seedEngawa()
    await seedIshizue()
    await seedTsumugi()
    await seedShikii()
    await addScrap({ parts: { happened: 'A Tsugite scrap' } })
    writeSetting('climate', 'tropical')
    writeSetting('locale', 'id')
    const caches = fakeCaches([
      'tsugite-models-v1',
      'tsugite-precache-v2-https://bowo-prasetyo.github.io/tsugite/',
      'workbox-precache-v2-https://bowo-prasetyo.github.io/engawa/',
      'engawa-sounds',
      'ishizue-precache-v2-https://bowo-prasetyo.github.io/ishizue/',
      'ishizue-data-v1',
      'tsumugi-precache-v2-https://bowo-prasetyo.github.io/tsumugi/',
      'tsumugi-later-data-v1',
      'shikii-precache-v2-https://bowo-prasetyo.github.io/shikii/',
    ])

    await clearAllTsugiteData({ storage: localStorage, cacheStorage: caches })

    // Tsugite is gone...
    expect(await listFragments()).toEqual([])
    expect(Object.keys(localStorage).filter((k) => k.startsWith('tsugite:'))).toEqual([])
    expect(caches.names()).not.toContain('tsugite-models-v1')
    // ...but its offline app shell stays (it holds no visitor data).
    expect(caches.names()).toContain('tsugite-precache-v2-https://bowo-prasetyo.github.io/tsugite/')

    // Engawa is untouched.
    const engawa = await openDB('engawa', 2)
    expect(await engawa.getAll('entries')).toEqual([{ id: 'e1', createdAt: 1, updatedAt: 1, text: 'An Engawa journal entry' }])
    engawa.close()
    expect(localStorage.getItem('engawa:locale')).toBe('"ja"')
    expect(localStorage.getItem('engawa:theme')).toBe('"night"')
    expect(localStorage.getItem('unrelated')).toBe('keep me')
    expect(caches.names()).toContain('workbox-precache-v2-https://bowo-prasetyo.github.io/engawa/')
    expect(caches.names()).toContain('engawa-sounds')

    // Ishizue is untouched.
    const ishizue = await openDB('ishizue', 1)
    expect(await ishizue.getAll('stones')).toEqual([ISHIZUE_STONE])
    ishizue.close()
    expect(localStorage.getItem('ishizue:cadence')).toBe('"box"')
    expect(localStorage.getItem('ishizue:locale')).toBe('"id"')
    expect(caches.names()).toContain('ishizue-precache-v2-https://bowo-prasetyo.github.io/ishizue/')
    expect(caches.names()).toContain('ishizue-data-v1')

    // Tsumugi is untouched.
    const tsumugi = await openDB('tsumugi', 1)
    expect(await tsumugi.getAll('threads')).toEqual([TSUMUGI_THREAD])
    tsumugi.close()
    expect(localStorage.getItem('tsumugi:focusMood')).toBe('"neighborly"')
    expect(localStorage.getItem('tsumugi:logLock')).toContain('"iterations":1000')
    expect(caches.names()).toContain('tsumugi-precache-v2-https://bowo-prasetyo.github.io/tsumugi/')
    expect(caches.names()).toContain('tsumugi-later-data-v1')

    // Shikii is untouched.
    const shikii = await openDB('shikii', 1)
    expect(await shikii.getAll('notes')).toEqual([SHIKII_NOTE])
    shikii.close()
    expect(localStorage.getItem('shikii:situation')).toBe('"repair"')
    expect(localStorage.getItem('shikii:notesLock')).toContain('"iterations":1000')
    expect(caches.names()).toContain('shikii-precache-v2-https://bowo-prasetyo.github.io/shikii/')
    await closeDb()
  })

  it('only treats prefixed, non-precache caches as clearable', () => {
    expect(isClearableCache('tsugite-models-v1')).toBe(true)
    expect(isClearableCache('tsugite-precache-v2-x')).toBe(false)
    expect(isClearableCache('engawa-anything')).toBe(false)
    expect(isClearableCache('ishizue-data-v1')).toBe(false)
    expect(isClearableCache('tsumugi-later-data-v1')).toBe(false)
    expect(isClearableCache('shikii-precache-v2-x')).toBe(false)
    expect(isClearableCache('workbox-precache-v2-x')).toBe(false)
  })

  it('never calls localStorage.clear() or sends Clear-Site-Data', async () => {
    const { readFileSync, readdirSync } = await import('node:fs')
    const files = readdirSync('src', { recursive: true }).filter((f) => /\.(js|vue)$/.test(f))
    for (const file of files) {
      // Comments may name these calls to warn against them; code may not.
      const source = readFileSync(`src/${file}`, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '')
      expect(source, file).not.toMatch(/localStorage\.clear\(|sessionStorage\.clear\(|Clear-Site-Data|indexedDB\.deleteDatabase|caches\.delete\(/)
    }
  })
})
