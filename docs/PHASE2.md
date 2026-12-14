# Phase 2: Linked-Verse & Haiku Studio — Implementation Notes

This document turns §4.2 of the [design document](DESIGN.md) into screens, modules and rules. It builds on [Phase 1](PHASE1.md): the same `Fragment → Binding → Work` model, the same stores and the same backup format. Refinements to the design are listed at the end.

## 1. Scope

* **The verse shelf** (`/#/verse`): every linked verse, and the ways to start one.
* **The verse composer:** a linked verse of 1–12 stanzas, with a rhythm guide in the margin and an optional link note between stanzas.
* **Two sources to pull from:** lines from the visitor's own scraps (Phase 1 fragments) and curated seasonal and sensory tiles, filtered by climate.
* **Call-and-response cards:** curated opening verses (*hokku*) that the visitor answers with a closing verse (*wakiku*).
* **`rhythm.js`:** zero-dependency mora and syllable counting for `ja`, `id` and `en`.
* **Data:** `public/data/verse-tiles.json` and `public/data/verse-cards.json`, validated.
* **Markdown export** includes linked verses.

## 2. What a Linked Verse Is

In *renga*, poets take turns adding stanzas, each one answering the last. Long stanzas (5-7-5) alternate with short ones (7-7), and the meaning lives in the gap (*ma*) between two stanzas. A *haiku* is a single long stanza standing alone.

Tsugite keeps this lightly:

* A **linked verse** is a work with `form: "linked-verse"`. Each **stanza** is one fragment, in order. A haiku is a linked verse of one stanza; a hokku and its answer are two.
* The **expected shape** of a stanza follows its position: stanzas 1, 3, 5 … are long (5-7-5), stanzas 2, 4, 6 … are short (7-7). The guide shows the shape and the counts, and nothing more: no warnings, no colours that mean "wrong", nothing blocks saving.
* Between two stanzas sits the **link**, a binding with an optional note: *"What carries over between these verses?"* This is the same seam as in a vignette (Phase 1 §3.3), and Phase 4 will draw it.

## 3. Screens & Routes

| Route | View | Purpose |
|---|---|---|
| `/#/verse` | `VerseView` | The shelf: linked verses, newest first; *Write a verse*; *Answer an opening verse*. |
| `/#/verse/new` | `VerseComposerView` | Compose a new linked verse. |
| `/#/verse/:id` | `VerseReadView` | Read a linked verse, with its link notes; edit or delete it. |
| `/#/verse/:id/edit` | `VerseComposerView` | Edit a linked verse. |
| `/#/verse/cards` | `VerseCardsView` | Choose an opening verse and answer it. |

"Verse" joins the main navigation between Notebook and Settings. The Notebook lists linked verses alongside vignettes, each linking to its own reader.

### 3.1 The composer

* **Stanzas:** each is a textarea, one line per line of verse. Next to it, the guide shows the expected shape (*5-7-5* or *7-7*) and the count for each line. Buttons move a stanza up or down, or take it out. *Add a stanza* appends one (at most 12).
* **Japanese readings:** when a line contains kanji, its count is shown as incomplete (*7+*) with a note, and a *Reading (kana)* field opens under the stanza. The visitor may type the reading line by line; the count then comes from the reading.
* **Counting language for Latin text:** a small choice, *Count syllables as English / Indonesian*, stored with the work. It defaults to Indonesian when the interface is Indonesian, otherwise English. Text with kana or kanji is always counted as Japanese.
* **Links:** between two stanzas, an optional note.
* **Title:** optional. When left empty, the first line of the first stanza becomes the title.
* **Pull from** (a panel beside the stanzas, below them on narrow screens), with two tabs:
  * **Your scraps:** each scrap (and each reflection brought in from Engawa) split into its lines and sentences. *Add* appends the line to the stanza being edited (the last one focused, else the last stanza).
  * **Tiles:** seasonal tiles for the visitor's climate, grouped by phase, and sensory tiles. A phase filter defaults to the current phase for temperate climates (§5); for the tropical climate it defaults to all phases, because the timing of the rainy and dry seasons varies too much by place to guess. Without a chosen climate, only sensory tiles show, with a link to Settings. *Add* appends the tile's words in the interface language.

  Pulling copies text: the stanza is the visitor's own and does not change if the scrap is edited later. The stanza's fragment remembers where it came from (`source.fragmentId` or `source.tileId`) when it was started from a pulled line.

### 3.2 Call-and-response cards

The cards view shows opening verses from `verse-cards.json` in the interface language: those for the visitor's climate first, then seasonless ones. The visitor chooses one and writes a short answering verse (7-7) under it, with the guide. Saving creates:

* a fragment `kind: "tile"`, `source: { type: "card", tileId }`, holding the opening verse in the interface language (copied, so the work stays readable if the deck changes);
* a fragment `kind: "line"` holding the answer;
* a linked-verse work of those two stanzas, joined by one binding, titled with the opening verse's first line;

and then opens the reader. From there, *Continue* opens the composer to add more stanzas.

## 4. Data

### 4.1 Stanza fragments

