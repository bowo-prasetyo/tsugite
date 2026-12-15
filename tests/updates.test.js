import { afterEach, describe, expect, it, vi } from 'vitest'
import { updateReady, watchForUpdates } from '../src/services/updates.js'

function setup({ controller = {}, registration = { update: vi.fn(() => Promise.resolve()) } } = {}) {
  const container = new EventTarget()
  container.controller = controller
  const target = new EventTarget()
  const doc = new EventTarget()
  doc.visibilityState = 'visible'
  let time = 0
  const reload = vi.fn()
  const stop = watchForUpdates({ container, registration, reload, target, doc, now: () => time })
  return {
    container, target, doc, reload, registration, stop,
    takeOver: () => container.dispatchEvent(new Event('controllerchange')),
    type: () => target.dispatchEvent(new Event('input')),
    show: (at) => { time = at; doc.dispatchEvent(new Event('visibilitychange')) },
  }
}

afterEach(() => { updateReady.value = false })

describe('watchForUpdates', () => {
  it('reloads quietly into a new version when nothing has been typed', () => {
    const s = setup()
    s.takeOver()
    expect(s.reload).toHaveBeenCalledTimes(1)
    s.takeOver()
    expect(s.reload).toHaveBeenCalledTimes(1) // never twice
    expect(updateReady.value).toBe(false)
  })
  it('offers a reload instead once something has been typed', () => {
    const s = setup()
    s.type()
    s.takeOver()
    expect(s.reload).not.toHaveBeenCalled()
    expect(updateReady.value).toBe(true)
  })
  it('does nothing on the very first install', () => {
    const s = setup({ controller: null })
    s.takeOver()
    expect(s.reload).not.toHaveBeenCalled()
    expect(updateReady.value).toBe(false)
  })
  it('asks for updates when the page comes back into view, at most hourly', async () => {
    const s = setup()
    s.show(10 * 60 * 1000)
    await Promise.resolve()
    expect(s.registration.update).not.toHaveBeenCalled()
    s.show(61 * 60 * 1000)
    await new Promise((r) => setTimeout(r))
    expect(s.registration.update).toHaveBeenCalledTimes(1)
    s.doc.visibilityState = 'hidden'
    s.show(200 * 60 * 1000)
    await new Promise((r) => setTimeout(r))
    expect(s.registration.update).toHaveBeenCalledTimes(1)
  })
  it('accepts the promise register() returns, and survives a failed check', async () => {
    const update = vi.fn(() => Promise.reject(new Error('offline')))
    const s = setup({ registration: Promise.resolve({ update }) })
    s.show(2 * 60 * 60 * 1000)
    await new Promise((r) => setTimeout(r))
    expect(update).toHaveBeenCalledTimes(1)
  })
  it('stops listening when asked', () => {
    const s = setup()
    s.stop()
    s.takeOver()
    expect(s.reload).not.toHaveBeenCalled()
  })
})

describe('the service worker', () => {
  it('takes over as soon as a new release is installed', async () => {
    const { readFileSync } = await import('node:fs')
    const config = readFileSync('vite.config.js', 'utf8')
    // With injectRegister: false the plugin leaves these off; see vite.config.js.
    expect(config).toMatch(/injectRegister: false/)
    expect(config).toMatch(/skipWaiting: true/)
    expect(config).toMatch(/clientsClaim: true/)
  })
})
