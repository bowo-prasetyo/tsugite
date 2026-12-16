# The Tsumugi Bridge

How Tsugite brings thread entries from [Tsumugi](https://github.com/bowo-prasetyo/tsumugi) (紡ぎ) in as fragments. Tsumugi pairs a quiet question with a small kindness, and keeps a private *thread* of how the two met: each entry has up to three texts, an **inward note**, an **outward step** and a **reflection**. Some of them are worth weaving into a vignette, a verse or a fable here.

This page is also the **contract** between the two apps. Tsumugi keeps the same contract from its side in `docs/TSUGITE_CONTRACT.md` (design §4.3 of [Tsumugi's DESIGN.md](https://github.com/bowo-prasetyo/tsumugi/blob/main/docs/DESIGN.md)). Both repositories hold the same example file, `tests/fixtures/tsumugi-for-tsugite.json`: Tsumugi's `tests/tsugite-contract.test.js` checks that its exporter writes exactly that file, and Tsugite's `tests/tsumugi-bridge.test.js` checks that this bridge (`src/services/tsumugiBridge.js`) reads it. When one side changes, change the other, and the fixture in both.

It follows the [Ishizue bridge](ISHIZUE_BRIDGE.md) as closely as it can; the differences are listed in §6.

## 1. Principles

* **A file, never a database read.** Tsugite never opens Tsumugi's `tsumugi` database, even in the same browser. The visitor saves a file in Tsumugi and brings it in here.
* **The visitor chooses in Tsumugi.** Tsumugi's *For Tsugite* section, in *Your thread*, lists entries with tick boxes, and for each ticked entry the visitor chooses which one of its texts travels. Tsugite brings in everything the file holds, each entry once.
* **Nothing private travels.** Thread entries often mention other people. The file holds only the one text the visitor chose, its language, the day it was written and which strand it was. The entry's other texts, its linked card, when it was edited, the Compass and the visitor's own cards do not travel.
* **Version-tolerant.** Unknown fields are ignored; an entry Tsugite cannot use is skipped and counted, not a reason to refuse the whole file.
* **Tsugite ships first.** This side was built and released before Tsumugi starts writing the file, so the file never arrives at a Tsugite that cannot read it.

## 2. The way in

*Settings → Your data → Import a backup*, then the file Tsumugi saved (named `tsumugi-for-tsugite-YYYY-MM-DD.json`). The import button already tells Tsugite backups, Engawa exports and Ishizue files apart; a file with `"app": "tsumugi"` goes to this bridge. The result is reported as "Entries from Tsumugi: 3 new, 0 already here, 0 skipped." Settings also has a short panel explaining where the file comes from, with a link to Tsumugi in the visitor's language.

## 3. The contract: the file

```json
{
  "app": "tsumugi",
  "kind": "tsugite-fragments",
  "schemaVersion": 1,
  "exportedAt": 1797206400000,
  "fragments": [
    {
      "kind": "line",
      "text": "Slowing down inside made it much easier to be genuinely present for someone else.",
      "locale": "en",
      "createdAt": 1797142020000,
      "source": { "type": "tsumugi", "threadId": "0b7e4c2a-1d3f-4a5b-8c6d-7e8f9a0b1c2d", "strand": "reflection" }
    }
  ]
}
```

| Field | Tsumugi promises | Tsugite relies on |
|---|---|---|
| `app` | `"tsumugi"` | `"tsumugi"` |
| `kind` | `"tsugite-fragments"`; a backup has no `kind` and carries `threads` | `"tsugite-fragments"`. Any other Tsumugi file is refused; a Tsumugi **backup** (`"threads": [...]`) gets its own message, pointing to *For Tsugite* in Tsumugi. |
| `schemaVersion` | `1`, separate from the backup's schema version | `1`. A higher version is refused with a message asking the visitor to reload Tsugite. |
| `exportedAt` | milliseconds since the epoch | not used |
| `fragments` | only the ticked entries, newest first | each is read on its own; order does not matter |
| `fragments[].kind` | `"line"`: one piece of text | `"line"`. Other kinds are skipped. |
| `fragments[].text` | the chosen text, trimmed, 1 to 280 characters | non-empty after trimming. Well under Tsugite's 6000. |
| `fragments[].locale` | `en`, `ja` or `id` | any string of at most 10 characters is kept, anything else becomes `null` |
| `fragments[].createdAt` | the day the entry was written, in milliseconds | a number, not negative |
| `fragments[].source.type` | `"tsumugi"` | `"tsumugi"`; anything else is skipped |
| `fragments[].source.threadId` | a 36-character UUID, never longer than 92 characters | a non-empty string of at most 92 characters, so the fragment id stays within 100 |
| `fragments[].source.strand` | `"inward"` (the inward note), `"outward"` (the outward step) or `"reflection"` | kept when it is one of the three; otherwise the words still come in, without a strand |

## 4. Bringing an entry in

| Field | Value |
|---|---|
| `id` | `tsumugi-<threadId>`, so bringing the same entry in twice does nothing |
| `kind` | `tsumugi` |
| `text` | the chosen words (no `parts`) |
| `createdAt` | the entry's `createdAt`, so it keeps the day it was written |
| `updatedAt` | the time it was brought in |
| `source` | `{ "type": "tsumugi", "threadId": "<thread id>", "strand": "inward" \| "outward" \| "reflection" }` |
| `locale` | the entry's language |

**Why `tsumugi` and not `line`.** Tsumugi calls each fragment a `line`, as Ishizue does: one piece of text. In Tsugite, though, `line` means a stanza of a linked verse: it belongs to its verse, is not listed as a scrap, and is deleted with the verse. An entry stored that way would be imported and then never seen. So, like Engawa's reflections and Ishizue's stones, Tsumugi's entries get their own kind, which Tsugite treats as a scrap (`SCRAP_KINDS`).

**After it arrives.** It is listed in the notebook with a *From Tsumugi* tag. Its page says which strand it was ("Brought in from Tsumugi: a reflection."), so the inward or outward sense of the words is not lost. It is edited with a single text field, and can be bound into vignettes, verses' companions, fables and collages like any scrap. The copy is independent: editing it here does not change Tsumugi, and bringing the same file in again does not overwrite the edit. A Tsugite backup keeps `threadId` and `strand`.

## 5. Changing the contract

1. Change Tsumugi's exporter, `docs/TSUGITE_CONTRACT.md` and `tests/fixtures/tsumugi-for-tsugite.json` there.
2. Copy the fixture here and change `src/services/tsumugiBridge.js` and this page to match.
3. A breaking change raises `schemaVersion`. Tsugite should learn to read the new version before Tsumugi starts writing it, so ship this side first.

This first version was written from Tsugite's side: Tsugite ships first, so the example file starts here. Tsumugi copies it byte for byte when it builds its exporter (its Phase 3).

## 6. How it differs from the Ishizue bridge

| | Ishizue | Tsumugi |
|---|---|---|
| What a fragment is | a whole stone | one chosen text of a thread entry |
| `source` | `{ type, stoneId }` | `{ type, threadId, strand }` |
| Scrap kind and tag | `ishizue`, *From Ishizue* | `tsumugi`, *From Tsumugi* |
| On the scrap page | "A stone brought in from Ishizue." | names the strand: an inward note, an outward step or a reflection |
| An unusable extra field | n/a | an unknown `strand` is dropped; the words still come in |
