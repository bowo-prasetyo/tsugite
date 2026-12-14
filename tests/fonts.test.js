// Adapted from Engawa (tests/fonts.test.js).
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { messages } from '../src/i18n/index.js'

const glyphs = JSON.parse(readFileSync('src/assets/fonts/glyphs.json', 'utf8'))
const available = new Set([...glyphs.covered, ...glyphs.missingFromFont])
const strings = (node) => (typeof node === 'string' ? [node] : Object.values(node).flatMap(strings))

describe('self-hosted font subset', () => {
  it('covers every character in the UI strings and prompts', () => {
    const prompts = JSON.parse(readFileSync('public/data/prompts.json', 'utf8'))
    const text = [...strings(messages), ...prompts.flatMap((p) => Object.values(p.text))].join('')
    const missing = [...new Set(text)].filter((c) => !/\s/.test(c) && !available.has(c))
    expect(missing.join(''), 'Run `npm run fonts` to rebuild the font subset').toBe('')
  })
  it('ships the font license', () => {
    expect(readdirSync('src/assets/fonts')).toContain('OFL.txt')
  })
})
