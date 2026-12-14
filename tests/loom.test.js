import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { fablesOf, localized, pickFable, walk, weave } from '../src/services/loom.js'

const data = JSON.parse(readFileSync('public/data/fables.json', 'utf8'))
const L = (en) => ({ en, ja: `${en}（ja）`, id: `${en} (id)` })
const fable = {
  id: 'test',
  companion: 'c',
  title: L('Test'),
  start: 'intro',
  nodes: {
    intro: { text: L('Once.'), next: 'first' },
    first: { text: L('Tell one:'), weave: 1, choices: [{ label: L('Left'), to: 'left' }, { label: L('Right'), to: 'right' }] },
    left: { text: L('Left path.'), next: 'second' },
    right: { text: L('Right path.'), next: 'second' },
    second: { text: L('Tell two:'), weave: 2, next: 'third' },
    third: { text: L('Tell three:'), weave: 3, next: 'end' },
    end: { text: L('The end.'), end: true },
  },
}

describe('walk', () => {
  it('stops at a turn and waits for a choice', () => {
    const w = walk(fable, [], 3)
    expect(w.steps.map((s) => s.id)).toEqual(['intro', 'first'])
    expect(w.pending.id).toBe('first')
    expect(w.done).toBe(false)
  })
  it('follows choices to the end, weaving all three scraps', () => {
    const w = walk(fable, [1], 3)
    expect(w.steps.map((s) => s.id)).toEqual(['intro', 'first', 'right', 'second', 'third', 'end'])
    expect(w.steps[1].choice).toBe(1)
    expect(w).toMatchObject({ pending: null, done: true })
  })
  it('skips the third scrap’s beat when there are two scraps', () => {
    expect(walk(fable, [0], 2).steps.map((s) => s.id)).toEqual(['intro', 'first', 'left', 'second', 'end'])
  })
  it('refuses a choice that is not there', () => {
    expect(() => walk(fable, [2], 3)).toThrow()
    expect(() => walk(fable, ['0'], 3)).toThrow()
  })
  it('refuses a missing node and a loop', () => {
    expect(() => walk({ ...fable, nodes: { ...fable.nodes, end: { text: L('x'), next: 'gone' } } }, [0])).toThrow(/no node/)
    expect(() => walk({ ...fable, nodes: { ...fable.nodes, end: { text: L('x'), next: 'intro' } } }, [0])).toThrow(/loops/)
  })
})

describe('weave', () => {
  it('copies beats in the language, names the woven scraps, and keeps the turns as link notes', () => {
    const { steps } = walk(fable, [0], 3)
    const { blocks, order, notes } = weave(fable, steps, ['a', 'b', 'c'], 'ja')
    expect(order).toEqual(['a', 'b', 'c'])
    expect(blocks.filter((b) => b.type === 'weave')).toEqual([
      { type: 'weave', beatId: 'first', fragmentId: 'a', text: '' },
      { type: 'weave', beatId: 'second', fragmentId: 'b', text: '' },
      { type: 'weave', beatId: 'third', fragmentId: 'c', text: '' },
    ])
    expect(blocks[0]).toEqual({ type: 'beat', beatId: 'intro', text: 'Once.（ja）' })
    expect(blocks.find((b) => b.type === 'choice')).toEqual({ type: 'choice', beatId: 'first', text: 'Left（ja）' })
    expect(notes).toEqual({ 'a>b': 'Left（ja）' })
  })
  it('weaves only the scraps there are', () => {
    const { steps } = walk(fable, [1], 2)
    expect(weave(fable, steps, ['a', 'b'], 'en').order).toEqual(['a', 'b'])
  })
})

describe('choosing a fable', () => {
  const many = [{ id: 'x' }, { id: 'y' }, { id: 'z' }]
  it('is the same for the same scraps, and Another tale steps through the rest', () => {
    const first = pickFable(many, ['a', 'b'])
    expect(pickFable(many, ['a', 'b'])).toBe(first)
    const seen = new Set([0, 1, 2].map((turn) => pickFable(many, ['a', 'b'], turn).id))
    expect(seen.size).toBe(3)
    expect(pickFable([], ['a'])).toBeNull()
  })
  it('finds a companion’s fables', () => {
    for (const c of data.companions) expect(fablesOf(data, c.id).length).toBeGreaterThan(0)
    expect(fablesOf(data, 'nobody')).toEqual([])
  })
  it('falls back to English text', () => {
    expect(localized({ en: 'Hello' }, 'ja')).toBe('Hello')
    expect(localized(undefined, 'ja')).toBe('')
  })
})

describe('every curated fable', () => {
  // Enumerate every sequence of choices, for two and three scraps, in every language.
  function allWalks(f, count) {
    const out = []
    const go = (choices) => {
      const w = walk(f, choices, count)
      if (w.done) out.push(w)
      else w.pending.node.choices.forEach((_, i) => go([...choices, i]))
    }
    go([])
    return out
  }
  for (const f of data.fables) {
    it(`${f.id} weaves every chosen scrap exactly once, on every path`, () => {
      for (const count of [2, 3]) {
        const ids = ['s1', 's2', 's3'].slice(0, count)
        for (const w of allWalks(f, count)) {
          for (const locale of ['en', 'ja', 'id']) {
            const { blocks, order } = weave(f, w.steps, ids, locale)
            expect(order).toEqual(ids)
            expect(blocks.every((b) => b.type === 'weave' || b.text.trim())).toBe(true)
          }
        }
      }
    })
  }
})

describe('no AI in the loom', () => {
  it('the loom modules import nothing beyond the app’s own code', () => {
    for (const file of ['src/services/loom.js', 'src/services/data.js', 'src/views/LoomWeaveView.vue', 'src/views/FableView.vue', 'src/views/LoomView.vue']) {
      const imports = [...readFileSync(file, 'utf8').matchAll(/from '([^']+)'/g)].map((m) => m[1])
      for (const source of imports) expect(['vue', 'vue-router'].includes(source) || source.startsWith('.'), `${file}: ${source}`).toBe(true)
    }
  })
})
