<script setup>
// Weaving a fable (PHASE3.md §3.1): scraps, a companion, then the tale.
import { computed, nextTick, ref, watch } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useLoad } from '../composables/useLoad.js'
import { listScraps, listWorks, saveFable } from '../services/storage.js'
import { loadFables } from '../services/data.js'
import { MAX_SCRAPS, MIN_SCRAPS, fablesOf, localized, pickFable, walk, weave } from '../services/loom.js'

const { t, locale, formatDate } = useI18n()
const route = useRoute()
const router = useRouter()

const chosen = ref([])
const companion = ref(null)
const stage = ref('setup') // setup | tale
const turn = ref(0)
const choices = ref([])
const title = ref('')
const closingLine = ref('')
const status = ref('')
const beatEls = ref([])

const { data, error } = useLoad(async () => {
  const [scraps, works, loom] = await Promise.all([listScraps(), listWorks(), loadFables()])
  const ids = new Set(scraps.map((f) => f.id))
  const wanted = typeof route.query.with === 'string' ? route.query.with.split(',') : []
  chosen.value = wanted.filter((id) => ids.has(id)).slice(0, MAX_SCRAPS)
  return { scraps, works, loom }
})

const byId = computed(() => new Map((data.value?.scraps ?? []).map((f) => [f.id, f])))
// Unbound scraps first, then the rest; set-aside scraps only if already chosen.
const choicesList = computed(() => {
  if (!data.value) return []
  const bound = new Set(data.value.works.flatMap((w) => w.fragmentIds))
  const visible = data.value.scraps.filter((f) => !f.archived || chosen.value.includes(f.id))
  return [...visible.filter((f) => !bound.has(f.id)), ...visible.filter((f) => bound.has(f.id))]
})
const full = computed(() => chosen.value.length >= MAX_SCRAPS)
const companions = computed(() => (data.value?.loom.companions ?? []).filter((c) => fablesOf(data.value.loom, c.id).length))

function toggle(id, on) {
  if (on && !chosen.value.includes(id) && !full.value) chosen.value.push(id)
  if (!on) chosen.value = chosen.value.filter((c) => c !== id)
}
function move(index, delta) {
  const next = [...chosen.value]
  const [item] = next.splice(index, 1)
  next.splice(index + delta, 0, item)
  chosen.value = next
}
const excerpt = (text, n = 90) => (text.length > n ? `${text.slice(0, n).trimEnd()}…` : text)

// The tale
const companionFables = computed(() => (companion.value ? fablesOf(data.value.loom, companion.value) : []))
const fable = computed(() => pickFable(companionFables.value, chosen.value, turn.value))
const walked = computed(() => (fable.value ? walk(fable.value, choices.value, chosen.value.length) : null))
// Beats appear one at a time.
const revealed = ref(1)
const shown = computed(() => walked.value?.steps.slice(0, revealed.value) ?? [])
const atEnd = computed(() => Boolean(walked.value) && revealed.value >= walked.value.steps.length)

function begin() {
  status.value = ''
  if (chosen.value.length < MIN_SCRAPS) return (status.value = 'needsTwo')
  if (!companion.value) return (status.value = 'needsCompanion')
  choices.value = []
  revealed.value = 1
  stage.value = 'tale'
  title.value = localized(fable.value.title, locale.value)
  focusLast()
}
function next() {
  revealed.value++
  focusLast()
}
function choose(index) {
  choices.value = [...choices.value, index]
  next()
}
function startOver() {
  choices.value = []
  revealed.value = 1
  focusLast()
}
function anotherTale() {
  turn.value++
  choices.value = []
  revealed.value = 1
  title.value = localized(fable.value.title, locale.value)
  focusLast()
}
async function focusLast() {
  await nextTick()
  beatEls.value[shown.value.length - 1]?.focus()
}
watch([chosen, companion], () => (status.value = ''), { deep: true })
watch(locale, () => {
  if (fable.value) title.value = localized(fable.value.title, locale.value)
})

