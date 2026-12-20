# Phase 1: Everyday Vignette Notebook — Implementation Notes

This document turns §4.1 of the [design document](DESIGN.md) into concrete screens, modules and rules. Where it refines the design, the refinement is listed at the end.

## 1. Scope

**In Phase 1**

* The Workbench: today's prompt, a quick scrap card and the unbound scraps.
* The three-part scrap card, with optional season and sense.
* The Notebook: every vignette and every scrap.
* The vignette binder: choose 1–3 scraps, order them, write seam notes, a title and a closing line.
* Settings: language, light, climate, backup and import, Markdown export, persistent storage, and "Clear all Tsugite data".
* About: the philosophy, privacy and the shared origin with Engawa.
* `en`, `ja` and `id` interfaces; offline use as an installable PWA.

**Phase 1 follow-ups**

* The Engawa bridge, from this browser or from Engawa's export file (design §2.3): see [ENGAWA_BRIDGE.md](ENGAWA_BRIDGE.md).
* Per-language pages (`./ja/`, `./id/`) with their own titles and `hreflang` links, as Engawa has (§14).

**Not in Phase 1:** anything from Phases 2–4.

## 2. Screens & Routes

Hash routes, so GitHub Pages needs no rewrites.

| Route | View | Purpose |
|---|---|---|
| `/#/` | `WorkbenchView` | Today's prompt, a scrap card for a new scrap, and the scraps not yet bound into any vignette, newest first. |
| `/#/scrap/:id` | `ScrapView` | Edit or delete one scrap. Shows the vignettes it is bound into. |
| `/#/notebook` | `NotebookView` | All vignettes, then all scraps (with set-aside scraps behind a toggle). |
| `/#/notebook/new` | `BinderView` | Bind a new vignette. Scraps can be preselected with `?with=<id>`. |
| `/#/notebook/:id` | `VignetteView` | Read a vignette; edit it in the binder or delete it. |
| `/#/notebook/:id/edit` | `BinderView` | Edit an existing vignette. |
| `/#/engawa` | `EngawaView` | Bring reflections in from Engawa ([ENGAWA_BRIDGE.md](ENGAWA_BRIDGE.md)). |
| `/#/settings` | `SettingsView` | Climate, your data, language and light. |
| `/#/about` | `AboutView` | Philosophy, privacy and the shared origin. |

### 2.1 The scrap card

Three fields, each optional, but at least one must have text:

1. *What happened?*
2. *What ordinary detail stood out?*
3. *What shifted slightly?*

Below them, two optional choices that never block saving:

* **Season:** the phases of the visitor's climate (§4). Hidden until a climate is chosen; a small link points to Settings.
* **Sense:** sight, sound, touch, smell, taste.

The card says it takes about two minutes and nothing is shared. There is no character counter and no required field beyond "something".

### 2.2 The binder

1. **Choose:** a list of scraps (unbound first, then the rest) with checkboxes; at most three can be chosen. A scrap can be in more than one vignette.
2. **Arrange:** the chosen scraps in order, each with "Move up" and "Move down" buttons (no drag-and-drop, so it works with a keyboard and a screen reader). Between each pair sits a seam-note field: *"What joins these two moments?"* (optional).
3. **Finish:** a title (required) and a closing line (optional).

Saving writes the work and replaces its bindings in one transaction.

### 2.3 Reading a vignette

The title, the scraps in order with their seam notes set between them in a quieter style with a thin gold line, then the closing line. The vignette is drawn from the scraps as they are now, so a later edit to a scrap appears in every vignette it belongs to.

## 3. Data

The entities are those of design §3, at `schemaVersion: 1`, in the IndexedDB database `tsugite`, version 1.

| Store | Key | Indexes |
|---|---|---|
| `fragments` | `id` | `createdAt` |
| `bindings` | `id` | `workId` |
| `works` | `id` | `createdAt` |

### 3.1 Fragment

As design §3.1. The notebook writes `kind: "scrap"` with `source: { type: "notebook" }`; the Engawa bridge writes `kind: "engawa"` with no `parts` ([ENGAWA_BRIDGE.md](ENGAWA_BRIDGE.md) §5). `text` is the non-empty parts joined with blank lines, so later phases can use any fragment without knowing its kind. Limits: each part at most 2,000 characters; `id` at most 100.

`archived: true` means *set aside*: hidden from the Workbench and from the binder's list, still shown in the Notebook behind a toggle, still part of any vignette it is in.

### 3.2 Work (vignette)

`form: "vignette"`, a `title` (at most 200 characters), `fragmentIds` in reading order (1–3), `bindingIds`, and `content: { blocks: [], closingLine }`. `blocks` stays empty for a vignette because its text is drawn live from its fragments; later forms that hold their own text (a verse, a fable) fill it.

