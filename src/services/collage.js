// The kintsugi collage (PHASE4.md §4): a pure layout engine that turns a work
// into geometry, and two renderers that draw the same geometry as an SVG
// string (screen and keepsake) or onto a 2D canvas (PNG).

export const WIDTH = 720
const PAD = 48
const TITLE_SIZE = 26
const TITLE_LEAD = 36
const TEXT_SIZE = 17
const TEXT_LEAD = 30
const NOTE_SIZE = 13.5
const NOTE_LEAD = 20
const PIECE_PAD = 22
const SEAM_GAP = 34
export const FONT = "'Shippori Mincho', 'Hiragino Mincho ProN', 'Yu Mincho', serif"

export const PALETTES = {
  washi: { bg: '#f7f4eb', piece: '#fbf9f3', edge: '#d8d0bd', text: '#2b2a27', muted: '#5f5b52', plain: '#9b927f', gold: '#9a6b16', goldLight: '#d8a94a', indigo: '#2f4a72', notch: '#7a5a32', fibre: '#8c7f66' },
  hinoki: { bg: '#efe2c6', piece: '#f6eedc', edge: '#d4bf96', text: '#2e2618', muted: '#62543a', plain: '#a08b63', gold: '#93630f', goldLight: '#d6a542', indigo: '#2f4a72', notch: '#6e4f28', fibre: '#b39462' },
  sumi: { bg: '#1a1b1e', piece: '#24262a', edge: '#3b3e44', text: '#ece6d6', muted: '#b5ad9c', plain: '#6f6a60', gold: '#e0b25a', goldLight: '#f3d38c', indigo: '#9fb5d8', notch: '#c9a878', fibre: '#ece6d6' },
}

/** A small seeded generator (mulberry32), keyed by a string. */
export function seeded(key) {
  let h = 1779033703 ^ String(key).length
  for (const c of String(key)) h = Math.imul(h ^ c.codePointAt(0), 3432918353)
  let a = h >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const CJK = /[　-ヿ㐀-鿿豈-﫿＀-￯]/
// Characters a Japanese line must not start with (kinsoku).
const NO_START = /^[、。，．・：；？！ー」』）】〉》ぁぃぅぇぉっゃゅょゎァィゥェォッャュョヮ,.;:!?)\]}”’]/

function tokens(line) {
  const out = []
  let word = ''
  for (const char of line) {
    if (CJK.test(char)) {
      if (word) out.push(word)
      word = ''
      out.push(char)
    } else if (char === ' ') {
      out.push(`${word} `)
      word = ''
    } else word += char
  }
  if (word) out.push(word)
  return out
}

/**
 * Wrap text to a width: Latin text between words, Japanese between
 * characters but never before closing punctuation. Line breaks are kept.
 */
export function wrapText(text, maxWidth, size, measure) {
  const lines = []
  for (const paragraph of String(text ?? '').split('\n')) {
    let line = ''
    for (const token of tokens(paragraph)) {
      const next = line + token
      if (line && measure(next.trimEnd(), size) > maxWidth && !NO_START.test(token)) {
        lines.push(line.trimEnd())
        line = token.trimStart()
      } else line = next
    }
    lines.push(line.trimEnd())
  }
  return lines
}

/** Piece widths and x positions for each arrangement. */
function placements(count, layout, random) {
  const full = WIDTH - 2 * PAD
  return Array.from({ length: count }, (_, i) => {
    if (layout === 'stagger') {
      const w = Math.round(full * 0.64)
      return { x: i % 2 === 0 ? PAD : WIDTH - PAD - w, w, rotate: 0 }
    }
    if (layout === 'scatter') {
      const w = Math.round(full * 0.82)
      const room = full - w
      return { x: PAD + Math.round(room * (0.15 + random() * 0.7)), w, rotate: Math.round((random() * 3 - 1.5) * 10) / 10 }
    }
    return { x: PAD, w: full, rotate: 0 }
  })
}

