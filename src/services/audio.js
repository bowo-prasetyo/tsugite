// Sound textures for the collage (PHASE4.md §5), adapted from Engawa
// (src/services/audio.js): crossfaded noise loops, a slow fade in and out,
// and nothing plays until the visitor presses Play. Everything is
// synthesized in the browser; no audio files are downloaded.

import { seeded } from './collage.js'

export const TEXTURES = ['rain', 'brush', 'train', 'clack']

/** Each preset's textures and their levels (0–1). */
export const PRESETS = {
  quiet: {},
  'rain-on-paper': { rain: 0.8, brush: 0.25 },
  'morning-sweep': { brush: 0.8, clack: 0.25 },
  'night-train': { train: 0.85, rain: 0.3 },
  workshop: { clack: 0.7, brush: 0.45 },
}

const TEXTURE_GAIN = { rain: 0.5, brush: 0.55, train: 0.6, clack: 0.45 }
const LOOP_SECONDS = { rain: [7.3, 11.1], brush: [9.7], train: [12.4], clack: [10.9] }
const FADE_SECONDS = 3

/** Mix the tail of a buffer into its head so it loops without a click (from Engawa). */
export function crossfadeLoop(data, fadeSamples) {
  const length = data.length - fadeSamples
  const out = new Float32Array(length)
  out.set(data.subarray(0, length))
  for (let i = 0; i < fadeSamples; i++) {
    const w = i / fadeSamples
    out[i] = data[i] * w + data[length + i] * (1 - w)
  }
  return out
}

function normalize(data, peak = 0.8) {
  let max = 0
  for (let i = 0; i < data.length; i++) max = Math.max(max, Math.abs(data[i]))
  if (max > 0) for (let i = 0; i < data.length; i++) data[i] *= peak / max
  return data
}

/** Add a decaying burst of noise (a droplet, a click) at `start`. */
function burst(data, start, decaySamples, amp, random) {
  const span = Math.min(data.length - start, Math.floor(decaySamples * 6))
  for (let i = 0; i < span; i++) data[start + i] += (random() * 2 - 1) * amp * Math.exp(-i / decaySamples)
}

/** Soft rain: pink-ish noise with sparse droplets (Engawa's rain). */
export function synthRain(length, sampleRate, random = Math.random) {
  const data = new Float32Array(length)
  let b0 = 0, b1 = 0, b2 = 0
  for (let i = 0; i < length; i++) {
    const white = random() * 2 - 1
    b0 = 0.99765 * b0 + white * 0.099046
    b1 = 0.963 * b1 + white * 0.2965164
    b2 = 0.57 * b2 + white * 1.0526913
    data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.05
  }
  const drops = Math.floor((length / sampleRate) * 7)
  for (let d = 0; d < drops; d++) {
    burst(data, Math.floor(random() * length), sampleRate * (0.002 + random() * 0.006), 0.05 + random() * 0.25, random)
  }
  return normalize(data)
}

/** Brush strokes on paper, or a broom on stone: band-limited noise swells. */
export function synthBrush(length, sampleRate, random = Math.random) {
  const data = new Float32Array(length)
  let at = Math.floor(random() * sampleRate * 0.5)
  while (at < length) {
    const seconds = 0.5 + random() * 1.1
    const span = Math.min(length - at, Math.floor(seconds * sampleRate))
    const amp = 0.4 + random() * 0.6
    let low = 0
    let prev = 0
    for (let i = 0; i < span; i++) {
      const white = random() * 2 - 1
      low += 0.18 * (white - low) // remove the deepest rumble...
      const high = white - low
      prev += 0.55 * (high - prev) // ...and the hiss, leaving a soft swish
      const t = i / span
      const envelope = Math.sin(Math.PI * t) ** 2 * (1 - 0.4 * t)
      data[at + i] += prev * amp * envelope
    }
    at += span + Math.floor(sampleRate * (0.6 + random() * 1.8))
  }
  return normalize(data, 0.7)
}

/** A distant train: a low, slowly swelling hum and paired wheel clacks. */
export function synthTrain(length, sampleRate, random = Math.random) {
  const data = new Float32Array(length)
  const seconds = length / sampleRate
  // Whole cycles over the buffer, so the hum loops cleanly.
  const cycles = (f) => Math.max(1, Math.round(f * seconds)) / seconds
  const hum = [[cycles(46), 0.5], [cycles(46.7), 0.4], [cycles(92.3), 0.18], [cycles(137.9), 0.07]]
  const swell = cycles(0.09)
  let brown = 0
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate
    let v = 0
    for (const [f, a] of hum) v += Math.sin(2 * Math.PI * f * t) * a
    brown = (brown + 0.02 * (random() * 2 - 1)) / 1.02
    data[i] = (v * 0.12 + brown * 2.5) * (0.7 + 0.3 * Math.sin(2 * Math.PI * swell * t))
  }
  // Ta-tan … ta-tan: two clacks a quarter second apart, every second or so.
  for (let at = sampleRate * 0.3; at < length; at += sampleRate * (1.05 + random() * 0.1)) {
    for (const offset of [0, 0.24]) {
      const start = Math.floor(at + offset * sampleRate)
      if (start < length) burst(data, start, sampleRate * 0.012, 0.18 + random() * 0.08, random)
    }
  }
  return normalize(data, 0.7)
}

