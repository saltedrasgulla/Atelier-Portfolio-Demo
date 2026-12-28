/* Campus road kit for CampusRoad.jsx and RedRoadStrip.jsx (2026-12-28 briefs, from Vibhu's night
   photos of campus roads and the Red Road): procedural canvas textures (seeded, so the same every visit) and merged geometry
   builders for the tarmac, the concrete curbs and the painted markings. Matte "architectural
   maquette" look, like the Skywalk's sandstone: soft painterly tones, no TV-static noise.
   Everything is built once; no per-frame work. Callers dispose what they create. */

import * as THREE from 'three'

export function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvas2d(w, h = w) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}

function toTexture(c, srgb) {
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

const rgba = (hex, a) => {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${n >> 16}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

// Draw at the 9 wrapped offsets so a shape crossing an edge continues on the other side (seamless)
function wrapped(w, h, fn) {
  for (const ox of [-w, 0, w]) for (const oy of [-h, 0, h]) fn(ox, oy)
}

// ---------------------------------------------------------------------------
// Textures
// ---------------------------------------------------------------------------

// Tarmac pair, 512² seamless: albedo (sRGB) + one grey map used as roughness AND bump (brighter =
// rougher + higher). Canvas x = across the road (one repeat spans the road's width, so the tyre
// tracks sit in the lanes at 25 % / 75 %), canvas y = along it.
// Palette: the brief's charcoal (#36383c base, #2e3035 → #43464c patches) lifted ~1.6× — the
// renderer's ACES tone mapping crushes dark tones, and #36383c came out nearly black on screen
// (RGB ≈ 22). Lifted, it reads as the intended mid-dark weathered charcoal.
export function makeTarmacTextures() {
  const S = 512
  const rand = seeded(305)
  const [ac, a] = canvas2d(S)
  const [rc, r] = canvas2d(S)
  a.fillStyle = '#5a5d63'
  a.fillRect(0, 0, S, S)
  r.fillStyle = 'rgb(236, 236, 236)'
  r.fillRect(0, 0, S, S)

  // 1. Broad painterly tonal patches, a little stretched along the road
  const tones = ['#4e5156', '#53565b', '#5e6166', '#63666c', '#686b71']
  for (let i = 0; i < 28; i++) {
    const x = rand() * S
    const y = rand() * S
    const rad = 40 + rand() * 130
    const k = Math.floor(rand() * tones.length)
    const al = 0.22 + rand() * 0.3
    const stretch = 1 + rand() * 0.8
    wrapped(S, S, (ox, oy) => {
      for (const [g, col, alpha] of [
        [a, tones[k], al],
        [r, k >= 3 ? '#ffffff' : '#000000', al * 0.18], // lighter (older) patches a touch rougher
      ]) {
        g.save()
        g.translate(x + ox, y + oy)
        g.scale(1, stretch)
        const gr = g.createRadialGradient(0, 0, 0, 0, 0, rad)
        gr.addColorStop(0, rgba(col, alpha))
        gr.addColorStop(1, rgba(col, 0))
        g.fillStyle = gr
        g.fillRect(-rad, -rad, rad * 2, rad * 2)
        g.restore()
      }
    })
  }

  // 2. Tyre wear: two soft tracks per lane, darker and smoother; strength drifts along the road
  //    (whole sine periods per tile → still seamless)
  const halfW = S * 0.034
  for (const u of [0.165, 0.335, 0.665, 0.835]) {
    const cx = u * S
    const ga = a.createLinearGradient(cx - halfW, 0, cx + halfW, 0)
    const gr = r.createLinearGradient(cx - halfW, 0, cx + halfW, 0)
    for (const [g, col] of [
      [ga, '#2a2c30'],
      [gr, '#000000'],
    ]) {
      g.addColorStop(0, rgba(col, 0))
      g.addColorStop(0.5, rgba(col, 1))
      g.addColorStop(1, rgba(col, 0))
    }
    const p1 = rand() * Math.PI * 2
    const p2 = rand() * Math.PI * 2
    for (let y = 0; y < S; y += 4) {
      const m = 0.75 + 0.15 * Math.sin((y / S) * Math.PI * 4 + p1) + 0.1 * Math.sin((y / S) * Math.PI * 10 + p2)
      a.globalAlpha = 0.17 * m
      a.fillStyle = ga
      a.fillRect(cx - halfW, y, halfW * 2, 4)
      r.globalAlpha = 0.12 * m
      r.fillStyle = gr
      r.fillRect(cx - halfW, y, halfW * 2, 4)
    }
    a.globalAlpha = 1
    r.globalAlpha = 1
  }

  // 3. Mineral aggregate: light stones (raised, rough) and dark pits, sparse and low-contrast
  for (let i = 0; i < 9000; i++) {
    const x = Math.floor(rand() * S)
    const y = Math.floor(rand() * S)
    const sz = rand() < 0.82 ? 1 : 2
    const k = rand()
    const al = rand()
    if (k < 0.42) {
      a.fillStyle = `rgba(150, 153, 159, ${0.16 + al * 0.2})`
      r.fillStyle = 'rgba(255, 255, 255, 0.8)'
    } else if (k < 0.62) {
      a.fillStyle = `rgba(165, 156, 140, ${0.14 + al * 0.18})`
      r.fillStyle = 'rgba(255, 255, 255, 0.7)'
    } else {
      a.fillStyle = `rgba(34, 35, 39, ${0.18 + al * 0.22})`
      r.fillStyle = 'rgba(150, 150, 150, 0.6)'
    }
    a.fillRect(x, y, sz, sz)
    r.fillRect(x, y, sz, sz)
  }

  // 4. Three faint sealed cracks (along or across the road)
  for (let i = 0; i < 3; i++) {
    const pts = []
    let x = rand() * S
    let y = rand() * S
    const dir = (rand() < 0.5 ? Math.PI / 2 : 0) + (rand() - 0.5) * 0.6
    for (let k = 0; k < 9; k++) {
      pts.push([x, y])
      const d = 12 + rand() * 16
      const ang = dir + (rand() - 0.5) * 1.1
      x += Math.cos(ang) * d
      y += Math.sin(ang) * d
    }
    wrapped(S, S, (ox, oy) => {
      for (const [g, col, w] of [
        [a, 'rgba(36, 38, 42, 0.2)', 1.2],
        [r, 'rgba(150, 150, 150, 0.4)', 1.2],
      ]) {
        g.beginPath()
        pts.forEach(([px, py], j) => (j ? g.lineTo(px + ox, py + oy) : g.moveTo(px + ox, py + oy)))
        g.strokeStyle = col
        g.lineWidth = w
        g.stroke()
      }
    })
  }

  return { map: toTexture(ac, true), roughness: toTexture(rc, false) }
}

// Concrete curb, 384 × 128: x = one 1.2 m block along the curb (the joint straddles the wrap
// seam), y = the profile from the gutter foot (canvas bottom = v 0) over the top to the back foot.
export function makeCurbTexture() {
  const W = 384
  const H = 128
  const rand = seeded(2020)
  const [c, g] = canvas2d(W, H)
  g.fillStyle = '#b3afa5'
  g.fillRect(0, 0, W, H)
  const tones = ['#aca99f', '#bab6ac', '#a9a59b', '#bdb9af']
  for (let i = 0; i < 40; i++) {
    const x = rand() * W
    const y = rand() * H
    const rad = 8 + rand() * 26
    const col = tones[Math.floor(rand() * tones.length)]
    const al = 0.35 + rand() * 0.25
    wrapped(W, H, (ox, oy) => {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad)
      gr.addColorStop(0, rgba(col, al))
      gr.addColorStop(1, rgba(col, 0))
      g.fillStyle = gr
      g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2)
    })
  }
  for (let i = 0; i < 2200; i++) {
    const light = rand() < 0.5
    g.fillStyle = light ? `rgba(230, 226, 216, ${0.15 + rand() * 0.15})` : `rgba(90, 88, 82, ${0.12 + rand() * 0.13})`
    g.fillRect(Math.floor(rand() * W), Math.floor(rand() * H), 1, 1)
  }
  // Grime: strongest at the gutter foot, a little at the back foot
  const gf = g.createLinearGradient(0, H, 0, H * 0.8)
  gf.addColorStop(0, 'rgba(48, 47, 44, 0.45)')
  gf.addColorStop(1, 'rgba(48, 47, 44, 0)')
  g.fillStyle = gf
  g.fillRect(0, H * 0.8, W, H * 0.2)
  const gb = g.createLinearGradient(0, 0, 0, H * 0.15)
  gb.addColorStop(0, 'rgba(48, 47, 44, 0.25)')
  gb.addColorStop(1, 'rgba(48, 47, 44, 0)')
  g.fillStyle = gb
  g.fillRect(0, 0, W, H * 0.15)
  // Block joint on the seam + a worn lighter arris beside it
  g.fillStyle = 'rgba(78, 76, 71, 0.9)'
  g.fillRect(0, 0, 2, H)
  g.fillRect(W - 1, 0, 1, H)
  g.fillStyle = 'rgba(214, 210, 200, 0.45)'
  g.fillRect(2, 0, 2, H)
  g.fillRect(W - 3, 0, 2, H)
  return toTexture(c, true)
}

