// Tsugite's sibling apps: Engawa, Ishizue and Tsumugi, on the same site. These are
// plain links the visitor follows, never requests the app makes, so they
// sit outside the Content Security Policy's connect-src.
//
// Absolute addresses, so a link still leads to the real sibling from a fork
// or a local copy.

export const SITE = 'https://bowo-prasetyo.github.io/'

// Engawa, Tsugite and Tsumugi have a page per language (English at the root);
// Ishizue has one page and switches language inside the app.
const LANGUAGE_PAGES = { engawa: ['ja', 'id'], tsugite: ['ja', 'id'], ishizue: [], tsumugi: ['ja', 'id'] }

/** The address of a sibling app, in the visitor's language where it has a page for it. */
export function siblingUrl(app, locale = 'en') {
  const base = `${SITE}${app}/`
  return LANGUAGE_PAGES[app]?.includes(locale) ? `${base}${locale}/` : base
}
