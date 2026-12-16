<script setup>
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useLoad } from '../composables/useLoad.js'
import { deleteFragment, getFragment, setArchived, workPath, worksContaining } from '../services/storage.js'
import ScrapCard from '../components/ScrapCard.vue'

const props = defineProps({ id: { type: String, required: true } })
const { t, formatDate, locale } = useI18n()
const router = useRouter()
const { data, error, reload } = useLoad(async () => {
  const fragment = await getFragment(props.id)
  return fragment ? { fragment, works: await worksContaining(props.id) } : { fragment: null, works: [] }
})

const list = (works) => new Intl.ListFormat(locale.value).format(works.map((w) => `“${w.title}”`))

async function toggleAside() {
  await setArchived(props.id, !data.value.fragment.archived)
  await reload()
}

async function remove() {
  const { works } = data.value
  let message = t('scrap.deleteConfirm')
  if (works.length) {
    message = t('scrap.deleteConfirmBound', { titles: list(works) })
    const emptied = works.filter((w) => w.fragmentIds.length === 1)
    if (emptied.length) message += `\n\n${t('scrap.deleteConfirmEmpties', { titles: list(emptied) })}`
  }
  if (!confirm(message)) return
  await deleteFragment(props.id)
  router.push('/notebook')
}
</script>

<template>
  <div class="page stack">
    <p v-if="error" class="error">{{ t('common.storageError') }}</p>
    <p v-else-if="data && !data.fragment">{{ t('scrap.notFound') }} <RouterLink to="/notebook">{{ t('nav.notebook') }}</RouterLink></p>
    <template v-else-if="data">
      <header>
        <h1>{{ t('scrap.editTitle') }}</h1>
        <p class="muted small">{{ t('scrap.created', { date: formatDate(data.fragment.createdAt) }) }}</p>
        <p v-if="data.fragment.kind === 'engawa'" class="small muted">{{ t('scrap.fromEngawa') }}</p>
        <p v-if="data.fragment.kind === 'ishizue'" class="small muted">{{ t('scrap.fromIshizue') }}</p>
        <p v-if="data.fragment.kind === 'tsumugi'" class="small muted">
          {{ data.fragment.source.strand ? t('scrap.fromTsumugiStrand', { strand: t(`scrap.tsumugiStrands.${data.fragment.source.strand}`) }) : t('scrap.fromTsumugi') }}
        </p>
        <p v-if="data.fragment.archived" class="small notice">{{ t('scrap.setAsideNote') }}</p>
      </header>

      <ScrapCard :fragment="data.fragment" @saved="reload" />

      <section aria-labelledby="bound-into">
        <h2 id="bound-into">{{ t('scrap.inVignettes') }}</h2>
        <p v-if="data.works.length === 0" class="muted">{{ t('scrap.notBound') }}</p>
        <ul v-else class="list">
          <li v-for="w in data.works" :key="w.id"><RouterLink :to="workPath(w)">{{ w.title }}</RouterLink></li>
        </ul>
      </section>

      <p class="row">
        <RouterLink :to="{ path: '/notebook/new', query: { with: data.fragment.id } }" class="button">{{ t('scrap.bindThis') }}</RouterLink>
        <RouterLink :to="{ path: '/loom/new', query: { with: data.fragment.id } }" class="button">{{ t('scrap.weaveThis') }}</RouterLink>
        <button type="button" @click="toggleAside">{{ data.fragment.archived ? t('scrap.bringBack') : t('scrap.setAside') }}</button>
        <button type="button" class="danger" @click="remove">{{ t('common.delete') }}</button>
      </p>
    </template>
  </div>
</template>
