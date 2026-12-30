import * as THREE from 'three'

/* ------------------------------------------------------------------
   Printed paperback spines for the three shelf books, styled after
   Vibhu's Fredrik Backman spine photos (2026-12-30):
     Book 1 → "A Man Called Ove" (slate blue, white hand lettering, W mark)
     Book 2 → "My Friends"       (painted water, yellow title, white author, ▲ mark)
     Book 3 → orange clothbound classic with gold foil (arches, border, dots, palette + brush), black title
              (the 'beartown' fade style is kept in the file, unused)
   Edit any word here. Keys = book ids in src/data/books.js.
   ------------------------------------------------------------------ */
export const BOOK_SPINES = {
  1: {
    style: 'ove',
    title: 'CHILDHOOD', // bold hand lettering
    titleLight: 'MEMORIES', // same line, normal-weight Amatic SC
    mark: 'V', // publisher monogram at the foot
  },
  2: {
    style: 'friends',
    title: 'BYSHAS', // centred on the spine, thin black outline (no author line since 2026-12-30)
    markLabel: 'SALTED', // micro label under the ▲
  },
  3: {
    style: 'ornate', // orange clothbound with gold foil ornaments (2026-12-30; was the 'beartown' fade)
    title: 'ARTS', // black, centred
  },
}

// Web fonts from src/fonts.css (self-hosted)
const HAND = '"Amatic SC", cursive'
const SANS = '"Khand", "Arial Narrow", sans-serif'
const FONT_SPECS = ['700 64px "Amatic SC"', '400 64px "Amatic SC"', '700 64px "Khand"']

let fontsPromise = null
// Resolves once the spine fonts are loaded, so the lettering never falls back to Arial.
export function spineFontsReady() {
  if (!fontsPromise) {
    fontsPromise =
      typeof document !== 'undefined' && document.fonts
        ? Promise.all(FONT_SPECS.map((f) => document.fonts.load(f)))
            .then(() => document.fonts.ready)
            .catch((err) => console.warn('bookSpines: font load failed', err))
        : Promise.resolve()
  }
  return fontsPromise
}

/* ----------------------------- helpers ---------------------------- */

// Small seeded RNG so every reload paints the same spine
function rng(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

function vGradient(ctx, w, h, stops) {
  const g = ctx.createLinearGradient(0, 0, 0, h)
  stops.forEach(([t, c]) => g.addColorStop(t, c))
  ctx.fillStyle = g
  ctx.fillRect(0, 0, w, h)
}

// Matte paper: per-pixel grain + a few short fibres
function paperGrain(ctx, w, h, rand, amount = 14) {
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const n = (rand() - 0.5) * amount
    d[i] += n
    d[i + 1] += n
    d[i + 2] += n
  }
  ctx.putImageData(img, 0, 0)

  ctx.lineWidth = 1
  for (let i = 0; i < 160; i++) {
    const x = rand() * w
    const y = rand() * h
    const len = 4 + rand() * 10
    const a = rand() * Math.PI
    ctx.strokeStyle = rand() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len)
    ctx.stroke()
  }
}

// Faint hinge creases along the outer 4 % of each side
// Plain-weave bookcloth: fills `base`, then threads `pitch` px wide alternate lighter / darker
function wovenCloth(ctx, w, h, rand, base, pitch = 3, amp = 5) {
  ctx.fillStyle = base
  ctx.fillRect(0, 0, w, h)
  const img = ctx.getImageData(0, 0, w, h)
  const d = img.data
  const colVar = Array.from({ length: Math.ceil(w / pitch) + 1 }, () => (rand() - 0.5) * amp * 2)
  const rowVar = Array.from({ length: Math.ceil(h / pitch) + 1 }, () => (rand() - 0.5) * amp * 2)
  for (let y = 0; y < h; y++) {
    const r = Math.floor(y / pitch)
    for (let x = 0; x < w; x++) {
      const c = Math.floor(x / pitch)
      const warpOver = (r + c) % 2 === 0 // warp (vertical) and weft take turns on top
      const n = (warpOver ? amp + colVar[c] : -amp + rowVar[r]) + (rand() - 0.5) * amp * 1.8
      const o = (y * w + x) * 4
      d[o] += n
      d[o + 1] += n
      d[o + 2] += n
    }
  }
  ctx.putImageData(img, 0, 0)
}

