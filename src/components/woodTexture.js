import * as THREE from 'three'

// Light oak laminate (almirah + bed): procedural streaky grain on a canvas.
// `vertical` = grain runs up the texture (doors); otherwise it runs across (bed sides).
export function makeWoodTexture({ vertical = true, seed = 11 } = {}) {
  const W = 512
  const H = 512
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#e4cdab'
  ctx.fillRect(0, 0, W, H)
  let s = seed
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647)
  // Grain streaks along the "long" axis of the canvas, drawn as gently wavy lines
  for (let i = 0; i < 90; i++) {
    const across = rnd() * W
    const dark = rnd() < 0.65
    ctx.strokeStyle = dark ? `rgba(150, 112, 74, ${0.05 + rnd() * 0.09})` : `rgba(250, 236, 212, ${0.06 + rnd() * 0.1})`
    ctx.lineWidth = 0.6 + rnd() * 2.4
    ctx.beginPath()
    const wob = 2 + rnd() * 6
    for (let t = 0; t <= H; t += 16) {
      const a = across + Math.sin(t / (40 + rnd() * 20) + i) * wob * 0.3
      if (t === 0) ctx.moveTo(a, t)
      else ctx.lineTo(a, t)
    }
    ctx.stroke()
  }
  // A few long cathedral arches (the "flame" figure on laminate)
  for (let i = 0; i < 6; i++) {
    const cx = rnd() * W
    const top = rnd() * H
    ctx.strokeStyle = `rgba(140, 104, 66, ${0.06 + rnd() * 0.06})`
    ctx.lineWidth = 1.2
    for (let k = 0; k < 4; k++) {
      ctx.beginPath()
      ctx.ellipse(cx, top, 6 + k * 7, 60 + k * 30, 0, Math.PI, Math.PI * 2)
      ctx.stroke()
    }
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  if (!vertical) {
    tex.center.set(0.5, 0.5)
    tex.rotation = Math.PI / 2
  }
  return tex
}
