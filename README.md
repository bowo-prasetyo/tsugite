# Tsugite (継手)

<img src="docs/brand/mark.svg" alt="The Tsugite mark: a pillar of three timbers joined by gold seams" width="64" height="64" />

A quiet studio for binding everyday fragments: a private notebook where small observations are gathered and joined into vignettes, and later into linked verse, fables and keepsake collages. A sibling of [Engawa](https://github.com/bowo-prasetyo/engawa). It runs entirely in the browser, stores everything on your device, and never connects visitors to each other.

**Status:** Phase 1, the Everyday Vignette Notebook, is live, with its follow-ups: bringing reflections in from Engawa, and a page per language (English at the root, Japanese at `./ja/`, Indonesian at `./id/`). Phase 2, the Linked-Verse & Haiku Studio, adds linked verses with a gentle rhythm guide, seasonal and sensory tiles, and opening verses to answer. Phase 3, the Fable Loom, weaves two or three scraps into a short branching tale told with one of three companions. Phase 4, the Kintsugi Collage, lays any finished work out on washi, hinoki or sumi paper, draws its seams as gold, indigo or notched joints, plays a quiet procedural soundscape while you look, and exports a PNG or a self-contained HTML keepsake. The first step of Phase 3b, *questions at the seams*, is an experimental, off-by-default setting: where the browser has its own built-in language model, it asks the writer a few gentle questions about what joins two pieces, and never writes the note itself. See the [design document](docs/DESIGN.md), the [brand identity](docs/BRAND.md), the [Phase 1 notes](docs/PHASE1.md), the [Phase 2 notes](docs/PHASE2.md), the [Phase 3 notes](docs/PHASE3.md), the [Phase 4 notes](docs/PHASE4.md), the [Phase 3b notes](docs/PHASE3B.md) the [Engawa bridge](docs/ENGAWA_BRIDGE.md) and the [Ishizue bridge](docs/ISHIZUE_BRIDGE.md).

## Development

Requires Node.js 22.

```bash
npm install
npm run dev      # local server with hot reload
npm run check    # data validation, tests and production build
```

`npm run fonts` rebuilds the self-hosted font subset after you change UI strings or any file in `public/data` (needs Python with `fonttools` and `brotli`). `npm run icons` renders the PNG app icons from `public/icon.svg` and the link-preview image from `docs/brand/social-preview.svg` (needs Playwright's Chromium).

The language pages, their `hreflang` links and `sitemap.xml` take their absolute URLs from `homepage` in `package.json`; a fork sets its own there, or `TSUGITE_SITE_URL` when building.

### Sharing a site with Engawa

Both apps are served from `bowo-prasetyo.github.io`, so they share the browser's storage. Tsugite only ever uses the IndexedDB database `tsugite`, `localStorage` keys starting with `tsugite:` and caches starting with `tsugite-`. Never clear storage wholesale; `tests/isolation.test.js` checks that clearing Tsugite leaves Engawa's data intact. The one place Tsugite reads Engawa's data is the bridge, read-only and only when the visitor asks; [docs/ENGAWA_BRIDGE.md](docs/ENGAWA_BRIDGE.md) is the contract it relies on. Stones from Ishizue arrive only as a file the visitor brings in ([docs/ISHIZUE_BRIDGE.md](docs/ISHIZUE_BRIDGE.md)).

## Contributing

Curated content lives in `public/data`, in English, Japanese and Indonesian, and `npm run validate:data` checks it:

* `prompts.json`: daily noticing prompts.
* `verse-tiles.json`: seasonal tiles (by climate family and phase) and sensory tiles, a few words each.
* `verse-cards.json`: original three-line opening verses, written for each language's own rhythm rather than translated word for word, with a kana reading for the Japanese. The tests check that each one counts 5-7-5 in Japanese and Indonesian.

* `fables.json`: the Fable Loom's companions and their branching tales. The validator walks every path of every tale and checks that each one weaves the visitor's scraps exactly once, in order.

See [docs/PHASE2.md](docs/PHASE2.md) §5–6 and [docs/PHASE3.md](docs/PHASE3.md) §4 for the shapes.

### The Fable Loom's companions

The loom's three companions, the Quiet Elder, the Curious Traveler and the Dry-Witted Neighbor, are inspired by the *Punakawan* of the Javanese wayang stage (Semar, Gareng, Petruk and Bagong): humble clown-servants who are wiser than the knights they serve. Tradition links them to Sunan Kalijaga of the Wali Songo, who is said to have used wayang to meet ordinary people where they were. In the app they keep universal names, so no one needs to know wayang to enjoy them. A new tale should keep their spirit: they notice, tease and reframe, and never lecture.

## License

Code: [MPL-2.0](LICENSE). The bundled Shippori Mincho font subset is under the SIL Open Font License 1.1 ([OFL.txt](src/assets/fonts/OFL.txt)).
