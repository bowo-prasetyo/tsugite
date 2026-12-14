// The Engawa bridge (docs/ENGAWA_BRIDGE.md): bring reflections from Engawa's
// journal in as fragments, only when the visitor asks.
//
// Engawa shares this origin. Its database is read here and nowhere else, and
// only ever read: never created, upgraded, written or deleted. Sealed
// (passphrase-locked) reflections are counted, never opened.
//
// What this reads is a contract kept on both sides: docs/ENGAWA_BRIDGE.md here,
// and docs/TSUGITE_CONTRACT.md in Engawa, whose tests check its side.

export const ENGAWA_DB = 'engawa'
const ENTRIES = 'entries'
export const ENGAWA_EXPORT_FORMAT = 'engawa-journal'
const MAX_TEXT = 50_000 // Engawa's own limit
const MAX_ID = 100

export class EngawaFileError extends Error {
  constructor(code) {
    super(code)
    this.name = 'EngawaFileError'
    this.code = code // 'locked' | 'newer' | 'not-engawa'
  }
}

/**
 * A plain reflection as { id, createdAt, text }, or null. Reads only the
 * fields in the contract (ENGAWA_BRIDGE.md §3.1); sealed records give null.
 */
export function normalizeReflection(raw) {
  if (!raw || typeof raw !== 'object' || raw.encrypted === true) return null
  const { id, createdAt, text } = raw
  if (typeof id !== 'string' || id.length === 0 || id.length > MAX_ID) return null
  if (!Number.isFinite(createdAt) || createdAt < 0) return null
  if (typeof text !== 'string' || !text.trim()) return null
  return { id, createdAt, text: text.trim().slice(0, MAX_TEXT) }
}

/** Split raw records into plain reflections (newest first) and a count of sealed ones. */
export function sortRecords(records) {
  const reflections = []
  let sealed = 0
  for (const raw of Array.isArray(records) ? records : []) {
    if (raw?.encrypted === true) sealed++
    else {
      const r = normalizeReflection(raw)
      if (r) reflections.push(r)
    }
  }
  reflections.sort((a, b) => b.createdAt - a.createdAt)
  return { reflections, sealed }
}

/** Does Engawa's database exist? true, false, or null when the browser cannot say. */
async function databaseExists(idb) {
  if (typeof idb.databases !== 'function') return null
  try {
    return (await idb.databases()).some((d) => d.name === ENGAWA_DB)
  } catch {
    return null
  }
}

/**
 * Open Engawa's database only if it already exists, at its own version.
 * Opening a missing database would create it, which would break Engawa's
 * first upgrade, so an upgrade request is aborted (ENGAWA_BRIDGE.md §4).
 */
function openExisting(idb) {
  return new Promise((resolve) => {
    let request
    try {
      request = idb.open(ENGAWA_DB) // no version: never upgrades an existing database
    } catch {
      resolve(null)
      return
    }
    request.onupgradeneeded = () => request.transaction.abort() // it did not exist
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => db.close() // Engawa wants to upgrade: let it
      resolve(db)
    }
    request.onerror = (event) => {
      event.preventDefault?.()
      resolve(null)
    }
    request.onblocked = () => resolve(null)
  })
}

function readAllEntries(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(ENTRIES, 'readonly')
    const request = tx.objectStore(ENTRIES).getAll()
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

/**
 * Look for Engawa's journal in this browser.
 * Returns { status: 'ok', reflections, sealed } or { status: 'none' }.
 */
export async function readEngawaJournal(idb = globalThis.indexedDB) {
  if (!idb) return { status: 'none' }
  if ((await databaseExists(idb)) === false) return { status: 'none' }
  const db = await openExisting(idb)
  if (!db) return { status: 'none' }
  try {
    if (!db.objectStoreNames.contains(ENTRIES)) return { status: 'none' }
    return { status: 'ok', ...sortRecords(await readAllEntries(db)) }
  } catch {
    return { status: 'none' }
  } finally {
    db.close()
  }
}

/** Is this parsed JSON an Engawa journal export? */
export function isEngawaExport(data) {
  return data?.format === ENGAWA_EXPORT_FORMAT
}

/**
 * Read an Engawa export file (ENGAWA_BRIDGE.md §3.2). Plain copies only:
 * a locked copy needs the passphrase, which Tsugite never handles.
 */
export function parseEngawaExport(text) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new EngawaFileError('not-engawa')
  }
  if (!isEngawaExport(data) || !Number.isInteger(data.version)) throw new EngawaFileError('not-engawa')
  if (data.version === 2) throw new EngawaFileError('locked')
  if (data.version > 2) throw new EngawaFileError('newer')
  if (data.version !== 1 || !Array.isArray(data.entries)) throw new EngawaFileError('not-engawa')
  return sortRecords(data.entries)
}

/** The fragment id a reflection becomes, so it is brought in only once. */
export function fragmentIdFor(reflection) {
  return `engawa-${reflection.id}`
}

/** A reflection as a Tsugite fragment (ENGAWA_BRIDGE.md §5). */
export function reflectionToFragment(reflection, now = Date.now()) {
  return {
    id: fragmentIdFor(reflection),
    createdAt: reflection.createdAt,
    updatedAt: now,
    kind: 'engawa',
    text: reflection.text,
    source: { type: 'engawa', entryId: reflection.id },
    locale: null,
    archived: false,
  }
}
