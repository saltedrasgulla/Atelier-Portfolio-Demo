/*
  Procedural art for the ghost cat (GhostCat.jsx) — drawn on a canvas, no image files.

  drawGhostCat(canvas, { pose, eyes })
    pose: 'sit'    — the wallpaper cat sitting, tail curled up on the left (Vibhu's 2nd pic)
          'scared' — puffed-up, spiky, arched back, legs splayed (3rd pic)
    eyes: 'normal' | 'blink' | 'bored' | 'angry' | 'love'   (ignored for 'scared')

  The canvas is square; GhostCat maps it onto a CAT_PLANE_M x CAT_PLANE_M plane. The
  drawings are scaled so the cat itself fits a 6 x 6 x 8 inch box (~15 x 15 x 20 cm):
  sitting ≈ 12 cm wide x 19.5 cm tall, scared ≈ 19.5 cm wide x 13.5 cm tall.
*/

export const CAT_CANVAS_PX = 512
export const CAT_PLANE_M = 0.235

const BLACK = '#050507'
const WHITE = '#ffffff'
const GLOW = 'rgba(200, 222, 255, 0.95)'

// ---------- sitting cat (designed in a 320 x 480 box) ----------
const SIT = { scale: 0.98, ox: (512 - 320 * 0.98) / 2, oy: 18 }
const SIT_EYES = [
  { cx: 145, cy: 198, inner: 1 }, // inner = direction toward the nose
  { cx: 205, cy: 198, inner: -1 },
]
const EYE_R = 24

function sitSilhouette(ctx) {
  ctx.fillStyle = BLACK
  ctx.strokeStyle = BLACK

  // Head + ears + body in one outline
  ctx.beginPath()
  ctx.moveTo(104, 175)
  ctx.quadraticCurveTo(98, 100, 118, 40) // left ear, outer edge
  ctx.quadraticCurveTo(142, 80, 162, 126) // left ear, inner edge
  ctx.quadraticCurveTo(175, 121, 188, 126) // top of head
  ctx.quadraticCurveTo(208, 80, 232, 40) // right ear, inner edge
  ctx.quadraticCurveTo(252, 100, 246, 175) // right ear, outer edge
  ctx.bezierCurveTo(256, 215, 240, 250, 210, 262) // right cheek → neck
  ctx.bezierCurveTo(222, 320, 264, 380, 258, 440) // body, right side (haunch)
  ctx.bezierCurveTo(256, 470, 240, 476, 220, 476)
  ctx.lineTo(130, 476)
  ctx.bezierCurveTo(105, 476, 95, 460, 98, 440)
  ctx.bezierCurveTo(100, 380, 130, 320, 140, 262) // body, left side
  ctx.bezierCurveTo(110, 250, 94, 215, 104, 175) // neck → left cheek
  ctx.closePath()
  ctx.fill()

  // Tail: up from the bottom-left, curling out to a rounded tip
  ctx.lineCap = 'round'
  ctx.lineWidth = 20
  ctx.beginPath()
  ctx.moveTo(122, 456)
  ctx.bezierCurveTo(48, 440, 72, 330, 42, 264)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(40, 254, 14, 0, Math.PI * 2)
  ctx.fill()

  // Whiskers
  ctx.lineWidth = 2.6
  const whiskers = [
    [108, 214, 50, 205],
    [108, 222, 48, 227],
    [110, 230, 58, 251],
  ]
  ctx.beginPath()
  for (const [x0, y0, x1, y1] of whiskers) {
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.moveTo(350 - x0, y0)
    ctx.lineTo(350 - x1, y1)
  }
  ctx.stroke()
}

function heart(ctx, x, y, s) {
  ctx.beginPath()
  ctx.moveTo(x, y + 0.6 * s)
  ctx.bezierCurveTo(x - 1.1 * s, y - 0.1 * s, x - 0.55 * s, y - 0.95 * s, x, y - 0.3 * s)
  ctx.bezierCurveTo(x + 0.55 * s, y - 0.95 * s, x + 1.1 * s, y - 0.1 * s, x, y + 0.6 * s)
  ctx.fill()
}

function angerMark(ctx, x, y) {
  ctx.strokeStyle = '#e8574a'
  ctx.lineWidth = 4.5
  ctx.lineCap = 'round'
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2
    const cx = x + Math.cos(a) * 14
    const cy = y + Math.sin(a) * 14
    ctx.beginPath()
    ctx.arc(cx, cy, 9, a + Math.PI - 0.9, a + Math.PI + 0.9)
    ctx.stroke()
  }
}