/** A seam's points across the shared width, shaped by its joint. */
export function seamPoints(joint, x1, x2, y, random) {
  if (joint === 'gold') {
    const points = [[x1, y]]
    const steps = Math.max(2, Math.round((x2 - x1) / 22))
    for (let i = 1; i < steps; i++) points.push([x1 + ((x2 - x1) * i) / steps, y + (random() * 2 - 1) * 3.5])
    points.push([x2, y])
    return points
  }
  if (joint === 'notch') {
    const mid = (x1 + x2) / 2
    // A dovetail: narrow at the line, wide at the top.
    return [[x1, y], [mid - 12, y], [mid - 18, y - 9], [mid + 18, y - 9], [mid + 12, y], [x2, y]]
  }
  return [[x1, y], [x2, y]]
}

/** Texture strokes for a paper, from a seeded generator. */
function texture(paper, height, random) {
  const strokes = []
  if (paper === 'hinoki') {
    for (let y = 6; y < height; y += 7 + random() * 9) {
      const points = []
      const phase = random() * Math.PI * 2
      const amp = 0.8 + random() * 2.2
      for (let x = 0; x <= WIDTH; x += 24) points.push([x, y + Math.sin(x / (60 + random() * 6) + phase) * amp])
      strokes.push({ points, width: 0.6 + random() * 0.8, alpha: 0.12 + random() * 0.12 })
    }
    return strokes
  }
  const count = Math.round((WIDTH * height) / (paper === 'sumi' ? 9000 : 3600))
  for (let i = 0; i < count; i++) {
    const x = random() * WIDTH
    const y = random() * height
    const length = paper === 'sumi' ? 1 + random() * 3 : 8 + random() * 34
    const angle = random() * Math.PI
    const bend = (random() * 2 - 1) * length * 0.3
    const dx = Math.cos(angle) * length
    const dy = Math.sin(angle) * length
    strokes.push({
      points: [[x, y], [x + dx / 2 - (dy / length) * bend, y + dy / 2 + (dx / length) * bend], [x + dx, y + dy]],
      width: paper === 'sumi' ? 0.9 : 0.5,
      alpha: paper === 'sumi' ? 0.05 + random() * 0.05 : 0.06 + random() * 0.08,
    })
  }
  return strokes
}

/**
 * Lay a work out (PHASE4.md §4). `pieces` are [{ id, text }] in order;
 * `seams` are [{ joint, note }] for each neighbouring pair.
 */
export function layoutCollage({ key, title, date, pieces, seams = [], closingLine = '', settings = {}, footer = 'Tsugite 継手', measure }) {
  const { paper = 'washi', layout = 'column', showNotes = true } = settings
  const random = seeded(`${key}:${layout}`)
  const full = WIDTH - 2 * PAD
  let y = PAD
  const titleLines = wrapText(title, full, TITLE_SIZE, measure)
  const titleBlock = { lines: titleLines, x: PAD, y: y + TITLE_SIZE, size: TITLE_SIZE }
  y += titleLines.length * TITLE_LEAD
  const dateLine = { text: date, x: PAD, y: y + 12 }
  y += 40

  const spots = placements(pieces.length, layout, random)
  const placed = []
  const joins = []
  pieces.forEach((piece, i) => {
    const { x, w, rotate } = spots[i]
    const lines = wrapText(piece.text, w - 2 * PIECE_PAD, TEXT_SIZE, measure).map((text, j) => ({
      text,
      x: x + PIECE_PAD,
      y: y + PIECE_PAD + TEXT_SIZE + j * TEXT_LEAD,
    }))
    const h = PIECE_PAD * 2 + Math.max(1, lines.length) * TEXT_LEAD - (TEXT_LEAD - TEXT_SIZE) + 6
    placed.push({ id: piece.id, x, y, w, h, rotate, lines })
    y += h
    if (i < pieces.length - 1) {
      const seam = seams[i] ?? { joint: 'plain', note: '' }
      const next = spots[i + 1]
      let x1 = Math.max(x, next.x) + 18
      let x2 = Math.min(x + w, next.x + next.w) - 18
      if (x2 - x1 < 80) [x1, x2] = [(x1 + x2) / 2 - 40, (x1 + x2) / 2 + 40]
      const seamY = y + SEAM_GAP / 2
      const noteLines = showNotes && seam.note ? wrapText(seam.note, full - 40, NOTE_SIZE, measure) : []
      joins.push({
        joint: seam.joint ?? 'plain',
        points: seamPoints(seam.joint, x1, x2, seamY, random),
        note: noteLines.length ? { lines: noteLines, x: WIDTH / 2, y: seamY + 22 } : null,
      })
      y += SEAM_GAP + noteLines.length * NOTE_LEAD + (noteLines.length ? 8 : 0)
    }
  })

  let closing = null
  if (closingLine) {
    y += 28
    const lines = wrapText(closingLine, full - 24, TEXT_SIZE, measure)
    closing = { lines, x: PAD + 18, y: y + TEXT_SIZE }
    y += lines.length * TEXT_LEAD
  }
  y += 44
  const footerLine = { text: footer, x: WIDTH - PAD, y }
  const height = Math.ceil(y + PAD - 12)
  return {
    width: WIDTH,
    height,
    paper,
    title: titleBlock,
    date: dateLine,
    pieces: placed,
    seams: joins,
    closing,
    footer: footerLine,
    texture: texture(paper, height, seeded(`${key}:${paper}`)),
  }
}

