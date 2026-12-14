# Tsugite (継手)

<img src="docs/brand/mark.svg" alt="The Tsugite mark: a pillar of three timbers joined by gold seams" width="64" height="64" />

A quiet studio for binding everyday fragments: a private notebook where small observations are gathered and joined into vignettes, and later into linked verse, fables and keepsake collages. A sibling of [Engawa](https://github.com/bowo-prasetyo/engawa). It runs entirely in the browser, stores everything on your device, and never connects visitors to each other.

**Status:** Phase 1, the Everyday Vignette Notebook, is live, with its follow-ups: bringing reflections in from Engawa, and a page per language (English at the root, Japanese at `./ja/`, Indonesian at `./id/`). See the [design document](docs/DESIGN.md), the [brand identity](docs/BRAND.md), the [Phase 1 notes](docs/PHASE1.md) and the [Engawa bridge](docs/ENGAWA_BRIDGE.md).

## Development

Requires Node.js 22.

```bash
npm install
npm run dev      # local server with hot reload
npm run check    # data validation, tests and production build
```

`npm run fonts` rebuilds the self-hosted font subset after you change UI strings or prompts (needs Python with `fonttools` and `brotli`). `npm run icons` renders the PNG app icons from `public/icon.svg` and the link-preview image from `docs/brand/social-preview.svg` (needs Playwright's Chromium).

The language pages, their `hreflang` links and `sitemap.xml` take their absolute URLs from `homepage` in `package.json`; a fork sets its own there, or `TSUGITE_SITE_URL` when building.

### Sharing a site with Engawa

Both apps are served from `bowo-prasetyo.github.io`, so they share the browser's storage. Tsugite only ever uses the IndexedDB database `tsugite`, `localStorage` keys starting with `tsugite:` and caches starting with `tsugite-`. Never clear storage wholesale; `tests/isolation.test.js` checks that clearing Tsugite leaves Engawa's data intact. The one place Tsugite reads Engawa's data is the bridge, read-only and only when the visitor asks; [docs/ENGAWA_BRIDGE.md](docs/ENGAWA_BRIDGE.md) is the contract it relies on.

## Contributing

Daily prompts live in `public/data/prompts.json`, in English, Japanese and Indonesian. `npm run validate:data` checks them.

## License

Code: [MPL-2.0](LICENSE). The bundled Shippori Mincho font subset is under the SIL Open Font License 1.1 ([OFL.txt](src/assets/fonts/OFL.txt)).
