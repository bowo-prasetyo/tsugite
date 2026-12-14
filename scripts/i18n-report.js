#!/usr/bin/env node
// Reports translated-string coverage (adapted from Engawa). Missing keys are
// enforced by tests/i18n.test.js; this is an at-a-glance summary.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import en from '../src/i18n/en.js'
import ja from '../src/i18n/ja.js'
import id from '../src/i18n/id.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')
const leaves = (node) => (typeof node === 'string' ? [node] : Object.values(node ?? {}).flatMap(leaves))
for (const [locale, dictionary] of Object.entries({ en, ja, id })) {
  const values = leaves(dictionary)
  const translated = values.filter((v) => v.trim()).length
  console.log(`interface     ${locale}: ${translated}/${values.length}`)
}
const prompts = JSON.parse(readFileSync(join(root, 'public/data/prompts.json'), 'utf8'))
for (const locale of ['en', 'ja', 'id']) {
  const present = prompts.filter((p) => p.text?.[locale]?.trim()).length
  console.log(`prompts       ${locale}: ${present}/${prompts.length}`)
}
