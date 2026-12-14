// Adapted from Engawa (tests/fonts.test.js).
import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { messages } from '../src/i18n/index.js'

const glyphs = JSON.parse(readFileSync('src/assets/fonts/glyphs.json', 'utf8'))
const available = new Set([...glyphs.covered, ...glyphs.missingFromFont])
const strings = (node) => (typeof node === 'string' ? [node] : Object.values(node).flatMap(strings))

describe('self-hosted font subset', () => {
  it('covers every character in the UI strings, prompts, tiles, cards and fables', () => {
    const data = ['prompts.json', 'verse-tiles.json', 'verse-cards.json'].flatMap((name) =>
      JSON.parse(readFileSync(`public/data/${name}`, 'utf8')).flatMap((item) => [...strings(item.text), ...strings(item.reading ?? {})]),
    )
    const text = [...strings(messages), ...data, ...strings(JSON.parse(readFileSync('public/data/fables.json', 'utf8')))].join('')
    const missing = [...new Set(text)].filter((c) => !/\s/.test(c) && !available.has(c))
    expect(missing.join(''), 'Run `npm run fonts` to rebuild the font subset').toBe('')
  })
  it('covers all hiragana and katakana, for verses written in kana', () => {
    for (const c of 'あいうえおゃゅょっんアイウエオャュョッンー') expect(available.has(c), c).toBe(true)
  })
  it('ships the font license', () => {
    expect(readdirSync('src/assets/fonts')).toContain('OFL.txt')
  })
})
