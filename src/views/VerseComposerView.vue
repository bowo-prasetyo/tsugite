<script setup>
import SeamQuestions from '../components/SeamQuestions.vue'
// The verse composer (PHASE2.md §3.1): stanzas, links, and a panel to pull from.
import { computed, nextTick, reactive, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useLoad } from '../composables/useLoad.js'
import { useClimate } from '../composables/useClimate.js'
import { MAX_VERSE_STANZAS, getBindings, getFragment, getWork, listScraps, notesByPair, saveLinkedVerse } from '../services/storage.js'
import { climateFamily, currentPhase, phaseKey, phasesOf } from '../services/seasons.js'
import { countStanza, hasJapanese } from '../services/rhythm.js'
import { appendLine, defaultCountAs, loadTiles, localText, pullableLines, tilesFor } from '../services/verse.js'
import RhythmGuide from '../components/RhythmGuide.vue'

const props = defineProps({ id: { type: String, default: null } })
const { t, locale, formatDate } = useI18n()
const { climate } = useClimate()
const router = useRouter()

let counter = 0
const blank = () => ({ key: `new-${++counter}`, id: null, text: '', reading: '', source: null })

const stanzas = ref([blank()])
const notes = reactive({})
const title = ref('')
const countAs = ref(defaultCountAs(locale.value))
const focused = ref(0)
const status = ref('')
const tab = ref('scraps')
const phase = ref(currentPhase(climate.value) ?? '')
const textareas = ref([])

const { data, error } = useLoad(async () => {
  const [scraps, tiles] = await Promise.all([listScraps(), loadTiles()])
  let missing = false
  if (props.id) {
    const work = await getWork(props.id)
    if (work?.form !== 'linked-verse') missing = true
    else {
      const fragments = (await Promise.all(work.fragmentIds.map(getFragment))).filter(Boolean)
      stanzas.value = fragments.map((f) => ({ key: f.id, id: f.id, text: f.text, reading: f.reading ?? '', source: f.source }))
      if (stanzas.value.length === 0) stanzas.value = [blank()]
      Object.assign(notes, notesByPair(await getBindings(work.id)))
      title.value = work.title
      countAs.value = work.content.countAs ?? 'en'
      focused.value = stanzas.value.length - 1
    }
  }
  return { scraps: scraps.filter((f) => !f.archived), tiles, missing }
})

const full = computed(() => stanzas.value.length >= MAX_VERSE_STANZAS)
const pair = (i) => `${stanzas.value[i].key}>${stanzas.value[i + 1].key}`
const target = computed(() => Math.min(focused.value, stanzas.value.length - 1))

/** A reading field opens when a stanza has kanji, or already has a reading. */
function showsReading(s) {
  if (s.reading) return true
  return hasJapanese(s.text) && countStanza(s.text).some((c) => c.lang === 'ja' && !c.complete)
}

async function addStanza() {
  if (full.value) return
  stanzas.value.push(blank())
  focused.value = stanzas.value.length - 1
  await nextTick()
  textareas.value[focused.value]?.focus()
}
function move(i, delta) {
  const next = [...stanzas.value]
  const [item] = next.splice(i, 1)
  next.splice(i + delta, 0, item)
  stanzas.value = next
  focused.value = i + delta
}
function remove(i) {
  if (stanzas.value.length === 1) stanzas.value = [blank()]
  else stanzas.value = stanzas.value.filter((_, j) => j !== i)
  focused.value = Math.min(focused.value, stanzas.value.length - 1)
}

function pull(text, source) {
  const s = stanzas.value[target.value]
  if (!s.text.trim() && !s.id) s.source = source
  s.text = appendLine(s.text, text)
}

// Pull panel
const scrapLines = computed(() =>
  (data.value?.scraps ?? []).map((f) => ({ fragment: f, lines: pullableLines(f.text) })).filter((g) => g.lines.length),
)
const family = computed(() => climateFamily(climate.value))
const phases = computed(() => phasesOf(climate.value))
const tiles = computed(() => tilesFor(data.value?.tiles ?? [], climate.value, phase.value || null))
const seasonGroups = computed(() =>
  (phase.value ? [phase.value] : phases.value)
    .map((p) => ({ phase: p, tiles: tiles.value.season.filter((tile) => tile.phases.includes(p)) }))
    .filter((g) => g.tiles.length),
)

