<script setup>
// The fable shelf (PHASE3.md §3).
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useLoad } from '../composables/useLoad.js'
import { listWorks } from '../services/storage.js'

const { t, formatDate } = useI18n()
const { data, error } = useLoad(listWorks)
const fables = computed(() => data.value?.filter((w) => w.form === 'fable') ?? [])
</script>

<template>
  <div class="page stack">
    <header>
      <h1>{{ t('loom.title') }}</h1>
      <p class="muted">{{ t('loom.intro') }}</p>
    </header>
    <p><RouterLink to="/loom/new" class="button primary">{{ t('loom.weave') }}</RouterLink></p>
    <p v-if="error" class="error">{{ t('common.storageError') }}</p>
    <section v-else-if="data" aria-labelledby="shelf">
      <h2 id="shelf">{{ t('loom.shelf') }}</h2>
      <p v-if="fables.length === 0" class="muted">{{ t('loom.empty') }}</p>
      <ul v-else class="list">
        <li v-for="w in fables" :key="w.id">
          <RouterLink :to="`/loom/${w.id}`" class="panel work-item">
            <span class="work-title">{{ w.title }}</span>
            <span class="small muted">{{ formatDate(w.createdAt, { dateStyle: 'medium' }) }} · {{ t('notebook.scrapCount', { count: w.fragmentIds.length }) }}</span>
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
