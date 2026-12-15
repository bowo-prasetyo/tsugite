<script setup>
// Questions at a seam (PHASE3B.md). Shown only when the visitor has turned the
// feature on and this browser has a built-in model for the page's language.
// The questions are never saved: the visitor writes the note.
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useI18n } from '../i18n/index.js'
import { useSeamQuestions } from '../composables/useSeamQuestions.js'
import { askSeamQuestions, availability, builtInModel } from '../services/seamQuestions.js'

const props = defineProps({
  from: { type: String, default: '' },
  to: { type: String, default: '' },
})

const { t, locale } = useI18n()
const { enabled, modelReady } = useSeamQuestions()
const state = ref('hidden') // hidden | ready | needs-download | asking | done | empty | error
const progress = ref(null)
const questions = ref([])
let controller = null

async function check() {
  if (!enabled.value || !builtInModel()) {
    state.value = 'hidden'
    return
  }
  const a = await availability(locale.value)
  if (a === 'unavailable') state.value = 'hidden'
  else if (state.value === 'hidden') state.value = a === 'available' || modelReady.value ? 'ready' : 'needs-download'
}
onMounted(check)
watch([enabled, locale], check)
watch(modelReady, (ready) => {
  if (ready && state.value === 'needs-download') state.value = 'ready'
})

// New fragments make old questions stale.
watch(
  () => [props.from, props.to],
  () => {
    if (state.value === 'done' || state.value === 'empty' || state.value === 'error') {
      questions.value = []
      state.value = 'ready'
    }
  },
)

async function ask() {
  if (!props.from.trim() || !props.to.trim()) return
  controller?.abort()
  controller = new AbortController()
  const wasDownload = state.value === 'needs-download'
  state.value = 'asking'
  progress.value = wasDownload ? 0 : null
  try {
    questions.value = await askSeamQuestions({
      from: props.from,
      to: props.to,
      lang: locale.value,
      signal: controller.signal,
      onProgress: (p) => {
        if (wasDownload) progress.value = p
      },
    })
    modelReady.value = true
    state.value = questions.value.length ? 'done' : 'empty'
  } catch (e) {
    if (e?.name === 'AbortError') return
    state.value = 'error'
  } finally {
    progress.value = null
  }
}

function stop() {
  controller?.abort()
  state.value = questions.value.length ? 'done' : 'ready'
}

function dismiss() {
  questions.value = []
  state.value = 'ready'
}

onBeforeUnmount(() => controller?.abort())
</script>

<template>
  <div v-if="state !== 'hidden'" class="seam-questions small">
    <p v-if="state === 'needs-download'" class="muted">{{ t('assist.needsDownload') }}</p>
    <p class="row">
      <button
        v-if="state !== 'asking'"
        type="button"
        class="quiet"
        :disabled="!from.trim() || !to.trim()"
        @click="ask"
      >
        {{ state === 'done' ? t('assist.again') : state === 'needs-download' ? t('assist.downloadAndAsk') : t('assist.ask') }}
      </button>
      <button v-else type="button" class="quiet" @click="stop">{{ t('assist.stop') }}</button>
      <button v-if="state === 'done'" type="button" class="quiet" @click="dismiss">{{ t('assist.dismiss') }}</button>
    </p>
    <p v-if="state === 'asking'" role="status" class="muted">
      <template v-if="progress !== null">
        {{ t('assist.downloading', { percent: Math.round(progress * 100) }) }}
        <progress :value="progress" max="1"></progress>
      </template>
      <template v-else>{{ t('assist.thinking') }}</template>
    </p>
    <div v-if="state === 'done'" role="status" class="asked">
      <p class="muted label">{{ t('assist.label') }}</p>
      <ul>
        <li v-for="(q, i) in questions" :key="i">{{ q }}</li>
      </ul>
    </div>
    <p v-if="state === 'empty'" role="status" class="muted">{{ t('assist.empty') }}</p>
    <p v-if="state === 'error'" role="status" class="muted">{{ t('assist.error') }}</p>
  </div>
</template>

<style scoped>
/* In line with the seam note it serves (the binder's and composer's seam fields). */
.seam-questions { margin: -0.4rem 0 1rem 2.5rem; }
.asked { border-left: 2px solid var(--line); padding-left: 0.75rem; margin-top: 0.4rem; }
.asked ul { margin: 0.25rem 0 0; padding-left: 1.1rem; }
.asked li { margin: 0.2rem 0; font-family: var(--font-serif); }
.label { margin: 0; }
progress { vertical-align: middle; margin-left: 0.5rem; }
</style>