// Road paint alpha (256 × 32): x = along the line, y = across it. Soft painted edges + light
// tyre wear, so the lines read as paint on tarmac, not plastic.
export function makePaintTexture() {
  const W = 256
  const H = 32
  const rand = seeded(1995)
  const [c, g] = canvas2d(W, H)
  const gr = g.createLinearGradient(0, 0, 0, H)
  gr.addColorStop(0, 'rgb(0, 0, 0)')
  gr.addColorStop(0.06, 'rgb(236, 236, 236)')
  gr.addColorStop(0.5, 'rgb(250, 250, 250)')
  gr.addColorStop(0.94, 'rgb(236, 236, 236)')
  gr.addColorStop(1, 'rgb(0, 0, 0)')
  g.fillStyle = gr
  g.fillRect(0, 0, W, H)
  for (let i = 0; i < 34; i++) {
    const x = rand() * W
    const y = rand() * H
    const rad = 2 + rand() * 7
    const al = 0.12 + rand() * 0.2
    for (const ox of [-W, 0, W]) {
      const f = g.createRadialGradient(x + ox, y, 0, x + ox, y, rad)
      f.addColorStop(0, `rgba(0, 0, 0, ${al})`)
      f.addColorStop(1, 'rgba(0, 0, 0, 0)')
      g.fillStyle = f
      g.fillRect(x + ox - rad, y - rad, rad * 2, rad * 2)
    }
  }
  g.fillStyle = 'rgba(0, 0, 0, 0.22)'
  for (let i = 0; i < 220; i++) g.fillRect(Math.floor(rand() * W), Math.floor(rand() * H), 1, 1)
  return toTexture(c, false)
}

