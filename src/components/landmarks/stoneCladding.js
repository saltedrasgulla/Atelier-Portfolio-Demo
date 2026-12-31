/* The Skywalk's sandstone cladding + its canvas helpers, shared with the Nava Nalanda library so both
   are the same stone (split out of Skywalk.jsx 2027-01-01). */

import * as THREE from 'three'

export const TILE = 8 // metres covered by one texture

export function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

export const S = 1024 // canvas px
export const PX = S / TILE // px per metre

export function canvas2d() {
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  return [c, c.getContext('2d')]
}

export function toTexture(c) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

// One stone slab: base colour, soft light falloff along its length, a few faint streaks
export function slab(g, rand, x, y, w, h, hue, sat, light) {
  g.fillStyle = `hsl(${hue}, ${sat}%, ${light}%)`
  g.fillRect(x, y, w, h)
  const grad = w > h ? g.createLinearGradient(x, y, x + w, y) : g.createLinearGradient(x, y, x, y + h)
  grad.addColorStop(0, `hsla(${hue}, ${sat}%, ${light + 4}%, 0.35)`)
  grad.addColorStop(1, `hsla(${hue}, ${sat}%, ${light - 4}%, 0.35)`)
  g.fillStyle = grad
  g.fillRect(x, y, w, h)
  const streaks = Math.floor(rand() * 3)
  for (let i = 0; i < streaks; i++) {
    g.strokeStyle = `hsla(${hue + 4}, ${sat + 4}%, ${light + (rand() < 0.5 ? -7 : 7)}%, 0.12)`
    g.lineWidth = 1 + rand() * 3
    g.beginPath()
    if (h > w) {
      const sx = x + rand() * w
      g.moveTo(sx, y)
      g.bezierCurveTo(sx + (rand() - 0.5) * w, y + h * 0.3, sx + (rand() - 0.5) * w, y + h * 0.7, sx, y + h)
    } else {
      const sy = y + rand() * h
      g.moveTo(x, sy)
      g.bezierCurveTo(x + w * 0.3, sy + (rand() - 0.5) * h, x + w * 0.7, sy + (rand() - 0.5) * h, x + w, sy)
    }
    g.stroke()
  }
}

// Fine grain over the whole sheet
export function grain(g, rand, n, alpha) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rand() < 0.5 ? `rgba(60, 25, 20, ${alpha})` : `rgba(255, 225, 210, ${alpha})`
    g.fillRect(rand() * S, rand() * S, 1 + rand() * 2, 1 + rand() * 2)
  }
}

// Wall cladding: panels 0.62 m tall × 0.9–1.5 m wide in running courses (world X/Z = canvas
// horizontal, Y = vertical)
export function makeCladding() {
  const rand = seeded(2026)
  const [c, g] = canvas2d()
  g.fillStyle = 'hsl(11, 22%, 45%)'
  g.fillRect(0, 0, S, S)
  const rows = 13
  const rh = S / rows
  for (let r = 0; r < rows; r++) {
    const x0 = rand() * S
    let x = x0
    while (x < x0 + S - 1) {
      const len = Math.min(x0 + S - x, (0.9 + rand() * 0.6) * PX)
      const hue = 10 + rand() * 4
      const sat = 24 + rand() * 5
      const light = 55 + rand() * 5
      for (const off of [0, -S]) slab(g, seeded(Math.floor(x * 3 + r * 977)), x + off + 1, r * rh + 1, len - 1.5, rh - 1.5, hue, sat, light)
      x += len
    }
  }
  grain(g, rand, 7000, 0.07)
  return toTexture(c)
}
