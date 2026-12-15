import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { FORMATS, NARROW_BELOW, WIDTH, keepsakeHtml, layoutCollage, paint, piecesOf, seamPoints, seeded, slug, toSvg, wrapText } from '../src/services/collage.js'

// A fake measure: Japanese characters are a full em, everything else half.
const measure = (text, size) => [...text].reduce((w, c) => w + (/[　-鿿]/.test(c) ? size : size / 2), 0)

const base = {
  key: 'work-1',
  title: 'Golden crescent',
  date: 'December 14, 2026',
  pieces: [
    { id: 'a', text: 'Leaves swept clean before the first train, and the vending machine light flickered on.' },
    { id: 'b', text: '雨上がりの路地に、鉄のにおいが残っていた。' },
    { id: 'c', text: 'first snow\nno one has walked here yet' },
  ],
  seams: [{ joint: 'gold', note: 'Both tidied something no one asked them to.' }, { joint: 'notch', note: '' }],
  closingLine: 'Warm steel.',
  measure,
}

describe('wrapText', () => {
  it('breaks Latin text between words', () => {
    const lines = wrapText('one two three four five six', 60, 20, measure)
    expect(lines.length).toBeGreaterThan(1)
    expect(lines.every((l) => measure(l, 20) <= 60)).toBe(true)
    expect(lines.join(' ')).toBe('one two three four five six')
  })
  it('breaks Japanese between characters, never before closing punctuation', () => {
    const lines = wrapText('雨上がりの路地に、鉄のにおい。', 8 * 10, 10, measure)
    expect(lines.join('')).toBe('雨上がりの路地に、鉄のにおい。')
    expect(lines.every((l) => !/^[、。]/.test(l))).toBe(true)
    expect(lines[0]).toBe('雨上がりの路地に、') // the comma stays with its line
  })
  it('carries a character down rather than start a line with a small kana or ー', () => {
    // Eight characters of room: っ would start line two, so 残 goes with it.
    const lines = wrapText('鉄のにおいが残っていた', 7 * 10, 10, measure)
    expect(lines.join('')).toBe('鉄のにおいが残っていた')
    expect(lines.every((l) => !/^[っー]/.test(l))).toBe(true)
    expect(lines.every((l) => measure(l, 10) <= 70)).toBe(true)
    expect(lines[1].startsWith('残っ')).toBe(true)
    expect(wrapText('コーヒーとケーキ', 30, 10, measure).every((l) => !l.startsWith('ー'))).toBe(true)
  })
  it('keeps a stanza’s own line breaks', () => {
    expect(wrapText('first snow\nno one', 1000, 10, measure)).toEqual(['first snow', 'no one'])
  })
})

describe('layoutCollage', () => {
  for (const format of ['wide', 'narrow'])
  for (const layout of ['column', 'stagger', 'scatter']) {
    it(`${format} ${layout}: pieces stay on the paper, in order, without overlapping`, () => {
      const g = layoutCollage({ ...base, format, settings: { layout } })
      const m = FORMATS[format]
      expect(g.width).toBe(m.width)
      expect(g.pieces.map((p) => p.id)).toEqual(['a', 'b', 'c'])
      for (const [i, p] of g.pieces.entries()) {
        expect(p.x).toBeGreaterThanOrEqual(0)
        expect(p.x + p.w).toBeLessThanOrEqual(g.width)
        if (i) expect(p.y).toBeGreaterThan(g.pieces[i - 1].y + g.pieces[i - 1].h)
        for (const line of p.lines) {
          // Closing punctuation may hang past the margin rather than start a line.
          const body = line.text.replace(/[、。，．]$/, '')
          expect(measure(body, m.textSize)).toBeLessThanOrEqual(p.w - 2 * m.piecePad)
        }
      }
      expect(g.height).toBeGreaterThan(g.pieces.at(-1).y + g.pieces.at(-1).h)
    })
  }
  it('draws one seam between each pair, across the width they share, in the gap', () => {
    const g = layoutCollage({ ...base, settings: { layout: 'stagger' } })
    expect(g.seams.map((s) => s.joint)).toEqual(['gold', 'notch'])
    g.seams.forEach((seam, i) => {
      const [above, below] = [g.pieces[i], g.pieces[i + 1]]
      const xs = seam.points.map(([x]) => x)
      expect(Math.min(...xs)).toBeGreaterThanOrEqual(Math.max(above.x, below.x))
      expect(Math.max(...xs)).toBeLessThanOrEqual(Math.min(above.x + above.w, below.x + below.w))
      for (const [, y] of seam.points) {
        expect(y).toBeGreaterThan(above.y + above.h - 10)
        expect(y).toBeLessThan(below.y)
      }
    })
  })
  it('shows seam notes only when asked', () => {
    expect(layoutCollage({ ...base }).seams[0].note.lines.join(' ')).toBe('Both tidied something no one asked them to.')
    expect(layoutCollage({ ...base, settings: { showNotes: false } }).seams[0].note).toBeNull()
    expect(layoutCollage({ ...base }).seams[1].note).toBeNull() // no note written
  })
  it('is the same every time for the same work, and differs between works', () => {
    const one = layoutCollage({ ...base, settings: { layout: 'scatter', paper: 'washi' } })
    expect(layoutCollage({ ...base, settings: { layout: 'scatter', paper: 'washi' } })).toEqual(one)
    expect(layoutCollage({ ...base, key: 'work-2', settings: { layout: 'scatter' } }).pieces.map((p) => p.x)).not.toEqual(one.pieces.map((p) => p.x))
    expect(one.pieces.some((p) => p.rotate !== 0)).toBe(true)
    expect(Math.max(...one.pieces.map((p) => Math.abs(p.rotate)))).toBeLessThanOrEqual(1.5)
  })
  it('has a texture for each paper', () => {
    for (const paper of ['washi', 'hinoki', 'sumi']) expect(layoutCollage({ ...base, settings: { paper } }).texture.length).toBeGreaterThan(10)
  })
  it('lays out a single piece with no seams', () => {
    const g = layoutCollage({ ...base, pieces: [base.pieces[0]], seams: [] })
    expect(g.seams).toEqual([])
  })
})

