#!/usr/bin/env node
// Validates the community-editable data in public/data (design §1.3).
// Run with: npm run validate:data
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

export const LANGUAGES = ['en', 'ja', 'id']
export const MAX_PROMPT_LENGTH = 200
export const MAX_TILE_LENGTH = 60
export const MAX_CARD_LINE = 60
export const TEMPERATE_PHASES = [
  'early-spring', 'spring', 'late-spring', 'early-summer', 'summer', 'late-summer',
  'early-autumn', 'autumn', 'late-autumn', 'early-winter', 'winter', 'late-winter',
]
export const TROPICAL_PHASES = ['wet', 'transition', 'dry']
export const TILE_CLIMATES = { temperate: TEMPERATE_PHASES, tropical: TROPICAL_PHASES }
export const SENSES = ['sight', 'sound', 'touch', 'smell', 'taste']
export const DECKS = ['neighbours', 'weather', 'small-things']
export const MAX_BEAT_LENGTH = 600
export const MAX_LABEL_LENGTH = 80
export const MAX_FABLE_PATHS = 256

const isNonEmpty = (v) => typeof v === 'string' && v.trim().length > 0

export function validatePrompts(prompts) {
  const errors = []
  if (!Array.isArray(prompts) || prompts.length === 0) return ['prompts.json: must be a non-empty array']
  const seen = new Set()
  prompts.forEach((p, i) => {
    const where = `prompts.json[${i}]${p?.id ? ` (${p.id})` : ''}`
    if (!isNonEmpty(p?.id) || !/^[a-z0-9-]+$/.test(p.id)) errors.push(`${where}: id must be lowercase letters, digits and dashes`)
    else if (seen.has(p.id)) errors.push(`${where}: duplicate id`)
    else seen.add(p.id)
    if (!isNonEmpty(p?.theme)) errors.push(`${where}: theme is required`)
    for (const lang of LANGUAGES) {
      const text = p?.text?.[lang]
      if (!isNonEmpty(text)) errors.push(`${where}: text.${lang} is required`)
      else if (text.length > MAX_PROMPT_LENGTH) errors.push(`${where}: text.${lang} is longer than ${MAX_PROMPT_LENGTH} characters`)
    }
  })
  return errors
}

function checkId(p, where, seen, errors) {
  if (!isNonEmpty(p?.id) || !/^[a-z0-9-]+$/.test(p.id)) errors.push(`${where}: id must be lowercase letters, digits and dashes`)
  else if (seen.has(p.id)) errors.push(`${where}: duplicate id`)
  else seen.add(p.id)
}

function checkSeason(season, where, errors) {
  const phases = TILE_CLIMATES[season?.climate]
  if (!phases) return errors.push(`${where}: climate must be one of ${Object.keys(TILE_CLIMATES).join(', ')}`)
  if (!Array.isArray(season.phases) || season.phases.length === 0) return errors.push(`${where}: phases must be a non-empty array`)
  for (const phase of season.phases) if (!phases.includes(phase)) errors.push(`${where}: unknown ${season.climate} phase "${phase}"`)
}

export function validateTiles(tiles) {
  const errors = []
  if (!Array.isArray(tiles) || tiles.length === 0) return ['verse-tiles.json: must be a non-empty array']
  const seen = new Set()
  tiles.forEach((t, i) => {
    const where = `verse-tiles.json[${i}]${t?.id ? ` (${t.id})` : ''}`
    checkId(t, where, seen, errors)
    if (t?.kind === 'season') checkSeason(t, where, errors)
    else if (t?.kind === 'sense') {
      if (!SENSES.includes(t.sense)) errors.push(`${where}: sense must be one of ${SENSES.join(', ')}`)
    } else errors.push(`${where}: kind must be "season" or "sense"`)
    for (const lang of LANGUAGES) {
      const text = t?.text?.[lang]
      if (!isNonEmpty(text)) errors.push(`${where}: text.${lang} is required`)
      else if (text.length > MAX_TILE_LENGTH) errors.push(`${where}: text.${lang} is longer than ${MAX_TILE_LENGTH} characters`)
      else if (text.includes('\n')) errors.push(`${where}: text.${lang} must be one line`)
    }
  })
  return errors
}

export function validateCards(cards) {
  const errors = []
  if (!Array.isArray(cards) || cards.length === 0) return ['verse-cards.json: must be a non-empty array']
  const seen = new Set()
  cards.forEach((c, i) => {
    const where = `verse-cards.json[${i}]${c?.id ? ` (${c.id})` : ''}`
    checkId(c, where, seen, errors)
    if (!DECKS.includes(c?.deck)) errors.push(`${where}: deck must be one of ${DECKS.join(', ')}`)
    if (c?.season !== undefined) checkSeason(c.season, where, errors)
    for (const lang of LANGUAGES) {
      const text = c?.text?.[lang]
      if (!isNonEmpty(text)) {
        errors.push(`${where}: text.${lang} is required`)
        continue
      }
      const lines = text.split('\n')
      if (lines.length !== 3 || lines.some((l) => !l.trim())) errors.push(`${where}: text.${lang} must be three non-empty lines`)
      if (lines.some((l) => l.length > MAX_CARD_LINE)) errors.push(`${where}: text.${lang} has a line longer than ${MAX_CARD_LINE} characters`)
    }
    const reading = c?.reading?.ja
    if (reading !== undefined) {
      if (!isNonEmpty(reading) || reading.split('\n').length !== 3) errors.push(`${where}: reading.ja must be three lines`)
      else if (/[^\u3040-\u30ff\n\s]/.test(reading)) errors.push(`${where}: reading.ja must be kana only`)
    }
  })
  return errors
}