async function save() {
  status.value = ''
  if (!title.value.trim()) return (status.value = 'needsTitle')
  const { blocks, order, notes } = weave(fable.value, walked.value.steps, chosen.value, locale.value)
  try {
    const work = await saveFable({
      title: title.value,
      fragmentIds: order,
      blocks,
      seamNotes: notes,
      closingLine: closingLine.value,
      companionVoice: companion.value,
      fableId: fable.value.id,
    })
    router.push(`/loom/${work.id}`)
  } catch {
    status.value = 'error'
  }
}
</script>

<template>
  <div class="page stack">
    <h1>{{ t('loom.newTitle') }}</h1>
    <p v-if="error" class="error">{{ t('common.storageError') }}</p>
    <p v-else-if="data && data.loom.fables.length === 0" class="error">{{ t('loom.noFables') }}</p>
    <p v-else-if="data && data.scraps.length < 2">
      {{ t('loom.noScraps') }} <RouterLink to="/">{{ t('nav.workbench') }}</RouterLink>
    </p>

    <form v-else-if="data && stage === 'setup'" class="stack" @submit.prevent="begin">
      <fieldset>
        <legend><h2>{{ t('loom.stepChoose') }}</h2></legend>
        <p class="small muted">{{ t('loom.chooseHint') }}</p>
        <p class="small" role="status">
          {{ t('loom.chosenCount', { count: chosen.length }) }}<template v-if="full"> · {{ t('loom.limit') }}</template>
        </p>
        <ol v-if="chosen.length" class="list arranged">
          <li v-for="(fid, i) in chosen" :key="fid" class="panel">
            <p class="prose">{{ excerpt(byId.get(fid)?.text ?? '', 160) }}</p>
            <p class="row small">
              <button type="button" :disabled="i === 0" @click="move(i, -1)">{{ t('loom.moveUp') }}</button>
              <button type="button" :disabled="i === chosen.length - 1" @click="move(i, 1)">{{ t('loom.moveDown') }}</button>
              <button type="button" class="quiet" @click="toggle(fid, false)">{{ t('loom.remove') }}</button>
            </p>
          </li>
        </ol>
        <ul class="list choices">
          <li v-for="f in choicesList" :key="f.id">
            <label class="choice panel" :class="{ on: chosen.includes(f.id) }">
              <input
                type="checkbox"
                :checked="chosen.includes(f.id)"
                :disabled="full && !chosen.includes(f.id)"
                @change="toggle(f.id, $event.target.checked)"
              />
              <span>
                <span class="small muted">{{ formatDate(f.createdAt, { dateStyle: 'medium' }) }}</span>
                <span class="prose choice-text">{{ excerpt(f.text) }}</span>
              </span>
            </label>
          </li>
        </ul>
      </fieldset>

      <fieldset>
        <legend><h2>{{ t('loom.stepCompanion') }}</h2></legend>
        <ul class="list companions">
          <li v-for="c in companions" :key="c.id">
            <label class="choice panel" :class="{ on: companion === c.id }">
              <input v-model="companion" type="radio" name="companion" :value="c.id" />
              <span>
                <span class="companion-name">{{ localized(c.name, locale) }}</span>
                <span class="small muted companion-line">{{ localized(c.description, locale) }}</span>
              </span>
            </label>
          </li>
        </ul>
      </fieldset>

      <p class="row">
        <button type="submit" class="primary">{{ t('loom.begin') }}</button>
        <RouterLink to="/loom">{{ t('common.cancel') }}</RouterLink>
        <span role="status" class="small error">
          <template v-if="status === 'needsTwo'">{{ t('loom.needsTwo') }}</template>
          <template v-else-if="status === 'needsCompanion'">{{ t('loom.needsCompanion') }}</template>
        </span>
      </p>
    </form>

    <section v-else-if="data && walked" aria-labelledby="tale-title" class="tale">
      <h2 id="tale-title" class="tale-title">{{ localized(fable.title, locale) }}</h2>
      <div v-for="(step, i) in shown" :key="`${fable.id}-${i}-${step.id}`" class="beat">
        <p :ref="(el) => (beatEls[i] = el)" tabindex="-1" class="beat-text">{{ localized(step.node.text, locale) }}</p>
        <blockquote v-if="step.node.weave" class="woven prose">{{ byId.get(chosen[step.node.weave - 1])?.text }}</blockquote>
        <p v-if="step.choice !== undefined" class="chose small">
          <span class="visually-hidden">{{ t('loom.youChose') }}</span>
          {{ localized(step.node.choices[step.choice].label, locale) }}
        </p>
      </div>

      <p v-if="!atEnd" class="turn">
        <button type="button" class="primary" @click="next">{{ t('loom.continue') }}</button>
      </p>

      <div v-else-if="walked.pending" class="turn">
        <p class="small muted">{{ t('loom.howAnswer') }}</p>
        <p class="row">
          <button v-for="(c, j) in walked.pending.node.choices" :key="j" type="button" @click="choose(j)">
            {{ localized(c.label, locale) }}
          </button>
        </p>
      </div>

      <form v-else-if="walked.done" class="stack finish" @submit.prevent="save">
        <h2>{{ t('loom.finish') }}</h2>
        <label class="field">
          <span>{{ t('loom.titleLabel') }}</span>
          <input v-model="title" type="text" maxlength="200" required />
        </label>
        <label class="field">
          <span>{{ t('loom.closingLine') }}</span>
          <input v-model="closingLine" type="text" maxlength="500" />
          <span class="small muted">{{ t('loom.closingHint') }}</span>
        </label>
        <p class="row">
          <button type="submit" class="primary">{{ t('loom.save') }}</button>
          <span role="status" class="small error">
            <template v-if="status === 'needsTitle'">{{ t('loom.needsTitle') }}</template>
            <template v-else-if="status === 'error'">{{ t('common.storageError') }}</template>
          </span>
        </p>
      </form>

      <p class="row small tale-controls">
        <button type="button" class="quiet" :disabled="revealed === 1" @click="startOver">{{ t('loom.startOver') }}</button>
        <button v-if="companionFables.length > 1" type="button" class="quiet" @click="anotherTale">{{ t('loom.anotherTale') }}</button>
        <button type="button" class="quiet" @click="stage = 'setup'">{{ t('loom.changeScraps') }}</button>
      </p>
    </section>
  </div>