function sitFace(ctx, eyes) {
  // Nose
  ctx.fillStyle = WHITE
  ctx.beginPath()
  ctx.ellipse(175, 226, 5, 2.6, 0, 0, Math.PI * 2)
  ctx.fill()

  for (const { cx, cy, inner } of SIT_EYES) {
    if (eyes === 'blink') {
      ctx.strokeStyle = WHITE
      ctx.lineWidth = 3.5
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.arc(cx, cy - 8, EYE_R * 0.75, Math.PI * 0.18, Math.PI * 0.82)
      ctx.stroke()
      continue
    }

    // White of the eye
    ctx.fillStyle = WHITE
    ctx.beginPath()
    ctx.arc(cx, cy, EYE_R, 0, Math.PI * 2)
    ctx.fill()

    ctx.fillStyle = BLACK
    if (eyes === 'bored') {
      // Flat, half-closed upper lid; pupils sit low
      ctx.fillRect(cx - EYE_R - 3, cy - EYE_R - 3, EYE_R * 2 + 6, EYE_R * 0.78 + 3)
      ctx.beginPath()
      ctx.ellipse(cx + inner * 2, cy + 7, 5.5, 9, 0, 0, Math.PI * 2)
      ctx.fill()
    } else if (eyes === 'angry') {
      // Lids slant down toward the nose
      const outer = -inner
      ctx.beginPath()
      ctx.moveTo(cx + outer * (EYE_R + 3), cy - EYE_R - 3)
      ctx.lineTo(cx + inner * (EYE_R + 3), cy - EYE_R - 3)
      ctx.lineTo(cx + inner * (EYE_R + 3), cy - EYE_R * 0.02)
      ctx.lineTo(cx + outer * (EYE_R + 3), cy - EYE_R * 0.58)
      ctx.closePath()
      ctx.fill()
      ctx.beginPath()
      ctx.ellipse(cx + inner * 3, cy + 6, 6, 10, 0, 0, Math.PI * 2)
      ctx.fill()
    } else if (eyes === 'love') {
      ctx.fillStyle = '#9b1b2a'
      heart(ctx, cx, cy + 2, 14)
    } else {
      // normal: small upright oval pupils, slightly toward the nose
      ctx.beginPath()
      ctx.ellipse(cx + inner * 3, cy, 5.5, 10.5, 0, 0, Math.PI * 2)
      ctx.fill()
    }
  }

  if (eyes === 'angry') angerMark(ctx, 266, 150)
}

// ---------- scared cat (designed in a 512 x 400 box, facing left) ----------
const SCARED = { scale: 0.92, ox: (512 - 512 * 0.92) / 2, oy: (512 - 400 * 0.92) / 2 }

function spikeTriangle(ctx, bx0, by0, bx1, by1, tx, ty) {
  ctx.beginPath()
  ctx.moveTo(bx0, by0)
  ctx.lineTo(tx, ty)
  ctx.lineTo(bx1, by1)
  ctx.closePath()
  ctx.fill()
}

