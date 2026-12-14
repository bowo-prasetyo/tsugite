// Backup, import and Markdown export (PHASE1.md §6). Download helper adapted from Engawa.
import { SCHEMA_VERSION, SCRAP_KINDS } from './storage.js'

export const APP_ID = 'tsugite'

export function toBackupJson({ fragments, bindings, works }, now = Date.now()) {
  return JSON.stringify(
    { app: APP_ID, schemaVersion: SCHEMA_VERSION, exportedAt: new Date(now).toISOString(), fragments, bindings, works },
    null,
    2,
  )
}

export class BackupError extends Error {
  constructor(code) {
    super(code)
    this.name = 'BackupError'
    this.code = code // 'not-tsugite' | 'newer' | 'unreadable'
  }
}

/**
 * Bring a backup from any earlier schema version up to the current one.
 * Version 1 is the first, so there is nothing to change yet; version 2 adds
 * its step here.
 */
export function migrate(data) {
  const out = { ...data }
  // if (out.schemaVersion === 1) { ...; out.schemaVersion = 2 }
  return out
}

/** Parse and migrate a backup file. Throws BackupError. */
export function parseBackup(textContent) {
  let data
  try {
    data = JSON.parse(textContent)
  } catch {
    throw new BackupError('unreadable')
  }
  if (data?.app !== APP_ID || !Number.isInteger(data.schemaVersion) || data.schemaVersion < 1) {
    throw new BackupError('not-tsugite')
  }
  if (data.schemaVersion > SCHEMA_VERSION) throw new BackupError('newer')
  const migrated = migrate(data)
  const list = (v) => (Array.isArray(v) ? v : [])
  return { fragments: list(migrated.fragments), bindings: list(migrated.bindings), works: list(migrated.works) }
}

/**
 * The notebook as Markdown: vignettes, linked verses, fables, then unbound scraps.
 * `labels` holds translated headings: { title, vignettes, verses, fables, scraps }.
 */
export function toMarkdown({ fragments, bindings, works }, { locale = 'en', labels = {} } = {}) {
  const l = { title: 'Tsugite notebook', vignettes: 'Vignettes', verses: 'Linked verses', fables: 'Fables', scraps: 'Unbound scraps', ...labels }
  const date = new Intl.DateTimeFormat(locale, { dateStyle: 'long' })
  const byId = new Map(fragments.map((f) => [f.id, f]))
  const quote = (s) => s.split('\n').map((line) => (line ? `> ${line}` : '>')).join('\n')
  const out = [`# ${l.title}`, '']
  const vignettes = works.filter((w) => w.form === 'vignette').sort((a, b) => a.createdAt - b.createdAt)
  if (vignettes.length) out.push(`## ${l.vignettes}`, '')
  for (const work of vignettes) {
    out.push(`### ${work.title}`, '', `*${date.format(new Date(work.createdAt))}*`, '')
    const seams = bindings.filter((b) => b.workId === work.id).sort((a, b) => a.order - b.order)
    work.fragmentIds.forEach((fid, i) => {
      const fragment = byId.get(fid)
      if (fragment) out.push(fragment.text, '')
      const note = seams[i]?.seamNote
      if (i < work.fragmentIds.length - 1) out.push(note ? `*— ${note} —*` : '* * *', '')
    })
    if (work.content.closingLine) out.push(quote(work.content.closingLine), '')
  }
  const verses = works.filter((w) => w.form === 'linked-verse').sort((a, b) => a.createdAt - b.createdAt)
  if (verses.length) out.push(`## ${l.verses}`, '')
  for (const work of verses) {
    out.push(`### ${work.title}`, '', `*${date.format(new Date(work.createdAt))}*`, '')
    const links = bindings.filter((b) => b.workId === work.id).sort((a, b) => a.order - b.order)
    work.fragmentIds.forEach((fid, i) => {
      const fragment = byId.get(fid)
      // Two trailing spaces keep each line of verse on its own line.
      if (fragment) out.push(fragment.text.split('\n').map((line) => `${line}  `).join('\n'), '')
      const note = links[i]?.seamNote
      if (note && i < work.fragmentIds.length - 1) out.push(`*${note}*`, '')
    })
  }
  const fables = works.filter((w) => w.form === 'fable').sort((a, b) => a.createdAt - b.createdAt)
  if (fables.length) out.push(`## ${l.fables}`, '')
  for (const work of fables) {
    out.push(`### ${work.title}`, '', `*${date.format(new Date(work.createdAt))}*`, '')
    for (const block of work.content.blocks) {
      if (block.type === 'beat') out.push(block.text, '')
      else if (block.type === 'choice') out.push(`*→ ${block.text}*`, '')
      else if (block.type === 'weave') {
        const fragment = byId.get(block.fragmentId)
        if (fragment) out.push(quote(fragment.text), '')
      }
    }
    if (work.content.closingLine) out.push(quote(work.content.closingLine), '')
  }
  const bound = new Set(works.flatMap((w) => w.fragmentIds))
  const loose = fragments.filter((f) => !bound.has(f.id) && SCRAP_KINDS.includes(f.kind)).sort((a, b) => a.createdAt - b.createdAt)
  if (loose.length) out.push(`## ${l.scraps}`, '')
  for (const fragment of loose) out.push(`### ${date.format(new Date(fragment.createdAt))}`, '', fragment.text, '')
  return out.join('\n')
}

export function exportFileName(extension, now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0')
  return `tsugite-${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}.${extension}`
}

/** Offer a file download in the browser. */
export function downloadFile(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