</template>

<style scoped>
legend { padding: 0; }
legend h2 { margin-bottom: 0.25rem; }
.choice {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 0.75rem 1rem;
  cursor: pointer;
}
.choice.on { border-color: var(--accent); }
.choice input { margin-top: 0.45rem; }
.choice-text,
.companion-line { display: block; }
.companion-name { display: block; font-family: var(--font-serif); font-size: 1.1rem; }
.arranged { margin-bottom: 1.25rem; }
.arranged .panel p { margin: 0; }
.arranged .panel p + p { margin-top: 0.75rem; }
.tale-title { font-family: var(--font-serif); }
.beat { animation: arrive var(--slow) var(--ease); }
.beat-text {
  font-family: var(--font-serif);
  font-size: 1.1rem;
  line-height: 2;
  outline: none;
}
.woven {
  margin: 0.5rem 0 1.25rem;
  padding: 0.25rem 0 0.25rem 1.25rem;
  border-left: 2px solid var(--kin);
  line-height: 1.9;
}
.chose {
  color: var(--text-muted);
  font-style: italic;
  margin: 0 0 1.5rem;
}
.chose::before { content: '→ '; color: var(--kin); }
.turn { margin-top: 1.5rem; }
.finish { margin-top: 2rem; }
.tale-controls { margin-top: 2.5rem; }
@keyframes arrive {
  from { opacity: 0; }
  to { opacity: 1; }
}
</style>