// ---------------------------------------------------------------------------
// SVG

const escapeXml = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])

const round = (n) => Math.round(n * 10) / 10
const pathOf = (points) => points.map(([x, y], i) => `${i ? 'L' : 'M'}${round(x)} ${round(y)}`).join(' ')
const curveOf = ([a, b, c]) => `M${round(a[0])} ${round(a[1])} Q${round(b[0])} ${round(b[1])} ${round(c[0])} ${round(c[1])}`

function seamSvg(seam, colors) {
  const d = pathOf(seam.points)
  // pathLength makes every seam 100 long, so one CSS animation draws them all
  // in without inline styles (the CSP forbids them). At rest the dash covers
  // the whole line, so without animation the seam is simply drawn.
  const draw = 'class="seam-line" pathLength="100" stroke-dasharray="100 100"'
  switch (seam.joint) {
    case 'gold':
      return (
        `<path d="${d}" fill="none" stroke="${colors.gold}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" ${draw}/>` +
        `<path d="${d}" fill="none" stroke="${colors.goldLight}" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" opacity="0.8" ${draw}/>`
      )
    case 'indigo':
      return `<path d="${d}" fill="none" stroke="${colors.indigo}" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="9 7"/>`
    case 'notch':
      return `<path d="${d}" fill="none" stroke="${colors.notch}" stroke-width="2" stroke-linejoin="miter" ${draw}/>`
    default:
      return `<path d="${d}" fill="none" stroke="${colors.plain}" stroke-width="1" ${draw}/>`
  }
}

const textLines = (lines, x, y0, lead, attrs) =>
  lines.map((line, i) => `<text x="${round(x)}" y="${round(y0 + i * lead)}" ${attrs}>${escapeXml(line)}</text>`).join('')

/**
 * The geometry as an SVG string. Every piece of text is escaped.
 * `label` is the image's accessible name; `description` its description;
 * `animate` adds the class that lets seams draw themselves in on screen.
 */
