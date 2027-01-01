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

const MONO = "'JetBrains Mono', monospace"

// The monolith's screen, 768 × 1024
export function drawBoard(g, W, H, rows, highlightId) {
  g.fillStyle = '#1F2028'
  g.fillRect(0, 0, W, H)
  const top = 34
  const row = (H - 2 * top) / 10
  g.textBaseline = 'middle'
  rows.forEach((r, i) => {
    const y = top + (i + 0.5) * row
    const mine = r.id === highlightId
    if (mine) {
      g.fillStyle = '#FFC436'
      g.fillRect(22, y - row / 2 + 6, W - 44, row - 12)
    }
    g.fillStyle = mine ? '#1F2028' : '#FFFFFF'
    g.font = `800 52px ${MONO}`
    g.textAlign = 'right'
    g.fillText(String(i + 1), 112, y + 3)
    drawFlag(g, r.country, 148, y - 25, 76, 50)
    g.fillStyle = mine ? '#1F2028' : '#FFFFFF'
    g.textAlign = 'left'
    g.fillText(r.initials, 262, y + 3)
    g.textAlign = 'right'
    g.fillText(formatLap(r.timeMs), W - 44, y + 3)
  })
}
