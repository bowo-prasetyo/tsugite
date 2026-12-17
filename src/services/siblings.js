// Tsugite's sibling apps: Engawa, Ishizue, Tsumugi and Shikii, on the same site. These are
// plain links the visitor follows, never requests the app makes, so they
// sit outside the Content Security Policy's connect-src.
//
// Absolute addresses, so a link still leads to the real sibling from a fork
// or a local copy.

export const SITE = 'https://bowo-prasetyo.github.io/'

export const SIBLINGS = ['engawa', 'ishizue', 'tsumugi', 'shikii']

// Every app in the family has a page per language, English at the root.
const LANGUAGE_PAGES = { engawa: ['ja', 'id'], tsugite: ['ja', 'id'], ishizue: ['ja', 'id'], tsumugi: ['ja', 'id'], shikii: ['ja', 'id'] }

/** The address of a sibling app, in the visitor's language where it has a page for it. */
export function siblingUrl(app, locale = 'en') {
  const base = `${SITE}${app}/`
  return LANGUAGE_PAGES[app]?.includes(locale) ? `${base}${locale}/` : base
}
