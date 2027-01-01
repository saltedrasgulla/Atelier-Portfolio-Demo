/* Textures + materials of the running track's rubber and its painted lane lines (RunningTrack.jsx; the
   knobs are TRACK_SURFACE_CONFIG there). All drawn once from fixed seeds, no per-frame work.
   - Rubber: packed crumbs (cells of a jittered grid), one seamless tile in world metres: colour + height.
     The tile's average is pulled back to `baseColor`, so the grain never shifts the track's shade.
   - Dust: a much bigger soft mask laid over it in the shader, so the patches don't repeat with the grain.
   - Paint: opacity along the line (worn stretches, crumbs showing through, ragged edges); the relief is
     the rubber's own, so the paint sits on the same crumbs. */

import * as THREE from 'three'
import { seeded } from './stoneCladding'

const SIZE = 512 // px, one rubber tile
const CELLS = 128 // crumbs across it (~1.7 cm each: much smaller ones vanish from the follow camera)
const CONTRAST = 0.85 // of the crumbs' own shades (1 = as listed, 0 = all baseColor)
const SHADE_ODDS = [0.24, 0.36, 0.2, 0.15, 0.05] // share of each of epdmGranuleShades
const DUST = { size: 256, tile: 37, blobs: 46, max: 0.22 } // tile = metres
const PAINT = { w: 4096, h: 32, metres: 26, crumb: 3 } // one stretch of line: px along × across, its length, crumb px

const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)
const toSrgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)
const linearHex = (hex) => [1, 3, 5].map((i) => toLinear(parseInt(hex.slice(i, i + 2), 16) / 255))
const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Canvas texture from a pixel function: paint(data, x, y, i) fills data[i … i + 3]
function pixels(w, h, paint, srgb) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  const img = g.createImageData(w, h)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) paint(img.data, x, y, 4 * (y * w + x))
  g.putImageData(img, 0, 0)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 16
  return t
}
const grey = (d, i, v) => {
  d[i] = d[i + 1] = d[i + 2] = Math.round(255 * Math.min(1, Math.max(0, v)))
  d[i + 3] = 255
}

/* ---------------- Rubber ---------------- */

function makeRubber(C) {
  const rand = seeded(400)
  const base = linearHex(C.baseColor)
  const shades = C.epdmGranuleShades.map((hex) => linearHex(hex).map((v, c) => base[c] + (v - base[c]) * CONTRAST))
  const n = CELLS * CELLS
  const px = new Float32Array(n)
  const py = new Float32Array(n)
  const shade = new Uint8Array(n)
  const tone = new Float32Array(n)
  for (let k = 0; k < n; k++) {
    px[k] = 0.12 + 0.76 * rand()
    py[k] = 0.12 + 0.76 * rand()
    let r = rand()
    let s = 0
    while (s < shades.length - 1 && r > SHADE_ODDS[s]) r -= SHADE_ODDS[s++]
    shade[k] = s
    tone[k] = rand()
  }
  // Nearest crumb of every pixel + how far inside it the pixel lies (0 = in the gap)
  const cell = new Uint16Array(SIZE * SIZE)
  const height = new Float32Array(SIZE * SIZE)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const u = ((x + 0.5) * CELLS) / SIZE
      const v = ((y + 0.5) * CELLS) / SIZE
      let d1 = 9
      let d2 = 9
      let best = 0
      for (let j = Math.floor(v) - 1; j <= Math.floor(v) + 1; j++) {
        for (let i = Math.floor(u) - 1; i <= Math.floor(u) + 1; i++) {
          const k = ((j + CELLS) % CELLS) * CELLS + ((i + CELLS) % CELLS)
          const d = Math.hypot(i + px[k] - u, j + py[k] - v)
          if (d < d1) {
            d2 = d1
            d1 = d
            best = k
          } else if (d < d2) d2 = d
        }
      }
      cell[y * SIZE + x] = best
      height[y * SIZE + x] = smooth(0, 0.5, d2 - d1) * (0.65 + 0.35 * tone[best])
    }
  }
  // Colour: the crumb's shade, a little darker in the gaps; then each channel scaled to baseColor's average
  const light = (p) => 0.84 + 0.2 * height[p] + 0.08 * (tone[cell[p]] - 0.5)
  const sum = [0, 0, 0]
  for (let p = 0; p < cell.length; p++) for (let c = 0; c < 3; c++) sum[c] += shades[shade[cell[p]]][c] * light(p)
  const gain = base.map((v, c) => (v * cell.length) / sum[c])
  return {
    albedo: pixels(SIZE, SIZE, (d, x, y, i) => {
      const p = y * SIZE + x
      for (let c = 0; c < 3; c++) d[i + c] = Math.round(255 * toSrgb(Math.min(1, shades[shade[cell[p]]][c] * light(p) * gain[c])))
      d[i + 3] = 255
    }, true),
    bump: pixels(SIZE, SIZE, (d, x, y, i) => grey(d, i, height[y * SIZE + x])),
  }
}

