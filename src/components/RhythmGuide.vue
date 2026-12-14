<script setup>
// The rhythm guide beside a stanza (PHASE2.md §7): information, never a verdict.
import { computed } from 'vue'
import { useI18n } from '../i18n/index.js'
import { countStanza, patternFor } from '../services/rhythm.js'

const props = defineProps({
  text: { type: String, default: '' },
  reading: { type: String, default: '' },
  index: { type: Number, required: true },
  countAs: { type: String, default: 'en' },
})
const { t } = useI18n()
const pattern = computed(() => patternFor(props.index))
const counts = computed(() => countStanza(props.text, { countAs: props.countAs, reading: props.reading }))
const shown = computed(() =>
  counts.value
    .map((c) => {
      const n = `${c.count}${c.complete ? '' : '+'}`
      return c.approximate ? t('verse.about', { count: n }) : n
    })
    .join(' · '),
)
const needsReading = computed(() => counts.value.some((c) => c.lang === 'ja' && !c.complete))
defineExpose({ needsReading })
</script>

<template>
  <p class="guide small muted" aria-live="polite">
    <span>{{ index % 2 === 0 ? t('verse.long') : t('verse.short') }} · {{ t('verse.shape', { shape: pattern.join('-') }) }}</span>
    <span v-if="counts.length"> · {{ t('verse.counts', { counts: shown }) }}</span>
    <span v-if="needsReading" class="note">{{ t('verse.kanjiNote') }}</span>
  </p>
</template>

<style scoped>
.guide { margin: 0.35rem 0 0; }
.note { display: block; margin-top: 0.25rem; }
</style>