/** Sparse wooden knocks: a short click and a resonant, quickly fading tone. */
export function synthClack(length, sampleRate, random = Math.random) {
  const data = new Float32Array(length)
  let at = Math.floor(sampleRate * (0.4 + random()))
  while (at < length) {
    const knocks = random() < 0.35 ? 2 : 1
    for (let k = 0; k < knocks; k++) {
      const start = at + Math.floor(k * sampleRate * 0.18)
      if (start >= length) break
      const pitch = 620 + random() * 380
      const decay = sampleRate * (0.03 + random() * 0.02)
      const span = Math.min(length - start, Math.floor(decay * 7))
      const amp = 0.5 + random() * 0.5
      for (let i = 0; i < span; i++) {
        const env = Math.exp(-i / decay)
        data[start + i] += amp * env * (Math.sin((2 * Math.PI * pitch * i) / sampleRate) * 0.8 + Math.sin((2 * Math.PI * pitch * 2.6 * i) / sampleRate) * 0.25)
      }
      burst(data, start, sampleRate * 0.0015, amp * 0.6, random)
    }
    at += Math.floor(sampleRate * (2.2 + random() * 3.5))
  }
  return normalize(data, 0.8)
}

export const SYNTHS = { rain: synthRain, brush: synthBrush, train: synthTrain, clack: synthClack }

const FILTERS = {
  rain: { type: 'lowpass', frequency: 3200 },
  brush: { type: 'bandpass', frequency: 1800, Q: 0.6 },
  train: { type: 'lowpass', frequency: 1400 },
  clack: { type: 'lowpass', frequency: 5000 },
}

const clamp = (value) => Math.min(1, Math.max(0, Number(value) || 0))

/** The collage soundscape: one preset at a time, at one volume. */
export class CollageSound {
  constructor({ seed = 'tsugite' } = {}) {
    this.ctx = null
    this.master = null
    this.layers = {}
    this.volume = 0.6
    this.preset = 'quiet'
    this.seed = seed
  }

  get supported() {
    return typeof globalThis.AudioContext === 'function' || typeof globalThis.webkitAudioContext === 'function'
  }

  get playing() {
    return this.ctx?.state === 'running' && this.preset !== 'quiet'
  }

  /** Play a preset. Call from a click: browsers only start audio after a gesture. */
  async play(preset) {
    if (!this.supported || !PRESETS[preset]) return false
    if (!this.ctx) this.#build()
    if (this.ctx.state !== 'running') await this.ctx.resume()
    this.preset = preset
    const now = this.ctx.currentTime
    for (const texture of TEXTURES) {
      const level = PRESETS[preset][texture] ?? 0
      if (level > 0 && !this.layers[texture].started) this.#loop(texture)
      this.layers[texture].gain.gain.setTargetAtTime(level ** 2 * TEXTURE_GAIN[texture], now, 0.8)
    }
    this.master.gain.cancelScheduledValues(now)
    this.master.gain.setValueAtTime(this.master.gain.value, now)
    this.master.gain.linearRampToValueAtTime(this.volume, now + FADE_SECONDS)
    return true
  }

  /** Fade out, then suspend to save battery. */
  async stop() {
    if (!this.ctx) return
    const now = this.ctx.currentTime
    this.master.gain.cancelScheduledValues(now)
    this.master.gain.setValueAtTime(this.master.gain.value, now)
    this.master.gain.linearRampToValueAtTime(0, now + 1.2)
    await new Promise((resolve) => setTimeout(resolve, 1300))
    if (this.ctx.state === 'running') await this.ctx.suspend()
  }

  /** Stop at once and let the audio graph go. */
  async close() {
    const ctx = this.ctx
    this.ctx = null
    this.layers = {}
    if (ctx && ctx.state !== 'closed') await ctx.close()
  }

  setVolume(value) {
    this.volume = clamp(value)
    if (this.ctx?.state === 'running') this.master.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.3)
  }

  #build() {
    const Ctx = globalThis.AudioContext ?? globalThis.webkitAudioContext
    this.ctx = new Ctx()
    this.master = this.ctx.createGain()
    this.master.gain.value = 0
    this.master.connect(this.ctx.destination)
    for (const texture of TEXTURES) {
      const gain = this.ctx.createGain()
      gain.gain.value = 0
      gain.connect(this.master)
      const filter = this.ctx.createBiquadFilter()
      Object.assign(filter, { type: FILTERS[texture].type })
      filter.frequency.value = FILTERS[texture].frequency
      if (FILTERS[texture].Q) filter.Q.value = FILTERS[texture].Q
      filter.connect(gain)
      this.layers[texture] = { gain, filter, started: false }
    }
  }

  /** Render a texture once into looping stereo buffers. */
  #loop(texture) {
    const { ctx } = this
    const layer = this.layers[texture]
    layer.started = true
    const fade = Math.floor(ctx.sampleRate * 0.5)
    LOOP_SECONDS[texture].forEach((seconds, n) => {
      const frames = Math.floor(ctx.sampleRate * seconds)
      const buffer = ctx.createBuffer(2, frames, ctx.sampleRate)
      for (let ch = 0; ch < 2; ch++) {
        const random = seeded(`${this.seed}:${texture}:${n}:${ch}`)
        buffer.copyToChannel(crossfadeLoop(SYNTHS[texture](frames + fade, ctx.sampleRate, random), fade), ch)
      }
      const source = ctx.createBufferSource()
      source.buffer = buffer
      source.loop = true
      source.connect(layer.filter)
      source.start()
    })
  }
}