// Gutter shadow alpha: strongest against the curb (v 0, canvas bottom), gone 14 cm out
export function makeGutterTexture() {
  const [c, g] = canvas2d(4, 64)
  const gr = g.createLinearGradient(0, 64, 0, 0)
  gr.addColorStop(0, 'rgb(255, 255, 255)')
  gr.addColorStop(0.35, 'rgb(140, 140, 140)')
  gr.addColorStop(1, 'rgb(0, 0, 0)')
  g.fillStyle = gr
  g.fillRect(0, 0, 4, 64)
  const t = toTexture(c, false)
  t.wrapT = THREE.ClampToEdgeWrapping
  return t
}

// Smooth 2D value noise (seeded lattice, smoothstep-blended), summed over a few octaves → [-1, 1].
// Organic, non-repeating height variation (no sin × cos grids).
export function valueNoise2D(seed) {
  const hash = (ix, iz) => {
    let h = (Math.imul(ix, 374761393) + Math.imul(iz, 668265263) + Math.imul(seed, 1442695041)) | 0
    h = Math.imul(h ^ (h >>> 13), 1274126177)
    h ^= h >>> 16
    return ((h >>> 0) / 4294967295) * 2 - 1
  }
  const smooth = (t) => t * t * (3 - 2 * t)
  const noise = (x, z) => {
    const ix = Math.floor(x)
    const iz = Math.floor(z)
    const fx = smooth(x - ix)
    const fz = smooth(z - iz)
    const a = hash(ix, iz)
    const b = hash(ix + 1, iz)
    const c = hash(ix, iz + 1)
    const d = hash(ix + 1, iz + 1)
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz
  }
  return (x, z, octaves = 3) => {
    let sum = 0
    let amp = 1
    let norm = 0
    let f = 1
    for (let o = 0; o < octaves; o++) {
      sum += amp * noise(x * f + o * 17.3, z * f - o * 9.1)
      norm += amp
      amp *= 0.5
      f *= 2.03
    }
    return sum / norm
  }
}

