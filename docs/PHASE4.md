# Phase 4: The *Kintsugi* Collage — Implementation Notes

This document turns §4.4 of the [design document](DESIGN.md) into screens, modules and rules. It builds on Phases [1](PHASE1.md), [2](PHASE2.md) and [3](PHASE3.md): every vignette, linked verse and fable already records its **bindings**, the seams between its fragments. Phase 4 finally draws them. Refinements to the design are listed at the end.

## 1. Scope

* **The collage shelf** (`/#/collage`): every work, ready to be laid out.
* **The collage studio** (`/#/collage/:id`): a work's pieces laid out on paper, with the seams between them drawn as joinery. The visitor chooses the paper, the arrangement and each seam's joint, and may play a quiet soundscape while looking.
* **`collage.js`:** a pure layout engine. It turns a work into geometry, and two small renderers turn the geometry into SVG (on screen and in the keepsake) or onto a canvas (for the PNG).
* **`audio.js`:** procedural sound textures with the Web Audio API, adapted from Engawa's `audio.js`. No audio files are downloaded.
* **Keepsake export:** a high-DPI PNG, and a self-contained HTML file that opens offline anywhere.

## 2. What a Collage Is

*Kintsugi* mends a broken bowl with gold, so the repair becomes the most beautiful part. *Soko tatal*, the pillar of the Demak mosque that tradition says Sunan Kalijaga built from wood chips bound together, makes the same point in timber. Tsugite has been keeping the seams all along: the note between two scraps of a vignette, the link between two verses, the turn chosen between two scraps of a fable.

A **collage** is a way of presenting a work, not a new work. Its pieces are the work's fragments, in order: a vignette's scraps, a verse's stanzas, or the scraps woven into a fable. Between each pair of neighbouring pieces runs a seam, drawn from the binding that joins them. Its note is written along it.

The collage's settings are saved with the work (`content.collage`), and each seam's joint is saved on its binding (`joint`), exactly where DESIGN §3.2 put it.

## 3. Screens & Routes

| Route | View | Purpose |
|---|---|---|
| `/#/collage` | `CollageView` | Every vignette, linked verse and fable, newest first. Those already laid out say so. |
| `/#/collage/:id` | `CollageStudioView` | Lay the work out; choose paper, arrangement, joints and sound; export. |

"Collage" joins the main navigation after Fables. Each reader (vignette, verse, fable) offers *Lay it out as a collage*.

### 3.1 The studio

* **The composition** fills the page, with the controls beneath it on narrow screens and beside it on wide ones.
* **Paper:**
  * *washi*: warm paper with faint fibres;
  * *hinoki*: pale cypress with a fine grain;
  * *sumi*: an ink-dark ground with light text.
* **Arrangement:**
  * *column*: the pieces stacked, edge to edge;
  * *stagger*: alternating left and right, like stepping stones;
  * *scatter*: the pieces gently turned and shifted, as if laid down by hand.

  *Scatter* is deterministic: the same work always falls the same way.
* **Seams:** one control for each seam, naming the two pieces it joins, with four joints:

| Joint | Drawn as |
|---|---|
| `plain` | a thin, quiet line |
| `gold` | *kintsugi*: an irregular gold mend that catches the light |
| `indigo` | *sashiko*: a row of indigo stitches |
| `notch` | *tsugite*: a straight joint with a dovetail notch at its centre |

* **Seam notes** can be shown along their seams or hidden.
* **Sound:** a preset and a volume. Nothing plays until the visitor presses *Play*, and sound stops when they leave the page. Presets mix four synthesized textures:

| Preset | Textures |
|---|---|
| `quiet` (default) | none |
| `rain-on-paper` | soft rain, an occasional brush stroke |
| `morning-sweep` | brush strokes (a broom on stone), a rare wooden clack |
| `night-train` | a distant train's hum and the clack of its wheels, light rain |
| `workshop` | wooden clacks and brush strokes, like a carpenter at work |

* **Keep:** saves the paper, arrangement, joints, note visibility and sound preset.
* **Export:** *Download PNG* and *Download keepsake (HTML)*.

### 3.2 Motion and access

* On screen, the seams draw themselves in, slowly, once. Under `prefers-reduced-motion` they are simply there, fully drawn: the drawn state is the resting state, and the animation only leads up to it.
* The composition is one SVG image with a title and description, and *The words in this collage* lists every piece and seam note as plain text. A screen reader gets the whole collage in reading order.

## 4. `collage.js`: Layout

`layoutCollage(work, { pieces, notes, title, date, settings, measure })` returns geometry, with no DOM:

```js
{
  width, height, paper,
  title: { lines, x, y, size },
  pieces: [{ id, x, y, w, h, rotate, lines: [{ text, x, y }] }],
  seams:  [{ joint, points: [[x, y], …], note: { lines, x, y } | null }],
  closing: { lines, x, y } | null,
  footer: { text, x, y },
  texture: [{ points, width, alpha }],
}
```

* **The width is fixed** at 720 units, so a collage looks the same on every screen. The height follows the content.
* **Wrapping** uses an injected `measure(text, size)`. In the browser this is a canvas's `measureText` with Shippori Mincho loaded; tests use a fake. Latin text breaks between words. Japanese breaks between characters, but never before closing punctuation such as 、。」 (*kinsoku*). A stanza keeps its own line breaks.
* **Seams run across the gap** between two pieces, over the width they share, like the crack between two mended shards. The note sits just below the seam.
* **Texture** strokes (fibres, grain, specks) and the *scatter* turns come from a small seeded generator keyed by the work's id. Both renderers draw the same strokes, so the screen, the PNG and the keepsake match.

`toSvg(geometry, { label })` builds the SVG string, escaping every piece of text. `paint(ctx, geometry, scale)` draws the same geometry on a 2D canvas.

