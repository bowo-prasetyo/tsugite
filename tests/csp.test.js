import { describe, expect, it } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { CSP } from '../vite.config.js'

const directive = (name) => CSP.split(';').map((d) => d.trim()).find((d) => d.startsWith(`${name} `))

describe('content security policy', () => {
  it('keeps every request on this origin', () => {
    expect(directive('connect-src')).toBe("connect-src 'self'")
    expect(directive('default-src')).toBe("default-src 'self'")
    expect(directive('script-src')).toBe("script-src 'self'")
    expect(CSP).not.toMatch(/https?:|unsafe-eval|unsafe-inline|\*/)
  })
  it('the app code fetches nothing from another origin', () => {
    const files = readdirSync('src', { recursive: true }).filter((f) => /\.(js|vue)$/.test(f))
    for (const file of files) {
      const source = readFileSync(`src/${file}`, 'utf8')
      expect(source, file).not.toMatch(/fetch\(\s*['"`]https?:/)
      expect(source, file).not.toMatch(/new (WebSocket|EventSource)\(/)
    }
  })
})
