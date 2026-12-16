<script setup>
// One scrap in a list: its date, its tags and its opening words.
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { phaseKey } from '../services/seasons.js'

defineProps({ fragment: { type: Object, required: true }, setAside: { type: Boolean, default: false } })
const { t, formatDate } = useI18n()
const excerpt = (text) => (text.length > 220 ? `${text.slice(0, 220).trimEnd()}…` : text)
</script>

<template>
  <RouterLink :to="`/scrap/${fragment.id}`" class="panel fragment-item">
    <span class="row small muted">
      <span>{{ formatDate(fragment.createdAt, { dateStyle: 'medium' }) }}</span>
      <span v-if="fragment.season" class="tag">{{ t(phaseKey(fragment.season.climate, fragment.season.phase)) }}</span>
      <span v-if="fragment.sensoryTag" class="tag">{{ t(`senses.${fragment.sensoryTag}`) }}</span>
      <span v-if="fragment.kind === 'engawa'" class="tag">{{ t('notebook.fromEngawaTag') }}</span>
      <span v-if="fragment.kind === 'ishizue'" class="tag">{{ t('notebook.fromIshizueTag') }}</span>
      <span v-if="fragment.kind === 'tsumugi'" class="tag">{{ t('notebook.fromTsumugiTag') }}</span>
      <span v-if="setAside" class="tag">{{ t('notebook.setAsideTag') }}</span>
    </span>
    <span class="prose text">{{ excerpt(fragment.text) }}</span>
  </RouterLink>
</template>

<style scoped>
.fragment-item {
  display: block;
  color: var(--text);
  text-decoration: none;
  padding: 0.9rem 1.2rem;
  transition: border-color 600ms var(--ease);
}
.fragment-item:hover { border-color: var(--accent); }
.text { display: block; margin-top: 0.35rem; }
</style>
