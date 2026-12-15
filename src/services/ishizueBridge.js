// Stones from Ishizue, Tsugite's sibling (docs/ISHIZUE_BRIDGE.md). Ishizue
// saves chosen stones as a file; the visitor brings that file in through
// Settings' "Import a backup". Tsugite never reads Ishizue's database.
//
// The file's shape is a contract kept on both sides: Ishizue's
// docs/TSUGITE_CONTRACT.md and tests/tsugite-contract.test.js, and this
// file with tests/ishizue-bridge.test.js. Change them together.

export const ISHIZUE_APP = 'ishizue'
export const ISHIZUE_KIND = 'tsugite-fragments'
export const ISHIZUE_VERSION = 1

const MAX_ID = 100
const PREFIX = 'ishizue-'

export class IshizueFileError extends Error {
  constructor(code) {
    super(`Ishizue file cannot be read: ${code}`)
    this.name = 'IshizueFileError'
    this.code = code // 'not-ishizue' | 'backup' | 'newer'
  }
}

/** Is this parsed JSON from Ishizue (a file for Tsugite, or a backup)? */
export function isIshizueFile(data) {
  return data?.app === ISHIZUE_APP
}

/** The fragment id a stone becomes, so it is brought in only once. */
export function fragmentIdFor(stoneId) {
  return `${PREFIX}${stoneId}`
}

/**
 * One entry of the file as a Tsugite fragment (ISHIZUE_BRIDGE.md §4), or
 * null when it is not one Tsugite can use.
 */
export function stoneToFragment(entry, now = Date.now()) {
  if (entry?.kind !== 'line' || entry.source?.type !== ISHIZUE_APP) return null
  const { stoneId } = entry.source
  if (typeof stoneId !== 'string' || !stoneId || fragmentIdFor(stoneId).length > MAX_ID) return null
  const text = typeof entry.text === 'string' ? entry.text.trim() : ''
  if (!text || !Number.isFinite(entry.createdAt) || entry.createdAt < 0) return null
  return {
    id: fragmentIdFor(stoneId),
    createdAt: entry.createdAt,
    updatedAt: now,
    kind: 'ishizue',
    text,
    source: { type: ISHIZUE_APP, stoneId },
    locale: typeof entry.locale === 'string' && entry.locale.length <= 10 ? entry.locale : null,
    archived: false,
  }
}

/**
 * Read a file Ishizue saved for Tsugite. Returns { fragments, invalid }:
 * the entries Tsugite can use, and how many it had to skip.
 */
export function parseIshizueFile(text, now = Date.now()) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new IshizueFileError('not-ishizue')
  }
  if (!isIshizueFile(data)) throw new IshizueFileError('not-ishizue')
  // Ishizue's own backup holds every stone and its pin; it is not meant for Tsugite.
  if (data.kind !== ISHIZUE_KIND) throw new IshizueFileError(Array.isArray(data.stones) ? 'backup' : 'not-ishizue')
  if (!Number.isInteger(data.schemaVersion) || !Array.isArray(data.fragments)) throw new IshizueFileError('not-ishizue')
  if (data.schemaVersion > ISHIZUE_VERSION) throw new IshizueFileError('newer')
  if (data.schemaVersion < 1) throw new IshizueFileError('not-ishizue')
  const fragments = []
  let invalid = 0
  for (const entry of data.fragments) {
    const fragment = stoneToFragment(entry, now)
    if (fragment) fragments.push(fragment)
    else invalid++
  }
  return { fragments, invalid }
}
