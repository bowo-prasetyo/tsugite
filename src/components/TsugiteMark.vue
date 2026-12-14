<script setup>
// Tsugite's mark (docs/BRAND.md): a pillar of three timbers, like the soko tatal
// bound from shavings, joined at stepped seams filled with kintsugi gold.
// The same drawing as public/icon.svg, in the page's colours.
import { useId } from 'vue'

defineProps({ size: { type: Number, default: 32 } })
const SEAMS = 'M16 27H36V23H48M16 45H28V41H48'
const maskId = `tsugite-seams-${useId().replace(/[^a-z0-9-]/gi, '-')}`
</script>

<template>
  <svg class="tsugite-mark" :width="size" :height="size" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <mask :id="maskId">
      <rect width="64" height="64" fill="#fff" />
      <path :d="SEAMS" fill="none" stroke="#000" stroke-width="7" />
    </mask>
    <rect x="16" y="8" width="32" height="48" rx="1.5" fill="currentColor" :mask="`url(#${maskId})`" />
    <path class="seam" :d="SEAMS" fill="none" stroke-width="3.5" />
  </svg>
</template>

<style scoped>
.tsugite-mark {
  flex: none;
  color: var(--text);
}
/* The seams stay the bright gold of the icon in both themes: they are a graphic, not text. */
.seam {
  stroke: var(--kin-night);
}
</style>
