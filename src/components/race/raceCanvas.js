/* 2D drawings shared by the 3D leaderboard and the results card: flags (Windows has no flag emoji) and
   the board itself. */

import { formatLap } from '../../utils/lapTime'

export const COUNTRIES = ['IN', 'FR', 'JP', 'DE', 'US', 'IT', 'NO', 'GB', 'SE', 'NL', 'BE', 'ID']

const bands = (g, w, h, colours, vertical) =>
  colours.forEach((c, i) => {
    g.fillStyle = c
    const n = colours.length
    if (vertical) g.fillRect((i * w) / n, 0, w / n + 0.5, h)
    else g.fillRect(0, (i * h) / n, w, h / n + 0.5)
  })
const cross = (g, w, h, colour, t, cx = 0.37) => {
  g.fillStyle = colour
  g.fillRect(0, (h - t) / 2, w, t)
  g.fillRect(w * cx - t / 2, 0, t, h)
}
const fill = (g, w, h, c) => {
  g.fillStyle = c
  g.fillRect(0, 0, w, h)
}

const FLAGS = {
  IN: (g, w, h) => {
    bands(g, w, h, ['#FF9933', '#FFFFFF', '#138808'])
    g.strokeStyle = '#000080'
    g.lineWidth = h * 0.03
    g.beginPath()
    g.arc(w / 2, h / 2, h * 0.13, 0, 7)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 12
      g.moveTo(w / 2 - Math.cos(a) * h * 0.13, h / 2 - Math.sin(a) * h * 0.13)
      g.lineTo(w / 2 + Math.cos(a) * h * 0.13, h / 2 + Math.sin(a) * h * 0.13)
    }
    g.stroke()
  },
  FR: (g, w, h) => bands(g, w, h, ['#0055A4', '#FFFFFF', '#EF4135'], true),
  IT: (g, w, h) => bands(g, w, h, ['#009246', '#FFFFFF', '#CE2B37'], true),
  BE: (g, w, h) => bands(g, w, h, ['#1a1a1a', '#FDDA24', '#EF3340'], true),
  DE: (g, w, h) => bands(g, w, h, ['#111111', '#DD0000', '#FFCE00']),
  NL: (g, w, h) => bands(g, w, h, ['#AE1C28', '#FFFFFF', '#21468B']),
  ID: (g, w, h) => bands(g, w, h, ['#CE1126', '#FFFFFF']),
  JP: (g, w, h) => {
    fill(g, w, h, '#FFFFFF')
    g.fillStyle = '#BC002D'
    g.beginPath()
    g.arc(w / 2, h / 2, h * 0.3, 0, 7)
    g.fill()
  },
  US: (g, w, h) => {
    bands(g, w, h, Array.from({ length: 13 }, (_, i) => (i % 2 ? '#FFFFFF' : '#B22234')))
    g.fillStyle = '#3C3B6E'
    g.fillRect(0, 0, w * 0.42, (h * 7) / 13)
    g.fillStyle = '#FFFFFF'
    for (let y = 0; y < 4; y++) for (let x = 0; x < 5; x++) g.fillRect(w * (0.04 + x * 0.08), h * (0.06 + y * 0.125), w * 0.025, h * 0.04)
  },
  NO: (g, w, h) => {
    fill(g, w, h, '#BA0C2F')
    cross(g, w, h, '#FFFFFF', h * 0.26)
    cross(g, w, h, '#00205B', h * 0.13)
  },
  SE: (g, w, h) => {
    fill(g, w, h, '#006AA7')
    cross(g, w, h, '#FECC02', h * 0.2)
  },
  GB: (g, w, h) => {
    fill(g, w, h, '#012169')
    for (const [c, t] of [['#FFFFFF', 0.2], ['#C8102E', 0.07]]) {
      g.strokeStyle = c
      g.lineWidth = h * t
      g.beginPath()
      g.moveTo(0, 0)
      g.lineTo(w, h)
      g.moveTo(w, 0)
      g.lineTo(0, h)
      g.stroke()
    }
    cross(g, w, h, '#FFFFFF', h * 0.34, 0.5)
    cross(g, w, h, '#C8102E', h * 0.2, 0.5)
  },
}

export function drawFlag(g, code, x, y, w, h) {
  g.save()
  g.beginPath()
  g.rect(x, y, w, h)
  g.clip()
  g.translate(x, y)
  ;(FLAGS[code] ?? ((c, a, b) => fill(c, a, b, '#8a8f99')))(g, w, h)
  g.restore()
}

// The leaderboard's screen: letters in Dosis, numbers in Khand (as on the lap timer)
const TEXT = "'Dosis', sans-serif"
const DIGITS = "'Khand', sans-serif"
const PLUM = '#211419'

/* climb = { pos, enter } while the highlighted row is on its way up: `pos` = the slot it's passing
   (fractional), `enter` 0 → 1 = it coming in at the bottom. The rows it overtakes move down one. */
export function drawBoard(g, W, H, rows, highlightId, climb = null) {
  g.fillStyle = PLUM
  g.fillRect(0, 0, W, H)
  const top = 34
  const row = (H - 2 * top) / 10
  g.textBaseline = 'middle'
  const place = rows.findIndex((r) => r.id === highlightId)
  const draw = (r, slot) => {
    const mine = r.id === highlightId
    const y = top + (slot + 0.5 + (mine && climb ? 0.7 * (1 - climb.enter) : 0)) * row
    g.globalAlpha = mine && climb ? climb.enter : 1
    if (mine) {
      g.fillStyle = '#FFE27D'
      g.beginPath()
      g.roundRect(60, y - row / 2 + 4, W - 120, row - 8, 12)
      g.fill()
    }
    const ink = mine ? PLUM : '#FFFFFF'
    drawFlag(g, r.country, 262, y - 24, 72, 48)
    g.fillStyle = ink
    g.textAlign = 'right'
    g.font = `${mine ? 700 : 400} 74px ${DIGITS}`
    g.fillText(String(Math.round(slot) + 1), 196, y + 7)
    g.fillText(formatLap(r.timeMs), W - 110, y + 7)
    g.textAlign = 'left'
    g.font = `700 64px ${TEXT}`
    g.fillText(r.initials, 420, y + 3)
  }
  rows.slice(0, 10).forEach((r, i) => {
    if (i === place) return
    // below the new row: one slot higher until it has gone past
    draw(r, climb && i > place ? i - 1 + Math.min(1, Math.max(0, i - climb.pos)) : i)
  })
  if (place >= 0) draw(rows[place], climb ? climb.pos : place) // on top of the ones it passes
  g.globalAlpha = 1
}
