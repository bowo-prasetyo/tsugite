import { describe, expect, it } from 'vitest'
import { CLIMATE_IDS, normalizeSeason, phaseKey, phasesOf, suggestClimate } from '../src/services/seasons.js'
import en from '../src/i18n/en.js'

describe('seasons', () => {
  it('offers tropical seasons as well as temperate ones', () => {
    expect(phasesOf('tropical')).toEqual(['wet', 'transition', 'dry'])
    expect(phasesOf('temperate-south')).toHaveLength(12)
    expect(phasesOf('martian')).toEqual([])
  })
  it('suggests a climate from the language without assuming one for English', () => {
    expect(suggestClimate('ja')).toBe('temperate-north')
    expect(suggestClimate('id')).toBe('tropical')
    expect(suggestClimate('en')).toBeNull()
  })
  it('accepts only phases of the given climate', () => {
    expect(normalizeSeason({ climate: 'tropical', phase: 'dry' })).toEqual({ climate: 'tropical', phase: 'dry' })
    expect(normalizeSeason({ climate: 'tropical', phase: 'winter' })).toBeNull()
  })
  it('has a label for every climate and phase', () => {
    for (const climate of CLIMATE_IDS) {
      expect(en.climate[climate]).toBeTruthy()
      for (const phase of phasesOf(climate)) {
        const [, group, name] = phaseKey(climate, phase).split('.')
        expect(en.season[group][name], `${climate}/${phase}`).toBeTruthy()
      }
    }
  })
})
