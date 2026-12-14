import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { validateCards, validateFables, validatePrompts, validateTiles, TILE_CLIMATES } from '../scripts/validate-data.js'
import { CLIMATES } from '../src/services/seasons.js'
import { countStanza } from '../src/services/rhythm.js'

const read = (name) => JSON.parse(readFileSync(`public/data/${name}`, 'utf8'))

describe('public/data', () => {
  it('prompts.json is valid', () => {
    expect(validatePrompts(read('prompts.json'))).toEqual([])
  })
  it('the validator catches problems', () => {
    const errors = validatePrompts([{ id: 'Bad id', theme: '', text: { en: 'x'.repeat(201) } }])
    expect(errors.join('\n')).toMatch(/id must be/)
    expect(errors.join('\n')).toMatch(/theme is required/)
    expect(errors.join('\n')).toMatch(/text.en is longer/)
    expect(errors.join('\n')).toMatch(/text.ja is required/)
  })
})

describe('verse-tiles.json', () => {
  const tiles = read('verse-tiles.json')
  it('is valid', () => expect(validateTiles(tiles)).toEqual([]))
  it('uses the same phases as the app', () => {
    expect(TILE_CLIMATES.temperate).toEqual(CLIMATES['temperate-north'])
    expect(TILE_CLIMATES.tropical).toEqual(CLIMATES.tropical)
  })
  it('has season tiles for every phase, and every sense', () => {
    for (const [climate, phases] of Object.entries(TILE_CLIMATES)) {
      for (const phase of phases) {
        expect(tiles.some((t) => t.climate === climate && t.phases.includes(phase)), `${climate} ${phase}`).toBe(true)
      }
    }
    for (const sense of ['sight', 'sound', 'touch', 'smell', 'taste']) {
      expect(tiles.some((t) => t.sense === sense)).toBe(true)
    }
  })
  it('catches problems', () => {
    const errors = validateTiles([
      { id: 'a', kind: 'season', climate: 'temperate', phases: ['monsoon'], text: { en: 'x', ja: 'y', id: 'z' } },
      { id: 'a', kind: 'sense', sense: 'hearing', text: { en: 'two\nlines', ja: 'y' } },
      { id: 'b', kind: 'weather', text: { en: 'x', ja: 'y', id: 'z' } },
    ]).join('\n')
    expect(errors).toMatch(/unknown temperate phase "monsoon"/)
    expect(errors).toMatch(/duplicate id/)
    expect(errors).toMatch(/sense must be/)
    expect(errors).toMatch(/must be one line/)
    expect(errors).toMatch(/text.id is required/)
    expect(errors).toMatch(/kind must be/)
  })
})

describe('verse-cards.json', () => {
  const cards = read('verse-cards.json')
  it('is valid', () => expect(validateCards(cards)).toEqual([]))
  it('opening verses are 5-7-5 in Japanese (by reading) and Indonesian', () => {
    for (const card of cards) {
      expect(countStanza(card.text.ja, { reading: card.reading.ja }).map((c) => c.count), card.id).toEqual([5, 7, 5])
      expect(countStanza(card.text.id, { countAs: 'id' }).map((c) => c.count), card.id).toEqual([5, 7, 5])
    }
  })
  it('catches problems', () => {
    const errors = validateCards([
      { id: 'a', deck: 'sports', season: { climate: 'arctic', phases: ['x'] }, text: { en: 'one line', ja: 'a\nb\nc', id: 'a\n\nc' }, reading: { ja: '漢字\nb\nc' } },
    ]).join('\n')
    expect(errors).toMatch(/deck must be/)
    expect(errors).toMatch(/climate must be/)
    expect(errors).toMatch(/text.en must be three non-empty lines/)
    expect(errors).toMatch(/text.id must be three non-empty lines/)
    expect(errors).toMatch(/reading.ja must be kana only/)
  })
})

describe('fables.json', () => {
  const fables = read('fables.json')
  it('is valid', () => expect(validateFables(fables)).toEqual([]))
  it('gives every companion a fable', () => {
    for (const c of fables.companions) expect(fables.fables.some((f) => f.companion === c.id)).toBe(true)
  })

  const L = { en: 'x', ja: 'x', id: 'x' }
  const good = () => ({
    companions: [{ id: 'c', name: L, description: L }],
    fables: [{
      id: 'f',
      companion: 'c',
      title: L,
      start: 'a',
      nodes: {
        a: { text: L, weave: 1, choices: [{ label: L, to: 'b' }, { label: L, to: 'c' }] },
        b: { text: L, weave: 2, next: 'd' },
        c: { text: L, weave: 2, next: 'd' },
        d: { text: L, weave: 3, next: 'e' },
        e: { text: L, end: true },
      },
    }],
  })
  const errorsFor = (change) => {
    const data = good()
    change(data.fables[0].nodes, data)
    return validateFables(data).join('\n')
  }
  it('accepts a well-formed fable', () => expect(validateFables(good())).toEqual([]))
  it('catches dangling links and unreachable beats', () => {
    expect(errorsFor((n) => (n.b.next = 'gone'))).toMatch(/next "gone" is not a node/)
    expect(errorsFor((n) => (n.z = { text: L, end: true }))).toMatch(/"z" cannot be reached/)
  })
  it('catches loops', () => {
    expect(errorsFor((n) => (n.d.next = 'b'))).toMatch(/loops/)
  })
  it('catches a path that drops, repeats or reorders a scrap', () => {
    expect(errorsFor((n) => delete n.c.weave)).toMatch(/weaves scraps 1, 3/)
    expect(errorsFor((n) => (n.c.weave = 1))).toMatch(/weaves scraps 1, 1, 3/)
    expect(errorsFor((n) => { n.b.weave = 3; n.d.weave = 2 })).toMatch(/not 1, 2, 3 in order/)
  })
  it('catches a third-scrap beat that branches, and nodes with no way on', () => {
    expect(errorsFor((n) => { n.d = { text: L, weave: 3, choices: [{ label: L, to: 'e' }, { label: L, to: 'e' }] } })).toMatch(/must continue with next/)
    expect(errorsFor((n) => delete n.e.end)).toMatch(/needs exactly one of next, choices or end/)
  })
  it('catches missing text, unknown companions and companions with no fable', () => {
    expect(errorsFor((n) => (n.a.text = { en: 'x' }))).toMatch(/text.ja is required/)
    expect(errorsFor((n, d) => (d.fables[0].companion = 'nobody'))).toMatch(/unknown companion/)
    expect(errorsFor((n, d) => d.companions.push({ id: 'lonely', name: L, description: L }))).toMatch(/"lonely" has no fable/)
    expect(validateFables([])).toEqual(['fables.json: must be an object with "companions" and "fables" arrays'])
  })
})
