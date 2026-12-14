<script setup>
import { useI18n } from '../i18n/index.js'
import TsugiteMark from '../components/TsugiteMark.vue'
const { t } = useI18n()
</script>

<template>
  <div class="page">
    <TsugiteMark :size="64" class="mark" />
    <h1>{{ t('about.title') }}</h1>
    <p>{{ t('about.p1') }}</p>
    <p>{{ t('about.p2') }}</p>
    <p>{{ t('about.p3') }}</p>
    <h2>{{ t('about.privacyTitle') }}</h2>
    <p>{{ t('about.privacy1') }}</p>
    <p>{{ t('about.privacy2') }}</p>
    <h2>{{ t('about.siblingTitle') }}</h2>
    <p>{{ t('about.sibling') }}</p>
    <h2>{{ t('about.companionsTitle') }}</h2>
    <p>{{ t('about.companions') }}</p>
    <p class="small muted">
      {{ t('about.source') }}
      <a href="https://github.com/bowo-prasetyo/tsugite" rel="noopener">{{ t('about.sourceLink') }}</a>
    </p>
  </div>
</template>

<style scoped>
.mark { color: var(--text); margin-bottom: 1rem; }
h2 { margin-top: 2rem; }
</style>
