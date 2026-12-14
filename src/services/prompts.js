// Daily noticing prompts from public/data/prompts.json (PHASE1.md §5).
import { dataUrl } from '../i18n/pages.js'

const DAY_MS = 86_400_000

/** Days since 1970-01-01 in the visitor's local time zone. */
export function localDayNumber(date = new Date()) {
  return Math.floor(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / DAY_MS)
}

/** The index of today's prompt: the same for everyone on the same local date. */
export function dailyIndex(count, date = new Date()) {
  if (!count) return -1
  return ((localDayNumber(date) % count) + count) % count
}

export function promptText(prompt, locale) {
  return prompt?.text?.[locale] ?? prompt?.text?.en ?? ''
}

let cache = null

/** Load prompts from the app root, so they load from every language's page. */
export async function loadPrompts(fetcher = globalThis.fetch, url = dataUrl('prompts.json')) {
  cache ??= fetcher(url)
    .then((r) => (r.ok ? r.json() : []))
    .catch(() => [])
  const prompts = await cache
  if (!Array.isArray(prompts) || prompts.length === 0) cache = null
  return Array.isArray(prompts) ? prompts : []
}
