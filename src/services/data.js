// Curated data files in public/data, loaded from the app root so they load
// from every language's page. Cached; a failure is not cached.
import { dataUrl } from '../i18n/pages.js'

const caches = {}

const usable = (value) => (Array.isArray(value) ? value.length > 0 : Boolean(value) && typeof value === 'object')

/** A data file's JSON, or `fallback` (an empty list by default) when unavailable. */
export async function loadData(name, fetcher = globalThis.fetch, url = dataUrl(name), fallback = []) {
  caches[name] ??= fetcher(url)
    .then((r) => (r.ok ? r.json() : null))
    .catch(() => null)
  const value = await caches[name]
  if (!usable(value)) delete caches[name]
  return usable(value) && Array.isArray(value) === Array.isArray(fallback) ? value : fallback
}

/** The loom's companions and fables (PHASE3.md §4). */
export const loadFables = (fetcher, url) => loadData('fables.json', fetcher, url, { companions: [], fables: [] })
