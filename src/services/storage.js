// Fragments, bindings and works in IndexedDB (design §3, PHASE1.md §3).
// Nothing here ever leaves the device.
//
// Engawa shares this origin and keeps its own database, "engawa". This file
// only ever opens or deletes the database named DB_NAME (design §2.3).
import { openDB, deleteDB } from 'idb'
import { normalizeSeason } from './seasons.js'

export const DB_NAME = 'tsugite'
const DB_VERSION = 1
export const SCHEMA_VERSION = 1

const FRAGMENTS = 'fragments'
const BINDINGS = 'bindings'
const WORKS = 'works'

export const PART_KEYS = ['happened', 'ordinaryDetail', 'subtleShift']
export const SENSES = ['sight', 'sound', 'touch', 'smell', 'taste']
export const FRAGMENT_KINDS = ['scrap', 'line', 'tile', 'engawa', 'ishizue', 'tsumugi']
export const FORMS = ['vignette', 'linked-verse', 'fable', 'collage']
export const JOINTS = ['plain', 'gold', 'indigo', 'notch']
export const PAPERS = ['washi', 'hinoki', 'sumi']
export const LAYOUTS = ['column', 'stagger', 'scatter']
export const SOUND_PRESETS = ['quiet', 'rain-on-paper', 'morning-sweep', 'night-train', 'workshop']
export const DEFAULT_COLLAGE = Object.freeze({ paper: 'washi', layout: 'column', showNotes: true, sound: 'quiet' })
export const MAX_PART = 2000
export const MAX_TEXT = 6000
export const MAX_TITLE = 200
export const MAX_NOTE = 500
export const MAX_VIGNETTE_SCRAPS = 3
export const MAX_VERSE_STANZAS = 12
export const MIN_FABLE_SCRAPS = 2
export const MAX_FABLE_SCRAPS = 3
export const COUNT_AS = ['en', 'id']
/** Fragments shown as scraps; stanzas (line, tile) belong to their verse (PHASE2.md §4.1). */
export const SCRAP_KINDS = ['scrap', 'engawa', 'ishizue', 'tsumugi']
const STANZA_KINDS = ['line', 'tile']

export const isScrap = (f) => SCRAP_KINDS.includes(f?.kind)

let dbPromise = null