### 3.3 Binding

One binding per neighbouring pair: a vignette of *n* scraps has *n − 1* bindings with `order` 0 … *n − 2*, `joint: "plain"` and an optional `seamNote` (at most 500 characters).

Saving a vignette **replaces** its bindings. A seam note is kept when the same pair (`from → to`) is still neighbours after the edit, so reordering two scraps does not lose notes for seams that still exist.

### 3.4 Deleting

* **A vignette:** the work and its bindings are deleted; the scraps stay.
* **A scrap:** the confirmation names the vignettes it is in. The scrap is removed from each one and the bindings are rebuilt (keeping seam notes of pairs that are still neighbours). A vignette left with no scraps is deleted too, and the confirmation says so.

All of this happens in one transaction.

## 4. Seasons

`src/services/seasons.js` holds the climates of design §3.4:

| Climate | Phases |
|---|---|
| `temperate-north`, `temperate-south` | `early-spring`, `spring`, `late-spring`, `early-summer`, `summer`, `late-summer`, `early-autumn`, `autumn`, `late-autumn`, `early-winter`, `winter`, `late-winter` |
| `tropical` | `wet`, `transition`, `dry` |

The climate is stored as the setting `tsugite:climate`. Until the visitor chooses, Settings suggests one from the interface language (`ja` → `temperate-north`, `id` → `tropical`, `en` → none) but does not save it by itself. A scrap stores `season: { climate, phase }` exactly as chosen, so changing the climate later does not rewrite old scraps.

## 5. Prompts

`public/data/prompts.json` holds noticing prompts in all three languages. The Workbench shows one per day: the prompt index is the number of days since 1970-01-01 in the visitor's local time, modulo the number of prompts, so everyone sees the same prompt on the same date and it changes at local midnight. "Another prompt" shows the next one for the rest of the visit. A prompt is a gentle suggestion: choosing to use it only places its text above the card, and the scrap does not need to answer it.

`scripts/validate-data.js` checks ids, the three languages and a length limit of 200 characters.

## 6. Backup, Export & Clearing

### 6.1 JSON backup

```json
{
  "app": "tsugite",
  "schemaVersion": 1,
  "exportedAt": "2026-12-14T09:00:00.000Z",
  "fragments": [],
  "bindings": [],
  "works": []
}
```

**Import** merges by `id`: a new id is added; an existing id is replaced only if the imported `updatedAt` is newer (bindings, which have no `updatedAt`, follow their work). Every record is normalized; invalid records are skipped and counted. Bindings that point at a missing work or fragment are skipped. A file with a newer `schemaVersion` is refused with a clear message, and a file that is not a Tsugite backup is refused. `migrate(data)` exists from the start, as an identity step for version 1, so version 2 has a place to go.

### 6.2 Markdown

One file: the vignettes (title, scraps, seam notes as italic lines between them, closing line), then a section of unbound scraps. Dates use the interface language.

### 6.3 Persistent storage

The first saved scrap asks the browser not to evict Tsugite's data (`navigator.storage.persist()`). Settings shows whether storage is persistent and lets the visitor ask again. The note says the setting covers the whole origin, Engawa included.

### 6.4 Clear all Tsugite data

`src/services/clear.js`:

1. Close and delete the IndexedDB database `tsugite`.
2. Remove `localStorage` keys that start with `tsugite:`.
3. Delete Cache Storage caches whose names start with `tsugite-` **except the app-shell precache** (names containing `-precache-`). The app shell holds no visitor data, and deleting it would break offline use until the next visit online.

It never calls `localStorage.clear()`, never deletes a cache without the prefix, and never touches another database. `tests/isolation.test.js` seeds an `engawa` database, `engawa:` keys and an Engawa-style cache, clears Tsugite, and checks that they all survive.

The confirmation is a typed one: the visitor types the word shown (*clear* / *消去* / *hapus*), because there is no undo.

## 7. Settings Storage

`localStorage`, prefix `tsugite:` only: `locale`, `theme`, `climate`. Reading never throws (blocked storage falls back to defaults).

## 8. PWA & Caching

`vite-plugin-pwa` with `cacheId: 'tsugite'`, so the precache is named `tsugite-precache-…`. Workbox names its caches with the service-worker scope as well and only cleans up outdated precaches of its own scope, so Tsugite's worker at `/tsugite/` never removes Engawa's precache at `/engawa/`, and the reverse holds too. The service worker is registered with scope `./`.

## 9. Content Security Policy

Copied from Engawa and added to the production build only (the dev server injects inline styles):