function hingeShade(ctx, w, h) {
  const e = w * 0.04
  const left = ctx.createLinearGradient(0, 0, e * 1.6, 0)
  left.addColorStop(0, 'rgba(0,0,0,0.28)')
  left.addColorStop(0.6, 'rgba(0,0,0,0.06)')
  left.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = left
  ctx.fillRect(0, 0, e * 1.6, h)
  const right = ctx.createLinearGradient(w, 0, w - e * 1.6, 0)
  right.addColorStop(0, 'rgba(0,0,0,0.28)')
  right.addColorStop(0.6, 'rgba(0,0,0,0.06)')
  right.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = right
  ctx.fillRect(w - e * 1.6, 0, e * 1.6, h)
  // a light ridge just inside each crease
  ctx.fillStyle = 'rgba(255,255,255,0.05)'
  ctx.fillRect(e * 1.1, 0, 1.5, h)
  ctx.fillRect(w - e * 1.1 - 1.5, 0, 1.5, h)
}

/* Vertical text reading top → bottom (letter tops face the viewer's right, like an English spine).
   Fits inside the span y0..y1 (fractions of h) and at most `maxCap` px of cap height across the spine.
   `text` is a string, or runs [{ text, weight?, stroke? }] set one after another on the same line.
   `outline` = { color, width } draws a thin border round the letters (width as a share of the font size). */
