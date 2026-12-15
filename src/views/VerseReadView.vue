<script setup>
// Reading a linked verse (PHASE2.md §3).
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useLoad } from '../composables/useLoad.js'
import { deleteWork, getBindings, getFragment, getWork } from '../services/storage.js'

const props = defineProps({ id: { type: String, required: true } })
const { t, formatDate } = useI18n()
const router = useRouter()
const { data, error } = useLoad(async () => {
  const work = await getWork(props.id)
  if (work?.form !== 'linked-verse') return { work: null }
  const [bindings, fragments] = await Promise.all([getBindings(work.id), Promise.all(work.fragmentIds.map(getFragment))])
  return { work, bindings, fragments }
})

async function remove() {
  if (!confirm(t('verse.deleteConfirm'))) return
  await deleteWork(props.id)
  router.push('/verse')
}
</script>

<template>
  <div class="page">
    <p v-if="error" class="error">{{ t('common.storageError') }}</p>
    <p v-else-if="data && !data.work">{{ t('verse.notFound') }} <RouterLink to="/verse">{{ t('nav.verse') }}</RouterLink></p>
    <article v-else-if="data">
      <header>
        <h1 class="visitor-text">{{ data.work.title }}</h1>
        <p class="small muted">{{ t('verse.written', { date: formatDate(data.work.createdAt) }) }}</p>
      </header>
      <template v-for="(fragment, i) in data.fragments" :key="data.work.fragmentIds[i]">
        <p v-if="fragment" class="stanza prose" :class="i % 2 === 0 ? 'long' : 'short'" :lang="fragment.locale || undefined">{{ fragment.text }}</p>
        <p v-else class="muted small">{{ t('verse.missingStanza') }}</p>
        <p v-if="i < data.fragments.length - 1" class="seam">
          <span v-if="data.bindings[i]?.seamNote">{{ data.bindings[i].seamNote }}</span>
        </p>
      </template>
      <p class="row actions">
        <RouterLink :to="`/verse/${data.work.id}/edit`" class="button">{{ t('verse.continue') }}</RouterLink>
        <RouterLink :to="`/collage/${data.work.id}`" class="button">{{ t('collage.layOut') }}</RouterLink>
        <button type="button" class="danger" @click="remove">{{ t('common.delete') }}</button>
      </p>
    </article>
  </div>
</template>

<style scoped>
.visitor-text { font-family: var(--font-sans); }
.stanza {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 1.2rem;
  line-height: 2;
}
/* Short verses sit a little in, as on a renga sheet. */
.stanza.short { padding-left: 2.5rem; }
.actions { margin-top: 3rem; }
</style>
