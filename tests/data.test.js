import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { validatePrompts } from '../scripts/validate-data.js'

describe('public/data', () => {
  it('prompts.json is valid', () => {
    expect(validatePrompts(JSON.parse(readFileSync('public/data/prompts.json', 'utf8')))).toEqual([])
  })
  it('the validator catches problems', () => {
    const errors = validatePrompts([{ id: 'Bad id', theme: '', text: { en: 'x'.repeat(201) } }])
    expect(errors.join('\n')).toMatch(/id must be/)
    expect(errors.join('\n')).toMatch(/theme is required/)
    expect(errors.join('\n')).toMatch(/text.en is longer/)
    expect(errors.join('\n')).toMatch(/text.ja is required/)
  })
})
