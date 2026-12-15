<script setup>
// The collage studio (PHASE4.md §3.1): paper, arrangement, joints and sound.
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
import { useLoad } from '../composables/useLoad.js'
import { DEFAULT_COLLAGE, JOINTS, LAYOUTS, PAPERS, SOUND_PRESETS, getBindings, getFragment, getWork, saveCollage, workPath } from '../services/storage.js'
import { FONT, NARROW_BELOW, keepsakeHtml, layoutCollage, paint, piecesOf, slug, toSvg } from '../services/collage.js'
import { CollageSound } from '../services/audio.js'
import { downloadFile, exportFileName } from '../services/exporter.js'
import { readSetting, writeSetting } from '../services/settings.js'
import fontUrl from '../assets/fonts/shippori-mincho-400.woff2?url'

const props = defineProps({ id: { type: String, required: true } })
const { t, locale, formatDate } = useI18n()

const settings = ref({ ...DEFAULT_COLLAGE })
const joints = ref({})
const status = ref('')
const fontsReady = ref(0)
const animate = ref(true)

// On a phone the collage is laid out in the narrow format, so its text is
// drawn near its real size instead of shrunk to fit (PHASE4.md §10).
const art = ref(null)
const room = ref(globalThis.innerWidth ?? 1024)
const format = computed(() => (room.value < NARROW_BELOW ? 'narrow' : 'wide'))
let observer = null
onMounted(() => {
  if (typeof ResizeObserver !== 'function') return
  observer = new ResizeObserver(([entry]) => {
    const width = Math.round(entry.contentRect.width)
    if (width > 0) room.value = width
  })
  watch(art, (el, old) => {
    if (old) observer.unobserve(old)
    if (el) observer.observe(el)
  }, { immediate: true })
})
onBeforeUnmount(() => observer?.disconnect())

const { data, error } = useLoad(async () => {
  const work = await getWork(props.id)
  if (!work || !['vignette', 'linked-verse', 'fable'].includes(work.form)) return { work: null }
  const [bindings, fragments] = await Promise.all([getBindings(work.id), Promise.all(work.fragmentIds.map(getFragment))])
  settings.value = { ...DEFAULT_COLLAGE, ...work.content.collage }
  joints.value = Object.fromEntries(bindings.map((b) => [b.id, b.joint]))
  return { work, bindings, fragments: new Map(fragments.filter(Boolean).map((f) => [f.id, f])) }
})

// Measure text with the same font the canvas draws with.
const canvas = globalThis.document?.createElement('canvas')
const measureCtx = canvas?.getContext?.('2d') ?? null
function measure(text, size) {
  if (!measureCtx) return [...text].reduce((w, c) => w + (/[　-鿿]/.test(c) ? size : size * 0.52), 0)
  measureCtx.font = `${size}px ${FONT}`
  return measureCtx.measureText(text).width
}
onMounted(async () => {
  try {
    await Promise.all([globalThis.document?.fonts?.load(`17px 'Shippori Mincho'`), globalThis.document?.fonts?.ready])
  } finally {
    fontsReady.value++
  }
  setTimeout(() => (animate.value = false), 3200)
})

const parts = computed(() => (data.value?.work ? piecesOf(data.value.work, data.value.fragments, data.value.bindings) : null))
const seams = computed(() => parts.value?.seams.map((s) => ({ ...s, joint: (s.bindingId && joints.value[s.bindingId]) || s.joint })) ?? [])
function layOut(fmt) {
  const { work } = data.value
  return layoutCollage({
    format: fmt,
    key: work.id,
    title: work.title,
    date: formatDate(work.createdAt, { dateStyle: 'long' }),
    pieces: parts.value.pieces,
    seams: seams.value,
    closingLine: work.content.closingLine,
    settings: settings.value,
    measure,
  })
}
const geometry = computed(() => {
  if (!parts.value) return null
  fontsReady.value // re-measure once the font has loaded
  return layOut(format.value)
})
const pieceLabel = (id) => {
  const text = data.value.fragments.get(id)?.text ?? ''
  const first = text.split('\n').find((l) => l.trim()) ?? ''
  return first.length > 40 ? `${first.slice(0, 40).trimEnd()}…` : first
}
const words = computed(() => {
  if (!parts.value) return []
  const out = []
  parts.value.pieces.forEach((p, i) => {
    out.push(p.text)
    const note = seams.value[i]?.note
    if (note && i < parts.value.pieces.length - 1) out.push(t('collage.seamWords', { note }))
  })
  if (data.value.work.content.closingLine) out.push(data.value.work.content.closingLine)
  return out
})
const description = computed(() =>
  t('collage.imageDescription', {
    pieces: parts.value?.pieces.length ?? 0,
    seams: seams.value.length,
    paper: t(`collage.papers.${settings.value.paper}`),
  }),
)
const svg = computed(() =>
  geometry.value ? toSvg(geometry.value, { label: data.value.work.title, description: description.value, animate: animate.value }) : '',
)