// Scattered soft patches, 0 … DUST.max
function makeDust() {
  const rand = seeded(61)
  const S = DUST.size
  const blobs = Array.from({ length: DUST.blobs }, () => ({ x: rand() * S, y: rand() * S, r: S * (0.04 + 0.11 * rand()), a: 0.3 + 0.7 * rand(), k: 0.5 + rand() }))
  const wrap = (d) => d - S * Math.round(d / S)
  return pixels(S, S, (d, x, y, i) => {
    let v = 0
    for (const b of blobs) v += b.a * (1 - smooth(0, b.r, Math.hypot(wrap(x - b.x) * b.k, wrap(y - b.y))))
    grey(d, i, DUST.max * Math.min(1, v))
  })
}

/* ---------------- Paint ---------------- */

// Smooth noise along the line, `n` knots per stretch (wraps round)
function noise1(rand, n) {
  const k = Array.from({ length: n }, () => rand())
  return (t) => {
    const f = t * n
    const i = Math.floor(f)
    return k[i % n] + (k[(i + 1) % n] - k[i % n]) * smooth(0, 1, f - i)
  }
}

function makePaint(C) {
  const rand = seeded(812)
  const { w, h, crumb } = PAINT
  const [long, mid, skew] = [noise1(rand, 11), noise1(rand, 47), noise1(rand, 29)]
  const cols = Math.ceil(w / crumb)
  const rows = Math.ceil(h / crumb)
  const grains = Float32Array.from({ length: cols * rows }, () => rand())
  return pixels(w, h, (d, x, y, i) => {
    const t = x / w
    const across = (y + 0.5) / h
    const grain = grains[Math.floor(y / crumb) * cols + Math.floor(x / crumb)]
    // Worn: long stretches broken up by shorter ones, leaning to one side of the line
    const wear = smooth(0.5, 0.86, 0.62 * long(t) + 0.38 * mid(t) + 0.22 * (across - 0.5) * (skew(t) * 2 - 1))
    let a = C.lineBaseOpacity + (C.lineWornMinOpacity - C.lineBaseOpacity) * wear
    a += (grain - 0.5) * (0.1 + 0.34 * wear) // crumbs show through, more where it's worn
    const edge = Math.min(across, 1 - across)
    if (edge < 0.2 && grains[(Math.floor(y / crumb) * cols + Math.floor(x / crumb) + 577) % grains.length] < C.lineEdgeGranuleSpeckle * (1.6 - 5 * edge)) a *= 0.35
    grey(d, i, a)
  })
}

/* ---------------- Materials ---------------- */

export function makeTrackSurface(C, glow) {
  const { albedo, bump } = makeRubber(C)
  const dust = makeDust()
  const paint = makePaint(C)
  const lineBump = bump.clone() // same picture, read with the line's second UVs (world metres, like the rubber)
  lineBump.channel = 1

  const track = new THREE.MeshStandardMaterial({
    color: '#ffffff',
    map: albedo,
    emissive: '#ffffff',
    emissiveMap: albedo,
    emissiveIntensity: glow,
    bumpMap: bump,
    bumpScale: C.trackBumpScale,
    roughness: C.trackRoughness,
    metalness: 0,
  })
  track.onBeforeCompile = (shader) => {
    shader.uniforms.uDust = { value: dust }
    shader.uniforms.uDustTint = { value: new THREE.Color(C.dustTintColor) }
    shader.uniforms.uDustGlow = { value: glow }
    shader.uniforms.uDustScale = { value: C.epdmTileWorldMeters / DUST.tile }
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nuniform sampler2D uDust;\nuniform vec3 uDustTint;\nuniform float uDustGlow;\nuniform float uDustScale;')
      .replace('#include <map_fragment>', '#include <map_fragment>\nfloat dusty = texture2D(uDust, vMapUv * uDustScale).r;\ndiffuseColor.rgb = mix(diffuseColor.rgb, uDustTint, dusty);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance = mix(totalEmissiveRadiance, uDustTint * uDustGlow, dusty);')
  }

  const line = new THREE.MeshStandardMaterial({
    color: C.linePaintColor,
    emissive: C.linePaintColor,
    emissiveIntensity: glow,
    alphaMap: paint,
    transparent: true,
    depthWrite: false,
    bumpMap: lineBump,
    bumpScale: C.trackBumpScale * 0.6, // the paint fills the gaps a little
    roughness: C.trackRoughness,
    metalness: 0,
  })
  return { mat: { track, line }, tex: { albedo, bump, lineBump, dust, paint } }
}

// One stretch of paint texture covers this many metres of line
export const PAINT_METRES = PAINT.metres
