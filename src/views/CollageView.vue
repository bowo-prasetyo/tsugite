<script setup>
// The collage shelf (PHASE4.md §3): every work, ready to be laid out.
import { computed } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useLoad } from '../composables/useLoad.js'
import { listWorks } from '../services/storage.js'

const LAID_OUT_FORMS = ['vignette', 'linked-verse', 'fable']
const { t, formatDate } = useI18n()
const { data, error } = useLoad(listWorks)
const works = computed(() => data.value?.filter((w) => LAID_OUT_FORMS.includes(w.form)) ?? [])
</script>

<template>
  <div class="page stack">
    <header>
      <h1>{{ t('collage.title') }}</h1>
      <p class="muted">{{ t('collage.intro') }}</p>
    </header>
    <p v-if="error" class="error">{{ t('common.storageError') }}</p>
    <section v-else-if="data" aria-labelledby="shelf">
      <h2 id="shelf">{{ t('collage.shelf') }}</h2>
      <p v-if="works.length === 0" class="muted">{{ t('collage.empty') }}</p>
      <ul v-else class="list">
        <li v-for="w in works" :key="w.id">
          <RouterLink :to="`/collage/${w.id}`" class="panel work-item">
            <span class="work-title">{{ w.title }}</span>
            <span class="small muted">
              {{ t(`collage.forms.${w.form}`) }} · {{ formatDate(w.createdAt, { dateStyle: 'medium' }) }}<template v-if="w.content.collage"> · {{ t('collage.laidOut') }}</template>
            </span>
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
