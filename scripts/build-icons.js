#!/usr/bin/env node
// Renders the PNG app icons from public/icon.svg with the Chromium that
// Playwright provides. Run after changing the icon: npm run icons
// (needs `playwright` available; it is not a project dependency).
import { readFileSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const { chromium } = createRequire(import.meta.url)('playwright')
const svg = readFileSync(join(root, 'public/icon.svg'), 'utf8')
// The maskable icon fills the whole square; its mark sits inside the 80% safe zone.
const maskable = svg.replace('rx="14"', 'rx="0"').replace(/<path/g, '<path transform="translate(6.4 6.4) scale(0.8)"')

const targets = [
  ['icon-32.png', 32, svg],
  ['apple-touch-icon.png', 180, svg.replace('rx="14"', 'rx="0"')],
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
await browser.close()
