# Phase 3: The *Punakawan* Fable Loom — Implementation Notes

This document turns §4.3 of the [design document](DESIGN.md) into screens, modules and rules. It builds on [Phase 1](PHASE1.md) and [Phase 2](PHASE2.md): the same `Fragment → Binding → Work` model, the same stores and the same backup format. This is the deterministic Tier 1 loom. The optional AI Weaver (Phase 3b) is not part of it, and nothing here loads or prepares any AI code. Refinements to the design are listed at the end.

## 1. Scope

* **The loom shelf** (`/#/loom`): every woven fable, and the way to weave a new one.
* **The weaving:** choose two or three scraps, choose a companion, and step through a short branching tale that weaves the scraps in, one beat at a time.
* **The fable reader:** the finished tale, with the visitor's scraps quoted where they were woven and the turns the visitor chose.
* **`loom.js`:** a small, pure engine that walks a fable graph. The same choices always give the same tale.
* **Data:** `public/data/fables.json`, holding the companions and their fables in English, Japanese and Indonesian, checked by a validator that walks every path.
* **Markdown export** includes fables.

## 2. What a Fable Is

The *Punakawan* are the clown-servants of the Javanese wayang stage: Semar, Gareng, Petruk and Bagong. Tradition links them to Sunan Kalijaga, who is said to have used wayang to meet ordinary people where they were. They are humble and funny, and wiser than the knights they serve. They do not lecture. They notice, tease and reframe.

The loom's three companions follow that spirit under universal names, so no one needs to know wayang to enjoy them:

| Companion | Spirit |
|---|---|
| **The Quiet Elder** | Says little, sweeps the yard, listens to everything. |
| **The Curious Traveler** | Passing through, and amazed by things the visitor stopped seeing long ago. |
| **The Dry-Witted Neighbor** | Leans on the fence with cold tea and a dry joke, and means every word. |

The About page and the README explain the wayang inspiration, described as tradition rather than as historical record (DESIGN §1.2).

A **fable** is a short tale told in the second person: the visitor meets a companion and tells them, one by one, the moments they noticed. These are the scraps. The companion answers. Twice, the visitor chooses how to respond, and each choice turns the tale a little. The tale ends gently, without a moral spelled out.

## 3. Screens & Routes

| Route | View | Purpose |
|---|---|---|
| `/#/loom` | `LoomView` | The shelf: fables, newest first; *Weave a fable*. |
| `/#/loom/new` | `LoomWeaveView` | Choose scraps, choose a companion, weave. `?with=id[,id]` preselects scraps. |
| `/#/loom/:id` | `FableView` | Read a fable; weave the same scraps again; delete it. |

"Fables" joins the main navigation between Verse and Settings. The Notebook lists fables alongside vignettes and linked verses. A scrap's page offers *Weave it into a fable* next to *Bind it into a vignette*.

### 3.1 Weaving