watch([settings, joints], () => (status.value = ''), { deep: true })

async function keep() {
  try {
    await saveCollage(data.value.work.id, { collage: settings.value, joints: joints.value })
    status.value = 'saved'
  } catch {
    status.value = 'error'
  }
}

// Sound
const sound = new CollageSound({ seed: props.id })
const playing = ref(false)
const volume = ref(Number(readSetting('collageVolume', 0.6)) || 0.6)
sound.setVolume(volume.value)
watch(volume, (v) => {
  sound.setVolume(v)
  writeSetting('collageVolume', v)
})
watch(
  () => settings.value.sound,
  (preset) => {
    if (!playing.value) return
    if (preset === 'quiet') stopSound()
    else sound.play(preset)
  },
)
async function playSound() {
  if (settings.value.sound === 'quiet') return
  playing.value = await sound.play(settings.value.sound)
}
async function stopSound() {
  playing.value = false
  await sound.stop()
}
onBeforeUnmount(() => sound.close())

// Export
const fileBase = () => {
  const s = slug(data.value.work.title)
  return s ? `tsugite-${s}` : exportFileName('x').replace(/\.x$/, '')
}
async function downloadPng() {
  status.value = ''
  try {
    await globalThis.document?.fonts?.load(`17px 'Shippori Mincho'`)
    const g = geometry.value
    const out = document.createElement('canvas')
    out.width = g.width * 2
    out.height = g.height * 2
    paint(out.getContext('2d'), g, 2)
    const blob = await new Promise((resolve, reject) => out.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), 'image/png'))
    downloadFile(`${fileBase()}.png`, blob, 'image/png')
  } catch {
    status.value = 'exportError'
  }
}
function toBase64(buffer) {
  const bytes = new Uint8Array(buffer)
  let binary = ''
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(binary)
}
async function downloadHtml() {
  status.value = ''
  try {
    const font = await (await fetch(fontUrl)).arrayBuffer()
    // The keepsake carries both formats and shows the one that fits.
    const html = keepsakeHtml(layOut('wide'), {
      narrow: layOut('narrow'),
      lang: locale.value,
      title: data.value.work.title,
      words: words.value,
      madeWith: t('collage.madeWith'),
      generatedNote: data.value.work.aiAssisted ? t('collage.generated') : '',
      fontDataUrl: `data:font/woff2;base64,${toBase64(font)}`,
    })
    downloadFile(`${fileBase()}.html`, html, 'text/html')
  } catch {
    status.value = 'exportError'
  }
}
</script>