async function save() {
  status.value = ''
  if (!stanzas.value.some((s) => s.text.trim())) return (status.value = 'needsStanza')
  try {
    const work = await saveLinkedVerse({
      id: props.id,
      title: title.value,
      stanzas: stanzas.value.map((s) => ({ key: s.key, id: s.id, text: s.text, reading: s.reading, source: s.source ?? undefined })),
      notes: { ...notes },
      countAs: countAs.value,
      locale: locale.value,
    })
    router.push(`/verse/${work.id}`)
  } catch {
    status.value = 'error'
  }
}
</script>

<template>
  <div class="page composer">
    <h1>{{ id ? t('verse.composeEdit') : t('verse.composeNew') }}</h1>
    <p v-if="error" class="error">{{ t('common.storageError') }}</p>
    <p v-else-if="data?.missing">{{ t('verse.notFound') }} <RouterLink to="/verse">{{ t('nav.verse') }}</RouterLink></p>
    <div v-else-if="data" class="layout">
      <form class="stack" @submit.prevent="save">
        <p class="small muted">{{ t('verse.countNote') }}</p>
        <ol class="list stanzas">
          <li v-for="(s, i) in stanzas" :key="s.key">
            <div class="panel stanza" :class="{ target: i === target }">
              <label class="field">
                <span>{{ t('verse.stanza', { n: i + 1 }) }}</span>
                <textarea
                  :ref="(el) => (textareas[i] = el)"
                  v-model="s.text"
                  :rows="i % 2 === 0 ? 3 : 2"
                  maxlength="1000"
                  class="verse-text"
                  @focus="focused = i"
                ></textarea>
              </label>
              <RhythmGuide :text="s.text" :reading="s.reading" :index="i" :count-as="countAs" />
              <label v-if="showsReading(s)" class="field reading">
                <span>{{ t('verse.reading') }}</span>
                <textarea v-model="s.reading" :rows="i % 2 === 0 ? 3 : 2" maxlength="1000" lang="ja" @focus="focused = i"></textarea>
                <span class="small muted">{{ t('verse.readingHint') }}</span>
              </label>
              <p class="row small controls">
                <button type="button" :disabled="i === 0" @click="move(i, -1)">{{ t('verse.moveUp') }}</button>
                <button type="button" :disabled="i === stanzas.length - 1" @click="move(i, 1)">{{ t('verse.moveDown') }}</button>
                <button type="button" class="quiet" @click="remove(i)">{{ t('verse.remove') }}</button>
              </p>
            </div>
            <label v-if="i < stanzas.length - 1" class="field link-field">
              <span>{{ t('verse.link') }}</span>
              <input v-model="notes[pair(i)]" type="text" maxlength="500" />
              <span class="small muted">{{ t('verse.linkHint') }}</span>
            </label>
            <SeamQuestions v-if="i < stanzas.length - 1" :from="s.text" :to="stanzas[i + 1].text" />
          </li>
        </ol>
        <p class="row">
          <button type="button" :disabled="full" @click="addStanza">{{ t('verse.addStanza') }}</button>
          <span v-if="full" class="small muted">{{ t('verse.limit') }}</span>
        </p>

        <label class="field">
          <span>{{ t('verse.titleLabel') }}</span>
          <input v-model="title" type="text" maxlength="200" />
          <span class="small muted">{{ t('verse.titleHint') }}</span>
        </label>
        <label class="field">
          <span>{{ t('verse.countAs') }}</span>
          <select v-model="countAs">
            <option value="en">{{ t('verse.countAsEn') }}</option>
            <option value="id">{{ t('verse.countAsId') }}</option>
          </select>
        </label>

        <p class="row">
          <button type="submit" class="primary">{{ t('verse.save') }}</button>
          <RouterLink :to="id ? `/verse/${id}` : '/verse'">{{ t('common.cancel') }}</RouterLink>
          <span role="status" class="small error">
            <template v-if="status === 'needsStanza'">{{ t('verse.needsStanza') }}</template>
            <template v-else-if="status === 'error'">{{ t('common.storageError') }}</template>
          </span>
        </p>
      </form>

      <aside class="pull panel" :aria-label="t('verse.pullFrom')">
        <h2>{{ t('verse.pullFrom') }}</h2>
        <p class="small muted">{{ t('verse.pullHint', { verse: t('verse.stanza', { n: target + 1 }) }) }}</p>
        <div class="row tabs" role="group">
          <button type="button" :class="{ primary: tab === 'scraps' }" :aria-pressed="tab === 'scraps'" @click="tab = 'scraps'">{{ t('verse.tabScraps') }}</button>
          <button type="button" :class="{ primary: tab === 'tiles' }" :aria-pressed="tab === 'tiles'" @click="tab = 'tiles'">{{ t('verse.tabTiles') }}</button>
        </div>

        <div v-if="tab === 'scraps'" class="pull-body">
          <p v-if="scrapLines.length === 0" class="small muted">{{ t('verse.noScraps') }}</p>
          <section v-for="g in scrapLines" :key="g.fragment.id" class="group">
            <h3 class="small muted">{{ formatDate(g.fragment.createdAt, { dateStyle: 'medium' }) }}</h3>
            <ul class="list pieces">
              <li v-for="line in g.lines" :key="line">
                <button type="button" class="piece" :aria-label="t('verse.addLabel', { text: line })" @click="pull(line, { type: 'scrap', fragmentId: g.fragment.id })">
                  <span class="plus" aria-hidden="true">＋</span><span>{{ line }}</span>
                </button>
              </li>
            </ul>
          </section>
        </div>

        <div v-else class="pull-body">
          <p v-if="data.tiles.length === 0" class="small muted">{{ t('verse.noTiles') }}</p>
          <template v-else>
            <template v-if="family">
              <label class="field">
                <span>{{ t('verse.phase') }}</span>
                <select v-model="phase">
                  <option value="">{{ t('verse.allPhases') }}</option>
                  <option v-for="p in phases" :key="p" :value="p">{{ t(phaseKey(climate, p)) }}</option>
                </select>
              </label>
              <section v-for="g in seasonGroups" :key="g.phase" class="group">
                <h3 class="small muted">{{ t(phaseKey(climate, g.phase)) }}</h3>
                <ul class="tiles">
                  <li v-for="tile in g.tiles" :key="tile.id">
                    <button type="button" class="tile" @click="pull(localText(tile, locale), { type: 'tile', tileId: tile.id })">{{ localText(tile, locale) }}</button>
                  </li>
                </ul>
              </section>
            </template>
            <p v-else class="small muted">{{ t('verse.noClimate') }} <RouterLink to="/settings">{{ t('verse.toSettings') }}</RouterLink></p>
            <section class="group">
              <h3 class="small muted">{{ t('verse.senseTiles') }}</h3>
              <ul class="tiles">
                <li v-for="tile in tiles.sense" :key="tile.id">
                  <button type="button" class="tile" :title="t(`senses.${tile.sense}`)" @click="pull(localText(tile, locale), { type: 'tile', tileId: tile.id })">{{ localText(tile, locale) }}</button>
                </li>
              </ul>
            </section>
          </template>
        </div>
      </aside>
    </div>
  </div>
