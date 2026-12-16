<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { useI18n } from '../i18n/index.js'
import { useClimate } from '../composables/useClimate.js'
import { useTheme } from '../composables/useTheme.js'
import { CLIMATE_IDS, suggestClimate } from '../services/seasons.js'
import { addFragmentsIfAbsent, importAll, persistenceStatus, readAll, requestPersistence } from '../services/storage.js'
import { isEngawaExport } from '../services/engawaBridge.js'
import { IshizueFileError, isIshizueFile, parseIshizueFile } from '../services/ishizueBridge.js'
import { TsumugiFileError, isTsumugiFile, parseTsumugiFile } from '../services/tsumugiBridge.js'
import { RouterLink } from 'vue-router'
import { siblingUrl } from '../services/siblings.js'
import { BackupError, downloadFile, exportFileName, parseBackup, toBackupJson, toMarkdown } from '../services/exporter.js'
import { clearAllTsugiteData } from '../services/clear.js'
import { useSeamQuestions } from '../composables/useSeamQuestions.js'
import { availability as modelAvailability, builtInModel, questionLanguage } from '../services/seamQuestions.js'

const { t, locale, setLocale, LOCALES, messages } = useI18n()
const { climate, setClimate } = useClimate()
const { theme, setTheme, THEMES } = useTheme()
const themeLabel = { auto: 'appearance.themeAuto', day: 'appearance.themeDay', night: 'appearance.themeNight' }
const suggestion = computed(() => (climate.value ? null : suggestClimate(locale.value)))

const dataStatus = ref({ kind: '', text: '' })
const persisted = ref(undefined)
const confirmText = ref('')
const fileInput = ref(null)

onMounted(async () => {
  persisted.value = await persistenceStatus()
})

// Questions at the seams (PHASE3B.md): what this browser can do, in words.
const { enabled: questionsOn, setEnabled: setQuestions } = useSeamQuestions()
const modelState = ref('checking')
async function checkModel() {
  if (!builtInModel()) modelState.value = 'none'
  else if (!questionLanguage(locale.value)) modelState.value = 'language'
  else modelState.value = await modelAvailability(locale.value)
}
onMounted(checkModel)
watch(locale, checkModel)
const questionsPossible = computed(() => ['available', 'downloadable', 'downloading'].includes(modelState.value))

function report(kind, text) {
  dataStatus.value = { kind, text }
}

async function backup() {
  try {
    downloadFile(exportFileName('json'), toBackupJson(await readAll()), 'application/json')
  } catch {
    report('error', t('common.storageError'))
  }
}

async function markdown() {
  try {
    const labels = { title: t('markdown.title'), vignettes: t('markdown.vignettes'), verses: t('markdown.verses'), fables: t('markdown.fables'), scraps: t('markdown.scraps') }
    downloadFile(exportFileName('md'), toMarkdown(await readAll(), { locale: locale.value, labels }), 'text/markdown')
  } catch {
    report('error', t('common.storageError'))
  }
}

async function importFile(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  const text = await file.text()
  if (looksLikeEngawa(text)) return report('engawa', t('settings.importIsEngawa'))
  if (looksLikeIshizue(text)) return importIshizue(text)
  if (looksLikeTsumugi(text)) return importTsumugi(text)
  try {
    const counts = await importAll(parseBackup(text))
    report('notice', t('settings.importDone', counts))
  } catch (e) {
    const key = { 'not-tsugite': 'importNotTsugite', newer: 'importNewer', unreadable: 'importUnreadable' }[e instanceof BackupError ? e.code : '']
    report('error', key ? t(`settings.${key}`) : t('common.storageError'))
  }
}

// Stones Ishizue saved for Tsugite (ISHIZUE_BRIDGE.md): the visitor chose
// them in Ishizue, so all of them come in, each only once.
async function importIshizue(text) {
  try {
    const { fragments, invalid } = parseIshizueFile(text)
    const counts = await addFragmentsIfAbsent(fragments)
    report('notice', t('settings.importIshizueDone', { ...counts, invalid: counts.invalid + invalid }))
  } catch (e) {
    const key = { backup: 'importIshizueBackup', newer: 'importIshizueNewer', 'not-ishizue': 'importUnreadable' }[e instanceof IshizueFileError ? e.code : '']
    report('error', key ? t(`settings.${key}`) : t('common.storageError'))
  }
}

function looksLikeIshizue(text) {
  try {
    return isIshizueFile(JSON.parse(text))
  } catch {
    return false
  }
}

// Thread entries Tsumugi saved for Tsugite (TSUMUGI_BRIDGE.md): the visitor
// chose them, and which text of each, in Tsumugi, so all of them come in,
// each only once.
async function importTsumugi(text) {
  try {
    const { fragments, invalid } = parseTsumugiFile(text)
    const counts = await addFragmentsIfAbsent(fragments)
    report('notice', t('settings.importTsumugiDone', { ...counts, invalid: counts.invalid + invalid }))
  } catch (e) {
    const key = { backup: 'importTsumugiBackup', newer: 'importTsumugiNewer', 'not-tsumugi': 'importUnreadable' }[e instanceof TsumugiFileError ? e.code : '']
    report('error', key ? t(`settings.${key}`) : t('common.storageError'))
  }
}

function looksLikeTsumugi(text) {
  try {
    return isTsumugiFile(JSON.parse(text))
  } catch {
    return false
  }
}

function looksLikeEngawa(text) {
  try {
    return isEngawaExport(JSON.parse(text))
  } catch {
    return false
  }
}

async function askPersist() {
  persisted.value = await requestPersistence()
}