1. **Choose two or three scraps** (and reflections brought in from Engawa), in the order they will be told. Unbound scraps come first. Up and down buttons change the order.
2. **Choose a companion:** three cards, each with a name and one line about them.
3. **The tale unfolds.** Each beat appears under the last. A beat that weaves a scrap shows the companion's lead-in, then the scrap itself, quoted. At a turn, the visitor picks one of two responses. Otherwise *Continue* goes on. *Start over* goes back to the first beat with the same scraps and companion. *Another tale*, offered when a companion has more than one fable, switches to the next one.
4. **Keep it.** At the end the visitor may change the title (by default the fable's own title) and add a closing line of their own, then keep it.

Each new beat receives focus, so a screen reader reads the tale as it grows. Beats fade in gently, and appear without movement under reduced motion.

## 4. Data: `fables.json`

```json
{
  "companions": [
    { "id": "quiet-elder", "name": { "en": "The Quiet Elder", "ja": "…", "id": "…" }, "description": { "en": "…", "ja": "…", "id": "…" } }
  ],
  "fables": [
    {
      "id": "banyan-well",
      "companion": "quiet-elder",
      "title": { "en": "The Well Under the Banyan", "ja": "…", "id": "…" },
      "start": "intro",
      "nodes": {
        "intro":  { "text": { "en": "…" }, "next": "first" },
        "first":  { "text": { "en": "…" }, "weave": 1, "choices": [ { "label": { "en": "…" }, "to": "a1" }, { "label": { "en": "…" }, "to": "b1" } ] },
        "thirdA": { "text": { "en": "…" }, "weave": 3, "next": "endA" },
        "endA":   { "text": { "en": "…" }, "end": true }
      }
    }
  ]
}
```

* **A node** is one beat. It has text in all three languages and exactly one way on: `next` (one node), `choices` (two or three, each with a short label), or `end: true`.
* **`weave: n`** makes the beat weave the visitor's n-th scrap. Its text is a lead-in, and the scrap follows it, quoted.
* **Two or three scraps.** A beat that weaves the third scrap is skipped when the visitor chose only two, so its text must be a lead-in only, and the beat must continue with `next`, never `choices`. The tale is written to read well either way.
* **Text is written for each language,** not translated word for word, and refers to the companions without gendered pronouns.

### 4.1 Validation

`npm run validate:data` checks, beyond the shape:

* every `next` and `to` names a node; every node can be reached from `start`; the graph has no cycles;
* **every path** from `start` to an end weaves scraps 1, 2 and 3 exactly once each, in that order, so no chosen scrap is ever left out;
* every companion has at least one fable, and every fable names a known companion;
* text stays short: a beat at most 600 characters, a choice label at most 80.

## 5. `loom.js`: the Engine

Pure functions, no state of their own. The weaving view keeps only the list of choices made (`[0, 1]`), and the tale is recomputed from it.

| Function | Does |
|---|---|
| `walk(fable, choices, scrapCount)` | Follows the graph from `start`, applying the choices in order and skipping third-scrap beats when there are two scraps. Returns `{ steps, pending, done }`: each step is `{ id, node, choice? }`; `pending` is the node waiting for a choice. |
| `fablesOf(data, companionId)` | A companion's fables, in file order. |
| `pickFable(fables, fragmentIds, turn = 0)` | Picks one deterministically from the scraps' ids, so the same scraps and companion give the same tale; `turn` steps through the others for *Another tale*. |
| `weave(fable, steps, fragmentIds, locale)` | The blocks, woven order and link notes to save (§6). |

## 6. Saving

The work:

```json
{
  "form": "fable",
  "title": "The Well Under the Banyan",
  "fragmentIds": ["scrap-1", "scrap-2", "scrap-3"],
  "bindingIds": ["b-1", "b-2"],
  "content": {
    "blocks": [
      { "type": "beat", "beatId": "intro", "text": "At the edge of a village…" },
      { "type": "beat", "beatId": "first", "text": "The elder sets down the broom…" },
      { "type": "weave", "beatId": "first", "fragmentId": "scrap-1", "text": "" },
      { "type": "choice", "beatId": "first", "text": "Sit in silence for a while" }
    ],
    "closingLine": "",
    "companionVoice": "quiet-elder",
    "fableId": "banyan-well"
  }
}
```

* **Beat text is copied** in the interface language, so a saved fable stays readable when `fables.json` changes. **Scraps are not copied:** a `weave` block names its fragment, and the reader shows the scrap's current text, as a vignette does (Phase 1 §3.2).
* **Which scrap fed which beat** is the `weave` block's `beatId`.
* **Bindings** chain the scraps in the order they were woven. Each binding's note is the turn the visitor chose between those two scraps, for example *"Sit in silence for a while"*. Phase 4 will draw these seams.
* A fable holds two or three scraps when it is saved. Deleting one of its scraps later leaves the tale in place, with a quiet note where that scrap was (as in a vignette). Deleting a fable never deletes its scraps.
* `saveFable` writes the work and its bindings in one transaction. Fables are not edited afterwards. *Weave again* starts a new weaving with the same scraps.

## 7. Markdown Export

Fables follow linked verses: the title and date, then each beat as a paragraph, each woven scrap as a quotation, each chosen turn as an italic line, and the visitor's closing line.

## 8. Tests (Phase 3 exit criteria)

| Test | Checks |
|---|---|
| `loom.test.js` | Walking with two and three scraps; skipped third-scrap beats; pending choices; out-of-range choices refused; deterministic picks and *Another tale*; woven blocks, order and link notes; no AI code: the loom modules import nothing beyond the app's own services. |
| `fable.test.js` | Saving a fable with bindings in woven order; two to three scraps; deleting a scrap leaves the tale; deleting a fable keeps its scraps; backup round trip. |
| `data.test.js` | `fables.json` passes the validator, which catches dangling links, unreachable nodes, cycles and paths that miss or repeat a scrap. Every path of every fable is walked in every language. |
| `exporter.test.js` | Fables appear in Markdown. |
| `fonts.test.js` | The font subset covers the fables. |

## 9. Refinements to the Design

* **The visitor tells; the companion answers.** The scraps are never rewritten, and only quoted, so a fable never puts words in the visitor's mouth.
* **Choices are the seams.** The design records "which fragment fed which beat" as bindings. Here that record is the `weave` block's `beatId`, and the binding between two scraps carries the turn the visitor chose between them, which is the most meaningful seam note a deterministic tale can offer.
* **Companions and fables live in one file,** so a contributor can add a companion and its tale together, and the validator can check that they match.
* **Every path is checked**, so no choice can ever drop or repeat a visitor's scrap.