```
default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob:;
font-src 'self'; connect-src 'self'; media-src 'self'; worker-src 'self';
manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'
```

`blob:` in `img-src` is for later keepsake previews; nothing in Phase 1 needs more.

## 10. Accessibility

* WCAG 2.2 AA colours (Engawa's palette), visible focus, a skip link, focus moved to `<main>` after navigation.
* Every control has a label; the binder's reordering uses buttons.
* `prefers-reduced-motion` removes transitions.
* Text the visitor writes is shown in the system font; the self-hosted Shippori Mincho subset is used only for the app's own headings and prompts, as in Engawa.

## 11. Code Shared with Engawa

Copied and adapted, each with a header comment naming its origin: `sanctuary.css`, `settings.js`, the i18n helpers, `useTheme`, the CSP plugin, `subset-fonts.py`, the font test and the workflow files.

## 12. Tests (Phase 1 exit criteria)

| Test | Checks |
|---|---|
| `storage.test.js` | Fragment normalization; add, update, archive and delete; binding rebuild keeps seam notes; deleting a scrap rebuilds or deletes vignettes. |
| `exporter.test.js` | Backup → clear → import round trip is identical; merge rules; newer versions and foreign files refused; Markdown output. |
| `isolation.test.js` | Clearing Tsugite leaves Engawa's database, keys and cache intact. |
| `prompts.test.js` | Daily prompt selection by local date. |
| `seasons.test.js` | Climates, phases and suggestions. |
| `i18n.test.js` | `en`, `ja` and `id` have the same keys. |
| `data.test.js` | `prompts.json` passes the validator. |
| `fonts.test.js` | The font subset covers every UI and prompt character. |
| `csp.test.js` | The production CSP allows only `'self'` for `connect-src`, and no source file fetches from another origin or opens a socket. |

## 13. Refinements to the Design

* **Clear-all keeps the app-shell precache** (§6.4). The design said to clear every `tsugite-` cache; the precache holds no visitor data, and removing it would break offline use.
* **Vignettes keep `content.blocks` empty** and draw text from their scraps (§3.2), so editing a scrap updates its vignettes.
* **Per-language pages** were deferred from the first Phase 1 release and added as a follow-up (§14).

## 14. Language Pages

Copied from Engawa (its design §7.7) so that search engines and shared links see each language at its own address. Every page is built from the one `index.html` by `scripts/locale-pages.js`:

| Address | Language | `<html>` |
|---|---|---|
| `./` | English, also `x-default` | `lang="en"` |
| `./ja/` | 日本語 | `lang="ja" data-locale="ja"` |
| `./id/` | Bahasa Indonesia | `lang="id" data-locale="id"` |

* **Per page:** each gets its own `<title>`, description and `<noscript>` from the language's `meta.*` strings, a canonical link, `hreflang` links to the others (and `x-default`), and Open Graph tags with a social preview image. A `sitemap.xml` lists the pages with their alternates.
* **Absolute URLs** come from `homepage` in `package.json`, or `TSUGITE_SITE_URL` for a fork. Without either, those tags and the sitemap are left out.
* **Which language shows:** a language page always shows its language, whatever was chosen before, because that is what the search result or link promised. The root page shows the saved choice, then the browser's languages.
* **Switching language** moves the address to that language's page with `history.replaceState`, keeping the hash route, so a reload or bookmark keeps the language, and the page itself does not reload. Back and Forward follow the address.
* **Paths:** `src/i18n/pages.js` finds the app root from any page, so data files (`data/prompts.json`) and the service worker always come from the root. The worker is registered once, at the root, with the root as its scope, and covers all three pages.
* **Text before the app starts:** not every crawler runs JavaScript, so each page also carries a short introduction inside `<div id="app">`: `meta.title` as the one `<h1>`, the About page's three paragraphs and privacy notes, the sibling apps and the other languages, all in the page's language (`PRERENDER` in `scripts/locale-pages.js`). The app replaces it when it starts. It is plain HTML, with nothing for the security policy to block.
* **Links crawlers can follow:** the language switcher is a `<select>` and the views are hash routes, so neither gives a crawler a link. The introduction and the footer of every view (`SiteFooter.vue`) carry plain links to each language's page (with `hreflang`) and to the sibling apps in the page's language. A plain click on a language link switches in place, like the switcher. Below them is a link to Instruments, the page of all Bowo Prasetyo's apps, also in the page's language (`/projects/id/`, `/projects/ja/`, else `/projects/`), with no tracking or query parameters.
* **The social preview** (`public/social-preview.png`, 1280 × 640) is rendered from `docs/brand/social-preview.svg` by `npm run icons`.

Tests: `tests/pages.test.js` and `tests/footer.test.js`, adapted from Engawa's.
