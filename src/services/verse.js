// Linked-verse helpers (PHASE2.md): curated tiles and cards, and lines to pull.
import { dataUrl } from '../i18n/pages.js'
import { climateFamily } from './seasons.js'

const caches = {}

/** Load a curated data file from the app root; an empty list when unavailable. */
export async function loadData(name, fetcher = globalThis.fetch, url = dataUrl(name)) {
  caches[name] ??= fetcher(url)
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => [])
  const list = await caches[name]
  if (!Array.isArray(list) || list.length === 0) delete caches[name]
  return Array.isArray(list) ? list : []
}

export const loadTiles = (fetcher, url) => loadData('verse-tiles.json', fetcher, url)
export const loadCards = (fetcher, url) => loadData('verse-cards.json', fetcher, url)

/** Text in the interface language, falling back to English. */
export function localText(item, locale) {
  return item?.text?.[locale] ?? item?.text?.en ?? ''
}

/** Latin text is counted as Indonesian when the interface is Indonesian. */
export function defaultCountAs(locale) {
  return locale === 'id' ? 'id' : 'en'
}

/**
 * Tiles for a climate: { season: [...], sense: [...] }. Without a climate
 * only sense tiles. When `phase` is given, only season tiles of that phase.
 */
export function tilesFor(tiles, climate, phase = null) {
  const family = climateFamily(climate)
  const season = family
    ? tiles.filter((t) => t.kind === 'season' && t.climate === family && (!phase || t.phases.includes(phase)))
    : []
  return { season, sense: tiles.filter((t) => t.kind === 'sense') }
}

/**
 * Cards for a climate: those of its family first, then seasonless ones.
 * Without a climate, seasonless cards first, then all the rest.
 */
export function cardsFor(cards, climate) {
  const family = climateFamily(climate)
  const seasonless = cards.filter((c) => !c.season)
  if (!family) return [...seasonless, ...cards.filter((c) => c.season)]
  return [...cards.filter((c) => c.season?.climate === family), ...seasonless]
}

const SENTENCE = /[^。．！？.!?]+[。．！？.!?]*/g

/** A scrap's text as lines and sentences, each one pullable into a stanza. */
export function pullableLines(text, max = 120) {
  const out = []
  for (const line of String(text ?? '').split('\n')) {
    for (const piece of line.match(SENTENCE) ?? []) {
      const clean = piece.trim()
      if (clean && clean.length <= max && !out.includes(clean)) out.push(clean)
    }
  }
  return out
}

/** Append a line to a stanza's text. */
export function appendLine(stanzaText, line) {
  const base = String(stanzaText ?? '').replace(/\s+$/, '')
  return base ? `${base}\n${line}` : line
}

/** The stanzas that a card and its answer make, for saveLinkedVerse. */
export function cardStanzas(card, locale, answer, answerReading = '') {
  return [
    {
      key: 'hokku',
      kind: 'tile',
      text: localText(card, locale),
      reading: locale === 'ja' ? card.reading?.ja ?? '' : '',
      source: { type: 'card', tileId: card.id },
    },
    { key: 'answer', kind: 'line', text: answer, reading: answerReading, source: { type: 'verse' } },
  ]
}