// Red Road (cycle track), 512² seamless = 3.75 m of track: earthy terracotta with powdery
// mottling, and a faint transverse expansion joint on the wrap seam (one every repeat). Canvas
// x = across the track, y = along it. Returns albedo + a grey roughness / bump map (the joint
// reads as a shallow groove).
// Palette: the brief's colours (base #a8514c, mottling #9a4844 → #b55d57, joint, speckle) lifted
// so they land on screen at those values. Like the tarmac, ACES + the outdoor lights darken
// mid-dark albedos a lot: #a8514c came out as a dark maroon (RGB ≈ 112, 39, 38). Each lifted
// value was solved against three's ACES curve fitted to the rendered walkway and grass.
export function makeRedRoadTextures() {
  const S = 512
  const rand = seeded(1802)
  const [ac, a] = canvas2d(S)
  const [rc, r] = canvas2d(S)
  a.fillStyle = '#df7b75' // brief #a8514c
  a.fillRect(0, 0, S, S)
  r.fillStyle = 'rgb(232, 232, 232)'
  r.fillRect(0, 0, S, S)

  // Soft tonal mottling (brief #9a4844, #a04b46, #ae5752, #b55d57)
  const tones = ['#ce736e', '#d5766f', '#e6807b', '#f0867f']
  for (let i = 0; i < 30; i++) {
    const x = rand() * S
    const y = rand() * S
    const rad = 30 + rand() * 110
    const k = Math.floor(rand() * tones.length)
    const al = 0.25 + rand() * 0.25
    wrapped(S, S, (ox, oy) => {
      for (const [g, col, alpha] of [
        [a, tones[k], al],
        [r, k >= 2 ? '#ffffff' : '#000000', al * 0.14],
      ]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad)
        gr.addColorStop(0, rgba(col, alpha))
        gr.addColorStop(1, rgba(col, 0))
        g.fillStyle = gr
        g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2)
      }
    })
  }
  // Powdery mineral speckle, low contrast
  for (let i = 0; i < 8000; i++) {
    const x = Math.floor(rand() * S)
    const y = Math.floor(rand() * S)
    const sz = rand() < 0.85 ? 1 : 2
    const light = rand() < 0.55
    const al = rand()
    a.fillStyle = light ? `rgba(255, 208, 192, ${0.14 + al * 0.16})` : `rgba(155, 86, 80, ${0.16 + al * 0.14})`
    r.fillStyle = light ? 'rgba(255, 255, 255, 0.6)' : 'rgba(160, 160, 160, 0.5)'
    a.fillRect(x, y, sz, sz)
    r.fillRect(x, y, sz, sz)
  }
  // Transverse expansion joint on the seam: a thin dark line in short, slightly uneven pieces,
  // with a faint lighter lip beside it
  for (let x = 0; x < S; x += 8) {
    const al = 0.38 + rand() * 0.2
    const w = 1.2 + rand() * 0.8
    a.fillStyle = `rgba(135, 79, 75, ${al})`
    a.fillRect(x, 0, 8, w / 2)
    a.fillRect(x, S - w / 2, 8, w / 2)
    r.fillStyle = 'rgb(110, 110, 110)'
    r.fillRect(x, 0, 8, w / 2)
    r.fillRect(x, S - w / 2, 8, w / 2)
  }
  a.fillStyle = 'rgba(255, 183, 171, 0.2)'
  a.fillRect(0, 2, S, 1)
  return { map: toTexture(ac, true), roughness: toTexture(rc, false) }
}

