// Adapted from Engawa (src/services/settings.js). Same origin as Engawa, so every
// key carries the "tsugite:" prefix and clearing removes only those keys (design §2.3).
// Small, non-sensitive preferences (language, theme, sound levels) live in
// localStorage so they can be read synchronously before the first render.
// Journal entries live in IndexedDB (see storage.js).
export const PREFIX = 'tsugite:'

function store() {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null // storage can throw when blocked by browser privacy settings
  }
}

export function readSetting(key, fallback = null) {
  try {
    const raw = store()?.getItem(PREFIX + key)
    return raw == null ? fallback : JSON.parse(raw)
  } catch {
    return fallback
  }
}

export function writeSetting(key, value) {
  try {
    store()?.setItem(PREFIX + key, JSON.stringify(value))
  } catch {
    // Quota or privacy mode: preferences are a convenience, so ignore.
  }
}

export function clearSettings() {
  const s = store()
  if (!s) return
  for (const key of Object.keys(s)) if (key.startsWith(PREFIX)) s.removeItem(key)
}
