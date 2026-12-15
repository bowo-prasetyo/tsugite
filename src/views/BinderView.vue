<script setup>
import SeamQuestions from '../components/SeamQuestions.vue'
// The vignette binder (PHASE1.md §2.2): choose, arrange, name.
import { computed, reactive, ref } from 'vue'
import { RouterLink, useRoute, useRouter } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useLoad } from '../composables/useLoad.js'
import { MAX_VIGNETTE_SCRAPS, getBindings, getWork, listScraps, listWorks, notesByPair, saveVignette } from '../services/storage.js'

const props = defineProps({ id: { type: String, default: null } })
const { t, formatDate } = useI18n()
const route = useRoute()
const router = useRouter()

const chosen = ref([])
const notes = reactive({})
const title = ref('')
const closingLine = ref('')
const status = ref('')

const { data, error } = useLoad(async () => {
  const [fragments, works] = await Promise.all([listScraps(), listWorks()])
  const found = props.id ? await getWork(props.id) : null
  const work = found?.form === 'vignette' ? found : null
  if (work) {
    chosen.value = [...work.fragmentIds]
    Object.assign(notes, notesByPair(await getBindings(work.id)))
    title.value = work.title
    closingLine.value = work.content.closingLine
  } else if (typeof route.query.with === 'string' && fragments.some((f) => f.id === route.query.with)) {
    chosen.value = [route.query.with]
  }
  return { fragments, works, missing: Boolean(props.id && !work) }
})

const byId = computed(() => new Map((data.value?.fragments ?? []).map((f) => [f.id, f])))
// Unbound scraps first, then the rest; set-aside scraps only if already chosen.
const choices = computed(() => {
  if (!data.value) return []
  const bound = new Set(data.value.works.filter((w) => w.id !== props.id).flatMap((w) => w.fragmentIds))
  const visible = data.value.fragments.filter((f) => !f.archived || chosen.value.includes(f.id))
  return [...visible.filter((f) => !bound.has(f.id)), ...visible.filter((f) => bound.has(f.id))]
})
const full = computed(() => chosen.value.length >= MAX_VIGNETTE_SCRAPS)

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
const pair = (i) => `${chosen.value[i]}>${chosen.value[i + 1]}`
const excerpt = (text, n = 90) => (text.length > n ? `${text.slice(0, n).trimEnd()}…` : text)

async function save() {
  status.value = ''
  if (chosen.value.length === 0) return (status.value = 'needsScrap')
  if (!title.value.trim()) return (status.value = 'needsTitle')
  try {
    const work = await saveVignette({
      id: props.id,
      title: title.value,
      fragmentIds: chosen.value,
      seamNotes: { ...notes },
      closingLine: closingLine.value,
    })
    router.push(`/notebook/${work.id}`)
  } catch {
    status.value = 'error'
  }
}
</script>

<template>
  <div class="page stack">
    <h1>{{ id ? t('binder.titleEdit') : t('binder.titleNew') }}</h1>
    <p v-if="error" class="error">{{ t('common.storageError') }}</p>
    <p v-else-if="data?.missing">{{ t('vignette.notFound') }} <RouterLink to="/notebook">{{ t('nav.notebook') }}</RouterLink></p>
    <p v-else-if="data && data.fragments.length === 0">
      {{ t('binder.noScraps') }} <RouterLink to="/">{{ t('nav.workbench') }}</RouterLink>
    </p>
    <form v-else-if="data" class="stack" @submit.prevent="save">
      <fieldset>
        <legend><h2>{{ t('binder.stepChoose') }}</h2></legend>
        <p class="small muted">{{ t('binder.chooseHint') }}</p>
        <p class="small" role="status">
          {{ t('binder.chosenCount', { count: chosen.length }) }}<template v-if="full"> · {{ t('binder.limit') }}</template>
        </p>
        <ul class="list choices">
          <li v-for="f in choices" :key="f.id">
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

      <section aria-labelledby="arrange">
        <h2 id="arrange">{{ t('binder.stepArrange') }}</h2>
        <p v-if="chosen.length === 0" class="muted">{{ t('binder.arrangeEmpty') }}</p>
        <ol v-else class="list arranged">
          <li v-for="(fid, i) in chosen" :key="fid">
            <div class="panel">
              <p class="prose">{{ excerpt(byId.get(fid)?.text ?? '', 400) }}</p>
              <p class="row small">
                <button type="button" :disabled="i === 0" @click="move(i, -1)">{{ t('binder.moveUp') }}</button>
                <button type="button" :disabled="i === chosen.length - 1" @click="move(i, 1)">{{ t('binder.moveDown') }}</button>
                <button type="button" class="quiet" @click="toggle(fid, false)">{{ t('binder.remove') }}</button>
              </p>
            </div>
            <label v-if="i < chosen.length - 1" class="field seam-field">
              <span>{{ t('binder.seam') }}</span>
              <input v-model="notes[pair(i)]" type="text" maxlength="500" />
              <span class="small muted">{{ t('binder.seamHint') }}</span>
            </label>
            <SeamQuestions v-if="i < chosen.length - 1" :from="byId.get(fid)?.text ?? ''" :to="byId.get(chosen[i + 1])?.text ?? ''" />
          </li>
        </ol>
      </section>

      <section aria-labelledby="finish" class="stack">
        <h2 id="finish">{{ t('binder.stepFinish') }}</h2>
        <label class="field">
          <span>{{ t('binder.titleLabel') }}</span>
          <input v-model="title" type="text" maxlength="200" required />
        </label>
        <label class="field">
          <span>{{ t('binder.closingLine') }}</span>
          <input v-model="closingLine" type="text" maxlength="500" />
          <span class="small muted">{{ t('binder.closingHint') }}</span>
        </label>
      </section>

      <p class="row">
        <button type="submit" class="primary">{{ t('binder.save') }}</button>
        <RouterLink :to="id ? `/notebook/${id}` : '/notebook'">{{ t('common.cancel') }}</RouterLink>
        <span role="status" class="small error">
          <template v-if="status === 'needsScrap'">{{ t('binder.needsScrap') }}</template>
          <template v-else-if="status === 'needsTitle'">{{ t('binder.needsTitle') }}</template>
          <template v-else-if="status === 'error'">{{ t('common.storageError') }}</template>
        </span>
      </p>
    </form>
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
.choice-text { display: block; }
.arranged .panel p { margin: 0; }
.arranged .panel p + p { margin-top: 0.75rem; }
.seam-field {
  margin: 1rem 0 1rem 1.5rem;
  padding-left: 1rem;
  border-left: 1px solid var(--kin);
}
</style>
