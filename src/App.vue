<script setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RouterView, useRoute } from 'vue-router'
import { useI18n } from './i18n/index.js'
import AppHeader from './components/AppHeader.vue'
import SiteFooter from './components/SiteFooter.vue'
import { updateReady } from './services/updates.js'

const { t, locale } = useI18n()
const route = useRoute()
const main = ref(null)
const offline = ref(!navigator.onLine)
let firstNavigation = true

function reload() { location.reload() }
function setOnline() { offline.value = false }
function setOffline() { offline.value = true }
onMounted(() => {
  addEventListener('online', setOnline)
  addEventListener('offline', setOffline)
})
onBeforeUnmount(() => {
  removeEventListener('online', setOnline)
  removeEventListener('offline', setOffline)
})

watch(
  [() => route.meta.title, () => route.path, locale],
  ([title, path]) => {
    if (path === '/') {
      document.title = t('meta.title')
      return
    }
    const brand = locale.value === 'ja' ? '継手' : 'Tsugite 継手'
    document.title = title ? `${t(title)} · ${brand}` : brand
  },
  { immediate: true },
)

// Move focus to the main region after navigation so screen readers announce it.
watch(
  () => route.fullPath,
  () => {
    if (firstNavigation) {
      firstNavigation = false
      return
    }
    requestAnimationFrame(() => main.value?.focus({ preventScroll: true }))
  },
)
</script>

<template>
  <a class="skip-link" href="#main" @click.prevent="main?.focus()">{{ t('common.skip') }}</a>
  <AppHeader />
  <p v-if="offline" class="offline small muted" role="status">{{ t('common.offline') }}</p>
  <p v-if="updateReady" class="update small" role="status">
    {{ t('common.updateReady') }}
    <button type="button" class="quiet" @click="reload">{{ t('common.reload') }}</button>
  </p>
  <main id="main" ref="main" tabindex="-1">
    <RouterView v-slot="{ Component, route: r }">
      <Transition name="fade" mode="out-in">
        <component :is="Component" :key="r.fullPath" />
      </Transition>
    </RouterView>
  </main>
  <SiteFooter />
</template>

<style scoped>
main:focus { outline: none; }
.offline { text-align: center; margin: 0.5rem 0 0; }
.update { display: flex; flex-wrap: wrap; gap: 0.5rem 0.75rem; align-items: center; justify-content: center; margin: 0.5rem 1rem 0; }
</style>