A stanza is a fragment of `kind: "line"` (written by the visitor) or `kind: "tile"` (a card's opening verse). Its `text` holds the stanza's lines separated by `\n`. One new optional field:

* **`reading`**: the kana reading, line by line, aligned with `text`. Used only by the rhythm guide.

Adding an optional field does not change `schemaVersion` (still 1): earlier backups import unchanged, and `reading` defaults to empty.

Stanza fragments belong to their linked verse. They are not shown as scraps on the Workbench, in the Notebook or in the vignette binder, and the backup and Markdown export carry them with their verse. When a linked verse is deleted, its stanza fragments are deleted with it, unless another work uses them.

### 4.2 The work

```json
{
  "form": "linked-verse",
  "title": "Persimmons on the wall",
  "fragmentIds": ["stanza-1", "stanza-2"],
  "bindingIds": ["link-1"],
  "content": { "blocks": [], "closingLine": "", "countAs": "en" }
}
```

`countAs` (`en` or `id`) is the counting language for Latin text. A linked verse holds 1–12 stanzas.

### 4.3 Saving

`saveLinkedVerse` writes, in one transaction, the stanzas (new ones added, changed ones updated, removed ones deleted unless used elsewhere), the work, and its bindings rebuilt from the link notes. An empty stanza is dropped; a verse with no stanza left is not saved.

## 5. Seasons & Tiles

### 5.1 `verse-tiles.json`

```json
{ "id": "first-frost", "kind": "season", "climate": "temperate", "phases": ["late-autumn", "early-winter"],
  "text": { "en": "first frost", "ja": "初霜", "id": "embun beku pertama" } }
{ "id": "petrichor", "kind": "sense", "sense": "smell",
  "text": { "en": "the smell of rain on dust", "ja": "土埃に雨の匂い", "id": "bau hujan di tanah kering" } }
```

* Season tiles name a climate family, `temperate` (both hemispheres share the phases) or `tropical`, and the phases they belong to.
* Sense tiles carry one of the five senses and apply everywhere.
* Every tile has text in all three languages.

### 5.2 The current phase

For the temperate climates the default filter is the phase of the current month: March is early spring, April spring, May late spring, and so on, ending with February as late winter, in the northern hemisphere; the southern hemisphere is six months on. This is only a starting filter, which the visitor can change.

## 6. Cards: `verse-cards.json`

```json
{ "id": "persimmon-wall", "deck": "neighbours", "season": { "climate": "temperate", "phases": ["autumn", "late-autumn"] },
  "text": { "en": "…\n…\n…", "ja": "塀の上\nご自由にとて\n柿いくつ", "id": "…\n…\n…" },
  "reading": { "ja": "へいのうえ\nごじゆうにとて\nかきいくつ" } }
```

* Each card is an original three-line opening verse in all three languages, written for its own language's rhythm rather than translated word for word. `season` is optional.
* `reading.ja` is the kana reading of the Japanese, line by line. It is saved with the opening verse when the visitor answers in Japanese, so the guide can count it.
* Decks group the cards by theme: `neighbours`, `weather` and `small-things`. The view shows them by deck.
* The tests check that every Japanese (by its reading) and Indonesian opening verse counts 5-7-5. English counts are approximate, so they are not checked.

## 7. The Rhythm Guide: `rhythm.js`

All counting is in one module with no dependencies.

| Language | Rule | Shown as |
|---|---|---|
| **Japanese** (any line with kana or kanji) | One mora per kana. Small ゃゅょ, ぁぃぅぇぉ, ゎ and their katakana forms join the mora before them; っ, ー and ん each count as one. Punctuation and spaces count nothing. Kanji, Latin letters and digits cannot be counted, so the count becomes incomplete (*7+*). With a reading, the reading is counted instead. | exact, or incomplete |
| **Indonesian** | One syllable per vowel nucleus. *ai*, *au*, *oi* and *ei* are one nucleus at the end of a word (*pantai*, *pulau*) and before a consonant followed by a vowel (*sau-da-ra*, *pan-tai-nya*); elsewhere they are two (*ma-in*, *la-ut*, *ka-um*). *ng*, *ny*, *kh* and *sy* are single consonants. Digits make the count incomplete. | exact (as near as spelling allows) |
| **English** | Vowel groups, with corrections: a silent final *e* (but not *-le*), silent *-es* and *-ed* (but not *-ted* and *-ded*), at least one per word. Digits make the count incomplete. | always "about" |

`countLine(line, { countAs, reading })` returns `{ count, complete, approximate, lang }`; `patternFor(index)` returns `[5, 7, 5]` or `[7, 7]`.

The guide's wording stays gentle: *"5 · 7 · 6 (a long verse is often 5-7-5)"*. Counts are shown as information only.

## 8. Markdown Export

Linked verses follow vignettes: the title, each stanza as lines ending in two spaces (a Markdown line break), and a link note as an italic line between stanzas.

## 9. Tests (Phase 2 exit criteria)

| Test | Checks |
|---|---|
| `rhythm.test.js` | Japanese morae (small kana, っ, ー, ん, katakana loanwords, kanji incomplete, readings), Indonesian diphthong rules, English corrections, digits, line patterns. |
| `verse.test.js` | Saving, editing and reordering a linked verse; link notes kept by pair; removed stanzas deleted; deleting a verse removes its stanzas; card answers saved as a bound pair; Phase 1 scraps load into the source panel as lines; stanzas stay out of the Workbench, Notebook and binder lists. |
| `exporter.test.js` | Linked verses round-trip through backup and appear in Markdown. |
| `data.test.js` | Both new data files pass the validator, and every phase in them exists. |
| `fonts.test.js` | The font subset covers tiles, cards and every hiragana and katakana, so a verse written in kana, and its reading, stay in one face. |

## 10. Refinements to the Design

* **Opening verses live in `verse-cards.json`,** separate from the tiles: they are whole stanzas with decks, not words to pull.
* **Tiles for both temperate hemispheres share one `temperate` family,** since the phases are the same and only the months differ.
* **Indonesian diphthongs depend on position** (§7): *ai* in *main* or *au* in *laut* are two syllables, so "one nucleus" alone would miscount common words.
* **Stanzas belong to their verse** (§4.1) and are kept out of the scrap lists, so the notebook does not fill with single lines.
