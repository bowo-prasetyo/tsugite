import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { detectLocale, format, messages } from '../src/i18n/index.js'

function keys(node, prefix = '') {
  if (typeof node === 'string') return [prefix]
  return Object.entries(node).flatMap(([k, v]) => keys(v, prefix ? `${prefix}.${k}` : k))
}
const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
const lookup = (dict, key) => key.split('.').reduce((n, p) => n?.[p], dict)

describe('translations', () => {
  const english = keys(messages.en).sort()
  for (const code of ['ja', 'id']) {
    it(`${code} has exactly the English keys and placeholders`, () => {
      expect(keys(messages[code]).sort()).toEqual(english)
      for (const key of english) {
        expect(placeholders(lookup(messages[code], key)), `${code}: ${key}`).toEqual(placeholders(lookup(messages.en, key)))
      }
    })
  }

  it('every key used in the source exists in English', () => {
    const files = readdirSync('src', { recursive: true }).filter((f) => /\.(js|vue)$/.test(f))
    const used = new Set()
    for (const file of files) {
      for (const m of readFileSync(`src/${file}`, 'utf8').matchAll(/\bt\('([a-zA-Z]+\.[a-zA-Z.-]+)'/g)) used.add(m[1])
    }
    const missing = [...used].filter((k) => typeof lookup(messages.en, k) !== 'string')
    expect(missing).toEqual([])
  })

  it('detects and formats', () => {
    expect(detectLocale(['id-ID', 'en'])).toBe('id')
    expect(detectLocale(['fr'])).toBe('en')
    expect(format('{a} and {b}', { a: 1 })).toBe('1 and {b}')
  })
})