function scaredSilhouette(ctx) {
  ctx.fillStyle = BLACK
  ctx.strokeStyle = BLACK
  ctx.lineCap = 'round'

  // Arched, puffed body
  const cx = 295
  const cy = 215
  const rx = 140
  const ry = 80
  ctx.beginPath()
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
  ctx.fill()

  // Spiky fur along the back (normals of the ellipse, swept back toward the tail)
  const n = 13
  for (let i = 0; i < n; i++) {
    const a = Math.PI * (1.1 + (0.82 * i) / (n - 1))
    const d = 0.09
    const len = i % 2 ? 26 : 40
    const nx0 = Math.cos(a) / rx
    const ny0 = Math.sin(a) / ry
    const nl = Math.hypot(nx0, ny0)
    const px = cx + rx * Math.cos(a)
    const py = cy + ry * Math.sin(a)
    spikeTriangle(
      ctx,
      cx + rx * Math.cos(a - d),
      cy + ry * Math.sin(a - d),
      cx + rx * Math.cos(a + d),
      cy + ry * Math.sin(a + d),
      px + (nx0 / nl) * len + 12,
      py + (ny0 / nl) * len
    )
  }

  // Head + ears
  ctx.beginPath()
  ctx.arc(152, 218, 72, 0, Math.PI * 2)
  ctx.fill()
  spikeTriangle(ctx, 96, 182, 142, 154, 110, 104)
  spikeTriangle(ctx, 160, 150, 208, 168, 198, 98)

  // Stiff, splayed legs + toe beans
  ctx.lineWidth = 26
  const legs = [
    [180, 255, 150, 345],
    [232, 270, 226, 352],
    [362, 268, 380, 348],
    [410, 250, 442, 338],
  ]
  for (const [x0, y0, x1, y1] of legs) {
    ctx.beginPath()
    ctx.moveTo(x0, y0)
    ctx.lineTo(x1, y1)
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(x1, y1 + 4, 13, 0, Math.PI * 2)
    for (const dx of [-13, 0, 13]) ctx.arc(x1 + dx, y1 + 13 - Math.abs(dx) * 0.25, 8, 0, Math.PI * 2)
    ctx.fill()
  }

  // Bristling tail straight up, with tufts and a fluffy tip
  const P = (t) => {
    // quadratic bezier (402,175) → (455,150) → (466,62)
    const u = 1 - t
    return [u * u * 402 + 2 * u * t * 455 + t * t * 466, u * u * 175 + 2 * u * t * 150 + t * t * 62]
  }
  ctx.lineWidth = 30
  ctx.beginPath()
  ctx.moveTo(...P(0))
  ctx.quadraticCurveTo(455, 150, 466, 62)
  ctx.stroke()
  for (let i = 1; i <= 7; i++) {
    const t = i / 8
    const [x, y] = P(t)
    const [x2, y2] = P(Math.min(1, t + 0.02))
    const tx = x2 - x
    const ty = y2 - y
    const tl = Math.hypot(tx, ty) || 1
    const ux = tx / tl
    const uy = ty / tl
    const side = i % 2 ? 1 : -1
    spikeTriangle(ctx, x - ux * 9, y - uy * 9, x + ux * 9, y + uy * 9, x + -uy * side * 28 + ux * 10, y + ux * side * 28 + uy * 10)
  }
  const [tipX, tipY] = P(1)
  for (let k = 0; k < 6; k++) {
    const a = -Math.PI * (0.15 + (0.7 * k) / 5)
    spikeTriangle(ctx, tipX - 10, tipY + 4, tipX + 10, tipY + 4, tipX + Math.cos(a) * 34, tipY + Math.sin(a) * 34)
  }

  // Whiskers (left, toward where it's facing)
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(84, 238)
  ctx.lineTo(40, 228)
  ctx.moveTo(84, 250)
  ctx.lineTo(44, 260)
  ctx.stroke()
}

function scaredFace(ctx) {
  for (const cx of [124, 186]) {
    ctx.fillStyle = WHITE
    ctx.beginPath()
    ctx.arc(cx, 222, 25, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = BLACK
    ctx.beginPath()
    ctx.arc(cx, 222, 10, 0, Math.PI * 2)
    ctx.fill()
  }
}

// ---------- compose ----------
let silCanvas = null

export function drawGhostCat(canvas, { pose = 'sit', eyes = 'normal' } = {}) {
  const size = canvas.width
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, size, size)

  // 1) Silhouette on its own canvas, so the ghostly glow wraps only the outer edge
  if (!silCanvas) silCanvas = document.createElement('canvas')
  silCanvas.width = size
  silCanvas.height = size
  const sctx = silCanvas.getContext('2d')
  sctx.clearRect(0, 0, size, size)
  const k = size / CAT_CANVAS_PX
  const layout = pose === 'scared' ? SCARED : SIT
  sctx.save()
  sctx.scale(k, k)
  sctx.translate(layout.ox, layout.oy)
  sctx.scale(layout.scale, layout.scale)
  if (pose === 'scared') scaredSilhouette(sctx)
  else sitSilhouette(sctx)
  sctx.restore()

  // 2) Draw it with a soft pale glow
  ctx.save()
  ctx.shadowColor = GLOW
  ctx.shadowBlur = 22 * k
  ctx.drawImage(silCanvas, 0, 0)
  ctx.restore()

  // 3) Face on top (no glow)
  ctx.save()
  ctx.scale(k, k)
  ctx.translate(layout.ox, layout.oy)
  ctx.scale(layout.scale, layout.scale)
  if (pose === 'scared') scaredFace(ctx)
  else sitFace(ctx, eyes)
  ctx.restore()
}

// Soft round aura texture drawn behind the cat
export function drawGhostHalo(canvas) {
  const s = canvas.width
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2)
  g.addColorStop(0, 'rgba(205, 225, 255, 0.55)')
  g.addColorStop(0.45, 'rgba(180, 205, 255, 0.18)')
  g.addColorStop(1, 'rgba(180, 205, 255, 0)')
  ctx.clearRect(0, 0, s, s)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, s, s)
}
