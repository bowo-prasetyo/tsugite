# Tsugite (継手)

*A quiet studio for binding everyday fragments.*

<img src="docs/brand/mark.svg" alt="The Tsugite mark: a pillar of three timbers joined by gold seams" width="64" height="64" />

A *tsugite* is a joint in Japanese timber framing: two pieces of wood cut to fit each other so closely that they hold without nails. Tsugite is a notebook built the same way. You gather small observations as scraps, then join them, seam by seam, into vignettes, linked verse, fables and keepsake collages.

**Open it:** [bowo-prasetyo.github.io/tsugite](https://bowo-prasetyo.github.io/tsugite/), in English, [日本語](https://bowo-prasetyo.github.io/tsugite/ja/) or [Bahasa Indonesia](https://bowo-prasetyo.github.io/tsugite/id/). It works offline after the first visit and can be installed to a phone's home screen.

**Status:** Phases 1–4 of the [design](docs/DESIGN.md) are live: the Everyday Vignette Notebook, the Linked-Verse & Haiku Studio, the Fable Loom and the Kintsugi Collage. The first step of Phase 3b, *questions at the seams*, is an experimental, off-by-default setting. Reflections from Engawa, stones from Ishizue and thread entries from Tsumugi can be brought in as scraps.

## What it does

**The Workbench.** A prompt for the day, if you want one, and three small questions for a scrap: what happened, what ordinary detail stood out, what shifted slightly. A scrap can carry a season from your own climate and a sense (sight, sound, touch, smell, taste).

**The Notebook.** Your scraps, and the **vignettes** you bind from one to three of them, with a note on each seam and a closing line.

**Verse.** A linked-verse studio with a gentle rhythm guide that counts each line against 5-7-5 or 7-7 (morae in Japanese, syllables in Indonesian and English) and never marks anything wrong, seasonal and sensory tiles a few words each, and opening verses to answer.

**Fables.** The Fable Loom weaves two or three scraps into a short branching tale, told with one of three companions: the Quiet Elder, the Curious Traveler and the Dry-Witted Neighbor.

**Collage.** Lay any finished work out on washi, hinoki or sumi paper, draw its seams as gold, indigo or notched joints, listen to a quiet procedural soundscape while you look, and export a PNG or a self-contained HTML keepsake.

**Questions at the seams** (experimental, off by default). Where the browser has its own built-in language model, it can ask a few gentle questions about what joins two pieces. It never writes the note, its questions are not saved, and it runs on the device.

**From the sibling apps.** Bring reflections in from [Engawa](https://github.com/bowo-prasetyo/engawa)'s journal (from this browser or an export file), stones from [Ishizue](https://github.com/bowo-prasetyo/ishizue) and thread entries from [Tsumugi](https://github.com/bowo-prasetyo/tsumugi) (each a file the app saves for Tsugite). Each arrives as a scrap with a tag saying where it came from.

**Everywhere:** English, 日本語 and Bahasa Indonesia, each with its own address; washi (day) and sumi (night) themes; reduced motion; screen-reader friendly. Backups as JSON, and an export of everything as Markdown.

## Private by design

* No accounts, no analytics, no tracking, no requests to any other site. A strict Content Security Policy (`connect-src 'self'`) is set at build time.
* Everything you write stays in this browser, on this device. Settings has a backup, a Markdown export, a request to keep data through browser clean-ups, and a way to clear all of Tsugite's data, and only Tsugite's.
* Tsugite never connects visitors to each other.

## A sanctuary of five rooms

Tsugite is one of five sibling apps, all drawing on the Wali Songo's quiet tradition and on Japanese architecture:

* [**Engawa**](https://github.com/bowo-prasetyo/engawa) (縁側, the veranda): unhurried evening rest.
* **Tsugite** (継手, the joinery): binding everyday fragments into something whole.
* [**Ishizue**](https://github.com/bowo-prasetyo/ishizue) (礎, the foundation stone): a pocket anchor for loud moments.
* [**Tsumugi**](https://github.com/bowo-prasetyo/tsumugi) (紡ぎ, the spun thread): a quiet question paired with a small kindness, and a private thread of both.
* [**Shikii**](https://github.com/bowo-prasetyo/shikii) (敷居, the threshold): one everyday moment to notice before stepping into shared spaces, and private field notes.

The five are served from `bowo-prasetyo.github.io`, so they share the browser's storage. Tsugite only ever uses the IndexedDB database `tsugite`, `localStorage` keys starting with `tsugite:` and caches starting with `tsugite-`. Never clear storage wholesale: `tests/isolation.test.js` seeds Engawa's, Ishizue's, Tsumugi's and Shikii's data and checks that clearing Tsugite leaves all four intact.

* **Engawa:** the one place Tsugite reads another app's data is the Engawa bridge, read-only and only when the visitor asks. [docs/ENGAWA_BRIDGE.md](docs/ENGAWA_BRIDGE.md) is the contract it relies on.
* **Ishizue:** stones arrive only as a file the visitor saves in Ishizue and brings in here; Tsugite never opens Ishizue's database. [docs/ISHIZUE_BRIDGE.md](docs/ISHIZUE_BRIDGE.md) is the contract, and both repositories test against the same example file.
* **Tsumugi:** thread entries arrive the same way, as a file the visitor saves in Tsumugi, choosing which text of each entry travels. [docs/TSUMUGI_BRIDGE.md](docs/TSUMUGI_BRIDGE.md) is the contract.

## Documents

* [Design document](docs/DESIGN.md): vision, architecture, data model and roadmap
* [Phase 1](docs/PHASE1.md): the Everyday Vignette Notebook
* [Phase 2](docs/PHASE2.md): the Linked-Verse & Haiku Studio
* [Phase 3](docs/PHASE3.md): the Fable Loom
* [Phase 4](docs/PHASE4.md): the Kintsugi Collage
* [Phase 3b](docs/PHASE3B.md): questions at the seams
* [Engawa bridge](docs/ENGAWA_BRIDGE.md), [Ishizue bridge](docs/ISHIZUE_BRIDGE.md) and [Tsumugi bridge](docs/TSUMUGI_BRIDGE.md): what Tsugite reads from its siblings
* [Brand identity](docs/BRAND.md): the mark, palette and icons

## Development

Requires Node.js 22.

```bash
npm install
npm run dev      # local server with hot reload
npm run check    # data validation, translation report, tests and production build
```

Other scripts:

| Script | What it does |
|---|---|
| `npm run validate:data` | Checks every file in `public/data` |
| `npm run i18n:report` | Reports how much of each language is translated |
| `npm run fonts` | Rebuilds the self-hosted font subset after you change UI strings or any file in `public/data` (needs Python with `fonttools` and `brotli`) |
| `npm run icons` | Renders the PNG app icons from `public/icon.svg` and the link-preview image from `docs/brand/social-preview.svg` (needs Playwright's Chromium) |

The language pages, their `hreflang` links and `sitemap.xml` take their absolute URLs from `homepage` in `package.json`; a fork sets its own there, or `TSUGITE_SITE_URL` when building.

Pushing to `main` runs the checks and deploys to GitHub Pages.

## Contributing

Curated content lives in `public/data`, in English, Japanese and Indonesian, and `npm run validate:data` checks it:

* `prompts.json`: daily noticing prompts.
* `verse-tiles.json`: seasonal tiles (by climate family and phase) and sensory tiles, a few words each.
* `verse-cards.json`: original three-line opening verses, written for each language's own rhythm rather than translated word for word, with a kana reading for the Japanese. The tests check that each one counts 5-7-5 in Japanese and Indonesian.
* `fables.json`: the Fable Loom's companions and their branching tales. The validator walks every path of every tale and checks that each one weaves the visitor's scraps exactly once, in order.

See [docs/PHASE2.md](docs/PHASE2.md) §5–6 and [docs/PHASE3.md](docs/PHASE3.md) §4 for the shapes. After changing any text, run `npm run fonts`.

### The Fable Loom's companions

The loom's three companions, the Quiet Elder, the Curious Traveler and the Dry-Witted Neighbor, are inspired by the *Punakawan* of the Javanese wayang stage (Semar, Gareng, Petruk and Bagong): humble clown-servants who are wiser than the knights they serve. Tradition links them to Sunan Kalijaga of the Wali Songo, who is said to have used wayang to meet ordinary people where they were. In the app they keep universal names, so no one needs to know wayang to enjoy them. A new tale should keep their spirit: they notice, tease and reframe, and never lecture.

## License

Code: [MPL-2.0](LICENSE). The bundled Shippori Mincho font subset is under the SIL Open Font License 1.1 ([OFL.txt](src/assets/fonts/OFL.txt)).