function verticalText(ctx, w, h, text, o) {
  const { y0, y1, cx = 0.5, font, weight = 700, color, maxCap = 0.7, capRatio = 0.72, stroke = 0.035,
    tracking = 0.04, shadow = null, align = 'center', outline = null } = o
  const runs = (Array.isArray(text) ? text : [{ text }]).map((r) => ({
    text: r.text,
    weight: r.weight ?? weight,
    stroke: r.stroke ?? stroke,
  }))
  const span = (y1 - y0) * h
  let size = (maxCap * w) / capRatio
  const setFont = (run) => {
    ctx.font = `${run.weight} ${size}px ${font}`
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(size * tracking).toFixed(1)}px`
  }
  const measureAll = () =>
    runs.reduce((sum, run) => {
      setFont(run)
      run.width = ctx.measureText(run.text).width
      return sum + run.width
    }, 0)
  let total = measureAll()
  if (total > span) {
    size *= span / total
    total = measureAll()
  }

  ctx.save()
  const along = align === 'start' ? y0 * h : (y0 + y1) / 2 * h
  ctx.translate(cx * w, along)
  ctx.rotate(Math.PI / 2)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  let x = align === 'start' ? 0 : -total / 2
  for (const run of runs) {
    setFont(run)
    if (shadow) {
      ctx.shadowColor = shadow
      ctx.shadowBlur = size * 0.04
      ctx.shadowOffsetY = size * 0.025
    }
    if (outline) {
      // border first, as wide as the letter stroke + the outline each side; the fill covers its inner half
      ctx.strokeStyle = outline.color
      ctx.lineJoin = 'round'
      ctx.lineWidth = size * (run.stroke + outline.width * 2)
      ctx.strokeText(run.text, x, 0)
      ctx.shadowColor = 'transparent'
    }
    ctx.fillStyle = color
    ctx.fillText(run.text, x, 0)
    if (run.stroke) {
      // soft same-colour stroke = the chunky hand-lettered weight of the references
      ctx.shadowColor = 'transparent'
      ctx.strokeStyle = color
      ctx.lineJoin = 'round'
      ctx.lineWidth = size * run.stroke
      ctx.strokeText(run.text, x, 0)
    }
    x += run.width
  }
  ctx.restore()
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
}

/* ----------------------------- designs ---------------------------- */

// Book 1 — "A Man Called Ove"
function drawOve(ctx, w, h, spine, withText) {
  const rand = rng(11)
  ctx.fillStyle = '#4f5a69'
  ctx.fillRect(0, 0, w, h)
  // mottled paper: soft blotches between #454f5e and #5b6676
  for (let i = 0; i < 70; i++) {
    const x = rand() * w
    const y = rand() * h
    const r = 20 + rand() * 70
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    const c = rand() < 0.5 ? '69,79,94' : '91,102,118'
    g.addColorStop(0, `rgba(${c},0.55)`)
    g.addColorStop(1, `rgba(${c},0)`)
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  paperGrain(ctx, w, h, rand, 16)
  // paper-wear speckles
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = rand() < 0.7 ? 'rgba(230,232,236,0.10)' : 'rgba(20,24,30,0.12)'
    ctx.beginPath()
    ctx.arc(rand() * w, rand() * h, 0.6 + rand() * 1.4, 0, Math.PI * 2)
    ctx.fill()
  }
  hingeShade(ctx, w, h)
  if (!withText) return

  const title = spine.titleLight
    ? [{ text: spine.title }, { text: ` ${spine.titleLight}`, weight: 400, stroke: 0 }]
    : spine.title
  verticalText(ctx, w, h, title, {
    y0: 0.035, y1: 0.78, font: HAND, color: '#f4f2ec', maxCap: 0.62, shadow: 'rgba(0,0,0,0.22)',
  })

  // Publisher mark: upright bold monogram + two hairline caption bars
  const my = h * 0.885
  ctx.fillStyle = '#f4f2ec'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `700 ${w * 0.36}px ${SANS}`
  ctx.fillText(spine.mark, w / 2, my)
  ctx.fillRect(w * 0.3, my + w * 0.2, w * 0.4, 1.6)
  ctx.fillRect(w * 0.36, my + w * 0.27, w * 0.28, 1.2)
}

// Book 2 — "My Friends"
function drawFriends(ctx, w, h, spine, withText) {
  // Sky-blue woven bookcloth (2026-12-30, Vibhu's Knopf "Hornet's Nest" spine photo; was painted water)
  const rand = rng(22)
  wovenCloth(ctx, w, h, rand, '#6ea6d6')
  hingeShade(ctx, w, h)
  if (!withText) return

  verticalText(ctx, w, h, spine.title, {
    y0: 0.35, y1: 0.65, font: HAND, color: '#f2df8a', maxCap: 0.62, stroke: 0.045, shadow: 'rgba(0,0,0,0.25)',
    outline: { color: '#000000', width: 0.012 },
  })
  if (spine.author) {
    verticalText(ctx, w, h, spine.author, {
      y0: 0.5, y1: 0.84, font: HAND, weight: 400, color: '#eef3f1', maxCap: 0.56, stroke: 0.03,
      tracking: 0.08, shadow: 'rgba(0,0,0,0.25)',
    })
  }

  // Two-tone ▲ mark + micro label
  const cy = h * 0.905
  const s = w * 0.2
  ctx.lineWidth = w * 0.055
  ctx.lineCap = 'butt'
  ctx.strokeStyle = '#e6be60'
  ctx.beginPath()
  ctx.moveTo(w / 2 - s * 0.62, cy + s * 0.5)
  ctx.lineTo(w / 2, cy - s * 0.55)
  ctx.stroke()
  ctx.strokeStyle = '#eef3f1'
  ctx.beginPath()
  ctx.moveTo(w / 2, cy - s * 0.55)
  ctx.lineTo(w / 2 + s * 0.62, cy + s * 0.5)
  ctx.stroke()
  ctx.fillStyle = '#eef3f1'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.font = `700 ${w * 0.11}px ${SANS}`
  if ('letterSpacing' in ctx) ctx.letterSpacing = `${(w * 0.012).toFixed(1)}px`
  ctx.fillText(spine.markLabel, w / 2, cy + s * 0.95)
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0px'
}

// Book 3 — "Beartown"
function drawBeartown(ctx, w, h, spine, withText) {
  const rand = rng(33)
  vGradient(ctx, w, h, [
    [0, '#1d5552'],
    [0.3, '#2c6762'],
    [0.46, '#4d847c'],
    [0.56, '#a9c0b6'],
    [0.62, '#e6e2da'],
    [1, '#e9e5dd'],
  ])
  // painterly fog wisps across the transition
  for (let i = 0; i < 40; i++) {
    const y = (0.4 + rand() * 0.22) * h
    const x = rand() * w
    const rx = w * (0.3 + rand() * 0.6)
    const ry = 6 + rand() * 18
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(rx / ry, 1)
    const g = ctx.createRadialGradient(0, 0, 0, 0, 0, ry)
    g.addColorStop(0, 'rgba(236,234,226,0.22)')
    g.addColorStop(1, 'rgba(236,234,226,0)')
    ctx.fillStyle = g
    ctx.fillRect(-ry, -ry, ry * 2, ry * 2)
    ctx.restore()
  }
  // faint darker pine tint up top
  for (let i = 0; i < 18; i++) {
    const x = rand() * w
    const y = rand() * h * 0.35
    const r = 20 + rand() * 50
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, 'rgba(18,64,60,0.35)')
    g.addColorStop(1, 'rgba(18,64,60,0)')
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }
  paperGrain(ctx, w, h, rand, 10)
  hingeShade(ctx, w, h)
  if (!withText) return

  verticalText(ctx, w, h, spine.title, {
    y0: 0.03, y1: 0.55, font: HAND, color: '#f6f4ee', maxCap: 0.8, stroke: 0.045, shadow: 'rgba(0,0,0,0.2)',
  })
  // Stacked author: first line on the right (towards the letter tops), second on the left
  const [a, b] = spine.authorLines
  const sub = { y0: 0.6, y1: 0.84, font: SANS, color: '#c46745', maxCap: 0.27, capRatio: 0.68, stroke: 0,
    tracking: 0.06, align: 'start' }
  verticalText(ctx, w, h, a, { ...sub, cx: 0.66 })
  verticalText(ctx, w, h, b, { ...sub, cx: 0.34 })

  // Oval publisher stamp with a little brush
  const cx = w / 2
  const cy = h * 0.91
  const rx = w * 0.17
  const ry = w * 0.23
  ctx.fillStyle = '#fbfaf6'
  ctx.strokeStyle = '#222'
  ctx.lineWidth = 2.2
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#222'
  ctx.save()
  ctx.translate(cx, cy)
  ctx.rotate(-0.5)
  ctx.fillRect(-1.6, -ry * 0.62, 3.2, ry * 0.75) // handle
  ctx.fillRect(-2.6, ry * 0.1, 5.2, ry * 0.12) // ferrule
  ctx.beginPath() // bristle tip
  ctx.moveTo(-3.2, ry * 0.22)
  ctx.quadraticCurveTo(-3.4, ry * 0.5, 0, ry * 0.66)
  ctx.quadraticCurveTo(3.4, ry * 0.5, 3.2, ry * 0.22)
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

// Book 3 — orange clothbound classic: gold foil border, pointed-arch canopies at both ends, a dotted
// field, a palette and a brush (art motifs), black title in a clear band in the middle
function drawOrnate(ctx, w, h, spine, withText) {
  const rand = rng(44)
  const GOLD = '#f3c94e'
  wovenCloth(ctx, w, h, rand, '#d9742e', 3, 4)
  ctx.strokeStyle = GOLD
  ctx.fillStyle = GOLD
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  // double border down both edges
  const lw = Math.max(1.5, w * 0.012)
  for (const [fx, width] of [[0.07, lw * 1.6], [0.12, lw * 0.8], [0.88, lw * 0.8], [0.93, lw * 1.6]]) {
    ctx.lineWidth = width
    ctx.beginPath()
    ctx.moveTo(w * fx, h * 0.012)
    ctx.lineTo(w * fx, h * 0.988)
    ctx.stroke()
  }
  // head / tail rules
  ctx.lineWidth = lw * 1.4
  for (const y of [h * 0.012, h * 0.988]) {
    ctx.beginPath()
    ctx.moveTo(w * 0.07, y)
    ctx.lineTo(w * 0.93, y)
    ctx.stroke()
  }

  // pointed-arch canopy at each end; dir = -1 at the head (apex towards y 0), +1 at the tail
  const arch = (base, dir) => {
    const x0 = w * 0.12
    const x1 = w * 0.88
    const rise = (x1 - x0) * 1.05
    const apex = base + dir * rise
    for (const inset of [0, w * 0.07]) {
      ctx.lineWidth = inset ? lw * 0.8 : lw * 1.4
      const a0 = x0 + inset
      const a1 = x1 - inset
      const top = apex - dir * inset * 1.4
      ctx.beginPath()
      ctx.moveTo(a0, base)
      ctx.quadraticCurveTo(a0, base + dir * rise * 0.55, w / 2, top)
      ctx.quadraticCurveTo(a1, base + dir * rise * 0.55, a1, base)
      ctx.stroke()
    }
    // sill under the arch
    ctx.lineWidth = lw
    ctx.beginPath()
    ctx.moveTo(x0, base)
    ctx.lineTo(x1, base)
    ctx.stroke()
    // finial: small diamond + stem at the apex
    const fy = apex + dir * w * 0.06
    ctx.beginPath()
    ctx.moveTo(w / 2, apex)
    ctx.lineTo(w / 2, fy)
    ctx.stroke()
    const r = w * 0.035
    ctx.beginPath()
    ctx.moveTo(w / 2, fy + dir * r * 1.4)
    ctx.lineTo(w / 2 + r, fy)
    ctx.lineTo(w / 2, fy - dir * r * 1.4)
    ctx.lineTo(w / 2 - r, fy)
    ctx.closePath()
    ctx.fill()
    // crockets along the arch
    for (let i = 1; i <= 3; i++) {
      const t = i / 4
      for (const side of [-1, 1]) {
        const x = w / 2 + side * (x1 - x0) * 0.5 * (1 - t) * 1.02
        const y = apex - dir * rise * (1 - t) * (1 - t) * 0.9
        ctx.beginPath()
        ctx.arc(x + side * w * 0.035, y, w * 0.016, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    // a trefoil (three dots) inside the arch
    const ty = base + dir * rise * 0.42
    for (const [dx, dy] of [[0, -1], [-0.87, 0.5], [0.87, 0.5]]) {
      ctx.beginPath()
      ctx.arc(w / 2 + dx * w * 0.05, ty + dy * w * 0.05 * -dir, w * 0.03, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  arch(h * 0.15, -1)
  arch(h * 0.85, 1)

  // dotted field between the canopies, leaving the title band and the motif spots clear
  const step = w * 0.13
  let row = 0
  for (let y = h * 0.17; y < h * 0.83; y += step * 0.9, row++) {
    if (y > h * 0.35 && y < h * 0.65) continue
    for (let x = w * 0.2 + (row % 2) * step * 0.5; x < w * 0.82; x += step) {
      ctx.globalAlpha = 0.85
      ctx.beginPath()
      ctx.arc(x, y, w * 0.012, 0, Math.PI * 2)
      ctx.fill()
    }
  }
  ctx.globalAlpha = 1

  // art motifs, upright to the lettering (local up = +x on the canvas)
  const motif = (y, drawFn) => {
    const r = w * 0.2
    ctx.save()
    ctx.translate(w / 2, y)
    ctx.fillStyle = '#d9742e' // knock the dots out under the motif
    ctx.beginPath()
    ctx.arc(0, 0, r * 1.25, 0, Math.PI * 2)
    ctx.fill()
    ctx.rotate(Math.PI / 2)
    ctx.strokeStyle = GOLD
    ctx.fillStyle = GOLD
    ctx.lineWidth = lw * 1.1
    drawFn(r)
    ctx.restore()
  }
  motif(h * 0.27, (r) => {
    // palette: kidney outline, thumb hole, three paint dots
    ctx.beginPath()
    ctx.ellipse(0, 0, r * 1.05, r * 0.78, 0, 0, Math.PI * 2)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(r * 0.45, r * 0.22, r * 0.16, 0, Math.PI * 2)
    ctx.stroke()
    for (const [dx, dy] of [[-0.5, -0.3], [-0.1, -0.45], [0.3, -0.35], [-0.55, 0.15]]) {
      ctx.beginPath()
      ctx.arc(dx * r, dy * r, r * 0.12, 0, Math.PI * 2)
      ctx.fill()
    }
  })
  motif(h * 0.73, (r) => {
    // brush: diagonal handle, ferrule, filled tip
    ctx.rotate(-0.7)
    ctx.beginPath()
    ctx.moveTo(-r * 1.1, 0)
    ctx.lineTo(r * 0.25, 0)
    ctx.stroke()
    ctx.fillRect(r * 0.25, -r * 0.12, r * 0.3, r * 0.24)
    ctx.beginPath()
    ctx.moveTo(r * 0.55, -r * 0.14)
    ctx.quadraticCurveTo(r * 1.05, -r * 0.18, r * 1.2, 0)
    ctx.quadraticCurveTo(r * 1.05, r * 0.18, r * 0.55, r * 0.14)
    ctx.closePath()
    ctx.fill()
  })

  hingeShade(ctx, w, h)
  if (!withText) return
  verticalText(ctx, w, h, spine.title, {
    y0: 0.38, y1: 0.62, font: HAND, color: '#141414', maxCap: 0.62, stroke: 0.04,
  })
}

const DRAW = { ove: drawOve, friends: drawFriends, beartown: drawBeartown, ornate: drawOrnate }

/* Canvas texture for one spine. `aspect` = spine arc width / height, so lettering keeps its true shape.
   Paints the background at once and the lettering only after the fonts load (no Arial flash). */
export function makeSpineTexture(spine, aspect) {
  const canvas = document.createElement('canvas')
  canvas.height = 1024
  canvas.width = Math.max(64, Math.round(canvas.height * aspect))

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8

  const draw = (withText) => {
    const ctx = canvas.getContext('2d', { willReadFrequently: true })
    ctx.clearRect(0, 0, canvas.width, canvas.height)
    DRAW[spine.style](ctx, canvas.width, canvas.height, spine, withText)
    tex.needsUpdate = true
  }

  draw(false)
  return { tex, draw }
}
