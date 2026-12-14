<script setup>
// The three-part scrap card (PHASE1.md §2.1). Saves a new scrap, or the
// changes to `fragment` when one is given.
import { computed, reactive, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useClimate } from '../composables/useClimate.js'
import { PART_KEYS, SENSES, addScrap, countFragments, requestPersistence, updateScrap } from '../services/storage.js'
import { phaseKey, phasesOf } from '../services/seasons.js'

const props = defineProps({ fragment: { type: Object, default: null } })
const emit = defineEmits(['saved'])
const { t, locale } = useI18n()
const { climate } = useClimate()

// Fragments without parts (e.g. brought in from Engawa) are edited as one text.
const textOnly = computed(() => Boolean(props.fragment && !props.fragment.parts))
const plainText = ref(props.fragment && !props.fragment.parts ? props.fragment.text : '')
const parts = reactive(Object.fromEntries(PART_KEYS.map((k) => [k, props.fragment?.parts?.[k] ?? ''])))
// A scrap keeps the climate it was written in, even if the setting changed since.
const seasonClimate = computed(() => props.fragment?.season?.climate ?? climate.value)
const phase = ref(props.fragment?.season?.phase ?? '')
const sense = ref(props.fragment?.sensoryTag ?? '')
const status = ref('')
const saving = ref(false)
const hasText = computed(() => (textOnly.value ? plainText.value.trim() : PART_KEYS.some((k) => parts[k].trim())))

async function save() {
  status.value = ''
  if (!hasText.value) {
    status.value = 'needsText'
    return
  }
  saving.value = true
  const season = phase.value && seasonClimate.value ? { climate: seasonClimate.value, phase: phase.value } : null
  const body = textOnly.value ? { text: plainText.value } : { parts: { ...parts } }
  const fields = { ...body, season, sensoryTag: sense.value || null }
  try {
    let saved
    if (props.fragment) {
      saved = await updateScrap(props.fragment.id, fields)
    } else {
      saved = await addScrap({ ...fields, locale: locale.value })
      for (const k of PART_KEYS) parts[k] = ''
      phase.value = ''
      sense.value = ''
      if ((await countFragments()) === 1) requestPersistence()
    }
    status.value = 'saved'
    emit('saved', saved)
  } catch {
    status.value = 'error'
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <form class="panel stack scrap-card" @submit.prevent="save">
    <p v-if="!textOnly" class="small muted">{{ t('scrap.hint') }}</p>
    <label v-if="textOnly" class="field">
      <span>{{ t('scrap.text') }}</span>
      <textarea v-model="plainText" rows="8" />
    </label>
    <label v-else v-for="key in PART_KEYS" :key="key" class="field">
      <span>{{ t(`scrap.${key}`) }}</span>
      <textarea v-model="parts[key]" rows="2" />
    </label>
    <div class="row">
      <label v-if="seasonClimate" class="field">
        <span>{{ t('scrap.season') }}</span>
        <select v-model="phase">
          <option value="">{{ t('scrap.none') }}</option>
          <option v-for="p in phasesOf(seasonClimate)" :key="p" :value="p">{{ t(phaseKey(seasonClimate, p)) }}</option>
        </select>
      </label>
      <label class="field">
        <span>{{ t('scrap.sense') }}</span>
        <select v-model="sense">
          <option value="">{{ t('scrap.none') }}</option>
          <option v-for="s in SENSES" :key="s" :value="s">{{ t(`senses.${s}`) }}</option>
        </select>
      </label>
    </div>
    <p v-if="!seasonClimate" class="small muted">
      <RouterLink to="/settings">{{ t('scrap.chooseClimate') }}</RouterLink>
    </p>
    <div class="row">
      <button type="submit" class="primary" :disabled="saving">
        {{ fragment ? t('scrap.saveChanges') : t('scrap.save') }}
      </button>
      <span role="status" class="small" :class="status === 'saved' ? 'notice' : 'error'">
        <template v-if="status === 'saved'">{{ t('scrap.saved') }}</template>
        <template v-else-if="status === 'needsText'">{{ t('scrap.needsText') }}</template>
        <template v-else-if="status === 'error'">{{ t('common.storageError') }}</template>
      </span>
    </div>
  </form>
</template>

<style scoped>
.row .field { flex: 1 1 12rem; }
.row .field select { width: 100%; }
</style>
