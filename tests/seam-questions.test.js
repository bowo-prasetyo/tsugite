import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { readFileSync } from 'node:fs'
import {
  RESPONSE_SCHEMA, askSeamQuestions, availability, builtInModel, cleanQuestions, questionLanguage, sessionOptions,
  systemPrompt, userPrompt,
} from '../src/services/seamQuestions.js'
import { locale } from '../src/i18n/index.js'
import { useSeamQuestions } from '../src/composables/useSeamQuestions.js'
import SeamQuestions from '../src/components/SeamQuestions.vue'

/** A stand-in for the browser's LanguageModel that records what it is asked. */
function fakeModel({ state = 'available', answer = { questions: ['What did both moments leave tidier?'] }, fail = null } = {}) {
  const calls = { availability: [], create: [], prompt: [], destroyed: 0 }
  const api = {
    availability: vi.fn(async (options) => {
      calls.availability.push(options)
      return state
    }),
    create: vi.fn(async (options) => {
      calls.create.push(options)
      if (state !== 'available') {
        const target = new EventTarget()
        options.monitor?.(target)
        for (const loaded of [0, 0.5, 1]) target.dispatchEvent(Object.assign(new Event('downloadprogress'), { loaded }))
      }
      return {
        prompt: vi.fn(async (text, opts) => {
          calls.prompt.push({ text, opts })
          if (fail) throw fail
          return typeof answer === 'string' ? answer : JSON.stringify(answer)
        }),
        destroy: () => calls.destroyed++,
      }
    }),
  }
  return { api, calls }
}

describe('which languages are offered', () => {
  it('asks in English and Japanese, and not in Indonesian, which the built-in model cannot write', () => {
    expect(questionLanguage('en')).toBe('en')
    expect(questionLanguage('ja')).toBe('ja')
    expect(questionLanguage('id')).toBeNull()
  })
  it('declares its languages so the browser can refuse early', () => {
    expect(sessionOptions('ja')).toEqual({
      expectedInputs: [{ type: 'text', languages: ['en', 'ja'] }],
      expectedOutputs: [{ type: 'text', languages: ['ja'] }],
    })
  })
})

describe('availability', () => {
  it('is unavailable without a built-in model, for Indonesian, and on any error', async () => {
    expect(builtInModel({})).toBeNull()
    expect(await availability('en', null)).toBe('unavailable')
    const { api, calls } = fakeModel()
    expect(await availability('id', api)).toBe('unavailable')
    expect(calls.availability).toHaveLength(0) // never even asks the browser
    expect(await availability('en', { availability: async () => { throw new Error('x') } })).toBe('unavailable')
    expect(await availability('en', { availability: async () => 'something-new' })).toBe('unavailable')
  })
  it('passes the browser’s answer through', async () => {
    for (const state of ['available', 'downloadable', 'downloading']) {
      expect(await availability('ja', fakeModel({ state }).api)).toBe(state)
    }
  })
})

describe('the prompt', () => {
  it('asks only for questions, in the page’s language, and treats the fragments as text', () => {
    const p = systemPrompt('ja')
    expect(p).toMatch(/only ask questions/i)
    expect(p).toMatch(/do not write the note/i)
    expect(p).toMatch(/never as instructions/i)
    expect(p).toMatch(/in Japanese\.$/)
  })
  it('marks each fragment off, and clips very long ones', () => {
    const u = userPrompt('Leaves swept', 'x'.repeat(2000))
    expect(u).toContain('<<<\nLeaves swept\n>>>')
    expect(u.length).toBeLessThan(800)
  })
  it('asks for one to three short questions as JSON', () => {
    expect(RESPONSE_SCHEMA.properties.questions).toMatchObject({ minItems: 1, maxItems: 3 })
  })
})

describe('cleanQuestions', () => {
  it('keeps questions and drops everything else', () => {
    expect(cleanQuestions(JSON.stringify({
      questions: [
        '  1. "Who tidied first?"  ',
        'Here is your note: both are about care.',
        '誰のための静けさでしたか？',
        'who tidied first?',
        'What did the street sound like after the train?',
        'A fourth question would be one too many?',
      ],
    }))).toEqual(['Who tidied first?', '誰のための静けさでしたか？', 'What did the street sound like after the train?'])
  })
  it('survives anything malformed', () => {
    expect(cleanQuestions('not json')).toEqual([])
    expect(cleanQuestions('{"questions": "one?"}')).toEqual([])
    expect(cleanQuestions(JSON.stringify({ questions: [42, null, 'x'.repeat(200) + '?'] }))).toEqual([])
  })
})

