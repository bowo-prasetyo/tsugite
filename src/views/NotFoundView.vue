<script setup>
import { RouterLink } from 'vue-router'
import { useI18n } from '../i18n/index.js'
const { t } = useI18n()
</script>

<template>
  <div class="page">
    <h1>{{ t('notFound.title') }}</h1>
    <p>{{ t('notFound.body') }}</p>
    <RouterLink to="/">{{ t('notFound.home') }}</RouterLink>
  </div>
</template>
