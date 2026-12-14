// The fable loom (PHASE3.md §5): a small, pure engine that walks a fable
// graph from public/data/fables.json. The same choices always give the same
// tale. Deterministic by design: no AI code is loaded or prepared here.

export const MIN_SCRAPS = 2
export const MAX_SCRAPS = 3

/** Text in the interface language, falling back to English. */
export const localized = (text, locale) => text?.[locale] ?? text?.en ?? ''

/** A companion's fables, in file order. */
export function fablesOf(data, companionId) {
  return (data?.fables ?? []).filter((f) => f.companion === companionId)
}

/** A small, stable hash of a string. */
function hash(s) {
  let h = 2166136261
  for (const c of s) h = Math.imul(h ^ c.codePointAt(0), 16777619)
  return h >>> 0
}

/**
 * One of a companion's fables, picked from the scraps' ids, so the same
 * scraps give the same tale; `turn` steps through the others.
 */
export function pickFable(fables, fragmentIds, turn = 0) {
  if (!fables.length) return null
  const start = hash(fragmentIds.join('|')) % fables.length
  return fables[(start + turn) % fables.length]
}

/**
 * Walk a fable from its start, applying `choices` (indices) in order.
 * Beats that weave a scrap the visitor did not choose are skipped.
 * Returns { steps: [{ id, node, choice? }], pending, done }: `pending` is
 * the step waiting for a choice, if any.
 */
export function walk(fable, choices = [], scrapCount = MAX_SCRAPS) {
  const steps = []
  let id = fable.start
  let used = 0
  const seen = new Set()
  while (id) {
    if (seen.has(id)) throw new Error(`Fable ${fable.id} loops at ${id}`)
    seen.add(id)
    const node = fable.nodes[id]
    if (!node) throw new Error(`Fable ${fable.id} has no node ${id}`)
    if (node.weave > scrapCount) {
      id = node.next
      continue
    }
    if (node.end) {
      steps.push({ id, node })
      return { steps, pending: null, done: true }
    }
    if (node.choices) {
      if (used >= choices.length) {
        steps.push({ id, node })
        return { steps, pending: steps.at(-1), done: false }
      }
      const choice = choices[used++]
      if (!Number.isInteger(choice) || !node.choices[choice]) throw new Error(`No choice ${choice} at ${id}`)
      steps.push({ id, node, choice })
      id = node.choices[choice].to
      continue
    }
    steps.push({ id, node })
    id = node.next
  }
  return { steps, pending: null, done: true }
}

/**
 * The blocks to save, the scraps in the order they were woven, and the link
 * notes between them: the turns the visitor chose in between (PHASE3.md §6).
 */
export function weave(fable, steps, fragmentIds, locale) {
  const blocks = []
  const order = []
  const notes = {}
  let turns = []
  for (const { id, node, choice } of steps) {
    blocks.push({ type: 'beat', beatId: id, text: localized(node.text, locale) })
    const fragmentId = node.weave ? fragmentIds[node.weave - 1] : null
    if (fragmentId) {
      blocks.push({ type: 'weave', beatId: id, fragmentId, text: '' })
      if (order.length && turns.length) notes[`${order.at(-1)}>${fragmentId}`] = turns.join(' · ')
      order.push(fragmentId)
      turns = []
    }
    if (choice !== undefined) {
      const label = localized(node.choices[choice].label, locale)
      blocks.push({ type: 'choice', beatId: id, text: label })
      turns.push(label)
    }
  }
  return { blocks, order, notes }
}
