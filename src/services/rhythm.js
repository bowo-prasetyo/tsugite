// The rhythm guide (PHASE2.md §7): zero-dependency mora and syllable counts.
// Strictly informational: nothing here judges a verse, it only counts.

// Small kana join the mora before them (きゃ, ファ). っ, ー and ん count on their own.
const SMALL = new Set('ぁぃぅぇぉゃゅょゎァィゥェォャュョヮ')
const KANA = /[ぁ-ゖゝゞァ-ヺー-ヾ]/
const KANJI = /[㐀-䶿一-鿿豈-﫿々-〇]/
const JAPANESE = /[ぁ-ゖァ-ヺ㐀-䶿一-鿿豈-﫿々]/
const UNCOUNTABLE_IN_JA = /[A-Za-z0-9０-９Ａ-Ｚａ-ｚｦ-ﾟ]/ // Latin, digits, half-width kana

export function hasJapanese(text) {
  return JAPANESE.test(text)
}

/** Morae in a line of Japanese. Kanji and Latin letters make the count incomplete. */
export function countMorae(text) {
  let count = 0
  let complete = true
  let previousWasKana = false
  for (const char of String(text)) {
    if (KANA.test(char)) {
      if (SMALL.has(char) && previousWasKana) {
        // joins the mora before it
      } else {
        count++
      }
      previousWasKana = true
    } else {
      if (KANJI.test(char) || UNCOUNTABLE_IN_JA.test(char)) complete = false
      previousWasKana = false
    }
  }
  return { count, complete }
}

// ---------------------------------------------------------------------------
// Indonesian

const ID_VOWELS = new Set('aeiouéè')
const DIPHTHONGS = new Set(['ai', 'au', 'oi', 'ei'])
const DIGRAPHS = new Set(['ng', 'ny', 'kh', 'sy'])
const isIdVowel = (c) => ID_VOWELS.has(c)

/**
 * May the vowel pair ending just before `j` be a diphthong? Yes at the end of
 * the word, or before one consonant (or digraph) followed by a vowel:
 * pan-tai, sau-da-ra, pan-tai-nya; but ma-in, la-ut, ka-um.
 */
function diphthongAt(word, j) {
  if (j >= word.length) return true
  if (isIdVowel(word[j])) return false
  const step = DIGRAPHS.has(word.slice(j, j + 2)) ? 2 : 1
  return j + step < word.length && isIdVowel(word[j + step])
}

export function indonesianSyllables(word) {
  const w = word.toLowerCase().replace(/[^a-zéè]/g, '')
  let count = 0
  let i = 0
  while (i < w.length) {
    if (!isIdVowel(w[i])) {
      i++
      continue
    }
    const pair = w.slice(i, i + 2)
    if (DIPHTHONGS.has(pair) && diphthongAt(w, i + 2)) i += 2
    else i++
    count++
  }
  return count
}

// ---------------------------------------------------------------------------
// English (always approximate)

export function englishSyllables(word) {
  let w = word.toLowerCase().replace(/[^a-z]/g, '')
  if (!w) return 0
  if (w.length <= 3) return 1
  if (!/(?:ted|ded)$/.test(w)) w = w.replace(/(?:[^laeiouy]es|[^laeiouy]ed|[^laeiouy]e)$/, '')
  w = w.replace(/^y/, '')
  const groups = w.match(/[aeiouy]{1,2}/g)
  return Math.max(1, groups ? groups.length : 0)
}

const words = (line) => String(line).split(/[\s\-–—/]+/).filter(Boolean)

/**
 * Count one line. Lines with kana or kanji are Japanese; other lines are
 * counted as `countAs` ('en' or 'id'). A kana `reading` replaces a Japanese line.
 * Returns { count, complete, approximate, lang }.
 */
export function countLine(line, { countAs = 'en', reading = '' } = {}) {
  const text = String(line ?? '')
  if (hasJapanese(text)) {
    const source = reading && reading.trim() ? reading : text
    return { ...countMorae(source), approximate: false, lang: 'ja' }
  }
  const complete = !/\d/.test(text)
  if (countAs === 'id') {
    const count = words(text).reduce((sum, w) => sum + indonesianSyllables(w), 0)
    return { count, complete, approximate: false, lang: 'id' }
  }
  const count = words(text).reduce((sum, w) => sum + englishSyllables(w), 0)
  return { count, complete, approximate: true, lang: 'en' }
}

/** Count every line of a stanza; `reading` is aligned line by line. */
export function countStanza(text, { countAs = 'en', reading = '' } = {}) {
  const lines = String(text ?? '').split('\n')
  const readings = String(reading ?? '').split('\n')
  // Readings align with lines by position; a trailing empty line is not counted.
  const counted = lines.map((line, i) => countLine(line, { countAs, reading: readings[i] ?? '' }))
  return lines.at(-1).trim() ? counted : counted.slice(0, -1)
}

/** The usual shape of the stanza at this position: long verses and short verses alternate. */
export function patternFor(index) {
  return index % 2 === 0 ? [5, 7, 5] : [7, 7]
}