// Planter soil, 512² seamless = 1.2 m: loamy earth with damp / dry patches, fine grain, crumbs,
// small pebbles and a few dry-leaf / twig flecks. Returns albedo + a grey bump (height) map.
// Palette: the brief's (base #57402e, patches #3f2e20 → #705640, pebbles #7c766c, leaf / twig
// flecks #7a5b3a / #55593c) lifted the same way as the Red Road's: unlifted, #57402e rendered
// almost black (≈ 40, 24, 12).
export function makeSoilTextures() {
  const S = 512
  const rand = seeded(4141)
  const [ac, a] = canvas2d(S)
  const [bc, b] = canvas2d(S)
  a.fillStyle = '#876d58' // brief #57402e
  a.fillRect(0, 0, S, S)
  b.fillStyle = 'rgb(128, 128, 128)'
  b.fillRect(0, 0, S, S)

  // Damp (dark, a touch lower) and dry (dusty, a touch higher) patches
  const tones = ['#6f5a48', '#7a634f', '#937961', '#9f826a'] // brief #3f2e20, #4a3626, #644c37, #705640
  for (let i = 0; i < 26; i++) {
    const x = rand() * S
    const y = rand() * S
    const rad = 30 + rand() * 90
    const k = Math.floor(rand() * tones.length)
    const al = 0.3 + rand() * 0.25
    wrapped(S, S, (ox, oy) => {
      for (const [g, col, alpha] of [
        [a, tones[k], al],
        [b, k >= 2 ? '#ffffff' : '#000000', al * 0.12],
      ]) {
        const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad)
        gr.addColorStop(0, rgba(col, alpha))
        gr.addColorStop(1, rgba(col, 0))
        g.fillStyle = gr
        g.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2)
      }
    })
  }
  // Fine soil grain
  for (let i = 0; i < 18000; i++) {
    const x = Math.floor(rand() * S)
    const y = Math.floor(rand() * S)
    const sz = rand() < 0.8 ? 1 : 2
    const light = rand() < 0.45
    const al = rand()
    a.fillStyle = light ? `rgba(199, 161, 130, ${0.15 + al * 0.2})` : `rgba(71, 59, 50, ${0.2 + al * 0.2})`
    b.fillStyle = light ? 'rgba(255, 255, 255, 0.45)' : 'rgba(0, 0, 0, 0.45)'
    a.fillRect(x, y, sz, sz)
    b.fillRect(x, y, sz, sz)
  }
  // Small blobs (crumbs, pebbles, leaves): drawn at the wrapped offsets so they stay seamless
  const blob = (x, y, rx, ry, rot, fill, height, highlight) =>
    wrapped(S, S, (ox, oy) => {
      a.save()
      a.translate(x + ox, y + oy)
      a.rotate(rot)
      a.fillStyle = fill
      a.beginPath()
      a.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
      a.fill()
      if (highlight) {
        a.fillStyle = highlight
        a.beginPath()
        a.ellipse(-rx * 0.3, -ry * 0.3, rx * 0.45, ry * 0.4, 0, 0, Math.PI * 2)
        a.fill()
      }
      a.restore()
      b.save()
      b.translate(x + ox, y + oy)
      b.rotate(rot)
      b.fillStyle = height
      b.beginPath()
      b.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2)
      b.fill()
      b.restore()
    })
  for (let i = 0; i < 240; i++) {
    const rad = 1.5 + rand() * 2.5
    blob(rand() * S, rand() * S, rad, rad * (0.7 + rand() * 0.3), rand() * Math.PI, 'rgba(95, 77, 61, 0.55)', 'rgba(255, 255, 255, 0.4)', 'rgba(167, 136, 110, 0.35)')
  }
  const pebbles = ['#a9a297', '#b2ab9f', '#9c968c', '#beb6a8'] // brief #7c766c and near tones
  for (let i = 0; i < 120; i++) {
    const rad = 1.5 + rand() * 2
    blob(rand() * S, rand() * S, rad, rad * (0.65 + rand() * 0.3), rand() * Math.PI, pebbles[Math.floor(rand() * pebbles.length)], 'rgba(255, 255, 255, 0.85)', 'rgba(255, 255, 255, 0.45)')
  }
  const leaves = ['#a98762', '#828666', '#ba966b'] // brief #7a5b3a, #55593c, + a dry tan
  for (let i = 0; i < 55; i++) {
    const len = 2 + rand() * 2.2
    blob(rand() * S, rand() * S, len * (1.6 + rand() * 0.8), len * 0.6, rand() * Math.PI, leaves[Math.floor(rand() * leaves.length)], 'rgba(255, 255, 255, 0.3)', null)
  }
  // Twigs
  for (let i = 0; i < 22; i++) {
    const x = rand() * S
    const y = rand() * S
    const ang = rand() * Math.PI
    const len = 8 + rand() * 10
    wrapped(S, S, (ox, oy) => {
      for (const [g, col] of [
        [a, 'rgba(153, 123, 92, 0.8)'],
        [b, 'rgba(255, 255, 255, 0.35)'],
      ]) {
        g.strokeStyle = col
        g.lineWidth = 1
        g.beginPath()
        g.moveTo(x + ox, y + oy)
        g.lineTo(x + ox + Math.cos(ang) * len, y + oy + Math.sin(ang) * len)
        g.stroke()
      }
    })
  }
  return { map: toTexture(ac, true), bump: toTexture(bc, false) }
}

