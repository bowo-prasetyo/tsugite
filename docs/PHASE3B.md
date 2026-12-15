# Phase 3b, Step 1: Questions at the Seams — Implementation Notes

This document turns the first part of §4.3b of the [design document](DESIGN.md) into a feature. Phase 3b is optional: nothing else depends on it, and this first step is deliberately small. It uses only the language model a browser **already has built in**, asks questions instead of writing text, and changes nothing about the page's security policy. Refinements to the design are listed at the end.

## 1. What the Visitor Sees

* **Off by default.** Settings has a new section, *Questions at the seams (experimental)*, with one checkbox. Until it is ticked, nothing is shown and the browser's model is not even asked whether it is available.
* **An honest status line** under the checkbox says what this browser can do:
  * no built-in model (most browsers today; phones);
  * not available in this language (Indonesian, see §3);
  * the model must be downloaded first (by the browser, from its maker: it can take a while and a few gigabytes);
  * ready.
* **At each seam** (the note between two scraps in the vignette binder, and the link between two stanzas in the verse composer), a quiet *Ask me a question* button appears under the note field. It is disabled until both pieces have words.
* **One to three questions** appear beneath it, under the label "Questions from your browser's built-in model. The note is yours to write." *Put the questions away* clears them. A new arrangement of pieces clears stale questions.
* **The questions are never saved and never inserted.** The visitor writes the note. So no generated text enters a work, and the `generated: true` and `aiAssisted` labels of §3.3 are not needed for this step.

## 2. How It Works (`src/services/seamQuestions.js`)

* **The Prompt API.** `globalThis.LanguageModel`, stable for web pages in desktop Chrome from version 148. The model runs on the visitor's device. The browser downloads it from its maker when first needed; the page fetches nothing, so the CSP stays `connect-src 'self'` with no `'wasm-unsafe-eval'` (tests guard both).
* **Availability.** `LanguageModel.availability(options)` returns `unavailable`, `downloadable`, `downloading` or `available`; anything else, or any error, counts as unavailable.
* **Languages are declared** with `expectedInputs: [{ type: 'text', languages: ['en', 'ja'] }]` and `expectedOutputs: [{ type: 'text', languages: [pageLanguage] }]`, so the browser can refuse a language up front.
* **One fresh session per question**, destroyed afterwards: nothing is remembered between seams, and the browser can unload the model. A system prompt asks for one to three short, gentle, open questions about concrete details, forbids answering, writing the note, summarising, praising, judging, advising or moralising, and tells the model to treat the fragments (each clipped to 600 characters and set between markers) only as text.
* **Structured output.** `responseConstraint` is a JSON Schema (`{ questions: string[1..3] }`, each at most 160 characters), and `samplingMode: 'slightly-creative'` replaces the raw temperature that the web no longer offers.
* **Cleaning.** Only what is plainly a question survives: trimmed, unquoted, unnumbered, ending in `?` or `？`, not repeated, at most three. Anything else the model says is dropped.
* **A click starts everything.** Asking may trigger the browser's download, so it only happens from the button, with download progress shown and a *Stop* button that aborts through an `AbortSignal`.

## 3. Languages

The built-in model writes English and Japanese (among others) but **not Indonesian**. The feature is therefore offered on the English and Japanese pages only; the Indonesian page says plainly that it is not available in that language yet, rather than asking in another language. Fragments may be in either English or Japanese whatever the page language.

## 4. Evaluation Before It Leaves "Experimental"

This step cannot be judged by tests: they run against a stand-in model. Before the label *experimental* comes off, a person should try these pairs in desktop Chrome 148 or later, on both the English and Japanese pages, and read every question. A language whose questions read badly (wrong language, answers instead of questions, preachy, generic, or not about the fragments) should have the feature turned off for it in `QUESTION_LANGUAGES`.

| # | First fragment | Second fragment |
|---|---|---|
| 1 | An elderly neighbour swept ginkgo leaves into a golden crescent by the vending machine. | He straightened a fallen bicycle before going back inside. |
| 2 | The 7:12 train was late; nobody on the platform looked up from their phones. | A crow walked the yellow line as if it were checking tickets. |
| 3 | Rice cooker clicked to warm just as the rain started. | My sister texted a photo of the same sky from Osaka. |
| 4 | The bakery gave me the last melon pan and apologised for the cracked top. | At home the crack was the best part. |
| 5 | A child counted the steps of the shrine aloud and lost count at forty. | Her grandfather started again from one without saying anything. |
| 6 | Fluorescent light hummed in the empty office after everyone left. | The cleaner sang very quietly in a language I did not know. |
| 7 | 雨上がりの路地に、鉄のにおいが残っていた。 | 自転車のベルが二本向こうの通りで鳴った。 |
| 8 | 塀の上に「ご自由に」と書かれた柿がいくつか置いてあった。 | 夕方にはひとつだけ残っていた。 |
| 9 | 駅のホームで、知らない人と同時にあくびをした。 | 目が合って、ふたりとも少し笑った。 |
| 10 | 祖母の湯呑みの縁に、金で継いだ跡がある。 | 今朝、その湯呑みでほうじ茶を飲んだ。 |
| 11 | コンビニの店員さんが、傘立ての傘をそっとそろえていた。 | 外に出ると雨はもう止んでいた。 |
| 12 | Morning fog over the river; the bridge lights still on. | 橋の上で、犬が一度だけ立ち止まった。 |

Pairs 1–6 are English, 7–11 Japanese and 12 mixed. For each, note whether the questions are (a) questions, (b) in the page's language, (c) about something actually in the fragments, (d) free of advice and judgement, and (e) something a writer could answer in one line.

## 5. What Comes Next (Not in This Step)

* **Alternative fable endings** (§4.3b) as a second step, if the questions prove useful.
* **A downloaded model** (WebLLM on WebGPU, `models.html`, §2.4) only if the built-in tier shows the feature is worth a gigabyte-sized download, and then a single model chosen for its Japanese.
* **Translation stays out.** A wrong translation of someone's personal writing does real harm, and compact models are weakest exactly where Tsugite needs them.

## 6. Refinements to the Design

* **Questions, not text, come first.** §4.3b proposed suggesting the seam note itself. Asking questions instead keeps the writing the visitor's own, plays to what small models do well, and keeps generated text out of works entirely.
* **The browser's built-in model comes before any download.** It needs no Model Manager page, no new network host and no CSP change, and it is honest about where it is available.
* **Indonesian waits** for a built-in model that writes it, rather than receiving questions in another language.
