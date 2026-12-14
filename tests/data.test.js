import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { validateCards, validatePrompts, validateTiles, TILE_CLIMATES } from '../scripts/validate-data.js'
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
