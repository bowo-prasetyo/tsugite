import { describe, expect, it } from 'vitest'
import {
  countLine, countMorae, countStanza, englishSyllables, hasJapanese, indonesianSyllables, patternFor,
} from '../src/services/rhythm.js'

describe('Japanese morae', () => {
  const morae = (text) => countMorae(text).count
  it('counts one mora per kana', () => {
    expect(morae('ふるいけや')).toBe(5)
    expect(morae('かわずとびこむ')).toBe(7)
    expect(morae('みずのおと')).toBe(5)
  })
  it('joins small kana to the mora before them', () => {
    expect(morae('きょう')).toBe(2) // kyo-u
    expect(morae('しゃしん')).toBe(3) // sha-shi-n
    expect(morae('ファイル')).toBe(3) // fa-i-ru
    expect(morae('ウィ')).toBe(1)
  })
  it('counts っ, ー and ん on their own', () => {
    expect(morae('がっこう')).toBe(4) // ga-k-ko-u
    expect(morae('コーヒー')).toBe(4) // ko-o-hi-i
    expect(morae('さんぽ')).toBe(3) // sa-n-po
    expect(morae('きっぷ')).toBe(3)
  })
  it('ignores punctuation and spaces', () => {
    expect(countMorae('あ、い。う 「え」').count).toBe(4)
    expect(countMorae('あ、い。う').complete).toBe(true)
  })
  it('marks kanji, Latin letters and digits as incomplete', () => {
    expect(countMorae('古池や')).toEqual({ count: 1, complete: false })
    expect(countMorae('ABCのうた').complete).toBe(false)
    expect(countMorae('３つ').complete).toBe(false)
  })
  it('counts a reading in place of a line with kanji', () => {
    expect(countLine('古池や', { reading: 'ふるいけや' })).toEqual({ count: 5, complete: true, approximate: false, lang: 'ja' })
    expect(countLine('古池や').complete).toBe(false)
  })
})

describe('Indonesian syllables', () => {
  const cases = {
    hujan: 2, pagi: 2, matahari: 4, embun: 2,
    pantai: 2, pulau: 2, sungai: 2, kerbau: 2, harimau: 3, amboi: 2, survei: 2, // diphthong at the end
    saudara: 3, pantainya: 3, // diphthong before consonant + vowel
    main: 2, laut: 2, kaum: 2, baik: 2, air: 2, daun: 2, dia: 2, // two vowels apart
    nyanyian: 3, bunga: 2, syair: 2, // digraphs and vowel pairs
  }
  for (const [word, n] of Object.entries(cases)) {
    it(`${word} has ${n}`, () => expect(indonesianSyllables(word)).toBe(n))
  }
  it('counts a line, reduplicated words included', () => {
    expect(countLine('kupu-kupu di pantai', { countAs: 'id' })).toEqual({ count: 7, complete: true, approximate: false, lang: 'id' })
  })
})

describe('English syllables (approximate)', () => {
  const cases = { the: 1, light: 1, morning: 2, quiet: 2, leaves: 1, table: 2, rattles: 2, people: 2, golden: 2, crescent: 2, wanted: 2, folded: 2, swept: 1, persimmons: 3 }
  for (const [word, n] of Object.entries(cases)) {
    it(`${word} ≈ ${n}`, () => expect(englishSyllables(word)).toBe(n))
  }
  it('is always marked approximate, and digits make it incomplete', () => {
    expect(countLine('an old silent pond')).toMatchObject({ count: 5, approximate: true, complete: true, lang: 'en' })
    expect(countLine('3 crows').complete).toBe(false)
  })
})

describe('lines and stanzas', () => {
  it('counts text with kana or kanji as Japanese whatever the setting', () => {
    expect(hasJapanese('rain あめ')).toBe(true)
    expect(countLine('あめ', { countAs: 'id' }).lang).toBe('ja')
  })
  it('counts each line of a stanza with its reading', () => {
    const counts = countStanza('古池や\nかわずとびこむ\n水の音', { reading: 'ふるいけや\n\nみずのおと' })
    expect(counts.map((c) => [c.count, c.complete])).toEqual([[5, true], [7, true], [5, true]])
  })
  it('alternates long and short verses', () => {
    expect([0, 1, 2, 3].map(patternFor)).toEqual([[5, 7, 5], [7, 7], [5, 7, 5], [7, 7]])
  })
})