async function clearAll() {
  if (confirmText.value.trim().toLowerCase() !== t('settings.clearWord').toLowerCase()) return
  try {
    await clearAllTsugiteData()
    confirmText.value = ''
    // Settings were cleared too: go back to defaults on this page.
    climate.value = null
    report('notice', t('settings.cleared'))
  } catch {
    report('error', t('common.storageError'))
  }
}
</script>

<template>
  <div class="page stack">
    <h1>{{ t('settings.title') }}</h1>

    <section aria-labelledby="climate" class="stack">
      <h2 id="climate">{{ t('settings.climate') }}</h2>
      <p class="small muted">{{ t('settings.climateHint') }}</p>
      <label class="field">
        <span class="visually-hidden">{{ t('settings.climate') }}</span>
        <select :value="climate ?? ''" @change="setClimate($event.target.value || null)">
          <option value="">{{ t('settings.climateUnset') }}</option>
          <option v-for="c in CLIMATE_IDS" :key="c" :value="c">{{ t(`climate.${c}`) }}</option>
        </select>
      </label>
      <p v-if="suggestion" class="row small">
        <span class="muted">{{ t('settings.climateSuggested', { name: t(`climate.${suggestion}`) }) }}</span>
        <button type="button" class="quiet" @click="setClimate(suggestion)">{{ t('settings.useSuggestion') }}</button>
      </p>
    </section>

    <section aria-labelledby="data" class="stack">
      <h2 id="data">{{ t('settings.yourData') }}</h2>
      <p class="small muted">{{ t('settings.dataNote') }}</p>
      <p class="row">
        <button type="button" @click="backup">{{ t('settings.backup') }}</button>
        <button type="button" @click="markdown">{{ t('settings.markdown') }}</button>
        <button type="button" @click="fileInput.click()">{{ t('settings.import') }}</button>
        <input ref="fileInput" type="file" accept="application/json,.json" hidden @change="importFile" />
      </p>
      <p role="status" class="small" :class="dataStatus.kind === 'engawa' ? 'notice' : dataStatus.kind">
        {{ dataStatus.text }}
        <RouterLink v-if="dataStatus.kind === 'engawa'" to="/engawa">{{ t('engawa.title') }}</RouterLink>
      </p>

      <div class="panel stack">
        <h3>{{ t('settings.engawa') }}</h3>
        <p class="small">{{ t('settings.engawaHint') }}</p>
        <p><RouterLink to="/engawa">{{ t('settings.engawaLink') }}</RouterLink></p>
      </div>

      <div class="panel stack">
        <h3>{{ t('settings.ishizue') }}</h3>
        <p class="small">{{ t('settings.ishizueHint') }}</p>
        <p><a :href="siblingUrl('ishizue', locale)">{{ t('settings.ishizueLink') }}</a></p>
      </div>

      <div class="panel stack">
        <h3>{{ t('settings.tsumugi') }}</h3>
        <p class="small">{{ t('settings.tsumugiHint') }}</p>
        <p><a :href="siblingUrl('tsumugi', locale)">{{ t('settings.tsumugiLink') }}</a></p>
      </div>

      <div class="panel stack">
        <h3>{{ t('settings.persistTitle') }}</h3>
        <p class="small">
          <template v-if="persisted === true">{{ t('settings.persisted') }}</template>
          <template v-else-if="persisted === false">{{ t('settings.notPersisted') }}</template>
          <template v-else-if="persisted === null">{{ t('settings.persistUnavailable') }}</template>
        </p>
        <p v-if="persisted === false"><button type="button" @click="askPersist">{{ t('settings.persistAsk') }}</button></p>
        <p class="small muted">{{ t('settings.persistNote') }}</p>
      </div>

      <form class="panel stack" @submit.prevent="clearAll">
        <h3>{{ t('settings.clearTitle') }}</h3>
        <p class="small">{{ t('settings.clearNote') }}</p>
        <label class="field">
          <span>{{ t('settings.clearPrompt', { word: t('settings.clearWord') }) }}</span>
          <input v-model="confirmText" type="text" autocomplete="off" />
        </label>
        <p>
          <button type="submit" class="danger" :disabled="confirmText.trim().toLowerCase() !== t('settings.clearWord').toLowerCase()">
            {{ t('settings.clearButton') }}
          </button>
        </p>
      </form>
    </section>

    <section aria-labelledby="assist" class="stack">
      <h2 id="assist">{{ t('assist.settingsTitle') }}</h2>
      <p class="small muted">{{ t('assist.settingsNote') }}</p>
      <label class="option">
        <input
          type="checkbox"
          :checked="questionsOn"
          :disabled="!questionsPossible && !questionsOn"
          @change="setQuestions($event.target.checked)"
        />
        {{ t('assist.settingsToggle') }}
      </label>
      <p class="small" :class="questionsPossible ? 'muted' : 'notice'" role="status">
        {{ modelState === 'checking' ? '' : t(`assist.status.${modelState === 'downloading' ? 'downloadable' : modelState}`) }}
      </p>
    </section>

    <section aria-labelledby="appearance" class="stack">
      <h2 id="appearance">{{ t('settings.appearance') }}</h2>
      <p class="row">
        <label class="field">
          <span>{{ t('appearance.language') }}</span>
          <select :value="locale" @change="setLocale($event.target.value)">
            <option v-for="code in LOCALES" :key="code" :value="code" :lang="code">{{ messages[code].meta.languageName }}</option>
          </select>
        </label>
        <label class="field">
          <span>{{ t('appearance.theme') }}</span>
          <select :value="theme" @change="setTheme($event.target.value)">
            <option v-for="name in THEMES" :key="name" :value="name">{{ t(themeLabel[name]) }}</option>
          </select>
        </label>
      </p>
    </section>
  </div>
</template>

<style scoped>
.panel h3 { margin: 0; }
.panel p { margin: 0; }
.option { display: flex; align-items: center; gap: 0.5rem; }
</style>
