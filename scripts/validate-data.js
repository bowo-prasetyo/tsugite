#!/usr/bin/env node
// Validates the community-editable data in public/data (design §1.3).
// Run with: npm run validate:data
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

export const LANGUAGES = ['en', 'ja', 'id']
export const MAX_PROMPT_LENGTH = 200

const isNonEmpty = (v) => typeof v === 'string' && v.trim().length > 0

export function validatePrompts(prompts) {
  const errors = []
  if (!Array.isArray(prompts) || prompts.length === 0) return ['prompts.json: must be a non-empty array']
  const seen = new Set()
  prompts.forEach((p, i) => {
    const where = `prompts.json[${i}]${p?.id ? ` (${p.id})` : ''}`
    if (!isNonEmpty(p?.id) || !/^[a-z0-9-]+$/.test(p.id)) errors.push(`${where}: id must be lowercase letters, digits and dashes`)
    else if (seen.has(p.id)) errors.push(`${where}: duplicate id`)
    else seen.add(p.id)
    if (!isNonEmpty(p?.theme)) errors.push(`${where}: theme is required`)
    for (const lang of LANGUAGES) {
      const text = p?.text?.[lang]
      if (!isNonEmpty(text)) errors.push(`${where}: text.${lang} is required`)
      else if (text.length > MAX_PROMPT_LENGTH) errors.push(`${where}: text.${lang} is longer than ${MAX_PROMPT_LENGTH} characters`)
    }
  })
  return errors
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]
if (isMain) {
  const root = join(dirname(fileURLToPath(import.meta.url)), '..')
  const read = (name) => JSON.parse(readFileSync(join(root, 'public/data', name), 'utf8'))
  const errors = validatePrompts(read('prompts.json'))
  if (errors.length) {
    for (const e of errors) console.error(`✗ ${e}`)
    process.exit(1)
  }
  console.log('✓ public/data is valid')
}
