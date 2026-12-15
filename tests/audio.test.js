import { afterEach, describe, expect, it, vi } from 'vitest'
import { CollageSound, PRESETS, SYNTHS, TEXTURES, crossfadeLoop } from '../src/services/audio.js'
import { seeded } from '../src/services/collage.js'
import { SOUND_PRESETS } from '../src/services/storage.js'

const RATE = 8000

describe('textures', () => {
  for (const [name, synth] of Object.entries(SYNTHS)) {
    it(`${name} is finite, within range, and not silent`, () => {
      const data = synth(RATE * 2, RATE, seeded(name))
      expect(data).toHaveLength(RATE * 2)
      let peak = 0
      let energy = 0
      for (const v of data) {
        expect(Number.isFinite(v)).toBe(true)
        peak = Math.max(peak, Math.abs(v))
        energy += v * v
      }
      expect(peak).toBeLessThanOrEqual(1)
      expect(Math.sqrt(energy / data.length)).toBeGreaterThan(0.005)
    })
    it(`${name} is the same for the same seed`, () => {
      expect(synth(RATE, RATE, seeded('x'))).toEqual(synth(RATE, RATE, seeded('x')))
    })
  }
  it('every preset names known textures at sensible levels, and matches storage', () => {
    expect(Object.keys(PRESETS).sort()).toEqual([...SOUND_PRESETS].sort())
    expect(Object.keys(PRESETS.quiet)).toEqual([])
    for (const levels of Object.values(PRESETS)) {
      for (const [texture, level] of Object.entries(levels)) {
        expect(TEXTURES).toContain(texture)
        expect(level).toBeGreaterThan(0)
        expect(level).toBeLessThanOrEqual(1)
      }
    }
  })
  it('loops join without a jump', () => {
    const data = Float32Array.from({ length: 1000 }, (_, i) => (i < 500 ? 0 : 1))
    const looped = crossfadeLoop(data, 100)
    expect(Math.abs(looped.at(-1) - looped[0])).toBeLessThan(0.05)
  })
})

/** A small stand-in for the Web Audio API that records what is started. */
function fakeAudio() {
  const started = []
  const param = () => ({ value: 0, setTargetAtTime: vi.fn(), cancelScheduledValues: vi.fn(), setValueAtTime: vi.fn(), linearRampToValueAtTime: vi.fn() })
  const node = (extra = {}) => ({ connect: vi.fn(), ...extra })
  class FakeContext {
    constructor() {
      this.state = 'suspended'
      this.sampleRate = RATE
      this.currentTime = 0
      this.destination = node()
      FakeContext.made++
    }
    resume() { this.state = 'running'; return Promise.resolve() }
    suspend() { this.state = 'suspended'; return Promise.resolve() }
    close() { this.state = 'closed'; return Promise.resolve() }
    createGain() { return node({ gain: param() }) }
    createBiquadFilter() { return node({ frequency: param(), Q: param() }) }
    createBuffer(channels, length) {
      const data = Array.from({ length: channels }, () => new Float32Array(length))
      return { getChannelData: (ch) => data[ch], copyToChannel: (source, ch) => data[ch].set(source.subarray(0, length)) }
    }
    createBufferSource() { return node({ start: () => started.push(this), loop: false, buffer: null }) }
    createStereoPanner() { return node({ pan: param() }) }
  }
  FakeContext.made = 0
  return { FakeContext, started }
}

describe('CollageSound', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })
  it('stays silent where Web Audio is missing', async () => {
    vi.stubGlobal('AudioContext', undefined)
    const sound = new CollageSound()
    expect(sound.supported).toBe(false)
    expect(await sound.play('rain-on-paper')).toBe(false)
  })
  it('builds nothing until played, then starts only the textures a preset uses', async () => {
    const { FakeContext, started } = fakeAudio()
    vi.stubGlobal('AudioContext', FakeContext)
    const sound = new CollageSound({ seed: 'w1' })
    expect(FakeContext.made).toBe(0)
    expect(sound.playing).toBe(false)
    expect(await sound.play('night-train')).toBe(true)
    expect(FakeContext.made).toBe(1)
    expect(sound.playing).toBe(true)
    expect(sound.layers.train.started && sound.layers.rain.started).toBe(true)
    expect(sound.layers.clack.started || sound.layers.brush.started).toBe(false)
    const count = started.length
    await sound.play('night-train') // already running: nothing new starts
    expect(started.length).toBe(count)
    expect(await sound.play('no-such-sound')).toBe(false)
  })
  it('fades out and suspends on stop, and lets go on close', async () => {
    vi.useFakeTimers()
    const { FakeContext } = fakeAudio()
    vi.stubGlobal('AudioContext', FakeContext)
    const sound = new CollageSound()
    await sound.play('workshop')
    const ctx = sound.ctx
    const stopping = sound.stop()
    expect(sound.master.gain.linearRampToValueAtTime).toHaveBeenLastCalledWith(0, expect.any(Number))
    await vi.advanceTimersByTimeAsync(1400)
    await stopping
    expect(ctx.state).toBe('suspended')
    expect(sound.playing).toBe(false)
    await sound.close()
    expect(ctx.state).toBe('closed')
    expect(sound.ctx).toBeNull()
  })
  it('keeps the volume between 0 and 1', () => {
    const sound = new CollageSound()
    sound.setVolume(4)
    expect(sound.volume).toBe(1)
    sound.setVolume('loud')
    expect(sound.volume).toBe(0)
  })
})
