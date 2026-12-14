<script setup>
// Call-and-response cards (PHASE2.md §3.2).
import { computed, nextTick, ref } from 'vue'
import { RouterLink, useRouter } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useLoad } from '../composables/useLoad.js'
import { useClimate } from '../composables/useClimate.js'
import { saveLinkedVerse } from '../services/storage.js'
import { cardStanzas, cardsFor, defaultCountAs, loadCards, localText } from '../services/verse.js'
import { countStanza } from '../services/rhythm.js'
import RhythmGuide from '../components/RhythmGuide.vue'

const { t, locale } = useI18n()
const { climate } = useClimate()
const router = useRouter()
const { data } = useLoad(loadCards)

const chosen = ref(null)
const answer = ref('')
const reading = ref('')
const status = ref('')
const answerBox = ref(null)
const countAs = computed(() => defaultCountAs(locale.value))
const needsReading = computed(() => countStanza(answer.value).some((c) => c.lang === 'ja' && !c.complete))

const decks = computed(() => {
  const groups = new Map()
  for (const card of cardsFor(data.value ?? [], climate.value)) {
    if (!groups.has(card.deck)) groups.set(card.deck, [])
    groups.get(card.deck).push(card)
  }
  return [...groups].map(([deck, cards]) => ({ deck, cards }))
})

async function choose(card) {
  chosen.value = card
  status.value = ''
  await nextTick()
  answerBox.value?.focus()
}

async function save() {
  status.value = ''
  if (!answer.value.trim()) return (status.value = 'needsStanza')
  try {
    const stanzas = cardStanzas(chosen.value, locale.value, answer.value, reading.value)
    const work = await saveLinkedVerse({ stanzas, countAs: countAs.value, locale: locale.value })
    router.push(`/verse/${work.id}`)
  } catch {
    status.value = 'error'
  }
}
</script>

<template>
  <div class="page stack">
    <header>
      <h1>{{ t('verse.cardsTitle') }}</h1>
      <p class="muted">{{ t('verse.cardsIntro') }}</p>
    </header>
    <p v-if="data && data.length === 0" class="error">{{ t('verse.noCards') }}</p>

    <form v-else-if="chosen" class="stack" @submit.prevent="save">
      <div class="panel card chosen">
        <p class="hokku prose">{{ localText(chosen, locale) }}</p>
      </div>
      <div class="answer">
        <label class="field">
          <span>{{ t('verse.yourAnswer') }}</span>
          <textarea ref="answerBox" v-model="answer" rows="2" maxlength="1000" class="verse-text"></textarea>
          <span class="small muted">{{ t('verse.answerHint') }}</span>
        </label>
        <RhythmGuide :text="answer" :reading="reading" :index="1" :count-as="countAs" />
        <label v-if="reading || needsReading" class="field reading">
          <span>{{ t('verse.reading') }}</span>
          <textarea v-model="reading" rows="2" maxlength="1000" lang="ja" class="verse-text"></textarea>
          <span class="small muted">{{ t('verse.readingHint') }}</span>
        </label>
      </div>
      <p class="row">
        <button type="submit" class="primary">{{ t('verse.saveAnswer') }}</button>
        <button type="button" class="quiet" @click="chosen = null">{{ t('verse.otherCard') }}</button>
        <span role="status" class="small error">
          <template v-if="status === 'needsStanza'">{{ t('verse.needsStanza') }}</template>
          <template v-else-if="status === 'error'">{{ t('common.storageError') }}</template>
        </span>
      </p>
    </form>

    <template v-else-if="data">
      <section v-for="d in decks" :key="d.deck" :aria-labelledby="`deck-${d.deck}`">
        <h2 :id="`deck-${d.deck}`">{{ t(`verse.deck.${d.deck}`) }}</h2>
        <ul class="list">
          <li v-for="card in d.cards" :key="card.id" class="panel card">
            <p class="hokku prose">{{ localText(card, locale) }}</p>
            <button type="button" @click="choose(card)">{{ t('verse.choose') }}</button>
          </li>
        </ul>
      </section>
      <p><RouterLink to="/verse">{{ t('nav.verse') }}</RouterLink></p>
    </template>
  </div>
</template>

<style scoped>
.card { display: flex; flex-wrap: wrap; align-items: flex-end; justify-content: space-between; gap: 1rem; }
.hokku {
  margin: 0;
  font-family: var(--font-serif);
  font-size: 1.15rem;
  line-height: 2;
}
.chosen { border-color: var(--kin); }
.answer { padding-left: 2.5rem; }
.reading { margin-top: 1rem; }
.verse-text {
  min-height: 0;
  font-family: var(--font-serif);
  font-size: 1.1rem;
  line-height: 1.8;
}
</style>
