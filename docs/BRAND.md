# Tsugite Brand Identity

How Tsugite looks, and why. This complements [DESIGN.md §6](DESIGN.md) ("Shared Visual Language with *Engawa*") and Engawa's own [brand guide](https://github.com/bowo-prasetyo/engawa/blob/main/docs/BRAND.md).

<p>
  <img src="brand/mark.svg" alt="The Tsugite mark" width="96" height="96" />
  &nbsp;
  <img src="../public/icon.svg" alt="The Tsugite icon tile" width="64" height="64" />
</p>

## 1. What the brand has to say

Tsugite is a quiet bench for gathering small fragments of everyday life and binding them into something whole. Where Engawa is a veranda to **rest and breathe**, Tsugite is a workbench to **gather and bind**. Its identity has two jobs:

* **Be Engawa's sibling.** Same paper and ink, same Mincho type, same unhurried pace and the same rules: no counts, no badges, nothing that pulls people back. Seen side by side, the two should feel like two rooms in one quiet house.
* **Be its own room.** Engawa is lit by a lantern; Tsugite is a craftsman's bench, with indigo work cloth and gold in the seams. Seen in a row of browser tabs, the two icons should never be confused.

And the rules both apps keep:

* **Universal, and nobody else's symbol.** The identity draws on Japanese joinery and a Javanese story, but carries no religious or national symbol: no circles or discs (nothing that reads as a rising sun or a flag), no gates, no script used as an emblem. The mark is a piece of carpentry.
* **Honest.** Nothing in the identity suggests other people, activity or progress.

## 2. The mark

A pillar made of three timbers, joined at two stepped seams, the seams filled with gold.

| Element | What it is | What it stands for |
|---|---|---|
| The pillar | A *soko*, a load-bearing post | Something whole that can bear weight |
| Three timbers | *Tatal*: in the Javanese tradition, Sunan Kalijaga bound wood shavings into one of the main pillars of the Great Mosque of Demak when a trunk was missing | Small, humble fragments. Tsugite binds one to three scraps into a vignette, and the pillar has three pieces |
| Stepped seams | *Tsugite* (継手), Japanese joinery that locks timbers together without nails or glue | Care in how pieces are joined; the two steps face opposite ways, as interlocking joints do |
| Gold in the seams | *Kintsugi*: mending with gold so that the repair becomes part of the beauty | The seam between two fragments is something the visitor writes, and it is the most precious part |

The pillar is also a quiet nod to Engawa: Engawa's mark has a post at the edge of the house, and Tsugite's mark is a post being made. The *soko tatal* story is described as tradition, not history (DESIGN.md §1.2); the mark carries no religious meaning, only the image of small pieces made strong together.

### Construction

Drawn on a 64-unit grid. The sources are `public/icon.svg` (the tile), `docs/brand/mark.svg` and `mark-reversed.svg`, and [`TsugiteMark.vue`](../src/components/TsugiteMark.vue) for the app header; all four use the same numbers.

* Pillar: 32 × 48 at (16, 8), corner radius 1.5.
* Seams: the path `M16 27 H36 V23 H48` and `M16 45 H28 V41 H48`.
* Each seam is **cut** out of the pillar 7 units wide (an SVG mask, so the ground shows through on any background) and **filled** with a gold line 3.5 units wide. The thin gaps either side of the gold keep the seams legible even when gold sits on light timber.
* Only straight lines and right angles.

### Using the mark

* **Clear space:** at least the pillar's width on every side.
* **Smallest size:** 16 px, as the icon tile.
* **Colours:** the timbers are ink (Sumi or the text colour) on light grounds and Kinari on dark grounds; the seams are always Kin `#E0B25A`. Never recolour the seams, close the gaps, mirror, rotate, outline or add shadows.
* **With the name:** 継手 (Shippori Mincho SemiBold) then *Tsugite* (Regular, muted) to the right, as in the app header. In Japanese the Latin name may be left out.

## 3. Colour

<img src="brand/palette.svg" alt="The palette: Washi, Kinari, Sumi, Ai, Kon and Kin" width="784" height="96" />

**Shared with Engawa:** the grounds and supporting colours, so both apps are one house.

| Name | Hex | Role |
|---|---|---|
| **Washi** 和紙, paper | `#F7F4EB` | Day ground |
| **Kinari** 生成, unbleached cloth | `#ECE6D6` | Day raised surfaces; night text; the timbers on dark grounds |
| **Sumi** 墨, ink | `#1A1B1E` | Night ground; the timbers on light grounds |
| **Koke** 苔, moss | `#56683A` (night `#A3B585`) | Notices |
| **Bengara** 弁柄, red ochre | `#8A3324` (night `#E59A8A`) | Warnings and destructive actions only |