## 5. `audio.js`: Sound

Adapted from Engawa's `src/services/audio.js`: the same crossfaded loops, the same fade-in and fade-out, and the same rule that sound starts only from a click.

| Texture | Synthesis |
|---|---|
| `rain` | pink noise with sparse droplets (Engawa's rain) |
| `brush` | band-passed noise swells, each a soft stroke a second or two long |
| `train` | low detuned hum with a slow swell, and paired wheel clacks (*ta-tan*) |
| `clack` | sparse wooden knocks: a short click and a resonant, quickly fading tone |

Each texture is rendered once into a looping buffer from a seeded generator. The synthesis functions are pure and tested; the `CollageSound` class wires them into an `AudioContext`. The volume is remembered (`tsugite:collageVolume`). Sound is never part of an export.

## 6. Data

```json
"content": {
  "blocks": [], "closingLine": "",
  "collage": { "paper": "washi", "layout": "column", "showNotes": true, "sound": "quiet" }
}
```

* `content.collage` is optional, and every field falls back to its default. Earlier backups import unchanged, so `schemaVersion` stays 1.
* **Joints live on bindings** (`plain`, `gold`, `indigo` or `notch`). Rebinding a vignette, editing a verse or deleting a scrap rebuilds bindings: joints are now carried over by pair, like seam notes, so a seam keeps its gold. Likewise the collage settings survive an edit of the work.
* `saveCollage(workId, { collage, joints })` writes the settings and the joints in one transaction.

## 7. Keepsake Export

* **PNG:** the geometry painted at twice its size (1440 pixels wide) once Shippori Mincho has loaded. The font is self-hosted and precached, so the PNG renders the same offline.
* **HTML keepsake:** one file with no scripts and no outside requests. It holds:
  * the SVG;
  * the font, embedded as a data URL;
  * the words as plain text;
  * the date;
  * a line saying where it was made.

  If the work has generated text (`aiAssisted`, Phase 3b), both exports say so.
* Exports use the visitor's title for the file name, falling back to the date.

## 8. Tests (Phase 4 exit criteria)

| Test | Checks |
|---|---|
| `collage.test.js` | Wrapping (Latin words, Japanese characters, *kinsoku*, stanza lines); pieces never overlap; one seam per binding, between the right pieces, spanning their shared width; joints shape their seams; deterministic *scatter* and texture; SVG escapes visitor text; reduced-motion CSS leaves seams drawn; the keepsake has no scripts or outside URLs and embeds its font; the painter draws text through the canvas API. |
| `audio.test.js` | Each texture is finite, normalized, deterministic for a seed, and loops without a click; presets name only known textures; `CollageSound` plays only from `play()`, fades out on `stop()`, and does nothing where Web Audio is missing. |
| `collage-store.test.js` | Settings and joints are saved together; joints and settings survive rebinding, verse edits and scrap deletion; defaults for missing settings; backup round trip. |
| `fonts.test.js` | The font subset covers the new strings. |

## 9. Refinements to the Design

* **A collage is a view of a work, not a fifth kind of work.** The design's `form: "collage"` stays reserved. Saving the layout on the work itself means deleting the work deletes its collage, and an edit to a vignette shows up in its collage at once.
* **Arrangements, not free dragging.** Three deterministic arrangements are easy to use with a keyboard and a screen reader, look the same in every export, and keep the work about the seams rather than about pixel placement.
* **Joints are carried over by pair**, like seam notes, so editing a work never quietly undoes its gold.
* **The keepsake is static.** It carries no sound and no script, so it opens safely anywhere and keeps for years.

## 10. Collage on Phones

The collage was laid out 720 units wide and scaled down to fit. On a phone, where it has about 340 CSS pixels, that drew 17-unit text at about 8 px: legible only after opening "The words in this collage".

* **Two formats, one collage.** `layoutCollage` takes `format: 'wide' | 'narrow'`. Every size lives in `FORMATS`: `wide` keeps the original 720-unit layout exactly, and `narrow` is 360 units wide with tighter margins and slightly smaller type (16-unit text, 21-unit title). The narrow format is drawn close to its real size on a phone, so its text shows at about 15 px. Both formats keep the same pieces, order, seams, joints and notes; stagger and scatter use more of the narrower width, and scatter tilts less.
* **The studio chooses by the room it has.** A `ResizeObserver` watches the collage area. Below `NARROW_BELOW` (600 CSS pixels) it shows the narrow format, and the narrow image is capped at about 26rem, so it is never blown up on a mid-sized screen. Nothing about the format is saved: the same work shows wide on a laptop and narrow on a phone.
* **The PNG takes the shape on screen**: 720 by however tall on a phone (the narrow format at 2×), 1440 wide on a larger screen. A phone-shaped image is what people send from a phone.
* **The keepsake fits wherever it is opened.** It carries both formats as two SVGs, each with its own accessible name, and a CSS media query shows the narrow one on screens narrower than 600 px. There is still no script. The font is now embedded once, in the page's style, rather than again inside the SVG, so despite the second image the file is about half its old size (about 180 KiB instead of 340 KiB for a three-scrap vignette).
* **Kinsoku, done properly.** Narrow lines exposed a flaw in wrapping: any character that may not start a line was allowed to hang past the margin. Now only `、。，．` (and Latin `,` `.`) hang; small kana, `ー` and closing brackets take the character before them down to the next line (*oidashi*). Latin words are never split.
* **Tests:** every arrangement in both formats stays on the paper, in order and within its margins; the narrow format keeps phone text at 15 px or more where the wide one falls under 9; both renderers use the format's sizes; the two-format keepsake has unique ids, embeds its font once and has no script; and the new kinsoku rule.
