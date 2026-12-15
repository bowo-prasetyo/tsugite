# The Ishizue Bridge

How Tsugite brings stones from [Ishizue](https://github.com/bowo-prasetyo/ishizue) (礎) in as fragments. Ishizue is a pocket anchor for loud moments; its *Personal Stones* are short, steady sentences a visitor writes in calm moments. Some of them are worth weaving into a vignette or a fable here.

This page is also the **contract** between the two apps. Ishizue keeps the same contract from its side in [docs/TSUGITE_CONTRACT.md](https://github.com/bowo-prasetyo/ishizue/blob/main/docs/TSUGITE_CONTRACT.md). Both repositories hold the same example file, `tests/fixtures/ishizue-for-tsugite.json`: Ishizue's `tests/tsugite-contract.test.js` checks that its exporter writes exactly that file, and Tsugite's `tests/ishizue-bridge.test.js` checks that this bridge (`src/services/ishizueBridge.js`) reads it. When one side changes, change the other, and the fixture in both.

## 1. Principles

* **A file, never a database read.** Unlike the Engawa bridge, Tsugite never opens Ishizue's `ishizue` database, even in the same browser. The visitor saves a file in Ishizue and brings it in here.
* **The visitor chooses in Ishizue.** Ishizue's "For Tsugite" section lists the stones with tick boxes; only the ticked ones go into the file. Tsugite brings in everything the file holds, each stone once.
* **Nothing private travels.** The file holds a stone's words, its language and the day it was written. Whether it was pinned on Ishizue's Anchor does not.
* **Version-tolerant.** Unknown fields are ignored; an entry Tsugite cannot use is skipped and counted, not a reason to refuse the whole file.

## 2. The way in

*Settings → Your data → Import a backup*, then the file Ishizue saved (named `ishizue-for-tsugite-YYYY-MM-DD.json`). The import button already tells Tsugite backups and Engawa exports apart; a file with `"app": "ishizue"` goes to this bridge. The result is reported as "Stones from Ishizue: 2 new, 0 already here, 0 skipped." Settings also has a short panel explaining where the file comes from.

## 3. The contract: the file

```json
{
  "app": "ishizue",
  "kind": "tsugite-fragments",
  "schemaVersion": 1,
  "exportedAt": 1797206400000,
  "fragments": [
    {
      "kind": "line",
      "text": "The train is crowded and fast, but my breath does not have to rush with it.",
      "locale": "en",
      "createdAt": 1797120000000,
      "source": { "type": "ishizue", "stoneId": "6f1c2a7e-3b4d-4e8f-9a01-2b3c4d5e6f70" }
    }
  ]
}
```

| Field | Tsugite relies on |
|---|---|
| `app` | `"ishizue"` |
| `kind` | `"tsugite-fragments"`. Any other Ishizue file is refused; an Ishizue **backup** (`"stones": [...]`) gets its own message, pointing to "For Tsugite" in Ishizue. |
| `schemaVersion` | `1`. A higher version is refused with a message asking the visitor to reload Tsugite. |
| `fragments[].kind` | `"line"`: one line of text. Other kinds are skipped. |
| `fragments[].text` | non-empty after trimming. Ishizue's limit is 280 characters, well under Tsugite's 6000. |
| `fragments[].locale` | `en`, `ja` or `id` today; any string of at most 10 characters is kept, anything else becomes `null`. |
| `fragments[].createdAt` | milliseconds since the epoch, not negative. |
| `fragments[].source` | `{ "type": "ishizue", "stoneId": "…" }`, with `stoneId` at most 92 characters (so the fragment id stays within 100). Ishizue's ids are 36-character UUIDs. |

## 4. Bringing a stone in

| Field | Value |
|---|---|
| `id` | `ishizue-<stoneId>`, so bringing the same stone in twice does nothing |
| `kind` | `ishizue` |
| `text` | the stone's words (no `parts`) |
| `createdAt` | the stone's `createdAt`, so it keeps the day it was written |
| `updatedAt` | the time it was brought in |
| `source` | `{ "type": "ishizue", "stoneId": "<stone id>" }` |
| `locale` | the stone's language |

**Why `ishizue` and not `line`.** Ishizue calls each entry a `line` because that is what a stone is: one sentence. In Tsugite, though, `line` means a stanza of a linked verse: it belongs to its verse, is not listed as a scrap, and is deleted with the verse. A stone stored that way would be imported and then never seen. So, like Engawa's reflections (`kind: "engawa"`), stones get their own kind, which Tsugite treats as a scrap.

**After it arrives.** It is listed in the notebook with a *From Ishizue* tag, edited with a single text field, and can be bound into vignettes and fables like any scrap. The copy is independent: editing it here does not change Ishizue, and bringing the same file in again does not overwrite the edit.

## 5. Changing the contract

1. Change Ishizue's exporter, `docs/TSUGITE_CONTRACT.md` and `tests/fixtures/ishizue-for-tsugite.json` there.
2. Copy the fixture here and change `src/services/ishizueBridge.js` and this page to match.
3. A breaking change raises `schemaVersion`. Tsugite should learn to read the new version before Ishizue starts writing it, so ship this side first.