function db() {
  dbPromise ??= openDB(DB_NAME, DB_VERSION, {
    upgrade(database, oldVersion) {
      if (oldVersion < 1) {
        database.createObjectStore(FRAGMENTS, { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
        database.createObjectStore(BINDINGS, { keyPath: 'id' }).createIndex('workId', 'workId')
        database.createObjectStore(WORKS, { keyPath: 'id' }).createIndex('createdAt', 'createdAt')
      }
    },
  })
  return dbPromise
}

/** Close the connection so the database can be deleted. */
export async function closeDb() {
  if (dbPromise) {
    ;(await dbPromise).close()
    dbPromise = null
  }
}

/** Delete Tsugite's database, and only Tsugite's. */
export async function deleteDatabase() {
  await closeDb()
  await deleteDB(DB_NAME)
}

function newId() {
  return globalThis.crypto.randomUUID()
}

// ---------------------------------------------------------------------------
// Normalization: every record read from a file passes through these.

const isId = (v) => typeof v === 'string' && v.length > 0 && v.length <= 100
const isTime = (v) => Number.isFinite(v) && v >= 0
const shortString = (v, max = 100) => (typeof v === 'string' && v.length <= max ? v : null)
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '')

export function normalizeParts(raw) {
  const parts = {}
  for (const key of PART_KEYS) parts[key] = text(raw?.[key], MAX_PART)
  return parts
}

/** The plain text of a scrap: its non-empty parts, joined with blank lines. */
export function partsToText(parts) {
  return PART_KEYS.map((k) => parts[k]).filter(Boolean).join('\n\n')
}

function normalizeSource(raw) {
  const type = shortString(raw?.type, 40)
  if (!type) return { type: 'notebook' }
  const source = { type }
  for (const key of ['entryId', 'tileId', 'fragmentId', 'stoneId', 'threadId']) if (isId(raw[key])) source[key] = raw[key]
  // Which of a Tsumugi entry's texts it was (docs/TSUMUGI_BRIDGE.md).
  if (['inward', 'outward', 'reflection'].includes(raw.strand)) source.strand = raw.strand
  return source
}

/** A valid fragment, or null when the record is not usable. */
export function normalizeFragment(raw) {
  if (!raw || typeof raw !== 'object') return null
  if (!isId(raw.id) || !isTime(raw.createdAt)) return null
  const kind = FRAGMENT_KINDS.includes(raw.kind) ? raw.kind : null
  if (!kind) return null
  const hasParts = raw.parts && typeof raw.parts === 'object'
  const parts = hasParts ? normalizeParts(raw.parts) : null
  const body = parts ? partsToText(parts) : text(raw.text, MAX_TEXT)
  if (!body) return null
  const fragment = {
    schemaVersion: SCHEMA_VERSION,
    id: raw.id,
    createdAt: raw.createdAt,
    updatedAt: isTime(raw.updatedAt) ? raw.updatedAt : raw.createdAt,
    kind,
    text: body,
    season: normalizeSeason(raw.season),
    sensoryTag: SENSES.includes(raw.sensoryTag) ? raw.sensoryTag : null,
    source: normalizeSource(raw.source),
    locale: shortString(raw.locale, 10),
    archived: raw.archived === true,
  }
  if (parts) fragment.parts = parts
  const reading = text(raw.reading, MAX_TEXT)
  if (reading) fragment.reading = reading
  return fragment
}

export function normalizeBinding(raw) {
  if (!raw || typeof raw !== 'object') return null
  const { id, workId, fromFragmentId, toFragmentId, order } = raw
  if (![id, workId, fromFragmentId, toFragmentId].every(isId)) return null
  if (!Number.isInteger(order) || order < 0) return null
  return {
    schemaVersion: SCHEMA_VERSION,
    id,
    workId,
    fromFragmentId,
    toFragmentId,
    order,
    seamNote: text(raw.seamNote, MAX_NOTE),
    joint: JOINTS.includes(raw.joint) ? raw.joint : 'plain',
  }
}

function normalizeBlocks(raw) {
  if (!Array.isArray(raw)) return []
  return raw
    .filter((b) => b && typeof b === 'object' && shortString(b.type, 40) && typeof b.text === 'string')
    .map((b) => ({
      type: b.type,
      text: b.text.slice(0, MAX_TEXT),
      ...(isId(b.fragmentId) ? { fragmentId: b.fragmentId } : {}),
      ...(shortString(b.beatId) ? { beatId: b.beatId } : {}),
      ...(b.generated === true ? { generated: true } : {}),
    }))
}

/** Collage settings (PHASE4.md §6), each falling back to its default; null when absent. */
export function normalizeCollage(raw) {
  if (!raw || typeof raw !== 'object') return null
  const pick = (list, value, fallback) => (list.includes(value) ? value : fallback)
  return {
    paper: pick(PAPERS, raw.paper, DEFAULT_COLLAGE.paper),
    layout: pick(LAYOUTS, raw.layout, DEFAULT_COLLAGE.layout),
    showNotes: raw.showNotes !== false,
    sound: pick(SOUND_PRESETS, raw.sound, DEFAULT_COLLAGE.sound),
  }
}

export function normalizeWork(raw) {
  if (!raw || typeof raw !== 'object') return null
  if (!isId(raw.id) || !isTime(raw.createdAt) || !FORMS.includes(raw.form)) return null
  const title = text(raw.title, MAX_TITLE)
  if (!title) return null
  const fragmentIds = Array.isArray(raw.fragmentIds) ? raw.fragmentIds.filter(isId) : []
  if (fragmentIds.length === 0 || new Set(fragmentIds).size !== fragmentIds.length) return null
  if (raw.form === 'vignette' && fragmentIds.length > MAX_VIGNETTE_SCRAPS) return null
  if (raw.form === 'linked-verse' && fragmentIds.length > MAX_VERSE_STANZAS) return null
  if (raw.form === 'fable' && fragmentIds.length > MAX_FABLE_SCRAPS) return null
  const content = {
    blocks: normalizeBlocks(raw.content?.blocks),
    closingLine: text(raw.content?.closingLine, MAX_NOTE),
  }
  if (raw.form === 'linked-verse') content.countAs = COUNT_AS.includes(raw.content?.countAs) ? raw.content.countAs : 'en'
  if (raw.form === 'fable') {
    content.companionVoice = shortString(raw.content?.companionVoice) ?? ''
    content.fableId = shortString(raw.content?.fableId) ?? ''
  }
  const collage = normalizeCollage(raw.content?.collage)
  if (collage) content.collage = collage
  return {
    schemaVersion: SCHEMA_VERSION,
    id: raw.id,
    createdAt: raw.createdAt,
    updatedAt: isTime(raw.updatedAt) ? raw.updatedAt : raw.createdAt,
    form: raw.form,
    title,
    fragmentIds,
    bindingIds: Array.isArray(raw.bindingIds) ? raw.bindingIds.filter(isId) : [],
    content,
    aiAssisted: raw.aiAssisted === true,
  }
}

// ---------------------------------------------------------------------------
// Bindings: one per neighbouring pair (PHASE1.md §3.3).

const pairKey = (from, to) => `${from}>${to}`

/** Seam notes of existing bindings, keyed by pair. */
export function notesByPair(bindings) {
  const notes = {}
  for (const b of bindings) if (b.seamNote) notes[pairKey(b.fromFragmentId, b.toFragmentId)] = b.seamNote
  return notes
}

/** Joints of existing bindings other than plain, keyed by pair (PHASE4.md §6). */
export function jointsByPair(bindings) {
  const joints = {}
  for (const b of bindings) if (b.joint && b.joint !== 'plain') joints[pairKey(b.fromFragmentId, b.toFragmentId)] = b.joint
  return joints
}

/**
 * Bindings for a work's fragments in order. A note (and a joint) is kept for
 * every pair that appears in `notes` (and `joints`), keyed "from>to".
 */
export function buildBindings(workId, fragmentIds, notes = {}, makeId = newId, joints = {}) {
  const out = []
  for (let i = 0; i < fragmentIds.length - 1; i++) {
    const from = fragmentIds[i]
    const to = fragmentIds[i + 1]
    out.push({
      schemaVersion: SCHEMA_VERSION,
      id: makeId(),
      workId,
      fromFragmentId: from,
      toFragmentId: to,
      order: i,
      seamNote: text(notes[pairKey(from, to)], MAX_NOTE),
      joint: JOINTS.includes(joints[pairKey(from, to)]) ? joints[pairKey(from, to)] : 'plain',
    })
  }
  return out
}

/** True when bindings form exactly the chain of fragmentIds. */
export function isChain(fragmentIds, bindings) {
  if (bindings.length !== Math.max(0, fragmentIds.length - 1)) return false
  const sorted = [...bindings].sort((a, b) => a.order - b.order)
  return sorted.every((b, i) => b.order === i && b.fromFragmentId === fragmentIds[i] && b.toFragmentId === fragmentIds[i + 1])
}

async function replaceBindings(tx, work, bindings) {
  const store = tx.objectStore(BINDINGS)
  const old = await store.index('workId').getAllKeys(work.id)
  for (const key of old) await store.delete(key)
  for (const b of bindings) await store.put(b)
  await tx.objectStore(WORKS).put({ ...work, bindingIds: bindings.map((b) => b.id) })
}

// ---------------------------------------------------------------------------
// Fragments

/** Newest first. */
export async function listFragments() {
  return (await (await db()).getAllFromIndex(FRAGMENTS, 'createdAt')).reverse()
}

export async function getFragment(id) {
  return (await (await db()).get(FRAGMENTS, id)) ?? null
}

export async function countFragments() {
  return (await db()).count(FRAGMENTS)
}

/** Save a new three-part scrap. Throws when every part is empty. */
export async function addScrap({ parts, season = null, sensoryTag = null, locale = null }, now = Date.now()) {
  const fragment = normalizeFragment({
    id: newId(),
    createdAt: now,
    updatedAt: now,
    kind: 'scrap',
    parts,
    season,
    sensoryTag,
    source: { type: 'notebook' },
    locale,
  })
  if (!fragment) throw new Error('A scrap needs at least one line')
  await (await db()).put(FRAGMENTS, fragment)
  return fragment
}

/** Update a scrap's parts, season or sense. */
export async function updateScrap(id, changes, now = Date.now()) {
  const database = await db()
  const existing = await database.get(FRAGMENTS, id)
  if (!existing) throw new Error('Scrap not found')
  const fragment = normalizeFragment({ ...existing, ...changes, updatedAt: now })
  if (!fragment) throw new Error('A scrap needs at least one line')
  await database.put(FRAGMENTS, fragment)
  return fragment
}

/**
 * Add fragments whose ids are not stored yet; existing ones are left as they
 * are, edits included. Returns { added, already, invalid }.
 */
export async function addFragmentsIfAbsent(rawFragments) {
  const counts = { added: 0, already: 0, invalid: 0 }
  const tx = (await db()).transaction(FRAGMENTS, 'readwrite')
  for (const raw of rawFragments) {
    const fragment = normalizeFragment(raw)
    if (!fragment) counts.invalid++
    else if (await tx.store.get(fragment.id)) counts.already++
    else {
      await tx.store.put(fragment)
      counts.added++
    }
  }
  await tx.done
  return counts
}

/** Set a fragment aside (archived) or bring it back. */
export async function setArchived(id, archived, now = Date.now()) {
  return updateScrap(id, { archived: Boolean(archived) }, now)
}

/** Works that contain a fragment. */
export async function worksContaining(fragmentId) {
  return (await listWorks()).filter((w) => w.fragmentIds.includes(fragmentId))
}

/**
 * Delete a fragment. Each work that contains it loses it and has its
 * bindings rebuilt; a work left empty is deleted. One transaction.
 * Returns { updated, deleted }: the ids of affected works.
 */
export async function deleteFragment(id, now = Date.now()) {
  const tx = (await db()).transaction([FRAGMENTS, BINDINGS, WORKS], 'readwrite')
  const works = await tx.objectStore(WORKS).getAll()
  const allBindings = await tx.objectStore(BINDINGS).getAll()
  const updated = []
  const deleted = []
  for (const work of works) {
    if (!work.fragmentIds.includes(id)) continue
    const fragmentIds = work.fragmentIds.filter((f) => f !== id)
    if (fragmentIds.length === 0) {
      await deleteWorkIn(tx, work.id)
      deleted.push(work.id)
      continue
    }
    const own = allBindings.filter((b) => b.workId === work.id)
    const rebuilt = buildBindings(work.id, fragmentIds, notesByPair(own), newId, jointsByPair(own))
    await replaceBindings(tx, { ...work, fragmentIds, updatedAt: now }, rebuilt)
    updated.push(work.id)
  }
  await tx.objectStore(FRAGMENTS).delete(id)
  await tx.done
  return { updated, deleted }
}

/** Scraps (and reflections from Engawa), newest first: no verse stanzas. */
export async function listScraps() {
  return (await listFragments()).filter(isScrap)
}

/** Scraps not bound into any work and not set aside, newest first. */
export async function unboundFragments() {
  const [fragments, works] = await Promise.all([listScraps(), listWorks()])
  const bound = new Set(works.flatMap((w) => w.fragmentIds))
  return fragments.filter((f) => !f.archived && !bound.has(f.id))
}

// ---------------------------------------------------------------------------
// Works

/** Newest first. */
export async function listWorks() {
  return (await (await db()).getAllFromIndex(WORKS, 'createdAt')).reverse()
}

export async function getWork(id) {
  return (await (await db()).get(WORKS, id)) ?? null
}

/** A work's bindings in order. */
export async function getBindings(workId) {
  const list = await (await db()).getAllFromIndex(BINDINGS, 'workId', workId)
  return list.sort((a, b) => a.order - b.order)
}

/**
 * Create or update a vignette. `seamNotes` maps "from>to" to a note; notes of
 * pairs that are no longer neighbours are dropped. One transaction.
 */
export async function saveVignette({ id = null, title, fragmentIds, seamNotes = {}, closingLine = '' }, now = Date.now()) {
  const database = await db()
  const existing = id ? await database.get(WORKS, id) : null
  if (id && !existing) throw new Error('Vignette not found')
  const work = normalizeWork({
    ...(existing ?? {}),
    id: existing?.id ?? newId(),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    form: 'vignette',
    title,
    fragmentIds,
    bindingIds: [],
    content: { ...existing?.content, blocks: [], closingLine },
  })
  if (!work) throw new Error('A vignette needs a title and one to three scraps')
  for (const fid of work.fragmentIds) {
    if (!(await database.get(FRAGMENTS, fid))) throw new Error('A chosen scrap no longer exists')
  }
  const tx = database.transaction([BINDINGS, WORKS], 'readwrite')
  const joints = jointsByPair(await tx.objectStore(BINDINGS).index('workId').getAll(work.id))
  const bindings = buildBindings(work.id, work.fragmentIds, seamNotes, newId, joints)
  await replaceBindings(tx, work, bindings)
  await tx.done
  return { ...work, bindingIds: bindings.map((b) => b.id) }
}

/**
 * Save a woven fable (PHASE3.md §6): `fragmentIds` in the order they were
 * woven, `blocks` from loom.weave, `seamNotes` keyed "from>to". Fables are
 * not edited afterwards. One transaction.
 */
export async function saveFable(
  { title, fragmentIds, blocks, seamNotes = {}, closingLine = '', companionVoice, fableId },
  now = Date.now(),
) {
  const work = normalizeWork({
    id: newId(),
    createdAt: now,
    updatedAt: now,
    form: 'fable',
    title,
    fragmentIds,
    bindingIds: [],
    content: { blocks, closingLine, companionVoice, fableId },
  })
  if (!work || work.fragmentIds.length < MIN_FABLE_SCRAPS) throw new Error('A fable needs a title and two or three scraps')
  const woven = work.content.blocks.filter((b) => b.type === 'weave').map((b) => b.fragmentId)
  if (woven.join() !== work.fragmentIds.join()) throw new Error('The woven scraps do not match the fable')
  const database = await db()
  const tx = database.transaction([FRAGMENTS, BINDINGS, WORKS], 'readwrite')
  for (const fid of work.fragmentIds) {
    if (!isScrap(await tx.objectStore(FRAGMENTS).get(fid))) {
      tx.abort()
      await tx.done.catch(() => {})
      throw new Error('A chosen scrap no longer exists')
    }
  }
  const bindings = buildBindings(work.id, work.fragmentIds, seamNotes)
  await replaceBindings(tx, work, bindings)
  await tx.done
  return { ...work, bindingIds: bindings.map((b) => b.id) }
}

/**
 * Save a work's collage settings and its seams' joints (PHASE4.md §6).
 * `joints` maps binding ids to a joint. One transaction.
 */
export async function saveCollage(workId, { collage, joints = {} }, now = Date.now()) {
  const tx = (await db()).transaction([BINDINGS, WORKS], 'readwrite')
  const works = tx.objectStore(WORKS)
  const work = await works.get(workId)
  if (!work) {
    tx.abort()
    await tx.done.catch(() => {})
    throw new Error('Work not found')
  }
  const bindings = tx.objectStore(BINDINGS)
  for (const binding of await bindings.index('workId').getAll(workId)) {
    const joint = joints[binding.id]
    if (JOINTS.includes(joint) && joint !== binding.joint) await bindings.put({ ...binding, joint })
  }
  const saved = { ...work, updatedAt: now, content: { ...work.content, collage: normalizeCollage(collage ?? {}) } }
  await works.put(saved)
  await tx.done
  return saved
}

/** Where a work is read: each form has its own reader. */
export function workPath(work) {
  const base = { 'linked-verse': '/verse', fable: '/loom' }[work?.form] ?? '/notebook'
  return `${base}/${work.id}`
}

async function deleteWorkIn(tx, id) {
  const bindings = tx.objectStore(BINDINGS)
  for (const key of await bindings.index('workId').getAllKeys(id)) await bindings.delete(key)
  await tx.objectStore(WORKS).delete(id)
}

/** Delete stanza fragments (never scraps) that no work other than `workId` uses. */
async function deleteOwnedStanzas(tx, fragmentIds, workId) {
  if (fragmentIds.length === 0) return
  const others = (await tx.objectStore(WORKS).getAll()).filter((w) => w.id !== workId)
  const used = new Set(others.flatMap((w) => w.fragmentIds))
  const fragments = tx.objectStore(FRAGMENTS)
  for (const fid of fragmentIds) {
    if (used.has(fid)) continue
    const fragment = await fragments.get(fid)
    if (fragment && STANZA_KINDS.includes(fragment.kind)) await fragments.delete(fid)
  }
}

/**
 * Delete a work and its bindings. Scraps stay; a linked verse's stanzas go
 * with it unless another work uses them (PHASE2.md §4.1).
 */
export async function deleteWork(id) {
  const tx = (await db()).transaction([FRAGMENTS, BINDINGS, WORKS], 'readwrite')
  const work = await tx.objectStore(WORKS).get(id)
  await deleteWorkIn(tx, id)
  if (work) await deleteOwnedStanzas(tx, work.fragmentIds, id)
  await tx.done
}

/**
 * Create or update a linked verse (PHASE2.md §4.3). Each stanza is
 * { key, id?, text, reading?, kind?, source? }: `id` names a stanza of this
 * verse already saved, `key` is any id unique within the call. `notes` maps
 * "keyA>keyB" to the link note between two neighbouring stanzas. Empty
 * stanzas are dropped; stanzas taken out are deleted unless used elsewhere.
 * One transaction.
 */
export async function saveLinkedVerse({ id = null, title = '', stanzas, notes = {}, countAs = 'en', locale = null }, now = Date.now()) {
  const kept = (stanzas ?? [])
    .map((s, i) => ({ ...s, key: s.key ?? s.id ?? String(i), text: text(s.text, MAX_TEXT) }))
    .filter((s) => s.text)
  if (kept.length === 0 || kept.length > MAX_VERSE_STANZAS) throw new Error(`A linked verse needs one to ${MAX_VERSE_STANZAS} stanzas`)
  const keys = kept.map((s) => s.key)
  const ids = kept.map((s) => s.id).filter(Boolean)
  if (new Set(keys).size !== keys.length || new Set(ids).size !== ids.length) throw new Error('A stanza appears twice')
  const database = await db()
  const existing = id ? await database.get(WORKS, id) : null
  if (id && existing?.form !== 'linked-verse') throw new Error('Linked verse not found')
  const owned = new Set(existing?.fragmentIds ?? [])
  const tx = database.transaction([FRAGMENTS, BINDINGS, WORKS], 'readwrite')
  const fragmentsStore = tx.objectStore(FRAGMENTS)

  const fragmentIds = []
  const idOfKey = {}
  for (const stanza of kept) {
    const before = stanza.id && owned.has(stanza.id) ? await fragmentsStore.get(stanza.id) : null
    const reading = text(stanza.reading, MAX_TEXT)
    const fragment = normalizeFragment({
      ...(before ?? {}),
      id: before?.id ?? newId(),
      createdAt: before?.createdAt ?? now,
      updatedAt: before && before.text === stanza.text && (before.reading ?? '') === reading ? before.updatedAt : now,
      kind: before?.kind ?? (STANZA_KINDS.includes(stanza.kind) ? stanza.kind : 'line'),
      text: stanza.text,
      reading,
      source: before?.source ?? stanza.source ?? { type: 'verse' },
      locale: before?.locale ?? locale,
    })
    await fragmentsStore.put(fragment)
    fragmentIds.push(fragment.id)
    idOfKey[stanza.key] = fragment.id
  }

  const pairNotes = {}
  for (let i = 0; i < kept.length - 1; i++) {
    const note = notes[`${kept[i].key}>${kept[i + 1].key}`]
    if (note) pairNotes[`${idOfKey[kept[i].key]}>${idOfKey[kept[i + 1].key]}`] = note
  }
  const firstLine = kept[0].text.split('\n').find((l) => l.trim())
  const work = normalizeWork({
    ...(existing ?? {}),
    id: existing?.id ?? newId(),
    createdAt: existing?.createdAt ?? now,
    updatedAt: now,
    form: 'linked-verse',
    title: text(title, MAX_TITLE) || firstLine,
    fragmentIds,
    bindingIds: [],
    content: { ...existing?.content, blocks: [], closingLine: '', countAs },
  })
  const joints = jointsByPair(await tx.objectStore(BINDINGS).index('workId').getAll(work.id))
  const bindings = buildBindings(work.id, fragmentIds, pairNotes, newId, joints)
  await replaceBindings(tx, work, bindings)
  await deleteOwnedStanzas(tx, [...owned].filter((f) => !fragmentIds.includes(f)), work.id)
  await tx.done
  return { ...work, bindingIds: bindings.map((b) => b.id) }
}

// ---------------------------------------------------------------------------
// Whole-notebook backup (PHASE1.md §6.1)

export async function readAll() {
  const database = await db()
  const [fragments, bindings, works] = await Promise.all([
    database.getAll(FRAGMENTS),
    database.getAll(BINDINGS),
    database.getAll(WORKS),
  ])
  return { fragments, bindings, works }
}

/**
 * Merge records from a backup. A new id is added; an existing one is replaced
 * only by a newer copy. Bindings follow their work. Returns counts.
 */
export async function importAll({ fragments = [], bindings = [], works = [] }) {
  const counts = { added: 0, updated: 0, skipped: 0, invalid: 0 }
  const goodFragments = []
  for (const raw of fragments) {
    const f = normalizeFragment(raw)
    if (f) goodFragments.push(f)
    else counts.invalid++
  }
  const goodWorks = []
  for (const raw of works) {
    const w = normalizeWork(raw)
    if (w) goodWorks.push(w)
    else counts.invalid++
  }
  const bindingsByWork = new Map()
  for (const raw of bindings) {
    const b = normalizeBinding(raw)
    if (!b) {
      counts.invalid++
      continue
    }
    if (!bindingsByWork.has(b.workId)) bindingsByWork.set(b.workId, [])
    bindingsByWork.get(b.workId).push(b)
  }

  const tx = (await db()).transaction([FRAGMENTS, BINDINGS, WORKS], 'readwrite')
  const merge = async (storeName, record) => {
    const store = tx.objectStore(storeName)
    const existing = await store.get(record.id)
    if (!existing) {
      await store.put(record)
      counts.added++
      return true
    }
    if (record.updatedAt > existing.updatedAt) {
      await store.put(record)
      counts.updated++
      return true
    }
    counts.skipped++
    return false
  }
  for (const f of goodFragments) await merge(FRAGMENTS, f)
  for (const work of goodWorks) {
    let missing = false
    for (const fid of work.fragmentIds) if (!(await tx.objectStore(FRAGMENTS).get(fid))) missing = true
    if (missing) {
      counts.invalid++
      continue
    }
    if (!(await merge(WORKS, work))) continue
    const imported = bindingsByWork.get(work.id) ?? []
    const chain = isChain(work.fragmentIds, imported)
      ? [...imported].sort((a, b) => a.order - b.order)
      : buildBindings(work.id, work.fragmentIds, notesByPair(imported), newId, jointsByPair(imported))
    await replaceBindings(tx, work, chain)
  }
  await tx.done
  return counts
}

// ---------------------------------------------------------------------------
// Persistent storage (origin-wide: it covers Engawa too).

export async function persistenceStatus() {
  const storage = globalThis.navigator?.storage
  if (!storage?.persisted) return null
  try {
    return await storage.persisted()
  } catch {
    return null
  }
}

/** Ask the browser not to evict data. Returns true, false or null (unavailable). */
export async function requestPersistence() {
  const storage = globalThis.navigator?.storage
  if (!storage?.persist) return null
  try {
    if (await storage.persisted()) return true
    return await storage.persist()
  } catch {
    return null
  }
}