**Tsugite's own:** the workbench.

| Name | Hex | Role |
|---|---|---|
| **Ai** 藍, indigo | `#2F4A72` | Day accent: links, primary buttons, focus ring, form controls |
| **Ai, washed** | `#9FB5D8` | Night accent: indigo cloth faded by many washes |
| **Kon** 紺, deep indigo | `#1F2D4A` | The icon tile; the installed app's title bar |
| **Kin** 金, kintsugi gold | `#E0B25A` | The seams in the mark; seams and rules by night |
| **Kin, by day** | `#9A6B16` | Seams and rules by day (lines only, never text) |

**Why indigo.** Engawa's day accent is *soga* brown, from *sogan* batik. The other great dye of Javanese batik is indigo (*nila*, *tarum*), and in Japan indigo (*ai*) is the colour of the craftsman's work cloth: the aprons, jackets and *noren* of the workshop. So the two siblings share the batik cloth between them: Engawa the brown of rest by lamplight, Tsugite the blue of work by daylight. Indigo and gold are also complementary, so the gold seams glow against it.

**Proportions.** Mostly ground, then text, then a little indigo; gold only in seams, rules and the mark. Gold marks where things are joined, so it is never a fill, a button or a background.

### Contrast (WCAG 2.2)

| Pair | Ratio |
|---|---|
| Text `#2B2A27` on Washi | 13.05 |
| Muted `#5F5B52` on Washi / Kinari | 6.15 / 5.43 |
| Ai on Washi / Kinari / surface `#FBF9F3` | 8.15 / 7.19 / 8.51 |
| Washi on an Ai button | 8.15 |
| Kinari on Sumi | 13.82 |
| Muted `#B5AD9C` on Sumi | 7.73 |
| Washed Ai on Sumi / raised `#2D3035` | 8.26 / 6.35 |
| Sumi on a washed-Ai button | 8.26 |
| Kin on Sumi | 8.76 |
| Kin, by day, on Washi (lines, which need 3 : 1) | 4.25 |

All text pairs meet AA, and the accents meet AAA.

### In code

Named tokens at the top of [`src/styles/sanctuary.css`](../src/styles/sanctuary.css) (`--washi`, `--sumi`, `--ai`, `--ai-night`, `--kon`, `--kin-day`, `--kin-night` …); components use only the role tokens:

| Role token | Day | Night |
|---|---|---|
| `--accent` | Ai | washed Ai |
| `--accent-soft` | Ai at 12 % | washed Ai at 14 % |
| `--kin` (seams, rules) | Kin by day | Kin |
| `--garden` (notices) | Koke | night moss |
| `--danger` | Bengara | `#E59A8A` |

Form controls inherit `accent-color: var(--accent)`; selected text is tinted gold.

## 4. Typography

Shared with Engawa: **Shippori Mincho** (self-hosted subset, SIL OFL 1.1) for the wordmark, headings and prompts; the **system sans** for body text and everything the visitor writes; line height 1.8.

## 5. Icons and social preview

`npm run icons` renders the PNGs from `public/icon.svg` and `docs/brand/social-preview.svg` (needs Playwright's Chromium).

| File | Use |
|---|---|
| `public/icon.svg` | Favicon and scalable app icon: the mark on a rounded Kon tile. Indigo stays distinct on both light and dark browser chrome, and from Engawa's ink-black tile. |
| `public/icon-32.png` | Favicon for browsers without SVG icons. |
| `public/apple-touch-icon.png` | 180 px, full bleed (iOS rounds it). |
| `public/icon-192.png`, `icon-512.png` | Install icons. |
| `public/icon-maskable-512.png` | Android adaptive icon; the mark inside the 80 % safe zone. |
| `docs/brand/mark.svg`, `mark-reversed.svg` | The mark alone, for light and dark grounds. |
| `docs/brand/palette.svg` | The swatches above. |
| `public/social-preview.png` | Link previews (`og:image`) and the repository's social preview, 1280 × 640. |

**The social preview** is set on Washi, by daylight, where Engawa's is set at night: a bench in the day, a veranda in the evening. It shows the mark, 継手 Tsugite, the subtitle of the page title in English, Japanese and Indonesian, a gold rule with one stepped joint, and four plain facts, one of them naming Engawa as its sibling. Everything sits inside the central 1200 × 628, so crops to 1.91 : 1 lose only ground. GitHub has no API for the repository's social preview: a maintainer uploads `public/social-preview.png` under **Settings → General → Social preview**.
