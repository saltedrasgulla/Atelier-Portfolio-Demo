/* Campus road kit for CampusRoad.jsx (2026-12-28 brief, from Vibhu's night photo of a campus
   road): procedural canvas textures (seeded, so the same every visit) and merged geometry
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
