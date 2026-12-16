// Thread entries from Tsumugi, Tsugite's sibling (docs/TSUMUGI_BRIDGE.md).
// Tsumugi saves chosen entries as a file; the visitor brings that file in
// through Settings' "Import a backup". Tsugite never reads Tsumugi's database.
//
// The file's shape is a contract kept on both sides: Tsumugi's
// docs/TSUGITE_CONTRACT.md and tests/tsugite-contract.test.js, and this
// file with tests/tsumugi-bridge.test.js. Change them together. Tsugite
// ships this side first; Tsumugi starts writing the file afterwards.

export const TSUMUGI_APP = 'tsumugi'
export const TSUMUGI_KIND = 'tsugite-fragments'
export const TSUMUGI_VERSION = 1
/** Which of an entry's three texts travelled: Tsumugi's inward note, outward step or reflection. */
export const STRANDS = ['inward', 'outward', 'reflection']

const MAX_ID = 100
const PREFIX = 'tsumugi-'

export class TsumugiFileError extends Error {
  constructor(code) {
    super(`Tsumugi file cannot be read: ${code}`)
    this.name = 'TsumugiFileError'
    this.code = code // 'not-tsumugi' | 'backup' | 'newer'
  }
}

/** Is this parsed JSON from Tsumugi (a file for Tsugite, or a backup)? */
export function isTsumugiFile(data) {
  return data?.app === TSUMUGI_APP
}

/** The fragment id a thread entry becomes, so it is brought in only once. */
export function fragmentIdFor(threadId) {
  return `${PREFIX}${threadId}`
}

/**
 * One entry of the file as a Tsugite fragment (TSUMUGI_BRIDGE.md §4), or
 * null when it is not one Tsugite can use. An unknown strand is not a reason
 * to skip the words: the scrap simply does not say which strand it was.
 */
export function threadToFragment(entry, now = Date.now()) {
  if (entry?.kind !== 'line' || entry.source?.type !== TSUMUGI_APP) return null
  const { threadId, strand } = entry.source
  if (typeof threadId !== 'string' || !threadId || fragmentIdFor(threadId).length > MAX_ID) return null
  const text = typeof entry.text === 'string' ? entry.text.trim() : ''
  if (!text || !Number.isFinite(entry.createdAt) || entry.createdAt < 0) return null
  const source = { type: TSUMUGI_APP, threadId }
  if (STRANDS.includes(strand)) source.strand = strand
  return {
    id: fragmentIdFor(threadId),
    createdAt: entry.createdAt,
    updatedAt: now,
    kind: 'tsumugi',
    text,
    source,
    locale: typeof entry.locale === 'string' && entry.locale.length <= 10 ? entry.locale : null,
    archived: false,
  }
}

/**
 * Read a file Tsumugi saved for Tsugite. Returns { fragments, invalid }:
 * the entries Tsugite can use, and how many it had to skip.
 */
export function parseTsumugiFile(text, now = Date.now()) {
  let data
  try {
    data = JSON.parse(text)
  } catch {
    throw new TsumugiFileError('not-tsumugi')
  }
  if (!isTsumugiFile(data)) throw new TsumugiFileError('not-tsumugi')
  // Tsumugi's own backup holds the whole thread, every text of every entry
  // and the Compass; it is not meant for Tsugite.
  if (data.kind !== TSUMUGI_KIND) throw new TsumugiFileError(Array.isArray(data.threads) ? 'backup' : 'not-tsumugi')
  if (!Number.isInteger(data.schemaVersion) || !Array.isArray(data.fragments)) throw new TsumugiFileError('not-tsumugi')
  if (data.schemaVersion > TSUMUGI_VERSION) throw new TsumugiFileError('newer')
  if (data.schemaVersion < 1) throw new TsumugiFileError('not-tsumugi')
  const fragments = []
  let invalid = 0
  for (const entry of data.fragments) {
    const fragment = threadToFragment(entry, now)
    if (fragment) fragments.push(fragment)
    else invalid++
  }
  return { fragments, invalid }
}
