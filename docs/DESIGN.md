# Software Design Document: *Tsugite* (継手): A Quiet Studio for Binding Everyday Fragments

| | |
|---|---|
| **Document version** | 1.1 (Binding entity, shared-origin safety, two-page AI boundary; see [Appendix A](#appendix-a-changes-from-v10)) |
| **Status** | Concept / Phase 1 ready for implementation |
| **Companion project** | [*Engawa*](https://github.com/bowo-prasetyo/engawa) (縁側), part of the same open-source sanctuary suite |
| **License** | MPL-2.0 |
| **Target hosting** | GitHub Pages (static, client-only) |
| **Core stack** | Vue 3 (Composition API), Vue Router (hash mode), Vite, IndexedDB, Canvas/SVG, Web Audio API, Service Worker (PWA), optional WebGPU/Browser AI |

---

## 1. Name & Philosophy

### 1.1 Why *Tsugite* (継手)?

In traditional Japanese woodworking and temple architecture, ***tsugite*** refers to the intricate joinery joints that bind separate pieces of timber into a single, resilient load-bearing structure, without nails, glue or brute force.

The name bridges both pillars of the project's inspiration:

1. **Sunan Kalijaga's *Soko Tatal*:** According to Javanese tradition, when the main pillars (*soko guru*) of the Great Mosque of Demak were being raised and one great trunk was missing, Sunan Kalijaga gathered discarded wood shavings and splinters (*tatal*) and bound them tightly together into a column strong enough to bear the roof.
2. **Japanese Joinery & *Kintsugi*:** Honoring small, humble fragments (an ordinary morning observation, a half-remembered kindness, a quiet sound) and joining them with care so their seams become part of their strength.

Where ***Engawa*** (縁側) is a place to **rest and breathe** in stillness, ***Tsugite*** (継手) is a quiet bench to **gather and bind** small fragments of daily life into something whole.

### 1.2 Inspiration vs. In-App Tone

* **Inspiration (README & documentation):** Drawn from the Wali Songo's *dakwah kultural* (meeting everyday people through humble craft, story and practical warmth) and Japanese aesthetics (*ma*, *wabi-sabi* and *tsugite* joinery). Traditional attributions, such as the *soko tatal* story and Sunan Kalijaga's association with the *Punakawan* of the wayang stage, are described as tradition rather than as historical record.
* **In-app content:** Universal, warm, grounded and non-religious. Visitors of any background can use *Tsugite* as a personal creative notebook and quiet studio without feeling preached to or categorized.

### 1.3 Core Design Principles

* **Zero-server sovereignty:** No accounts, no cloud database, no analytics, no social feeds and no connections between visitors. Everything created stays on the visitor's device.
* **Native browser first, AI strictly opt-in:** Every core feature works immediately using standard browser capabilities (zero model downloads, instant load). On-device AI is an optional enhancement for visitors with capable hardware who explicitly choose to enable it, and no core phase depends on it.
* **Unified fragment model:** Every phase builds on one underlying data structure (`Fragment → Binding → Work`, §3), keeping the codebase clean and sustainable for a solo open-source maintainer. The seam between two fragments is data the visitor writes, not decoration the app invents.
* **A good neighbor to Engawa:** Both apps live on the same web origin and therefore share the browser's storage. Tsugite only ever touches its own namespaced data (§2.3).
* **Unhurried craft:** No streaks, gamified points, notifications or engagement pressure.
* **Honest helpers:** Rhythm counts, generated text and anything approximate are labeled as such in the UI.
* **Open-source extensibility:** Prompts, seasonal tiles, fable nodes and translations (`en`, `ja`, `id`) live in validated static JSON files under `/public/data/`.

---

## 2. System Architecture

Like *Engawa*, *Tsugite* is compiled by Vite into static files hosted on GitHub Pages. The app page enforces a strict Content Security Policy with `connect-src 'self'`, so no request leaves the origin. That policy never changes at runtime. The only page allowed to contact another host is a separate, opt-in **Model Manager page** (`models.html`, §2.4), used solely to download open-weight model files in the optional AI Weaver (Phase 3b).

### 2.1 High-Level Architecture

```
+------------------------------------------------------------------------+
|                         Visitor's Web Browser                          |
|                                                                        |
|  index.html  (CSP: connect-src 'self', never relaxed)                  |
|  +------------------------------------------------------------------+  |
|  |            Vue 3 SPA + Vue Router (Hash Mode), Vite              |  |
|  |   [Workbench] -> [Notebook] / [Verse] / [Fable Loom] / [Collage] |  |
|  +------------------------------------------------------------------+  |
|       |                  |                  |                 |        |
|       v                  v                  v                 v        |
|  +-----------+   +---------------+   +-------------+   +------------+  |
|  | IndexedDB |   | Canvas / SVG  |   | Web Audio   |   | Service    |  |
|  | "tsugite" |   | & Mora/Rhythm |   | Procedural  |   | Worker     |  |
|  | database  |   | Engine        |   | Textures    |   | (Offline)  |  |
|  +-----------+   +---------------+   +-------------+   +------------+  |
|                                                         ^      |       |
|                         (Phase 3b, opt-in)              |      v       |
|  +---------------------------+   weights in    +------------------------+
|  | models.html               |   Cache Storage | Web Worker AI Runtime  |
|  | CSP: connect-src 'self'   |---------------->| - Browser Prompt API   |
|  |      + one model host     |  "tsugite-     | - WebGPU (WebLLM /     |
|  | downloads only, no user   |   models-v1"   |   Transformers.js)     |
|  | text on this page         |                 | reads ./models/* only  |
|  +---------------------------+                 +------------------------+
+------------------------------------------------------------------------+
```

### 2.2 Progressive Capability Ladder (AI & Compute)

To ensure *Tsugite* works effortlessly on low-end phones as well as modern desktops:

| Tier | Mechanism | Download Size | Behavior |
|---|---|---|---|
| **Tier 1 (Default)** | Native JS, deterministic story/verse rules, Canvas/SVG, Web Audio API | **0 MB** (app bundle only) | Works instantly on all browsers and offline from the first visit. Every phase is complete at this tier. |
| **Tier 2 (Browser-Native AI)** | Browser built-in `LanguageModel` API, where the visitor's browser exposes it | **0 MB** (managed by browser) | Feature-detected, never assumed. Availability and API shape still vary between browsers and versions, so the bridge is defensive and the feature simply stays hidden where it is missing. |
| **Tier 3 (Opt-In Local LLM)** | Quantized open-weight model (e.g., a compact Qwen or Gemma) via `WebLLM` / `Transformers.js` in a Web Worker | **~400 MB – 1.8 GB** (explicit consent) | Off by default. Downloaded only from the Model Manager page, which shows the exact size, the host that will be contacted, a WebGPU and storage check, and a one-click purge. |

### 2.3 Sharing an Origin with Engawa

GitHub Pages serves both projects from the same origin (`https://bowo-prasetyo.github.io`, at `/engawa/` and `/tsugite/`). Browsers partition storage **by origin, not by path**, so the two apps share IndexedDB, `localStorage`, Cache Storage and the `navigator.storage.persist()` grant. This is a hard constraint on Tsugite's storage code:

| Storage | Tsugite uses | Rule |
|---|---|---|
| IndexedDB | database named `tsugite` | Never open, upgrade or delete any other database (Engawa uses `engawa`). |
| `localStorage` | keys prefixed `tsugite:` | Never call `localStorage.clear()`; clear by prefix only, as Engawa does with `engawa:`. |
| Cache Storage | caches prefixed `tsugite-` (app shell via the PWA plugin's `cacheId`, `tsugite-models-v1` for weights) | Never delete caches by enumerating `caches.keys()` without filtering by prefix. |
| Service Worker | scope `./` (i.e. `/tsugite/`) | Never register at the origin root. |
| HTTP | — | Never send `Clear-Site-Data`; it would wipe Engawa, Ishizue and Tsumugi too. |

**"Clear all local data"** therefore means *Tsugite's* data: the `tsugite` database, `tsugite:` keys and `tsugite-` caches. The confirmation text says so plainly. The persistence request is origin-wide, which is harmless, but the About page notes that it covers both apps.

A third sibling, [*Ishizue*](https://github.com/bowo-prasetyo/ishizue) (礎, `/ishizue/`), now shares the origin too, with an `ishizue` database, `ishizue:` keys and `ishizue-` caches, and so does a fourth, [*Tsumugi*](https://github.com/bowo-prasetyo/tsumugi) (紡ぎ, `/tsumugi/`), with `tsumugi`, `tsumugi:` and `tsumugi-`. The same rules protect them.

A unit test (`tests/isolation.test.js`) seeds Engawa-, Ishizue- and Tsumugi-shaped data (their databases, prefixed keys and caches), runs Tsugite's clear-all, and asserts that all three neighbors' data survives.

**A deliberate bridge (after Phase 1):** the shared origin also allows an opt-in "Bring in an Engawa journal entry" action that turns a chosen entry into a Tsugite fragment. The rules:

* Read-only, and only when the visitor asks. Tsugite never writes to Engawa's database.
* Version-tolerant: the bridge reads only a small documented subset of fields and treats anything unexpected as "not available". The contract is described in both repositories so a schema change in one does not silently break the other.
* Entries protected by Engawa's passphrase lock are never decrypted by Tsugite, which never asks for or handles that passphrase. They are listed as locked, with a hint to unlock or export them in Engawa first. Tsugite's JSON import also accepts Engawa's export file, so the bridge works across devices too.

### 2.4 Content Security Policy & the Model Boundary

A `<meta>` CSP cannot be loosened after the page loads, so the opt-in download cannot happen inside the main app without permanently weakening its policy. Workers need care too: a worker loaded from a script file takes its policy from its own HTTP response, not from the page's `<meta>` tag, and GitHub Pages sends no CSP header. The page's policy therefore does not restrict `llm.worker.js` or the service worker; their code is held to the same-origin rule by review and by a test that fails on any non-relative URL in worker code. Instead of a runtime switch, the work is split across two pages:

* **`index.html` (the app):** `connect-src 'self'`, applied at build time exactly like Engawa's. When Phase 3b ships, `script-src` gains `'wasm-unsafe-eval'`, which permits WebAssembly compilation (needed by WebLLM and Transformers.js) but not JavaScript `eval`. Nothing else changes.
* **`models.html` (the Model Manager page):** a second Vite entry with its own CSP: `connect-src 'self'` **plus the single model host** (for example `https://huggingface.co` and its CDN host), named in the UI before any download starts. This page never loads, reads or receives visitor writing. It only downloads model files and stores them in the `tsugite-models-v1` cache under **same-origin URLs** (`./models/<model-id>/<file>`).
* **Inference:** the AI worker in the main app requests `./models/<model-id>/<file>`. The service worker answers those requests from `tsugite-models-v1`, so every request the app makes stays same-origin and passes `connect-src 'self'`. The design does not rely on a library's internal caching behavior.
* **Purge:** one button deletes `tsugite-models-v1` and nothing else.

The result is that visitor text and the network are never on the same page.

---

## 3. Unified Data Model (`Fragment → Binding → Work`)

Rather than building four separate apps, every creative mode operates on three shared entities stored in the `tsugite` IndexedDB database. Every record carries `schemaVersion`, and so do JSON exports, so later phases can migrate data written by earlier ones.

### 3.1 Fragment (`fragments` store)

A small, humble observation or sensory scrap collected by the visitor. Every fragment has a plain `text` so that any phase can use it, plus optional structured `parts` for the forms that have them.

```json
{
  "schemaVersion": 1,
  "id": "frag-uuid",
  "createdAt": 1797142020000,
  "updatedAt": 1797142020000,
  "kind": "scrap",
  "text": "An elderly neighbor swept fallen ginkgo leaves into a neat golden crescent beside the vending machine.",
  "parts": {
    "happened": "An elderly neighbor swept fallen ginkgo leaves into a neat golden crescent beside the vending machine.",
    "ordinaryDetail": "He paused to straighten a fallen bicycle before going back inside.",
    "subtleShift": "The street felt quieter, as if someone had cared for it before waking up."
  },
  "season": { "climate": "temperate-north", "phase": "late-autumn" },
  "sensoryTag": "sound",
  "source": { "type": "notebook" },
  "locale": "en",
  "archived": false
}
```

* **`kind`:** `scrap` (Phase 1 three-part card), `line` (a single line, e.g. from a verse), `tile` (copied from a curated verse tile), `engawa` (brought in through the bridge, §2.3).
* **`text`:** for a `scrap`, the joined parts; for other kinds, the whole fragment.
* **`season`:** optional, keyed by climate rather than by calendar (§3.4).
* **`source`:** where the fragment came from, e.g. `{ "type": "tile", "tileId": "..." }` or `{ "type": "engawa", "entryId": "..." }`.

### 3.2 Binding (`bindings` store)

The joint itself: an ordered link from one fragment to the next inside a work, with an optional **seam note** in the visitor's own words, such as what connects these two moments or what changed between them. The seam is where the *kintsugi* gold goes, so it is stored, not invented.

```json
{
  "schemaVersion": 1,
  "id": "bind-uuid",
  "workId": "work-uuid",
  "fromFragmentId": "frag-uuid-1",
  "toFragmentId": "frag-uuid-2",
  "order": 0,
  "seamNote": "Both of them tidied something no one asked them to.",
  "joint": "plain"
}
```

* **`joint`:** how the seam should look when drawn in Phase 4: `plain`, `gold`, `indigo` or `notch`. Earlier phases set `plain` and ignore it.
* Each phase uses bindings: the Notebook writes the seam note between the scraps of a vignette; the Verse studio stores the link between a *hokku* and its answering *wakiku*; the Loom records which fragment fed which beat; the Collage draws the seams.

### 3.3 Work (`works` store)

A finished piece bound together from one or more fragments in any phase.

```json
{
  "schemaVersion": 1,
  "id": "work-uuid",
  "createdAt": 1797145600000,
  "updatedAt": 1797145600000,
  "form": "vignette | linked-verse | fable | collage",
  "title": "Golden Crescent by the Vending Machine",
  "fragmentIds": ["frag-uuid-1", "frag-uuid-2"],
  "bindingIds": ["bind-uuid"],
  "content": {
    "blocks": [
      { "type": "stanza", "text": "Yellow leaves swept clean / before the first train rattles / cold steel warms with light" }
    ],
    "closingLine": "",
    "companionVoice": "observer-gentle",
    "collage": {
      "paper": "washi",
      "layout": "column",
      "showNotes": true,
      "sound": "morning-sweep"
    }
  },
  "aiAssisted": false
}
```

Any block produced with AI help carries `"generated": true`, and the work's `aiAssisted` flag is set, so the UI and exports can label generated text (§4.3b).

### 3.4 Seasons for More Than One Climate

Kigo-style seasonal words assume four seasons in the northern hemisphere. Tsugite's audience includes Indonesia, which has a rainy season, a dry season and the in-between *pancaroba*, and visitors in the southern hemisphere, whose months are reversed. So seasons are keyed by **climate**, never by the calendar alone:

| Climate | Phases |
|---|---|
| `temperate-north`, `temperate-south` | `early-spring` … `late-winter` (the hemisphere decides which months) |
| `tropical` | `wet` (*musim hujan*), `dry` (*musim kemarau*), `transition` (*pancaroba*) |

The visitor chooses their climate once in Settings. A default is suggested from the interface language (`ja` → `temperate-north`, `id` → `tropical`, `en` → none chosen) and can be changed at any time. Seasonal tiles in `verse-tiles.json` are tagged with a climate and phase, and tiles with no season (sensory tiles) appear everywhere.

### 3.5 Schema Versioning & Migration

* `DB_VERSION` upgrades in `storage.js` migrate stores forward; each migration has a test.
* JSON backups include `{ "app": "tsugite", "schemaVersion": N }`. Import accepts any version up to the current one and migrates it; a newer version is refused with a clear message instead of being half-imported.
* Import also recognizes an Engawa export file and offers to bring its entries in as `engawa` fragments (§2.3).

---

## 4. Incremental Feature Design

Phases 1–4 each produce a complete, releasable static web application on GitHub Pages, and none of them needs AI. The optional AI Weaver is Phase 3b: it builds on the Loom but ships independently, and it may come after Phase 4.

### 4.1 Phase 1: Everyday Vignette Notebook (`/#/notebook`): *The Foundation*

* **Inspiration:** The Wali Songo's attention to practical, everyday neighborhood kindness and community care.
* **Core Experience:**
  * **The Workbench (`/#/`):** A calm table showing recent unbound fragments, a gentle daily prompt and a quick button to jot down a new scrap.
  * **Three-Part Scrap Card:** Guided, low-pressure fields (*"What happened?"*, *"What ordinary detail stood out?"*, *"What shifted slightly?"*) that take less than two minutes to fill. Any field may be left empty.
  * **Vignette Binder:** Visitors select 1–3 scraps, arrange them in order, optionally write a seam note between each pair (a Binding), and add a quiet title and closing line.
  * **Local Ownership:** Full JSON backup/import (versioned, §3.5), clean Markdown export, a `navigator.storage.persist()` request, and a one-click "Clear all Tsugite data" control that leaves Engawa untouched (§2.3).
* **Shared foundations with Engawa:** `sanctuary.css`, the Shippori Mincho subset and its scripts, the i18n helpers, the build-time CSP plugin and the data validator are **copied** from Engawa and adapted, with a note in each file naming its origin. A shared package is extracted only if keeping the copies in step becomes a real burden; a monorepo is not worth the overhead at this size.

### 4.2 Phase 2: Linked-Verse & Haiku Fragment Studio (`/#/verse`): *Poetic Rhythm & Ma*

*Implementation notes: [PHASE2.md](PHASE2.md).*

* **Inspiration:** Japanese *renga* (linked verse) and *haiku*, placing two distinct images side by side so meaning emerges in the empty space (*ma*) between them.
* **Core Experience:**
  * **Fragment & Seasonal Tiles:** Visitors pull lines from their Phase 1 scraps alongside curated seasonal and sensory tiles from `/data/verse-tiles.json` (in English, Japanese and Indonesian), filtered by their chosen climate (§3.4).
  * **Client-Side Rhythm Guide:** Zero-dependency helpers in `rhythm.js` that count rhythm softly in the margin. They are strictly informational, never enforce rules, and are labeled "approximate" where they are:
    * **Japanese:** morae are counted exactly from kana (small ゃゅょ join the preceding mora; っ, ー and ん each count as one). Kanji readings cannot be known without a large dictionary (e.g. kuromoji's is around 12 MB), which would break the zero-dependency rule. So when a line contains kanji, the guide shows the count as incomplete and lets the visitor type the reading in kana for that line; the reading is saved with the fragment.
    * **Indonesian:** syllables are counted from vowel nuclei, treating the diphthongs *ai*, *au*, *oi* and *ei* as one nucleus. Indonesian spelling is regular, so this is reliable for most words.
    * **English:** a vowel-group heuristic with common corrections (silent final *e*, *-le*, *-ed*). It is always shown as approximate.
  * **Call-and-Response Cards:** Static opening-verse cards (*hokku*) from curated decks that visitors can answer with their own closing verse (*wakiku*). The pair is saved as two fragments joined by a Binding.

### 4.3 Phase 3: Interactive *Punakawan* Fable Loom (`/#/loom`): *Story*

*Implementation notes: [PHASE3.md](PHASE3.md).*

* **Inspiration:** The *Punakawan* companions of the Javanese wayang stage, traditionally associated with Sunan Kalijaga: humble, grounded, gently humorous observers who reframe ordinary struggles with warmth and perspective.
* **Core Experience (Tier 1, deterministic):**
  * A branching narrative engine (`loom.js`) driven by `/data/fables.json`. Visitors feed 2–3 saved fragments into the loom, choose a companion lens (*The Quiet Elder*, *The Curious Traveler*, *The Dry-Witted Neighbor*), and step through branching beats that weave their fragments into a short, comforting fable.
  * Which fragment fed which beat is recorded as Bindings, so the Collage can later draw the fable's seams.
  * The in-app companions keep universal names; the README and About page explain the wayang inspiration.

### 4.3b Phase 3b (optional): Local AI Weaver: *Opt-In Assistance*

*Implementation notes for the first step, questions at the seams with the browser's built-in model: [PHASE3B.md](PHASE3B.md).*

This phase is optional and independent: it may ship after Phase 4 or not at all, and nothing else depends on it.

* **Model Manager page (`models.html`, §2.4):** shows the model's size, the host that will be contacted, WebGPU readiness, available storage, download progress and an instant delete button. Tier 2 (browser-native) needs no download and is offered when detected.
* **Assistance offered:**
  * Smooth a transition between two fragments, shown as a suggestion for the seam note, which the visitor can accept, edit or discard.
  * Suggest a gentle alternative ending for a fable.
  * **Translation between Japanese, English and Indonesian is experimental.** Compact local models are noticeably weaker in Japanese and Indonesian than in English, so this feature is labeled as a rough draft, kept out of the default menu, and accompanied by a note recommending a human reader for anything that matters.
* **Guardrails:** strict system instructions keep outputs brief, warm and non-preachy. Every generated block is marked `generated: true` and labeled as generated text in the UI and in every export.

### 4.4 Phase 4: *Kintsugi* Visual & Sound Collage (`/#/collage`): *Sensory Binding*

*Implementation notes: [PHASE4.md](PHASE4.md).*

* **Inspiration:** Physical *soko tatal* joinery and *kintsugi*: making the seams where fragments meet visible, tactile and harmonious.
* **Core Experience:**
  * **Procedural Canvas/SVG Joinery:** Visitors choose a completed vignette, verse or fable and arrange its blocks on a textured *washi* or *hinoki* canvas. Joinery lines (*tsugite* notches or gold/indigo seams) are drawn from the work's **Bindings**: each binding's `joint` sets the line's style, and its seam note can be shown along the seam.
  * **Web Audio API Sound Pairing:** Synthesizes subtle acoustic textures (brush strokes on paper, distant train hum, wooden clack, soft rain) with Web Audio oscillators and filtered noise, building on Engawa's `audio.js`.
  * **Offline Keepsake Export:** Renders the composition to a high-DPI PNG (via HTML5 Canvas) or bundles the visuals and text into a self-contained HTML keepsake file. Generated text stays labeled in both.

---

## 5. Repository Structure

```text
tsugite/
├── index.html                    # the app (strict CSP)
├── models.html                   # Phase 3b Model Manager page (own CSP)
├── vite.config.js                # relative base, both CSPs, PWA plugin (cacheId "tsugite")
├── package.json
├── docs/
│   └── DESIGN.md                 # this document
├── public/
│   ├── icon.svg, icon-*.png
│   └── data/
│       ├── prompts.json          # daily notebook prompts (en, ja, id)
│       ├── verse-tiles.json      # Phase 2 seasonal (by climate) & sensory tiles
│       ├── verse-cards.json      # Phase 2 opening verses for call-and-response
│       └── fables.json           # Phase 3 deterministic story loom graphs
├── src/
│   ├── main.js, App.vue, router.js
│   ├── styles/sanctuary.css      # copied from Engawa; shared palette & typography
│   ├── assets/fonts/             # subsetted Shippori Mincho + OFL.txt
│   ├── i18n/                     # UI strings (en, ja, id)
│   ├── services/
│   │   ├── storage.js            # IndexedDB "tsugite": fragments, bindings, works; migrations
│   │   ├── settings.js           # localStorage, "tsugite:" prefix only
│   │   ├── exporter.js           # versioned JSON, Markdown, PNG & HTML keepsake export
│   │   ├── engawaBridge.js       # read-only, opt-in import from Engawa (after Phase 1)
│   │   ├── rhythm.js             # Phase 2 mora & syllable counter
│   │   ├── loom.js               # Phase 3 deterministic fable graph engine
│   │   ├── localAi.js            # Phase 3b Browser AI / WebLLM worker bridge
│   │   └── audio.js              # Phase 4 Web Audio procedural textures
│   ├── models/
│   │   └── manager.js            # Phase 3b download & purge logic for models.html
│   ├── workers/
│   │   └── llm.worker.js         # Phase 3b isolated WebGPU inference worker
│   └── views/
│       ├── WorkbenchView.vue     # Home / fragment table
│       ├── NotebookView.vue      # Phase 1 vignette binder
│       ├── VerseView.vue         # Phase 2 linked-verse studio
│       ├── LoomView.vue          # Phase 3 fable loom (with LoomWeaveView, FableView)
│       ├── CollageView.vue       # Phase 4 visual & audio keepsake studio
│       └── AboutView.vue         # Philosophy, privacy, shared-origin & local AI disclosure
├── tests/
│   ├── isolation.test.js         # clear-all leaves Engawa's, Ishizue's and Tsumugi's data intact
│   ├── exporter.test.js          # export/import round trip & migrations
│   └── rhythm.test.js            # ja / en / id counting
├── scripts/
│   └── validate-data.js          # JSON schema & font-subset coverage check
└── .github/workflows/
    ├── validate.yml
    └── deploy.yml
```

---

## 6. Privacy, Security & Solo-Maintainer Safety

* **Zero Visitor Connections:** Like *Engawa*, *Tsugite* has no user accounts, no public gallery, no comments and no peer-to-peer chat, avoiding platform moderation burdens and communications regulations.
* **Strict CSP, never relaxed at runtime:** The app page enforces `connect-src 'self'` at all times (§2.4). Only `models.html`, which never handles visitor writing, may contact the one disclosed model host.
* **Good neighbor on a shared origin:** Tsugite reads and deletes only its own namespaced storage, never Engawa's, and this is enforced by a test (§2.3). Engawa's locked entries are never decrypted by Tsugite.
* **Transparent AI Boundary (Phase 3b):**
  * Local AI stays completely dormant until the visitor opens the Model Manager and chooses to download weights, or turns on a detected browser-native model.
  * All inference runs inside the visitor's own browser (WebGPU or the browser's built-in `LanguageModel` API), so **visitor writing never leaves the device**, even with AI assistance on.
  * Before any download, the Model Manager names the host that will receive the file requests and the exact size.
  * Generated text is always labeled, in the app and in every export.
* **Shared Visual Language with *Engawa*:** The same *washi* (`#F7F4EB`) and *sumi* (`#1A1B1E`) grounds, subsetted *Shippori Mincho* typography, WCAG 2.2 AA contrast and `prefers-reduced-motion` support, so both apps feel like sibling rooms in the same quiet house. Each room has its own light: Engawa's lantern amber and *soga* brown, Tsugite's *ai* indigo and *kin* kintsugi gold, the two classic dyes of Javanese batik between them. Tsugite's mark, palette and icons are specified in [BRAND.md](BRAND.md).

---

## 7. Implementation Roadmap & Exit Criteria

1. **Phase 1: Everyday Vignette Notebook.** Workbench, three-part scrap capture, vignette binder with seam notes, `tsugite` IndexedDB with `fragments`, `bindings` and `works`, versioned JSON and Markdown export/import, `en`/`ja`/`id` localization, offline PWA.
   * *Exit criteria:* zero external network requests; works offline; export/import round trip verified by unit tests; `isolation.test.js` proves that clearing Tsugite's data leaves Engawa-shaped data intact.
   * *Follow-up:* the read-only Engawa bridge and Engawa export import (§2.3).
2. **Phase 2: Linked-Verse & Haiku Studio.** Fragment-to-verse workspace, climate-keyed `verse-tiles.json`, `rhythm.js`, call-and-response cards saved as bound pairs.
   * *Exit criteria:* Phase 1 fragments load seamlessly (including migration from schema v1 if it changed); kana mora counts and Indonesian syllable counts are exact on the test set; English counts and lines with kanji are labeled approximate or incomplete.
3. **Phase 3: *Punakawan* Fable Loom.** Deterministic `fables.json` branching engine, with beats recorded as Bindings.
   * *Exit criteria:* full fable weaving works with no AI code loaded.
4. **Phase 4: *Kintsugi* Visual & Sound Collage.** Canvas/SVG joinery drawn from Bindings, Web Audio soundscapes, PNG and self-contained HTML keepsake export.
   * *Exit criteria:* reduced-motion mode renders static joinery cleanly; PNG export preserves font rendering offline.
5. **Phase 3b (optional, any time after Phase 3): Local AI Weaver.** `models.html`, the service-worker route for `./models/*`, `localAi.js` and the worker.
   * *Exit criteria:* the app page's CSP still allows only `connect-src 'self'`; worker code contains no cross-origin URLs (tested); a network log during inference shows only same-origin requests; purge removes `tsugite-models-v1` and nothing else; every generated block is labeled in the app and in exports.

---

## Appendix A: Changes from v1.0

* **Binding defined (§3.2).** The `Fragment → Binding → Work` principle now has a real Binding entity: an ordered joint between two fragments with an optional seam note written by the visitor. Phase 4 draws seams from it.
* **Schema versioning (§3.5).** Every record and export carries `schemaVersion`; import migrates older data and refuses newer data cleanly.
* **Looser Fragment shape (§3.1).** Fragments have a plain `text` plus optional `parts`, a `kind` and a `source`, so lines, tiles and Engawa entries fit as well as three-part scraps.
* **Shared origin with Engawa (§2.3).** Namespaced storage, prefix-only clearing, no `Clear-Site-Data`, and a test proving that Engawa's data survives Tsugite's clear-all. An opt-in, read-only bridge from Engawa is planned after Phase 1.
* **Two-page AI boundary (§2.4).** v1.0's runtime switch from a strict CSP to opt-in downloads is not possible with a `<meta>` CSP, which also does not cover workers on GitHub Pages. Downloads now happen only on a separate `models.html` page; the app reads weights from same-origin URLs served by the service worker, and adds only `'wasm-unsafe-eval'`.
* **AI moved to an optional Phase 3b (§4.3b).** Phases 1–4 need no AI. Translation is marked experimental because compact models are weak in Japanese and Indonesian.
* **Climate-keyed seasons (§3.4).** Seasons support tropical (*musim hujan*, *kemarau*, *pancaroba*) and southern-hemisphere visitors as well as temperate-north.
* **Honest rhythm guide (§4.2).** Japanese morae are counted exactly from kana, with visitor-supplied readings for kanji; English is always labeled approximate.
* **Code shared with Engawa by copying (§4.1).** No shared package or monorepo for now.
* **Attributions as tradition (§1.2, §4.3).** The *soko tatal* story and the *Punakawan* link to Sunan Kalijaga are described as tradition.