// Stone pavers, 512² seamless: a 4 × 4 grid of square pavers (128 px each) with thin recessed
// grout, soft bevels, per-paver tones, light mineral speckle and a broad weathering wash. Canvas
// x = +X, canvas top = +Z (the light's side, so the bevel highlight is on the top / right edges).
// Returns albedo + a grey bump (height) map.
// Palette: the brief's (base #b3ada0, tiles #a39d90 → #c0bab0, grout #69645a) lifted so it lands
// on screen at those values, like the Red Road (#c0bab0 is about the brightest the scene shows).
export function makePaverTextures() {
  const S = 512
  const N = 4
  const C = S / N
  const rand = seeded(3838)
  const [ac, a] = canvas2d(S)
  const [bc, b] = canvas2d(S)
  a.fillStyle = '#969085' // grout, brief #69645a
  a.fillRect(0, 0, S, S)
  b.fillStyle = 'rgb(40, 40, 40)'
  b.fillRect(0, 0, S, S)
  const tones = ['#d6cebc', '#e0d7c4', '#eee4cf', '#f8edd9', '#fff9e6'] // brief #a39d90 → #c0bab0
  const BEV = 3
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      // 3 px joint: 2 px on the left / top of each paver, 1 px on the right / bottom
      const x0 = i * C + 2
      const y0 = j * C + 2
      const w = C - 3
      a.save()
      a.beginPath()
      a.rect(x0, y0, w, w)
      a.clip()
      a.fillStyle = tones[Math.floor(rand() * tones.length)]
      a.fillRect(x0, y0, w, w)
      // Soft mottling inside the paver
      for (let k = 0; k < 3; k++) {
        const cx = x0 + rand() * w
        const cy = y0 + rand() * w
        const rad = 25 + rand() * 50
        const col = tones[Math.floor(rand() * tones.length)]
        const gr = a.createRadialGradient(cx, cy, 0, cx, cy, rad)
        gr.addColorStop(0, rgba(col, 0.28))
        gr.addColorStop(1, rgba(col, 0))
        a.fillStyle = gr
        a.fillRect(x0, y0, w, w)
      }
      // Mineral speckle
      for (let k = 0; k < 260; k++) {
        const r = rand()
        a.fillStyle = r < 0.45 ? `rgba(255, 255, 252, ${0.25 + rand() * 0.3})` : r < 0.85 ? `rgba(165, 158, 147, ${0.2 + rand() * 0.25})` : `rgba(198, 190, 176, ${0.4 + rand() * 0.3})`
        a.fillRect(x0 + Math.floor(rand() * w), y0 + Math.floor(rand() * w), 1, 1)
      }
      // Bevel: lit top + right edges, shaded bottom + left
      a.fillStyle = 'rgba(255, 255, 250, 0.35)'
      a.fillRect(x0, y0, w, BEV)
      a.fillRect(x0 + w - BEV, y0, BEV, w)
      a.fillStyle = 'rgba(120, 114, 104, 0.3)'
      a.fillRect(x0, y0 + w - BEV, w, BEV)
      a.fillRect(x0, y0, BEV, w)
      a.restore()
      // Height: raised paver, eased bevel down to the grout
      b.fillStyle = 'rgb(150, 150, 150)'
      b.fillRect(x0, y0, w, w)
      b.fillStyle = 'rgb(185, 185, 185)'
      b.fillRect(x0 + 1, y0 + 1, w - 2, w - 2)
      b.fillStyle = 'rgb(205, 205, 205)'
      b.fillRect(x0 + BEV, y0 + BEV, w - 2 * BEV, w - 2 * BEV)
      for (let k = 0; k < 120; k++) {
        b.fillStyle = rand() < 0.5 ? 'rgba(255, 255, 255, 0.25)' : 'rgba(120, 120, 120, 0.25)'
        b.fillRect(x0 + BEV + Math.floor(rand() * (w - 2 * BEV)), y0 + BEV + Math.floor(rand() * (w - 2 * BEV)), 1, 1)
      }
    }
  }
  // Broad weathering wash across the pavers (and over the grout, a little)
  for (let k = 0; k < 10; k++) {
    const x = rand() * S
    const y = rand() * S
    const rad = 90 + rand() * 160
    const col = rand() < 0.6 ? '#a59e93' : '#ffffff'
    const al = 0.06 + rand() * 0.08
    wrapped(S, S, (ox, oy) => {
      const gr = a.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, rad)
      gr.addColorStop(0, rgba(col, al))
      gr.addColorStop(1, rgba(col, 0))
      a.fillStyle = gr
      a.fillRect(x + ox - rad, y + oy - rad, rad * 2, rad * 2)
    })
  }
  return { map: toTexture(ac, true), bump: toTexture(bc, false) }
}