describe('the narrow format', () => {
  it('is the wide collage when no format is asked for', () => {
    expect(layoutCollage({ ...base })).toEqual(layoutCollage({ ...base, format: 'wide' }))
    expect(WIDTH).toBe(720)
    expect(layoutCollage({ ...base, format: 'unknown' }).width).toBe(720)
  })
  it('keeps text readable on a phone, where the wide collage would not', () => {
    const phone = 340 // room for the collage on a 390 px phone
    const shown = (format) => (FORMATS[format].textSize * Math.min(phone, FORMATS[format].width * 1.15)) / FORMATS[format].width
    expect(shown('wide')).toBeLessThan(9)
    expect(shown('narrow')).toBeGreaterThanOrEqual(15)
    expect(NARROW_BELOW).toBeGreaterThan(FORMATS.narrow.width)
  })
  it('lays the same pieces, seams and notes out, only narrower and taller', () => {
    const wide = layoutCollage({ ...base, settings: { layout: 'stagger' } })
    const narrow = layoutCollage({ ...base, format: 'narrow', settings: { layout: 'stagger' } })
    expect(narrow.format).toBe('narrow')
    expect(narrow.pieces.map((p) => p.id)).toEqual(wide.pieces.map((p) => p.id))
    expect(narrow.seams.map((s) => s.joint)).toEqual(wide.seams.map((s) => s.joint))
    expect(narrow.seams[0].note.lines.join(' ')).toBe('Both tidied something no one asked them to.')
    expect(narrow.height / narrow.width).toBeGreaterThan(wide.height / wide.width)
    for (const stroke of narrow.texture) for (const [x] of stroke.points) expect(x).toBeLessThanOrEqual(narrow.width + 40)
  })
  it('draws with its own sizes, in the SVG and on the canvas', () => {
    const g = layoutCollage({ ...base, format: 'narrow' })
    expect(toSvg(g)).toContain('viewBox="0 0 360 ')
    expect(toSvg(g)).toContain(`font-size="${FORMATS.narrow.textSize}"`)
    const fonts = []
    const ctx = new Proxy({}, {
      get: (target, name) => (name in target ? target[name] : () => {}),
      set: (target, name, value) => { if (name === 'font') fonts.push(value); target[name] = value; return true },
    })
    paint(ctx, g, 2)
    expect(fonts).toContain(`${FORMATS.narrow.textSize}px ${"'Shippori Mincho', 'Hiragino Mincho ProN', 'Yu Mincho', serif"}`)
  })
})

describe('seams', () => {
  const random = seeded('x')
  it('take the shape of their joint', () => {
    expect(seamPoints('plain', 0, 100, 50, random)).toEqual([[0, 50], [100, 50]])
    const gold = seamPoints('gold', 0, 200, 50, random)
    expect(gold.length).toBeGreaterThan(4)
    expect(gold.some(([, y]) => y !== 50)).toBe(true)
    const notch = seamPoints('notch', 0, 200, 50, random)
    expect(notch.some(([, y]) => y < 50)).toBe(true) // the dovetail rises from the line
  })
})

