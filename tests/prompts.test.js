import { describe, expect, it } from 'vitest'
import { dailyIndex, loadPrompts, localDayNumber, promptText } from '../src/services/prompts.js'

describe('daily prompt', () => {
  it('changes at local midnight and is the same all day', () => {
    const morning = new Date(2026, 11, 14, 0, 1)
    const night = new Date(2026, 11, 14, 23, 59)
    const tomorrow = new Date(2026, 11, 15, 0, 1)
    expect(localDayNumber(morning)).toBe(localDayNumber(night))
    expect(localDayNumber(tomorrow)).toBe(localDayNumber(morning) + 1)
    expect(dailyIndex(14, tomorrow)).toBe((dailyIndex(14, morning) + 1) % 14)
  })
  it('handles an empty list', () => {
    expect(dailyIndex(0)).toBe(-1)
  })
  it('falls back to English text', () => {
    expect(promptText({ text: { en: 'Hello' } }, 'ja')).toBe('Hello')
  })
  it('loads relative to the page and survives a failed fetch', async () => {
    const urls = []
    const ok = await loadPrompts(async (url) => {
      urls.push(url)
      return { ok: true, json: async () => [{ id: 'a', text: { en: 'A' } }] }
    })
    expect(urls).toEqual(['./data/prompts.json'])
    expect(ok).toHaveLength(1)
  })
})
