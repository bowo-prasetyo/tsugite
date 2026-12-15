<script setup>
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useLoad } from '../composables/useLoad.js'
import { deleteWork, getBindings, getFragment, getWork, workPath } from '../services/storage.js'

const props = defineProps({ id: { type: String, required: true } })
const { t, formatDate } = useI18n()
const router = useRouter()
const { data, error } = useLoad(async () => {
  const work = await getWork(props.id)
  if (work && work.form !== 'vignette') {
    router.replace(workPath(work))
    return { work: null, moved: true }
  }
  if (!work) return { work: null }
  const [bindings, fragments] = await Promise.all([getBindings(work.id), Promise.all(work.fragmentIds.map(getFragment))])
  return { work, bindings, fragments }
})

async function remove() {
  if (!confirm(t('vignette.deleteConfirm'))) return
  await deleteWork(props.id)
  router.push('/notebook')
}
</script>

<template>
  <div class="page">
    <p v-if="error" class="error">{{ t('common.storageError') }}</p>
    <p v-else-if="data && !data.work && !data.moved">{{ t('vignette.notFound') }} <RouterLink to="/notebook">{{ t('nav.notebook') }}</RouterLink></p>
    <article v-else-if="data">
      <header>
        <h1 class="visitor-text">{{ data.work.title }}</h1>
        <p class="small muted">{{ t('vignette.bound', { date: formatDate(data.work.createdAt) }) }}</p>
      </header>
      <template v-for="(fragment, i) in data.fragments" :key="data.work.fragmentIds[i]">
        <RouterLink v-if="fragment" :to="`/scrap/${fragment.id}`" class="scrap-link">
          <p class="prose">{{ fragment.text }}</p>
        </RouterLink>
        <p v-else class="muted small">{{ t('vignette.missingScrap') }}</p>
        <p v-if="i < data.fragments.length - 1" class="seam">
          <span v-if="data.bindings[i]?.seamNote">{{ data.bindings[i].seamNote }}</span>
        </p>
      </template>
      <p v-if="data.work.content.closingLine" class="closing prose">{{ data.work.content.closingLine }}</p>
      <p class="row actions">
        <RouterLink :to="`/notebook/${data.work.id}/edit`" class="button">{{ t('vignette.edit') }}</RouterLink>
        <RouterLink :to="`/collage/${data.work.id}`" class="button">{{ t('collage.layOut') }}</RouterLink>
        <button type="button" class="danger" @click="remove">{{ t('common.delete') }}</button>
      </p>
    </article>
  </div>
</template>

<style scoped>
.visitor-text { font-family: var(--font-sans); }
.scrap-link { color: var(--text); text-decoration: none; display: block; }
.scrap-link:hover p { color: var(--accent); }
.scrap-link p { margin: 0; line-height: 2; transition: color 600ms var(--ease); }
.closing {
  margin-top: 2rem;
  padding-left: 1.25rem;
  border-left: 2px solid var(--kin);
  font-style: italic;
}
.actions { margin-top: 3rem; }
</style>