export function toSvg(g, { label = '', description = '', fontFace = '', animate = false } = {}) {
  const c = PALETTES[g.paper] ?? PALETTES.washi
  const out = []
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${g.width} ${g.height}" width="${g.width}" height="${g.height}" role="img" aria-labelledby="collage-title collage-desc"${animate ? ' class="animate"' : ''}>`,
    `<title id="collage-title">${escapeXml(label)}</title><desc id="collage-desc">${escapeXml(description)}</desc>`,
  )
  if (fontFace) out.push(`<style>${fontFace}</style>`)
  out.push(`<rect width="${g.width}" height="${g.height}" fill="${c.bg}"/>`)
  out.push(`<g stroke="${c.fibre}" fill="none" stroke-linecap="round">`)
  for (const s of g.texture) {
    const d = s.points.length === 3 ? curveOf(s.points) : pathOf(s.points)
    out.push(`<path d="${d}" stroke-width="${round(s.width)}" opacity="${round(s.alpha * 100) / 100}"/>`)
  }
  out.push('</g>')
  out.push(`<g font-family="${escapeXml(FONT)}" fill="${c.text}">`)
  out.push(textLines(g.title.lines, g.title.x, g.title.y, TITLE_LEAD, `font-size="${TITLE_SIZE}"`))
  out.push(`<text x="${g.date.x}" y="${round(g.date.y)}" font-size="13" fill="${c.muted}">${escapeXml(g.date.text)}</text>`)
  for (const p of g.pieces) {
    const cx = round(p.x + p.w / 2)
    const cy = round(p.y + p.h / 2)
    out.push(`<g${p.rotate ? ` transform="rotate(${p.rotate} ${cx} ${cy})"` : ''}>`)
    out.push(`<rect x="${p.x}" y="${round(p.y)}" width="${p.w}" height="${round(p.h)}" rx="3" fill="${c.piece}" stroke="${c.edge}"/>`)
    for (const line of p.lines) out.push(`<text x="${round(line.x)}" y="${round(line.y)}" font-size="${TEXT_SIZE}">${escapeXml(line.text)}</text>`)
    out.push('</g>')
  }
  for (const seam of g.seams) {
    out.push(seamSvg(seam, c))
    if (seam.note) {
      out.push(textLines(seam.note.lines, seam.note.x, seam.note.y, NOTE_LEAD, `font-size="${NOTE_SIZE}" font-style="italic" text-anchor="middle" fill="${c.muted}"`))
    }
  }
  if (g.closing) {
    const top = g.closing.y - TEXT_SIZE - 4
    const bottom = g.closing.y + (g.closing.lines.length - 1) * TEXT_LEAD + 8
    out.push(`<path d="M${PAD} ${round(top)} L${PAD} ${round(bottom)}" stroke="${c.gold}" stroke-width="2"/>`)
    out.push(textLines(g.closing.lines, g.closing.x, g.closing.y, TEXT_LEAD, `font-size="${TEXT_SIZE}" font-style="italic"`))
  }
  out.push(`<text x="${g.footer.x}" y="${round(g.footer.y)}" font-size="12" text-anchor="end" fill="${c.muted}">${escapeXml(g.footer.text)}</text>`)
  out.push('</g></svg>')
  return out.join('')
}

// ---------------------------------------------------------------------------
// Canvas