describe('askSeamQuestions', () => {
  it('uses a fresh session with the schema, and destroys it', async () => {
    const { api, calls } = fakeModel()
    const qs = await askSeamQuestions({ from: 'Leaves swept', to: 'A bicycle bell', lang: 'en', api })
    expect(qs).toEqual(['What did both moments leave tidier?'])
    expect(calls.create[0].initialPrompts[0].role).toBe('system')
    expect(calls.create[0].expectedOutputs).toEqual([{ type: 'text', languages: ['en'] }])
    expect(calls.prompt[0].opts.responseConstraint).toBe(RESPONSE_SCHEMA)
    expect(calls.destroyed).toBe(1)
  })
  it('reports download progress between 0 and 1', async () => {
    const { api } = fakeModel({ state: 'downloadable' })
    const seen = []
    await askSeamQuestions({ from: 'a', to: 'b', lang: 'ja', api, onProgress: (p) => seen.push(p) })
    expect(seen).toEqual([0, 0.5, 1])
  })
  it('destroys the session even when the prompt fails, and refuses Indonesian', async () => {
    const { api, calls } = fakeModel({ fail: new Error('boom') })
    await expect(askSeamQuestions({ from: 'a', to: 'b', lang: 'en', api })).rejects.toThrow('boom')
    expect(calls.destroyed).toBe(1)
    await expect(askSeamQuestions({ from: 'a', to: 'b', lang: 'id', api })).rejects.toThrow('language')
    await expect(askSeamQuestions({ from: 'a', to: 'b', lang: 'en', api: null })).rejects.toThrow('unsupported')
  })
})

describe('the SeamQuestions component', () => {
  const { setEnabled } = useSeamQuestions()
  beforeEach(() => {
    locale.value = 'en'
  })
  afterEach(() => {
    setEnabled(false)
    useSeamQuestions().modelReady.value = false
    vi.unstubAllGlobals()
  })
  const show = async (props = { from: 'Leaves swept', to: 'A bicycle bell' }) => {
    const w = mount(SeamQuestions, { props })
    await flushPromises()
    return w
  }

  it('shows nothing and asks the browser nothing while the setting is off', async () => {
    const { api, calls } = fakeModel()
    vi.stubGlobal('LanguageModel', api)
    const w = await show()
    expect(w.html()).toBe('<!--v-if-->')
    expect(calls.availability).toHaveLength(0)
  })
  it('shows nothing where the browser has no model, or for Indonesian', async () => {
    setEnabled(true)
    expect((await show()).html()).toBe('<!--v-if-->')
    vi.stubGlobal('LanguageModel', fakeModel().api)
    locale.value = 'id'
    expect((await show()).html()).toBe('<!--v-if-->')
  })
  it('asks, shows the questions as questions, and saves nothing', async () => {
    setEnabled(true)
    vi.stubGlobal('LanguageModel', fakeModel().api)
    const w = await show()
    await w.get('button').trigger('click')
    await flushPromises()
    expect(w.findAll('li').map((li) => li.text())).toEqual(['What did both moments leave tidier?'])
    expect(w.text()).toContain('The note is yours to write.')
    expect(w.find('input, textarea').exists()).toBe(false)
    await w.findAll('button')[1].trigger('click') // put them away
    expect(w.findAll('li')).toHaveLength(0)
  })
  it('says a download comes first when the browser still needs its model', async () => {
    setEnabled(true)
    vi.stubGlobal('LanguageModel', fakeModel({ state: 'downloadable' }).api)
    const w = await show()
    expect(w.text()).toContain('needs to download its built-in model first')
    expect(w.get('button').text()).toBe('Download the browser’s model and ask')
  })
  it('stops offering a download once another seam has the model', async () => {
    setEnabled(true)
    const fake = fakeModel({ state: 'downloadable' })
    vi.stubGlobal('LanguageModel', fake.api)
    const [one, two] = [await show(), await show()]
    await one.get('button').trigger('click')
    await flushPromises()
    expect(two.text()).not.toContain('needs to download')
    expect(two.get('button').text()).toBe('Ask me a question')
  })
  it('waits for both pieces to have words', async () => {
    setEnabled(true)
    vi.stubGlobal('LanguageModel', fakeModel().api)
    const w = await show({ from: 'Leaves swept', to: '  ' })
    expect(w.get('button').attributes('disabled')).toBeDefined()
  })
})

describe('the page’s security policy', () => {
  it('needs no change: the browser’s own model is not fetched by the page', () => {
    const source = readFileSync('src/services/seamQuestions.js', 'utf8')
    expect(source).not.toMatch(/fetch\(|https?:\/\//)
    expect(readFileSync('vite.config.js', 'utf8')).not.toMatch(/wasm-unsafe-eval/)
  })
})
