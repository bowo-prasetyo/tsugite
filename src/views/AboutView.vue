<script setup>
import { useI18n } from '../i18n/index.js'
import TsugiteMark from '../components/TsugiteMark.vue'
import { siblingUrl } from '../services/siblings.js'
const { t, locale } = useI18n()
const SIBLINGS = ['engawa', 'ishizue', 'tsumugi']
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
    <p>{{ t('about.siblingIntro') }}</p>
    <ul class="siblings">
      <li v-for="app in SIBLINGS" :key="app">
        <a :href="siblingUrl(app, locale)">{{ t(`about.siblings.${app}.name`) }}</a>
        <span>{{ t(`about.siblings.${app}.text`) }}</span>
      </li>
    </ul>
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
.siblings { list-style: none; padding: 0; display: grid; gap: 0.75rem; }
.siblings a { display: inline-flex; align-items: center; min-height: 44px; font-family: var(--font-serif); font-weight: 600; }
.siblings span { display: block; }
</style>