/** Draw the geometry on a 2D canvas context at `scale` (2 for high-DPI). */
export function paint(ctx, g, scale = 2) {
  const c = PALETTES[g.paper] ?? PALETTES.washi
  ctx.save()
  ctx.scale(scale, scale)
  ctx.fillStyle = c.bg
  ctx.fillRect(0, 0, g.width, g.height)
  ctx.strokeStyle = c.fibre
  ctx.lineCap = 'round'
  for (const s of g.texture) {
    ctx.globalAlpha = s.alpha
    ctx.lineWidth = s.width
    ctx.beginPath()
    ctx.moveTo(...s.points[0])
    if (s.points.length === 3) ctx.quadraticCurveTo(...s.points[1], ...s.points[2])
    else for (const p of s.points.slice(1)) ctx.lineTo(...p)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  const font = (size, style = '') => `${style} ${size}px ${FONT}`.trim()
  const lines = (list, x, y0, lead, size, { style = '', align = 'left', color = c.text } = {}) => {
    ctx.font = font(size, style)
    ctx.textAlign = align
    ctx.fillStyle = color
    list.forEach((line, i) => ctx.fillText(line, x, y0 + i * lead))
  }
  lines(g.title.lines, g.title.x, g.title.y, TITLE_LEAD, TITLE_SIZE)
  lines([g.date.text], g.date.x, g.date.y, 0, 13, { color: c.muted })
  for (const p of g.pieces) {
    ctx.save()
    if (p.rotate) {
      ctx.translate(p.x + p.w / 2, p.y + p.h / 2)
      ctx.rotate((p.rotate * Math.PI) / 180)
      ctx.translate(-(p.x + p.w / 2), -(p.y + p.h / 2))
    }
    ctx.fillStyle = c.piece
    ctx.strokeStyle = c.edge
    ctx.lineWidth = 1
    ctx.beginPath()
    ctx.rect(p.x, p.y, p.w, p.h)
    ctx.fill()
    ctx.stroke()
    ctx.font = font(TEXT_SIZE)
    ctx.textAlign = 'left'
    ctx.fillStyle = c.text
    for (const line of p.lines) ctx.fillText(line.text, line.x, line.y)
    ctx.restore()
  }
  const stroke = (points, color, width, dash = []) => {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.lineJoin = 'round'
    ctx.setLineDash(dash)
    ctx.beginPath()
    ctx.moveTo(...points[0])
    for (const p of points.slice(1)) ctx.lineTo(...p)
    ctx.stroke()
    ctx.setLineDash([])
  }
  for (const seam of g.seams) {
    if (seam.joint === 'gold') {
      stroke(seam.points, c.gold, 4)
      ctx.globalAlpha = 0.8
      stroke(seam.points, c.goldLight, 1.2)
      ctx.globalAlpha = 1
    } else if (seam.joint === 'indigo') stroke(seam.points, c.indigo, 2.2, [9, 7])
    else if (seam.joint === 'notch') stroke(seam.points, c.notch, 2)
    else stroke(seam.points, c.plain, 1)
    if (seam.note) lines(seam.note.lines, seam.note.x, seam.note.y, NOTE_LEAD, NOTE_SIZE, { style: 'italic', align: 'center', color: c.muted })
  }
  if (g.closing) {
    stroke([[PAD, g.closing.y - TEXT_SIZE - 4], [PAD, g.closing.y + (g.closing.lines.length - 1) * TEXT_LEAD + 8]], c.gold, 2)
    lines(g.closing.lines, g.closing.x, g.closing.y, TEXT_LEAD, TEXT_SIZE, { style: 'italic' })
  }
  lines([g.footer.text], g.footer.x, g.footer.y, 0, 12, { align: 'right', color: c.muted })
  ctx.restore()
}

// ---------------------------------------------------------------------------
// Keepsake

/**
 * A self-contained HTML keepsake (PHASE4.md §7): no scripts, no outside
 * requests. `fontDataUrl` embeds Shippori Mincho so it renders offline.
 */
export function keepsakeHtml(g, { lang = 'en', title, words = [], madeWith, generatedNote = '', fontDataUrl = '' }) {
  const fontFace = fontDataUrl
    ? `@font-face{font-family:'Shippori Mincho';src:url(${fontDataUrl}) format('woff2');font-weight:400}`
    : ''
  const c = PALETTES[g.paper] ?? PALETTES.washi
  const svg = toSvg(g, { label: title, description: words.join(' / '), fontFace })
  const list = words.map((w) => `<p>${escapeXml(w).replace(/\n/g, '<br>')}</p>`).join('\n')
  return `<!DOCTYPE html>
<html lang="${escapeXml(lang)}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; font-src data:; img-src data:">
<title>${escapeXml(title)}</title>
<style>
${fontFace}
body{margin:0;background:${c.bg};color:${c.text};font-family:${FONT};line-height:1.8}
main{max-width:760px;margin:0 auto;padding:24px 16px 48px}
svg{display:block;width:100%;height:auto}
.words{margin-top:32px;font-size:15px}
.words h2{font-size:16px;font-weight:400;color:${c.muted}}
footer{margin-top:32px;font-size:13px;color:${c.muted}}
</style>
</head>
<body>
<main>
${svg}
<section class="words">
<h2>${escapeXml(title)}</h2>
${list}
</section>
<footer>${generatedNote ? `<p>${escapeXml(generatedNote)}</p>` : ''}<p>${escapeXml(madeWith)}</p></footer>
</main>
</body>
</html>
`
}

/** A file-name slug from a title, or '' when nothing usable is left. */
export function slug(title) {
  return String(title ?? '')
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .normalize('NFC') // put kana voicing marks back: ガ, not カ plus ゛
    .toLowerCase()
    .replace(/[^a-z0-9぀-ヿ一-鿿]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
}

/**
 * A work's pieces and seams (PHASE4.md §2): its fragments in order, and the
 * binding between each neighbouring pair. A deleted fragment is left out.
 */
export function piecesOf(work, fragments, bindings) {
  const pieces = work.fragmentIds.map((id) => fragments.get(id)).filter(Boolean).map((f) => ({ id: f.id, text: f.text }))
  const seams = []
  for (let i = 0; i < pieces.length - 1; i++) {
    const b = bindings.find((x) => x.fromFragmentId === pieces[i].id && x.toFragmentId === pieces[i + 1].id)
    seams.push({ bindingId: b?.id ?? null, joint: b?.joint ?? 'plain', note: b?.seamNote ?? '' })
  }
  return { pieces, seams }
}
