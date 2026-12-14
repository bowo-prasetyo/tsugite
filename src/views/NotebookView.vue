<script setup>
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useLoad } from '../composables/useLoad.js'
import { listScraps, listWorks } from '../services/storage.js'
import FragmentItem from '../components/FragmentItem.vue'

const { t, formatDate } = useI18n()
const { data, error } = useLoad(async () => {
  const [fragments, works] = await Promise.all([listScraps(), listWorks()])
  return { fragments, works }
})
const showAside = ref(false)
const active = computed(() => data.value?.fragments.filter((f) => !f.archived) ?? [])
const aside = computed(() => data.value?.fragments.filter((f) => f.archived) ?? [])
const vignettes = computed(() => data.value?.works.filter((w) => w.form === 'vignette') ?? [])
const verses = computed(() => data.value?.works.filter((w) => w.form === 'linked-verse') ?? [])
const fables = computed(() => data.value?.works.filter((w) => w.form === 'fable') ?? [])
</script>

<template>
  <div class="page stack">
    <header>
      <h1>{{ t('notebook.title') }}</h1>
      <p class="muted">{{ t('notebook.intro') }}</p>
    </header>
    <p v-if="error" class="error">{{ t('common.storageError') }}</p>
    <template v-else-if="data">
      <section aria-labelledby="vignettes">
        <h2 id="vignettes">{{ t('notebook.vignettes') }}</h2>
        <p v-if="vignettes.length === 0" class="muted">{{ t('notebook.vignettesEmpty') }}</p>
        <ul v-else class="list">
          <li v-for="w in vignettes" :key="w.id">
            <RouterLink :to="`/notebook/${w.id}`" class="panel work-item">
              <span class="work-title">{{ w.title }}</span>
              <span class="small muted">{{ formatDate(w.createdAt, { dateStyle: 'medium' }) }} · {{ t('notebook.scrapCount', { count: w.fragmentIds.length }) }}</span>
            </RouterLink>
          </li>
        </ul>
        <p style="margin-top: 1.25rem">
          <RouterLink to="/notebook/new" class="button primary">{{ t('notebook.newVignette') }}</RouterLink>
        </p>
      </section>

      <section v-if="verses.length" aria-labelledby="verses">
        <h2 id="verses">{{ t('notebook.verses') }}</h2>
        <ul class="list">
          <li v-for="w in verses" :key="w.id">
            <RouterLink :to="`/verse/${w.id}`" class="panel work-item">
              <span class="work-title">{{ w.title }}</span>
              <span class="small muted">{{ formatDate(w.createdAt, { dateStyle: 'medium' }) }} · {{ t('notebook.stanzaCount', { count: w.fragmentIds.length }) }}</span>
            </RouterLink>
          </li>
        </ul>
      </section>

      <section v-if="fables.length" aria-labelledby="fables">
        <h2 id="fables">{{ t('notebook.fables') }}</h2>
        <ul class="list">
          <li v-for="w in fables" :key="w.id">
            <RouterLink :to="`/loom/${w.id}`" class="panel work-item">
              <span class="work-title">{{ w.title }}</span>
              <span class="small muted">{{ formatDate(w.createdAt, { dateStyle: 'medium' }) }} · {{ t('notebook.scrapCount', { count: w.fragmentIds.length }) }}</span>
            </RouterLink>
          </li>
        </ul>
      </section>

      <section aria-labelledby="scraps">
        <h2 id="scraps">{{ t('notebook.scraps') }}</h2>
        <p v-if="data.fragments.length === 0" class="muted">
          {{ t('notebook.scrapsEmpty') }} <RouterLink to="/">{{ t('nav.workbench') }}</RouterLink>
        </p>
        <ul v-else class="list">
          <li v-for="f in active" :key="f.id"><FragmentItem :fragment="f" /></li>
        </ul>
        <template v-if="aside.length">
          <p style="margin-top: 1.25rem">
            <button type="button" class="quiet" :aria-expanded="showAside" @click="showAside = !showAside">
              {{ showAside ? t('notebook.hideSetAside') : t('notebook.showSetAside', { count: aside.length }) }}
            </button>
          </p>
          <ul v-if="showAside" class="list">
            <li v-for="f in aside" :key="f.id"><FragmentItem :fragment="f" set-aside /></li>
          </ul>
        </template>
      </section>
    </template>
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