<template>
  <div class="page studio">
    <p v-if="error" class="error">{{ t('common.storageError') }}</p>
    <p v-else-if="data && !data.work">{{ t('collage.notFound') }} <RouterLink to="/collage">{{ t('nav.collage') }}</RouterLink></p>
    <template v-else-if="data">
      <header>
        <h1>{{ data.work.title }}</h1>
        <p class="small muted">
          {{ t(`collage.forms.${data.work.form}`) }} ·
          <RouterLink :to="workPath(data.work)">{{ t('collage.open') }}</RouterLink>
        </p>
      </header>
      <div class="layout">
        <figure class="art">
          <div ref="art" class="collage-art" :class="format" v-html="svg"></div>
          <details class="words small">
            <summary>{{ t('collage.words') }}</summary>
            <p v-for="(w, i) in words" :key="i" class="prose">{{ w }}</p>
          </details>
        </figure>

        <form class="controls stack" @submit.prevent="keep">
          <fieldset>
            <legend>{{ t('collage.paper') }}</legend>
            <label v-for="p in PAPERS" :key="p" class="option">
              <input v-model="settings.paper" type="radio" name="paper" :value="p" />
              <span class="swatch" :class="p" aria-hidden="true"></span>
              {{ t(`collage.papers.${p}`) }}
            </label>
          </fieldset>
          <fieldset>
            <legend>{{ t('collage.layout') }}</legend>
            <label v-for="l in LAYOUTS" :key="l" class="option">
              <input v-model="settings.layout" type="radio" name="layout" :value="l" />
              {{ t(`collage.layouts.${l}`) }}
            </label>
          </fieldset>
          <fieldset>
            <legend>{{ t('collage.seams') }}</legend>
            <p v-if="seams.length === 0" class="small muted">{{ t('collage.noSeams') }}</p>
            <label v-for="(s, i) in seams" :key="s.bindingId ?? i" class="field seam-choice">
              <span class="small">{{ t('collage.seamLabel', { from: pieceLabel(parts.pieces[i].id), to: pieceLabel(parts.pieces[i + 1].id) }) }}</span>
              <select v-if="s.bindingId" v-model="joints[s.bindingId]">
                <option v-for="j in JOINTS" :key="j" :value="j">{{ t(`collage.joints.${j}`) }}</option>
              </select>
            </label>
            <label v-if="seams.length" class="option">
              <input v-model="settings.showNotes" type="checkbox" />
              {{ t('collage.showNotes') }}
            </label>
          </fieldset>
          <fieldset>
            <legend>{{ t('collage.sound') }}</legend>
            <template v-if="sound.supported">
              <select v-model="settings.sound" :aria-label="t('collage.sound')">
                <option v-for="p in SOUND_PRESETS" :key="p" :value="p">{{ t(`collage.sounds.${p}`) }}</option>
              </select>
              <p class="row">
                <button v-if="!playing" type="button" :disabled="settings.sound === 'quiet'" @click="playSound">{{ t('collage.play') }}</button>
                <button v-else type="button" @click="stopSound">{{ t('collage.stop') }}</button>
              </p>
              <label class="field">
                <span class="small">{{ t('collage.volume') }}</span>
                <input v-model.number="volume" type="range" min="0" max="1" step="0.05" />
              </label>
              <p class="small muted">{{ t('collage.soundNote') }}</p>
            </template>
            <p v-else class="small muted">{{ t('collage.noAudio') }}</p>
          </fieldset>
          <p class="row">
            <button type="submit" class="primary">{{ t('collage.save') }}</button>
            <span role="status" class="small">
              <span v-if="status === 'saved'" class="notice">{{ t('collage.saved') }}</span>
              <span v-else-if="status === 'error'" class="error">{{ t('common.storageError') }}</span>
              <span v-else-if="status === 'exportError'" class="error">{{ t('collage.exportError') }}</span>
            </span>
          </p>
          <fieldset>
            <legend>{{ t('collage.exportTitle') }}</legend>
            <p class="row">
              <button type="button" @click="downloadPng">{{ t('collage.png') }}</button>
              <button type="button" @click="downloadHtml">{{ t('collage.html') }}</button>
            </p>
            <p class="small muted">{{ t('collage.exportNote') }}</p>
          </fieldset>
        </form>
      </div>
    </template>
  </div>
</template>

<style scoped>
.studio { max-width: 76rem; }
.layout {
  display: grid;
  gap: 2rem;
  margin-top: 1.5rem;
}
@media (min-width: 60rem) {
  .layout { grid-template-columns: minmax(0, 1fr) 19rem; align-items: start; }
  .controls { position: sticky; top: 1rem; }
}
.art { margin: 0; }
.collage-art {
  border-radius: var(--radius);
  overflow: hidden;
  box-shadow: 0 1px 3px rgb(0 0 0 / 0.12);
}
.collage-art :deep(svg) { display: block; width: 100%; height: auto; }
/* The narrow format is drawn for phones; on a mid-sized screen keep it near that size. */
.collage-art.narrow { max-width: 26rem; margin-inline: auto; }
.words { margin-top: 1rem; }
.words summary { cursor: pointer; }
legend { font-size: 1.05rem; margin-bottom: 0.5rem; font-family: var(--font-serif); }
.option { display: flex; align-items: center; gap: 0.5rem; margin: 0.3rem 0; }
.seam-choice { margin: 0.6rem 0; }
.seam-choice select { width: 100%; margin-top: 0.25rem; }
.swatch {
  width: 1.1rem;
  height: 1.1rem;
  border-radius: 3px;
  border: 1px solid var(--line);
}
.swatch.washi { background: #f7f4eb; }
.swatch.hinoki { background: #efe2c6; }
.swatch.sumi { background: #1a1b1e; }
</style>

<style>
/* The seams draw themselves in once; the drawn line is the resting state, so
   reduced motion (which stops all animation) shows them complete. */
.collage-art svg.animate .seam-line {
  animation: seam-draw 2.6s cubic-bezier(0.45, 0.05, 0.25, 1) both;
}
@keyframes seam-draw {
  from { stroke-dashoffset: 100; }
  to { stroke-dashoffset: 0; }
}
</style>
