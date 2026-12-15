<script setup>
// The Engawa bridge (docs/ENGAWA_BRIDGE.md). Reads only when the visitor asks.
import { computed, ref } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { siblingUrl } from '../services/siblings.js'
import { EngawaFileError, fragmentIdFor, parseEngawaExport, readEngawaJournal, reflectionToFragment } from '../services/engawaBridge.js'
import { addFragmentsIfAbsent, listFragments, requestPersistence } from '../services/storage.js'

const { t, formatDate, locale } = useI18n()
const engawaUrl = computed(() => siblingUrl('engawa', locale.value))

const result = ref(null) // { status, reflections, sealed, source }
const present = ref(new Set()) // fragment ids already in Tsugite
const chosen = ref(new Set())
const message = ref({ kind: '', text: '' })
const brought = ref(false)
const fileInput = ref(null)

const available = computed(() => (result.value?.reflections ?? []).filter((r) => !present.value.has(fragmentIdFor(r))))

async function show(found) {
  present.value = new Set((await listFragments()).map((f) => f.id))
  result.value = found
  chosen.value = new Set()
  brought.value = false
}

async function look() {
  message.value = { kind: '', text: '' }
  try {
    await show({ ...(await readEngawaJournal()), source: 'browser' })
  } catch {
    message.value = { kind: 'error', text: t('common.storageError') }
  }
}

async function openFile(event) {
  const file = event.target.files?.[0]
  event.target.value = ''
  if (!file) return
  message.value = { kind: '', text: '' }
  try {
    await show({ status: 'ok', ...parseEngawaExport(await file.text()), source: 'file' })
  } catch (e) {
    const key = { locked: 'fileLocked', newer: 'fileNewer', 'not-engawa': 'fileNotEngawa' }[e instanceof EngawaFileError ? e.code : '']
    message.value = { kind: 'error', text: key ? t(`engawa.${key}`) : t('common.storageError') }
  }
}

function toggle(id, on) {
  const next = new Set(chosen.value)
  if (on) next.add(id)
  else next.delete(id)
  chosen.value = next
}
const chooseAll = (on) => (chosen.value = new Set(on ? available.value.map((r) => r.id) : []))
const excerpt = (text) => (text.length > 240 ? `${text.slice(0, 240).trimEnd()}…` : text)

async function bring() {
  const picked = available.value.filter((r) => chosen.value.has(r.id))
  if (!picked.length) return
  try {
    const counts = await addFragmentsIfAbsent(picked.map((r) => reflectionToFragment(r)))
    if (counts.added) requestPersistence()
    await show(result.value)
    brought.value = true
    message.value = { kind: 'notice', text: t('engawa.brought', counts) }
  } catch {
    message.value = { kind: 'error', text: t('common.storageError') }
  }
}
</script>

<template>
  <div class="page stack">
    <header>
      <h1>{{ t('engawa.title') }}</h1>
      <p>{{ t('engawa.intro') }}</p>
      <p class="small muted">{{ t('engawa.promise') }}</p>
    </header>

    <div class="sources">
      <section class="panel stack" aria-labelledby="from-browser">
        <h2 id="from-browser">{{ t('engawa.fromBrowser') }}</h2>
        <p class="small muted">{{ t('engawa.fromBrowserHint') }}</p>
        <p><button type="button" @click="look">{{ t('engawa.look') }}</button></p>
      </section>
      <section class="panel stack" aria-labelledby="from-file">
        <h2 id="from-file">{{ t('engawa.fromFile') }}</h2>
        <p class="small muted">{{ t('engawa.fromFileHint') }}</p>
        <p>
          <button type="button" @click="fileInput.click()">{{ t('engawa.chooseFile') }}</button>
          <input ref="fileInput" type="file" accept="application/json,.json" hidden @change="openFile" />
        </p>
      </section>
    </div>

    <p role="status" :class="message.kind">
      {{ message.text }}
      <RouterLink v-if="brought" to="/notebook">{{ t('engawa.toNotebook') }}</RouterLink>
    </p>

    <section v-if="result" aria-labelledby="found" class="stack">
      <template v-if="result.status === 'none'">
        <p id="found">{{ t('engawa.none') }} <a :href="engawaUrl" rel="noopener">{{ t('engawa.visit') }}</a></p>
      </template>
      <template v-else>
        <h2 id="found">{{ t('engawa.found', { count: result.reflections.length }) }}</h2>
        <p v-if="result.sealed" class="small notice">{{ t('engawa.sealed', { count: result.sealed }) }}</p>
        <p v-if="result.reflections.length === 0" class="muted">{{ t('engawa.empty') }}</p>
        <template v-else>
          <p class="row small" v-if="available.length">
            <button type="button" class="quiet" @click="chooseAll(true)">{{ t('engawa.selectAll') }}</button>
            <button type="button" class="quiet" @click="chooseAll(false)">{{ t('engawa.selectNone') }}</button>
          </p>
          <ul class="list">
            <li v-for="r in result.reflections" :key="r.id">
              <label class="choice panel" :class="{ on: chosen.has(r.id), done: present.has(fragmentIdFor(r)) }">
                <input
                  type="checkbox"
                  :checked="chosen.has(r.id) || present.has(fragmentIdFor(r))"
                  :disabled="present.has(fragmentIdFor(r))"
                  @change="toggle(r.id, $event.target.checked)"
                />
                <span>
                  <span class="row small muted">
                    <span>{{ formatDate(r.createdAt, { dateStyle: 'medium' }) }}</span>
                    <span v-if="present.has(fragmentIdFor(r))" class="tag">{{ t('engawa.already') }}</span>
                  </span>
                  <span class="prose reflection">{{ excerpt(r.text) }}</span>
                </span>
              </label>
            </li>
          </ul>
          <p v-if="available.length">
            <button type="button" class="primary" :disabled="chosen.size === 0" @click="bring">
              {{ t('engawa.bring', { count: chosen.size }) }}
            </button>
          </p>
        </template>
      </template>
    </section>
  </div>
</template>

<style scoped>
.sources {
  display: grid;
  gap: 1rem;
  grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr));
}
.sources h2 { margin: 0; }
.sources p { margin: 0; }
.choice {
  display: flex;
  gap: 0.75rem;
  align-items: flex-start;
  padding: 0.75rem 1rem;
  cursor: pointer;
}
.choice.on { border-color: var(--accent); }
.choice.done { cursor: default; opacity: 0.75; }
.choice input { margin-top: 0.45rem; }
.reflection { display: block; }
</style>