describe('toSvg', () => {
  const g = layoutCollage({ ...base, pieces: [{ id: 'x', text: '<script>alert(1)</script> & "quotes"' }, base.pieces[1]] })
  const svg = toSvg(g, { label: 'A <b>title</b>', description: 'desc', animate: true })
  it('escapes every piece of visitor text', () => {
    expect(svg).not.toContain('<script>')
    expect(svg).not.toContain('<b>')
    expect(svg).toContain('&lt;script&gt;alert(1)&lt;/script&gt;')
    expect(svg).toContain('&amp;')
  })
  it('is an accessible image', () => {
    expect(svg).toMatch(/^<svg [^>]*role="img" aria-labelledby="collage-title collage-desc"/)
    expect(svg).toContain('<title id="collage-title">A &lt;b&gt;title&lt;/b&gt;</title>')
  })
  it('needs no inline styles, which the CSP forbids, and rests with seams fully drawn', () => {
    expect(svg).not.toMatch(/ style="/)
    expect(svg).toContain('class="seam-line" pathLength="100" stroke-dasharray="100 100"')
    expect(svg).not.toContain('stroke-dashoffset') // only the animation moves it
  })
  it('the draw-in is an animation, which reduced motion turns off', () => {
    const view = readFileSync('src/views/CollageStudioView.vue', 'utf8')
    expect(view).toMatch(/svg\.animate \.seam-line \{\s*animation:/)
    const css = readFileSync('src/styles/sanctuary.css', 'utf8')
    expect(css).toMatch(/prefers-reduced-motion: reduce\)[\s\S]*animation: none !important/)
  })
})

describe('paint', () => {
  it('draws the same geometry through the canvas API, text included', () => {
    const calls = []
    const ctx = new Proxy({}, {
      get: (target, name) => (name in target ? target[name] : (...args) => calls.push([name, ...args])),
      set: (target, name, value) => ((target[name] = value), true),
    })
    const g = layoutCollage({ ...base, settings: { paper: 'sumi' } })
    paint(ctx, g, 2)
    expect(calls[0]).toEqual(['save'])
    expect(calls).toContainEqual(['scale', 2, 2])
    const texts = calls.filter(([n]) => n === 'fillText').map(([, t]) => t)
    expect(texts).toContain('Golden crescent')
    expect(texts).toContain('first snow')
    expect(ctx.font).toMatch(/Shippori Mincho/)
  })
})

describe('a keepsake with both formats', () => {
  const html = keepsakeHtml(layoutCollage({ ...base }), {
    title: 'Golden crescent',
    words: ['Leaves swept'],
    madeWith: 'Made with Tsugite',
    fontDataUrl: 'data:font/woff2;base64,AAAA',
    narrow: layoutCollage({ ...base, format: 'narrow' }),
  })
  it('carries both and lets the screen choose, without a script', () => {
    expect(html.match(/<svg /g)).toHaveLength(2)
    expect(html).toContain('class="wide"')
    expect(html).toContain('class="narrow"')
    expect(html).toContain(`@media (max-width:${NARROW_BELOW - 1}px){svg.wide{display:none}svg.narrow{display:block}}`)
    expect(html).not.toMatch(/<script/i)
  })
  it('gives each image its own accessible name, and embeds the font once', () => {
    expect(html).toContain('aria-labelledby="wide-title wide-desc"')
    expect(html).toContain('aria-labelledby="narrow-title narrow-desc"')
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1])
    expect(new Set(ids).size).toBe(ids.length)
    expect(html.split('data:font/woff2;base64,AAAA')).toHaveLength(2)
  })
})

describe('keepsakeHtml', () => {
  const g = layoutCollage({ ...base })
  const html = keepsakeHtml(g, {
    lang: 'ja',
    title: 'Golden <crescent>',
    words: ['Leaves swept', '雨上がり'],
    madeWith: 'Made with Tsugite',
    generatedNote: 'Parts were drafted with AI help.',
    fontDataUrl: 'data:font/woff2;base64,AAAA',
  })
  it('is one file with no scripts and nothing fetched from elsewhere', () => {
    expect(html).not.toMatch(/<script/i)
    expect(html).not.toMatch(/(src|href)=["']?https?:/i)
    expect(html.replace('http://www.w3.org/2000/svg', '')).not.toMatch(/https?:\/\//)
    expect(html).toContain("default-src 'none'")
  })
  it('embeds its font, its words and its labels', () => {
    expect(html).toContain('<html lang="ja">')
    expect(html).toContain("src:url(data:font/woff2;base64,AAAA)")
    expect(html).toContain('<title>Golden &lt;crescent&gt;</title>')
    expect(html).toContain('<p>雨上がり</p>')
    expect(html).toContain('Parts were drafted with AI help.')
  })
})

describe('piecesOf', () => {
  it('takes the fragments in order and the binding of each pair, skipping deleted ones', () => {
    const work = { fragmentIds: ['a', 'gone', 'b', 'c'] }
    const fragments = new Map([['a', { id: 'a', text: 'A' }], ['b', { id: 'b', text: 'B' }], ['c', { id: 'c', text: 'C' }]])
    const bindings = [
      { id: 'ab', fromFragmentId: 'a', toFragmentId: 'b', joint: 'gold', seamNote: 'n' },
      { id: 'bc', fromFragmentId: 'b', toFragmentId: 'c', joint: 'plain', seamNote: '' },
    ]
    expect(piecesOf(work, fragments, bindings)).toEqual({
      pieces: [{ id: 'a', text: 'A' }, { id: 'b', text: 'B' }, { id: 'c', text: 'C' }],
      seams: [{ bindingId: 'ab', joint: 'gold', note: 'n' }, { bindingId: 'bc', joint: 'plain', note: '' }],
    })
  })
})

describe('slug', () => {
  it('makes a file name from a title', () => {
    expect(slug('Golden Crescent, by the Vending Machine!')).toBe('golden-crescent-by-the-vending-machine')
    expect(slug('ガジュマルの下の井戸')).toBe('ガジュマルの下の井戸')
    expect(slug('Café')).toBe('cafe')
    expect(slug('!!!')).toBe('')
  })
})
