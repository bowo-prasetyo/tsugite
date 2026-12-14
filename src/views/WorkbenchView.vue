<script setup>
import { computed, onMounted, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useLoad } from '../composables/useLoad.js'
import { unboundFragments } from '../services/storage.js'
import { dailyIndex, loadPrompts, promptText } from '../services/prompts.js'
import ScrapCard from '../components/ScrapCard.vue'
import FragmentItem from '../components/FragmentItem.vue'

const { t, locale } = useI18n()
const { data: unbound, error, reload } = useLoad(unboundFragments)

const prompts = ref([])
const offset = ref(0)
onMounted(async () => {
  prompts.value = await loadPrompts()
})
const prompt = computed(() => {
  const count = prompts.value.length
  if (!count) return null
  return prompts.value[(dailyIndex(count) + offset.value) % count]
})
</script>

<template>
  <div class="page stack">
    <header>
      <h1>{{ t('workbench.title') }}</h1>
      <p class="muted">{{ t('workbench.greeting') }}</p>
    </header>

    <section v-if="prompt" class="prompt" aria-labelledby="prompt-label">
      <p id="prompt-label" class="small muted">{{ t('workbench.promptLabel') }}</p>
      <p class="prompt-text" :lang="prompt.text[locale] ? locale : 'en'">{{ promptText(prompt, locale) }}</p>
      <p class="row small">
        <span class="muted">{{ t('workbench.promptNote') }}</span>
        <button type="button" class="quiet" @click="offset++">{{ t('workbench.anotherPrompt') }}</button>
      </p>
    </section>

    <section aria-labelledby="new-scrap">
      <h2 id="new-scrap">{{ t('workbench.newScrap') }}</h2>
      <ScrapCard @saved="reload" />
    </section>

    <section aria-labelledby="unbound">
      <h2 id="unbound">{{ t('workbench.unboundTitle') }}</h2>
      <p v-if="error" class="error">{{ t('common.storageError') }}</p>
      <template v-else-if="unbound">
        <p v-if="unbound.length === 0" class="muted">{{ t('workbench.unboundEmpty') }}</p>
        <template v-else>
          <ul class="list">
            <li v-for="f in unbound.slice(0, 12)" :key="f.id"><FragmentItem :fragment="f" /></li>
          </ul>
          <p class="row" style="margin-top: 1.25rem">
            <RouterLink to="/notebook/new" class="button primary">{{ t('workbench.bind') }}</RouterLink>
            <RouterLink to="/notebook">{{ t('workbench.toNotebook') }}</RouterLink>
          </p>
        </template>
      </template>
      <p class="small" style="margin-top: 1.25rem">
        <RouterLink to="/engawa">{{ t('workbench.fromEngawa') }}</RouterLink>
      </p>
    </section>
  </div>
</template>

<style scoped>
.prompt {
  border-left: 2px solid var(--kin);
  padding-left: 1.25rem;
}
.prompt p { margin: 0; }
.prompt-text {
  font-family: var(--font-serif);
  font-size: 1.2rem;
  margin: 0.25rem 0 0.5rem !important;
}
</style>
