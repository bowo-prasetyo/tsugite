<script setup>
// The verse shelf (PHASE2.md §3).
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useLoad } from '../composables/useLoad.js'
import { listWorks } from '../services/storage.js'

const { t, formatDate } = useI18n()
const { data, error } = useLoad(listWorks)
const verses = computed(() => data.value?.filter((w) => w.form === 'linked-verse') ?? [])
</script>

<template>
  <div class="page stack">
    <header>
      <h1>{{ t('verse.title') }}</h1>
      <p class="muted">{{ t('verse.intro') }}</p>
    </header>
    <p class="row">
      <RouterLink to="/verse/new" class="button primary">{{ t('verse.write') }}</RouterLink>
      <RouterLink to="/verse/cards" class="button">{{ t('verse.answer') }}</RouterLink>
    </p>
    <p v-if="error" class="error">{{ t('common.storageError') }}</p>
    <section v-else-if="data" aria-labelledby="shelf">
      <h2 id="shelf">{{ t('verse.shelf') }}</h2>
      <p v-if="verses.length === 0" class="muted">{{ t('verse.empty') }}</p>
      <ul v-else class="list">
        <li v-for="w in verses" :key="w.id">
          <RouterLink :to="`/verse/${w.id}`" class="panel work-item">
            <span class="work-title">{{ w.title }}</span>
            <span class="small muted">{{ formatDate(w.createdAt, { dateStyle: 'medium' }) }} · {{ t('verse.stanzaCount', { count: w.fragmentIds.length }) }}</span>
          </RouterLink>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.work-item {
  display: flex;
  flex-direction: column;
  color: var(--text);
  text-decoration: none;
  padding: 0.9rem 1.2rem;
}
.work-item:hover { border-color: var(--accent); }
.work-title { font-size: 1.1rem; }
</style>