function checkText(text, where, field, max, errors) {
  for (const lang of LANGUAGES) {
    const value = text?.[lang]
    if (!isNonEmpty(value)) errors.push(`${where}: ${field}.${lang} is required`)
    else if (value.length > max) errors.push(`${where}: ${field}.${lang} is longer than ${max} characters`)
  }
}

/** Every path from start to an end, as lists of node ids (the graph must be acyclic). */
function fablePaths(fable, where, errors) {
  const paths = []
  const visit = (id, path) => {
    if (paths.length > MAX_FABLE_PATHS) return
    if (path.includes(id)) return errors.push(`${where}: the path ${[...path, id].join(' → ')} loops`)
    const node = fable.nodes[id]
    if (!node) return
    const next = [...path, id]
    if (node.end) paths.push(next)
    else if (Array.isArray(node.choices)) node.choices.forEach((c) => visit(c.to, next))
    else visit(node.next, next)
  }
  visit(fable.start, [])
  if (paths.length > MAX_FABLE_PATHS) errors.push(`${where}: more than ${MAX_FABLE_PATHS} paths`)
  return paths
}

export function validateFables(data) {
  const errors = []
  if (!data || typeof data !== 'object' || !Array.isArray(data.companions) || !Array.isArray(data.fables)) {
    return ['fables.json: must be an object with "companions" and "fables" arrays']
  }
  const seenCompanions = new Set()
  data.companions.forEach((c, i) => {
    const where = `fables.json companions[${i}]${c?.id ? ` (${c.id})` : ''}`
    checkId(c, where, seenCompanions, errors)
    checkText(c?.name, where, 'name', MAX_LABEL_LENGTH, errors)
    checkText(c?.description, where, 'description', MAX_PROMPT_LENGTH, errors)
  })
  const seenFables = new Set()
  const companionsWithFables = new Set()
  data.fables.forEach((f, i) => {
    const where = `fables.json fables[${i}]${f?.id ? ` (${f.id})` : ''}`
    checkId(f, where, seenFables, errors)
    if (!seenCompanions.has(f?.companion)) errors.push(`${where}: unknown companion "${f?.companion}"`)
    else companionsWithFables.add(f.companion)
    checkText(f?.title, where, 'title', MAX_LABEL_LENGTH, errors)
    const nodes = f?.nodes
    if (!nodes || typeof nodes !== 'object' || Array.isArray(nodes)) return errors.push(`${where}: nodes must be an object`)
    if (!Object.hasOwn(nodes, f.start)) return errors.push(`${where}: start "${f.start}" is not a node`)
    for (const [id, node] of Object.entries(nodes)) {
      const at = `${where} node "${id}"`
      if (!/^[A-Za-z0-9-]+$/.test(id)) errors.push(`${at}: id must be letters, digits and dashes`)
      checkText(node?.text, at, 'text', MAX_BEAT_LENGTH, errors)
      const ways = [node?.next !== undefined, node?.choices !== undefined, node?.end === true].filter(Boolean).length
      if (ways !== 1) errors.push(`${at}: needs exactly one of next, choices or end`)
      if (node?.next !== undefined && !Object.hasOwn(nodes, node.next)) errors.push(`${at}: next "${node.next}" is not a node`)
      if (node?.choices !== undefined) {
        if (!Array.isArray(node.choices) || node.choices.length < 2 || node.choices.length > 3) errors.push(`${at}: choices must be two or three`)
        else node.choices.forEach((c, j) => {
          checkText(c?.label, `${at} choice ${j}`, 'label', MAX_LABEL_LENGTH, errors)
          if (!Object.hasOwn(nodes, c?.to)) errors.push(`${at} choice ${j}: "${c?.to}" is not a node`)
        })
      }
      if (node?.weave !== undefined && ![1, 2, 3].includes(node.weave)) errors.push(`${at}: weave must be 1, 2 or 3`)
      if (node?.weave === 3 && node?.next === undefined) errors.push(`${at}: a beat weaving the third scrap is skipped with two scraps, so it must continue with next`)
    }
    const paths = fablePaths(f, where, errors)
    const reached = new Set(paths.flat())
    for (const id of Object.keys(nodes)) if (!reached.has(id)) errors.push(`${where}: node "${id}" cannot be reached`)
    for (const path of paths) {
      const woven = path.map((id) => nodes[id].weave).filter((w) => w !== undefined)
      if (woven.join() !== '1,2,3') errors.push(`${where}: the path ${path.join(' → ')} weaves scraps ${woven.join(', ') || 'none'}, not 1, 2, 3 in order`)
    }
  })
  for (const c of seenCompanions) if (!companionsWithFables.has(c)) errors.push(`fables.json: companion "${c}" has no fable`)
  return errors
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isMain) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const read = (name) => JSON.parse(readFileSync(join(root, 'public/data', name), 'utf8'))
  const errors = [
    ...validatePrompts(read('prompts.json')),
    ...validateTiles(read('verse-tiles.json')),
    ...validateCards(read('verse-cards.json')),
    ...validateFables(read('fables.json')),
  ]
  if (errors.length) {
    for (const e of errors) console.error(`✗ ${e}`)
    process.exit(1)
  }
  console.log('✓ public/data is valid')
}