// Grey brick soldier course (was terracotta until Vibhu asked for grey shades, 2026-12-28), 1024 × 128 = 2.4 m along × the band's width across: 32 narrow
// bricks (7.5 cm along the walkway) laid side by side across the band, thin mortar joints,
// per-brick tones, soft edges, speckle and the odd chip. Seamless along x. Returns albedo + bump.
// Palette lifted for ACES like the rest: on screen ≈ #8c8a85 base, #7d7b77 → #9b9994 bricks,
// #605e5a mortar: a little darker and cooler than the pavers, so the band still frames them.
export function makeBrickBandTextures() {
  const W = 1024
  const H = 128
  const B = 32 // px per brick along the band
  const rand = seeded(5150)
  const [ac, a] = canvas2d(W, H)
  const [bc, b] = canvas2d(W, H)
  a.fillStyle = '#8d8b86' // mortar, on screen ≈ #605e5a
  a.fillRect(0, 0, W, H)
  b.fillStyle = 'rgb(50, 50, 50)'
  b.fillRect(0, 0, W, H)
  const tones = ['#aaa7a3', '#b2b0aa', '#bab7b1', '#c3c0ba', '#cbc9c2']
  for (let i = 0; i < W / B; i++) {
    const x0 = i * B + 1
    const w = B - 2
    const y0 = 4
    const h = H - 8
    a.save()
    a.beginPath()
    a.rect(x0, y0, w, h)
    a.clip()
    a.fillStyle = tones[Math.floor(rand() * tones.length)]
    a.fillRect(x0, y0, w, h)
    // A slow tone drift along the brick's length (firing variation)
    const gr = a.createLinearGradient(0, y0, 0, y0 + h)
    const shade = rand() < 0.5 ? 'rgba(145, 142, 138, ' : 'rgba(224, 220, 213, '
    gr.addColorStop(0, shade + (0.1 + rand() * 0.15) + ')')
    gr.addColorStop(1, shade + '0)')
    a.fillStyle = gr
    a.fillRect(x0, y0, w, h)
    for (let k = 0; k < 90; k++) {
      a.fillStyle = rand() < 0.5 ? `rgba(224, 220, 213, ${0.2 + rand() * 0.25})` : `rgba(145, 142, 138, ${0.25 + rand() * 0.25})`
      a.fillRect(x0 + Math.floor(rand() * w), y0 + Math.floor(rand() * h), 1, 1)
    }
    // Soft darker arrises along the long sides
    a.fillStyle = 'rgba(145, 142, 138, 0.35)'
    a.fillRect(x0, y0, 2, h)
    a.fillRect(x0 + w - 2, y0, 2, h)
    // The odd chipped corner
    if (rand() < 0.25) {
      a.fillStyle = 'rgba(141, 139, 134, 0.85)'
      const cy = rand() < 0.5 ? y0 : y0 + h - 5
      a.fillRect(rand() < 0.5 ? x0 : x0 + w - 5, cy, 5, 5)
    }
    a.restore()
    b.fillStyle = 'rgb(170, 170, 170)'
    b.fillRect(x0, y0, w, h)
    b.fillStyle = 'rgb(200, 200, 200)'
    b.fillRect(x0 + 2, y0 + 2, w - 4, h - 4)
  }
  return { map: toTexture(ac, true), bump: toTexture(bc, false) }
}

