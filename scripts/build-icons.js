#!/usr/bin/env node
// Renders the PNG app icons from public/icon.svg, and the link-preview image
// public/social-preview.png from docs/brand/social-preview.svg, with the Chromium that
// Playwright provides. Run after changing the icon: npm run icons
// (needs `playwright` available; it is not a project dependency).
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { chromium } = createRequire(import.meta.url)('playwright')
const svg = readFileSync(join(root, 'public/icon.svg'), 'utf8')
// Full-bleed variants: the platform applies its own mask, so the tile loses its
// corners and the mark shrinks to stay inside the safe zone (80% for maskable).
const fullBleed = (scale) =>
  svg
    .replace('rx="14"', 'rx="0"')
    .replace('transform="translate(6.4 6.4) scale(0.8)"', `transform="translate(${32 - 32 * scale} ${32 - 32 * scale}) scale(${scale})"`)
const maskable = fullBleed(0.62)

const targets = [
  ['icon-32.png', 32, svg],
  ['apple-touch-icon.png', 180, fullBleed(0.72)],
  ['icon-192.png', 192, svg],
  ['icon-512.png', 512, svg],
  ['icon-maskable-512.png', 512, maskable],
]

const browser = await chromium.launch()
const page = await browser.newPage()
for (const [name, size, source] of targets) {
  await page.setViewportSize({ width: size, height: size })
  const sized = source.replace('<svg ', `<svg width="${size}" height="${size}" `)
  await page.setContent(`<style>html,body{margin:0;background:transparent}</style>${sized}`)
  writeFileSync(join(root, 'public', name), await page.locator('svg').screenshot({ omitBackground: true }))
  console.log(`public/${name}`)
}

// The preview uses the self-hosted Shippori Mincho subset, so its Japanese
// renders the same on any machine. Run `npm run fonts` first if strings changed.
const font = (weight) =>
  `@font-face{font-family:'Shippori Mincho';font-weight:${weight};src:url(data:font/woff2;base64,${readFileSync(
    join(root, `src/assets/fonts/shippori-mincho-${weight}.woff2`),
  ).toString('base64')}) format('woff2')}`
const preview = readFileSync(join(root, 'docs/brand/social-preview.svg'), 'utf8').replace('<svg ', '<svg width="1280" height="640" ')
await page.setViewportSize({ width: 1280, height: 640 })
await page.setContent(`<style>${font(400)}${font(600)}html,body{margin:0}</style>${preview}`)
await page.evaluate(() => document.fonts.ready)
writeFileSync(join(root, 'public/social-preview.png'), await page.locator('svg').screenshot())
console.log('public/social-preview.png')
await browser.close()