</template>

<style scoped>
.composer { max-width: 64rem; }
.layout {
  display: grid;
  gap: 2rem;
  margin-top: 1.5rem;
}
@media (min-width: 56rem) {
  .layout { grid-template-columns: minmax(0, 1fr) 20rem; align-items: start; }
  .pull { position: sticky; top: 1rem; max-height: calc(100vh - 2rem); overflow-y: auto; }
}
.stanza { transition: border-color 600ms var(--ease); }
.stanza.target { border-color: var(--accent); }
.verse-text,
.reading textarea {
  min-height: 0;
  font-family: var(--font-serif);
  font-size: 1.1rem;
  line-height: 1.8;
}
.reading { margin-top: 0.75rem; }
.controls { margin: 0.75rem 0 0; }
.link-field {
  margin: 1rem 0 1rem 1.5rem;
  padding-left: 1rem;
  border-left: 1px solid var(--kin);
}
.pull h2 { margin-top: 0; font-size: 1.15rem; }
.tabs { margin: 0.75rem 0 1rem; }
.group h3 { margin: 1rem 0 0.4rem; font-weight: normal; }
.pieces > li + li { margin-top: 0.25rem; }
.piece {
  display: flex;
  gap: 0.5rem;
  width: 100%;
  text-align: left;
  border-radius: 6px;
  border-color: transparent;
  background: transparent;
  padding: 0.3rem 0.5rem;
  overflow-wrap: anywhere;
}
.piece:hover { border-color: var(--accent); }
.plus { color: var(--kin); }
.tiles {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 0.4rem;
}
.tile {
  border-radius: 6px;
  padding: 0.25em 0.8em;
  font-size: 0.95rem;
  border-color: var(--kin);
}
</style>