// ---------------------------------------------------------------------------
// Geometry (merged, non-indexed, world coordinates)
// ---------------------------------------------------------------------------

const _e1 = new THREE.Vector3()
const _e2 = new THREE.Vector3()

// One triangle, wound so it faces n
function pushTri(out, A, B, C, uA, uB, uC, n) {
  _e1.set(B[0] - A[0], B[1] - A[1], B[2] - A[2])
  _e2.set(C[0] - A[0], C[1] - A[1], C[2] - A[2])
  const flip = _e1.cross(_e2).dot(n) < 0
  const [P2, P3, u2, u3] = flip ? [C, B, uC, uB] : [B, C, uB, uC]
  out.pos.push(...A, ...P2, ...P3)
  out.uv.push(...uA, ...u2, ...u3)
  for (let i = 0; i < 3; i++) out.nor.push(n.x, n.y, n.z)
}

function pushQuad(out, P, U, n) {
  pushTri(out, P[0], P[1], P[2], U[0], U[1], U[2], n)
  pushTri(out, P[0], P[2], P[3], U[0], U[2], U[3], n)
}

function toGeometry(out) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(out.nor, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(out.uv, 2))
  g.computeBoundingSphere()
  return g
}

// Flat rectangles at height y, merged. Each quad: { axis: 'x' | 'z' (its long direction),
// a, b (range along it), c0, c1 (range across), uv(t, c) → [u, v] }
export function flatQuads(quads, y) {
  const out = { pos: [], nor: [], uv: [] }
  const up = new THREE.Vector3(0, 1, 0)
  for (const q of quads) {
    const corners = [
      [q.a, q.c0],
      [q.b, q.c0],
      [q.b, q.c1],
      [q.a, q.c1],
    ]
    const P = corners.map(([t, c]) => (q.axis === 'x' ? [t, y, c] : [c, y, t]))
    pushQuad(out, P, corners.map(([t, c]) => q.uv(t, c)), up)
  }
  return toGeometry(out)
}

// Curbs along road edges, merged. run = { axis (direction it runs), at (the road edge),
// dir (+1 = the asphalt lies on the + side of `at`), a, b }. profile = [s, y] points from the
// road-side foot over the top to the back foot (s = metres out from the road edge). u = metres
// along / joint (a block joint every `joint` m from the run's start), v = along the profile.
export function curbGeometry(runs, profile, joint) {
  const out = { pos: [], nor: [], uv: [] }
  const cum = [0]
  for (let i = 1; i < profile.length; i++) {
    cum.push(cum[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1]))
  }
  const total = cum[cum.length - 1]
  for (const run of runs) {
    const P = (t, [s, y]) => {
      const c = run.at - run.dir * s
      return run.axis === 'x' ? [t, y, c] : [c, y, t]
    }
    const ub = (run.b - run.a) / joint
    for (let i = 0; i < profile.length - 1; i++) {
      const p0 = profile[i]
      const p1 = profile[i + 1]
      const len = cum[i + 1] - cum[i]
      const ns = -(p1[1] - p0[1]) / len // outward normal in the profile plane
      const ny = (p1[0] - p0[0]) / len
      const nc = -run.dir * ns
      const n = run.axis === 'x' ? new THREE.Vector3(0, ny, nc) : new THREE.Vector3(nc, ny, 0)
      const v0 = cum[i] / total
      const v1 = cum[i + 1] / total
      pushQuad(
        out,
        [P(run.a, p0), P(run.a, p1), P(run.b, p1), P(run.b, p0)],
        [
          [0, v0],
          [0, v1],
          [ub, v1],
          [ub, v0],
        ],
        n
      )
    }
    // End caps (a fan over the profile, which is convex)
    for (const [t, sign] of [
      [run.a, -1],
      [run.b, 1],
    ]) {
      const n = run.axis === 'x' ? new THREE.Vector3(sign, 0, 0) : new THREE.Vector3(0, 0, sign)
      const capUv = ([s, y]) => [0.35 + s / joint, 0.3 + (y - profile[0][1]) / total]
      for (let k = 1; k < profile.length - 1; k++) {
        pushTri(out, P(t, profile[0]), P(t, profile[k]), P(t, profile[k + 1]), capUv(profile[0]), capUv(profile[k]), capUv(profile[k + 1]), n)
      }
    }
  }
  return toGeometry(out)
}
