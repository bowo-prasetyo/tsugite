<script setup>
// Plain links to every language's page and to the sibling apps, on every view
// (PHASE1.md §14, copied from Engawa). The language switcher in the header is a <select>, which
// search engines do not follow; these are ordinary links they can.
import { useI18n } from '../i18n/index.js'
import { appRoot, pageLocale, pagePath } from '../i18n/pages.js'
import { SIBLINGS, instrumentsUrl, siblingUrl } from '../services/siblings.js'

const { t, locale, setLocale, LOCALES, messages } = useI18n()

function languageHref(target) {
  void locale.value // recompute after a switch, which moves the address
  return new URL(pagePath(target), appRoot(location.href, pageLocale())).href
}

// A plain click switches in place and keeps the current view; a click that
// asks for a new tab or window follows the link as usual.
function choose(event, target) {
  if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  event.preventDefault()
  setLocale(target)
}
</script>

<template>
  <footer class="site-footer small">
    <nav :aria-label="t('appearance.language')">
      <span class="muted">{{ t('appearance.language') }}</span>
      <ul>
        <li v-for="target in LOCALES" :key="target">
          <a
            :href="languageHref(target)"
            :hreflang="target"
            :lang="target"
            :aria-current="target === locale ? 'page' : undefined"
            @click="choose($event, target)"
          >{{ messages[target].meta.languageName }}</a>
        </li>
      </ul>
    </nav>
    <nav :aria-label="t('about.siblingTitle')">
      <span class="muted">{{ t('about.siblingTitle') }}</span>
      <ul>
        <li v-for="app in SIBLINGS" :key="app">
          <a :href="siblingUrl(app, locale)">{{ t(`about.siblings.${app}.name`) }}</a>
        </li>
      </ul>
    </nav>
    <p class="instruments">
      <a class="instruments-link" :href="instrumentsUrl(locale)"><svg class="instruments-mark" viewBox="0 0 24 24" width="14" height="14" aria-hidden="true" focusable="false"><circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2" /><path d="M12 12 17 6.5" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" /><circle cx="12" cy="12" r="2" fill="currentColor" /></svg>{{ t('about.instruments') }}</a>
    </p>
  </footer>
</template>

<style scoped>
.site-footer {
  max-width: var(--measure);
  margin: 0 auto;
  padding: 1.5rem;
  border-top: 1px solid var(--line);
  display: grid;
  gap: 0.75rem;
  text-align: center;
}
nav { display: flex; flex-wrap: wrap; justify-content: center; align-items: baseline; gap: 0.25rem 0.75rem; }
ul { display: flex; flex-wrap: wrap; justify-content: center; gap: 0.25rem 0.75rem; list-style: none; margin: 0; padding: 0; }
[aria-current='page'] { font-weight: 600; text-decoration: none; color: inherit; }
/* Instruments, the page of all Bowo Prasetyo's apps: a quiet line of its own. */
.instruments { margin: 0; }
.instruments a { white-space: nowrap; }
.instruments-mark { display: inline-block; vertical-align: -0.15em; margin-right: 0.3em; }
</style>
