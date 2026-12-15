<script setup>
// Reading a woven fable (PHASE3.md §6): beats as saved, scraps as they are now.
import { computed } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useLoad } from '../composables/useLoad.js'
import { deleteWork, getFragment, getWork } from '../services/storage.js'
import { loadFables } from '../services/data.js'
import { localized } from '../services/loom.js'

const props = defineProps({ id: { type: String, required: true } })
const { t, locale, formatDate } = useI18n()
const router = useRouter()
const { data, error } = useLoad(async () => {
  const work = await getWork(props.id)
  if (work?.form !== 'fable') return { work: null }
  const [loom, fragments] = await Promise.all([loadFables(), Promise.all(work.fragmentIds.map(getFragment))])
  return { work, loom, fragments: new Map(fragments.filter(Boolean).map((f) => [f.id, f])) }
})
const companion = computed(() => data.value?.loom?.companions.find((c) => c.id === data.value.work.content.companionVoice))

async function remove() {
  if (!confirm(t('loom.deleteConfirm'))) return
  await deleteWork(props.id)
  router.push('/loom')
}
</script>

<template>
  <div class="page">
    <p v-if="error" class="error">{{ t('common.storageError') }}</p>
    <p v-else-if="data && !data.work">{{ t('loom.notFound') }} <RouterLink to="/loom">{{ t('nav.loom') }}</RouterLink></p>
    <article v-else-if="data">
      <header>
        <h1 class="visitor-text">{{ data.work.title }}</h1>
        <p class="small muted">
          {{ t('loom.woven', { date: formatDate(data.work.createdAt) }) }}<template v-if="companion"> · {{ t('loom.withCompanion', { companion: localized(companion.name, locale) }) }}</template>
        </p>
      </header>
      <template v-for="(block, i) in data.work.content.blocks" :key="i">
        <p v-if="block.type === 'beat'" class="beat-text">{{ block.text }}</p>
        <template v-else-if="block.type === 'weave'">
          <RouterLink v-if="data.fragments.get(block.fragmentId)" :to="`/scrap/${block.fragmentId}`" class="woven-link">
            <blockquote class="woven prose">{{ data.fragments.get(block.fragmentId).text }}</blockquote>
          </RouterLink>
          <p v-else class="woven muted small">{{ t('loom.missingScrap') }}</p>
        </template>
        <p v-else-if="block.type === 'choice'" class="chose small">
          <span class="visually-hidden">{{ t('loom.youChose') }}</span> {{ block.text }}
        </p>
      </template>
      <p v-if="data.work.content.closingLine" class="closing prose">{{ data.work.content.closingLine }}</p>
      <p class="row actions">
        <RouterLink :to="`/collage/${data.work.id}`" class="button">{{ t('collage.layOut') }}</RouterLink>
        <RouterLink :to="{ path: '/loom/new', query: { with: [...data.fragments.keys()].join(',') } }" class="button">{{ t('loom.weaveAgain') }}</RouterLink>
        <button type="button" class="danger" @click="remove">{{ t('common.delete') }}</button>
      </p>
    </article>
  </div>
</template>

<style scoped>
.visitor-text { font-family: var(--font-sans); }
.beat-text {
  font-family: var(--font-serif);
  font-size: 1.1rem;
  line-height: 2;
}
.woven-link { color: var(--text); text-decoration: none; display: block; }
.woven-link:hover .woven { color: var(--accent); }
.woven {
  margin: 0.5rem 0 1.25rem;
  padding: 0.25rem 0 0.25rem 1.25rem;
  border-left: 2px solid var(--kin);
  line-height: 1.9;
  transition: color 600ms var(--ease);
}
.chose {
  color: var(--text-muted);
  font-style: italic;
  margin: 0 0 1.5rem;
}
.chose::before { content: '→ '; color: var(--kin); }
.closing {
  margin-top: 2rem;
  padding-left: 1.25rem;
  border-left: 2px solid var(--kin);
  font-style: italic;
}
.actions { margin-top: 3rem; }
</style>
