<script setup>
// Two timbers meeting in a stepped joint, the seam traced in gold.
// The same drawing as public/icon.svg, in the page's colours.
defineProps({ size: { type: Number, default: 32 } })
</script>

<template>
  <svg class="tsugite-mark" :width="size" :height="size" viewBox="0 0 64 64" aria-hidden="true" focusable="false">
    <path d="M10 24H35V31H27V40H10Z" fill="currentColor" />
    <path d="M37 24H54V40H29V33H37Z" fill="currentColor" />
    <path d="M36 24V32H28V40" fill="none" stroke="var(--kin)" stroke-width="2" />
  </svg>
</template>
