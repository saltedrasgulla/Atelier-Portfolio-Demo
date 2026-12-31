/* Thapar "Skywalk" + raised plaza (campus map, North-East). Outline since 2026-12-31 = the real Main
   Block from the top on Google Maps (Vibhu's screenshot, turned square to the campus grid), scaled
   1.3× (SKYWALK in campusLayout.js has the numbers + the history):
   - A near-rectangular plaza DECK 1.5 storeys up (5.4 m, Vibhu 2026-12-31) on a grid of pillars,
     open underneath: grey paving, café tables + chairs and potted plants (like his screenshots of
     the real one). The deck fades see-through while it hides the cart (drive in from the Upper
     East Road or the walkway). Its walls are parapets along the deck edge.
   - A west arm tapering to a narrow tip in the west, a north-east
     arm tapering to a tip in the east. Each arm, from its tip: a short ramp up, a flat landing, a
     long ramp up to the plaza (Vibhu marked the ramps); both ramps share one slope (~4.5°), so
     the landing is part-way up. Everything else is flat. Walls are runs between any two points,
     so the slanted edges are just runs.
   - Paving: long sandstone planks (running bond, colour varies per plank).
   - Arms: solid walls from the ground clad in sandstone panels, rising 1 m above the paving as parapets
     with a flat stone coping; the south parapet dips once at the top of the west arm's long ramp.
   - Two long triangular skylights cut into the plaza paving along its north wall (like the photos),
     with low clad rims.
   - Pale marbled stone landing at each tip.
   - The Nava Nalanda library stands in the plaza's south-east corner (NavaNalandaLibrary.jsx); the
     plaza walls stop where its walls take over.
   Textures are drawn on canvases (seeded, so the same every visit) and mapped in world metres.
   Drivable end to end, open at both tips. Fixed colliders: ramps + landings (convex hulls), the
   deck slab, walls + parapets, skylight rims, pillars, tables, plant pots. Layout:
   src/data/campusLayout.js (SKYWALK, LIBRARY). */

import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RigidBody, ConvexHullCollider, CuboidCollider, CylinderCollider } from '@react-three/rapier'
import { LIBRARY, ROADS, SKYWALK, Y } from '../../data/campusLayout'
import { useWorldStore, cartTelemetry } from '../../store/useWorldStore'

const { h: H, landingL, westArm: WA, plaza: PZ, eastArm: EA } = SKYWALK
const G = Y.ground
const WALL_T = 0.32
const PARAPET = 1.0 // parapet height above the paving
const TOP = H + PARAPET
const COPE = { t: 0.07, w: 0.44 } // coping slab thickness / width (overhangs the wall)
const DECK_T = 0.6 // plaza deck slab thickness
const UNDER = H - DECK_T // deck soffit height (open seating area below)
// Stations along X. West arm, from its tip: short ramp XW0 → XW1, landing XW1 → XW2, long ramp
// XW2 → X_PW (the plaza seam). North-east arm: long ramp X_PE → XE2, landing XE2 → XE1, short
// ramp XE1 → XE0 (its tip).
const X_PW = PZ.x0 + WALL_T // west arm → plaza seam
const X_PE = PZ.x1 - WALL_T // plaza → north-east arm seam
const XW0 = WA.x0
const [XW1, XW2] = WA.ramps
const XE0 = EA.x1
const [XE2, XE1] = EA.ramps
// Landing heights: an arm's two ramps share one slope
const HW = (H * (XW1 - XW0)) / (XW1 - XW0 + (X_PW - XW2))
const HE = (H * (XE0 - XE1)) / (XE0 - XE1 + (XE2 - X_PE))
// Where the library takes over from the plaza walls: its corner on the south face / the east face
const LIB_X0 = Math.min(...LIBRARY.footprint.filter(([, z]) => z === PZ.z1).map(([x]) => x))
const LIB_Z0 = Math.min(...LIBRARY.footprint.filter(([x]) => x === PZ.x1).map(([, z]) => z))
// Slanted edges (outer face z at x) and the matching inner faces (WALL_T in, measured square to
// the slanted wall)
const line = (xa, za, xb, zb) => (x) => za + ((x - xa) / (xb - xa)) * (zb - za)
const westNorth = line(XW0, WA.northTipZ, PZ.x0, WA.z0) // west arm, north edge
const eastNorth = line(PZ.x1, EA.z0, XE0, EA.northTipZ) // north-east arm, north edge
const eastSouth = line(PZ.x1, EA.z1, XE0, EA.southTipZ) // north-east arm, south edge
const slant = (f) => Math.hypot(1, f(1) - f(0))
const westNorthIn = (x) => westNorth(x) + WALL_T * slant(westNorth)
const eastNorthIn = (x) => eastNorth(x) + WALL_T * slant(eastNorth)
const eastSouthIn = (x) => eastSouth(x) - WALL_T * slant(eastSouth)
const SOUTH_IN = PZ.z1 - WALL_T // west arm + plaza south wall, inner face
const SOUTH_IN_F = () => SOUTH_IN
const PLAZA_NORTH_IN = PZ.z0 + WALL_T
// South parapet dip at the top of the west arm's long ramp (like the photo)
const NOTCH = { x0: X_PW + 0.6, x1: X_PW + 3.8, drop: 0.45, slope: 0.45 }
const TILE = 8 // metres covered by one texture
// Triangular skylights [x, z] (long and thin, like the photos) in the plaza along its north wall,
// each with a low clad rim: base 0.6 m off the wall, apex `depth` m south of the base line
const skylight = (x0, x1, apexX, depth) => [
  [x0, PLAZA_NORTH_IN + 0.6],
  [x1, PLAZA_NORTH_IN + 0.6],
  [apexX, PLAZA_NORTH_IN + 0.6 + depth],
]
const SKYLIGHTS = [skylight(PZ.x0 + 6, PZ.x0 + 20, PZ.x0 + 12.5, 3.6), skylight(PZ.x0 + 30, PZ.x0 + 44, PZ.x0 + 36.5, 3.2)]
const RIM = { h: 0.5, t: 0.22 }
function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

// Campus map only (MapCapture): the ramps' paving tinted a little warmer so they read apart from
// the flat plaza (Vibhu, 2026-12-29)
const RAMP_MAP = { mapTint: '#ffd8a6' }

// ---------------------------------------------------------------------------
// Textures (canvas, seeded)
// ---------------------------------------------------------------------------

const S = 1024 // canvas px
const PX = S / TILE // px per metre

function canvas2d() {
  const c = document.createElement('canvas')
  c.width = S
  c.height = S
  return [c, c.getContext('2d')]
}

function toTexture(c) {
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

// One stone slab: base colour, soft light falloff along its length, a few faint streaks
function slab(g, rand, x, y, w, h, hue, sat, light) {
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
function grain(g, rand, n, alpha) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rand() < 0.5 ? `rgba(60, 25, 20, ${alpha})` : `rgba(255, 225, 210, ${alpha})`
    g.fillRect(rand() * S, rand() * S, 1 + rand() * 2, 1 + rand() * 2)
  }
}

// Paving: planks ~0.42 m wide × 1.0–2.1 m long, long side across the ramp (world Z = canvas
// vertical), each column of planks shifted (running bond). Wraps seamlessly.
function makePaving() {
  const rand = seeded(305)
  const [c, g] = canvas2d()
  g.fillStyle = 'hsl(11, 24%, 46%)' // joints
  g.fillRect(0, 0, S, S)
  const cols = 19
  const cw = S / cols
  for (let i = 0; i < cols; i++) {
    const y0 = rand() * S
    let y = y0
    while (y < y0 + S - 1) {
      const len = Math.min(y0 + S - y, (1.0 + rand() * 1.1) * PX)
      const hue = 10 + rand() * 5
      const sat = 24 + rand() * 8
      const light = 57 + rand() * 8
      for (const off of [0, -S]) slab(g, seeded(Math.floor(y * 7 + i * 131)), i * cw + 1, y + off + 1, cw - 1.5, len - 1.5, hue, sat, light)
      y += len
    }
  }
  grain(g, rand, 9000, 0.08)
  return toTexture(c)
}

// Wall cladding: panels 0.62 m tall × 0.9–1.5 m wide in running courses (world X/Z = canvas
// horizontal, Y = vertical)
function makeCladding() {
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

// Landing: pale pink marbled squares (~0.9 m) with soft veins
function makeLanding() {
  const rand = seeded(1)
  const [c, g] = canvas2d()
  g.fillStyle = '#b89a92'
  g.fillRect(0, 0, S, S)
  const n = 9
  const q = S / n
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      g.fillStyle = `hsl(${8 + rand() * 6}, ${26 + rand() * 10}%, ${72 + rand() * 7}%)`
      g.fillRect(i * q + 1, j * q + 1, q - 2, q - 2)
    }
  }
  g.save()
  g.beginPath()
  g.rect(0, 0, S, S)
  g.clip()
  for (let k = 0; k < 70; k++) {
    g.strokeStyle = rand() < 0.6 ? `rgba(150, 80, 70, ${0.12 + rand() * 0.18})` : `rgba(255, 245, 240, ${0.25 + rand() * 0.3})`
    g.lineWidth = 1 + rand() * 4
    const x = rand() * S
    const y = rand() * S
    g.beginPath()
    g.moveTo(x, y)
    g.bezierCurveTo(x + (rand() - 0.5) * 300, y + (rand() - 0.5) * 300, x + (rand() - 0.5) * 300, y + (rand() - 0.5) * 300, x + (rand() - 0.5) * 400, y + (rand() - 0.5) * 400)
    g.stroke()
  }
  g.restore()
  grain(g, rand, 4000, 0.08)
  return toTexture(c)
}

// Floor under the deck: grey concrete pavers (~0.6 m), a little darker (it's in the shade)
function makeUndercroft() {
  const rand = seeded(88)
  const [c, g] = canvas2d()
  g.fillStyle = 'hsl(30, 4%, 34%)'
  g.fillRect(0, 0, S, S)
  const n = 13
  const q = S / n
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      g.fillStyle = `hsl(${24 + rand() * 12}, ${4 + rand() * 4}%, ${50 + rand() * 7}%)`
      g.fillRect(i * q + 1.5, j * q + 1.5, q - 3, q - 3)
    }
  }
  grain(g, rand, 6000, 0.06)
  return toTexture(c)
}

// ---------------------------------------------------------------------------
// Geometry helpers (all in world coordinates)
// ---------------------------------------------------------------------------

// Box-projected UVs in metres / TILE: tops use (x, z), X-facing sides (z, y), Z-facing sides (x, y)
function worldUV(geo) {
  const p = geo.attributes.position
  const n = geo.attributes.normal
  const uv = new Float32Array(p.count * 2)
  for (let i = 0; i < p.count; i++) {
    const ax = Math.abs(n.getX(i))
    const ay = Math.abs(n.getY(i))
    const az = Math.abs(n.getZ(i))
    let u
    let v
    if (ay >= ax && ay >= az) [u, v] = [p.getX(i), p.getZ(i)]
    else if (ax >= az) [u, v] = [p.getZ(i), p.getY(i)]
    else [u, v] = [p.getX(i), p.getY(i)]
    uv[i * 2] = u / TILE
    uv[i * 2 + 1] = v / TILE
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return geo
}

// Upward-facing quad from 4 corners (any winding)
function surface(corners) {
  let [a, b, c, d] = corners.map((p) => new THREE.Vector3(...p))
  const n = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a))
  if (n.y < 0) [b, d] = [d, b]
  const geo = new THREE.BufferGeometry().setFromPoints([a, b, c, a, c, d])
  geo.computeVertexNormals()
  return worldUV(geo)
}

function box(x0, x1, y0, y1, z0, z1) {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  return worldUV(geo)
}

// Wall run from a to b ([x, z] on its outer face, a west of b), WALL_T thick toward `inside`
// (+1 = the +z side, -1 = the -z side), from the ground up to a top profile [[x, y], …] (x from
// a to b): sloped over a ramp, flat over the plaza. Built along local X, then turned onto a → b.
function runBasis({ a, b }) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1])
  const X = new THREE.Vector3((b[0] - a[0]) / len, 0, (b[1] - a[1]) / len)
  const Yv = new THREE.Vector3(0, 1, 0)
  const Z = new THREE.Vector3().crossVectors(X, Yv) // points to +z for a west → east run
  return { len, X, Z, m: new THREE.Matrix4().makeBasis(X, Yv, Z).setPosition(a[0], 0, a[1]) }
}
const alongRun = (run, len) => (x) => ((x - run.a[0]) / (run.b[0] - run.a[0])) * len

function wallGeometry(run) {
  const { len, m } = runBasis(run)
  const s = alongRun(run, len)
  const p = run.profile
  const bottom = run.bottom ?? G // parapets along the deck edge start at the soffit
  const shape = new THREE.Shape()
  shape.moveTo(s(p[0][0]), bottom)
  shape.lineTo(s(p[p.length - 1][0]), bottom)
  for (const [x, y] of [...p].reverse()) shape.lineTo(s(x), y)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: WALL_T, bevelEnabled: false })
  geo.translate(0, 0, run.inside > 0 ? 0 : -WALL_T)
  geo.applyMatrix4(m)
  return worldUV(geo)
}

// Coping strip riding the run's profile, COPE.w wide, centred on the wall (lift = tiny y offset
// so copings that meet at a bend never z-fight)
function copingGeometry(run, lift = 0) {
  const { len, m } = runBasis(run)
  const s = alongRun(run, len)
  const p = run.profile
  const shape = new THREE.Shape()
  shape.moveTo(s(p[0][0]), p[0][1] + COPE.t / 2 + lift)
  for (const [x, y] of p.slice(1)) shape.lineTo(s(x), y + COPE.t / 2 + lift)
  for (const [x, y] of [...p].reverse()) shape.lineTo(s(x), y - COPE.t / 2 + lift)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: COPE.w, bevelEnabled: false })
  geo.translate(0, 0, (run.inside > 0 ? WALL_T / 2 : -WALL_T / 2) - COPE.w / 2)
  geo.applyMatrix4(m)
  return worldUV(geo)
}

// Collider points for a run: its profile (no parapet dip) on both faces + the two bottom corners
function wallHull(run) {
  const { len, X, Z } = runBasis(run)
  const s = alongRun(run, len)
  const prof = run.colliderProfile ?? run.profile
  const pts = []
  const at = (x, y, inner) => {
    const d = s(x)
    const off = inner ? WALL_T * run.inside : 0
    pts.push([run.a[0] + X.x * d + Z.x * off, y, run.a[1] + X.z * d + Z.z * off])
  }
  for (const inner of [false, true]) {
    for (const [x, y] of prof) at(x, y, inner)
    at(prof[0][0], run.bottom ?? G, inner)
    at(prof[prof.length - 1][0], run.bottom ?? G, inner)
  }
  return hull(pts)
}

// Parapet profiles (top of the wall along X): up the west arm's two ramps then flat (+ the dip) ·
// flat then down the north-east arm's two ramps
const upWest = (x1, notch = false) => [
  [XW0, G + PARAPET],
  [XW1, HW + PARAPET],
  [XW2, HW + PARAPET],
  [X_PW, TOP],
  ...(notch ? [[NOTCH.x0, TOP], [NOTCH.x0 + NOTCH.slope, TOP - NOTCH.drop], [NOTCH.x1 - NOTCH.slope, TOP - NOTCH.drop], [NOTCH.x1, TOP]] : []),
  ...(x1 > X_PW ? [[x1, TOP]] : []),
]
const downEast = (x0) => [
  [x0, TOP],
  [XE2, HE + PARAPET],
  [XE1, HE + PARAPET],
  [XE0, G + PARAPET],
]

// Wall runs. Corners: the north wall owns the plaza's north-west corner; the arm walls run on
// past the plaza faces into the inside corners so no gap opens there. `deck` runs are parapets on
// the deck edge (from the soffit up; they fade with the deck).
const NOTCH_PROFILE = [[NOTCH.x0, TOP], [NOTCH.x0 + NOTCH.slope, TOP - NOTCH.drop], [NOTCH.x1 - NOTCH.slope, TOP - NOTCH.drop], [NOTCH.x1, TOP]]
const RUNS = [
  // West arm, north side (slanted) + south side, solid from the ground
  { a: [XW0, westNorth(XW0)], b: [X_PW, westNorth(X_PW)], inside: 1, profile: upWest(X_PW) },
  { a: [XW0, PZ.z1], b: [X_PW, PZ.z1], inside: -1, profile: upWest(X_PW) },
  // Plaza south parapet, to the library (dips once just past the top of the west ramp)
  { a: [X_PW, PZ.z1], b: [LIB_X0, PZ.z1], inside: -1, deck: true, bottom: UNDER, profile: [[X_PW, TOP], ...NOTCH_PROFILE, [LIB_X0, TOP]], colliderProfile: [[X_PW, TOP], [LIB_X0, TOP]] },
  // Plaza north parapet
  { a: [PZ.x0, PZ.z0], b: [PZ.x1, PZ.z0], inside: 1, deck: true, bottom: UNDER, profile: [[PZ.x0, TOP], [PZ.x1, TOP]] },
  // North-east arm, north side slanting down to its tip + south side, solid from the ground
  { a: [X_PE, eastNorth(X_PE)], b: [XE0, EA.northTipZ], inside: 1, profile: downEast(X_PE), lift: 0.0015 },
  { a: [X_PE, eastSouth(X_PE)], b: [XE0, EA.southTipZ], inside: -1, profile: downEast(X_PE) },
]
// Walls along Z (flat top): { x0, x1, z0, z1, y0, y1, deck }: the plaza's west / east parapets, and
// the two arms' end walls under the deck (closing the ramp bodies)
const Z_WALLS = [
  { x0: PZ.x0, x1: X_PW, z0: PZ.z0 + WALL_T, z1: WA.z0, y0: UNDER, y1: TOP, deck: true }, // plaza west face, north of the west arm
  { x0: X_PE, x1: PZ.x1, z0: EA.z1, z1: LIB_Z0, y0: UNDER, y1: TOP, deck: true }, // plaza east face, south of the NE arm (to the library)
  { x0: X_PW, x1: X_PW + WALL_T, z0: westNorth(X_PW), z1: PZ.z1, y0: G, y1: UNDER }, // west arm's end, under the deck
  { x0: X_PE - WALL_T, x1: X_PE, z0: eastNorth(X_PE), z1: eastSouth(X_PE), y0: G, y1: UNDER }, // NE arm's end, under the deck
]

// Flat paving inside the walls: { y, bottom, quad [x, z], deck } (never overlapping): the two
// landings (solid arm bodies below) + the plaza deck (a slab DECK_T thick)
const FLATS = [
  { y: HW, bottom: G, quad: [[XW1, westNorthIn(XW1)], [XW2, westNorthIn(XW2)], [XW2, SOUTH_IN], [XW1, SOUTH_IN]] }, // west landing
  { y: H, bottom: UNDER, deck: true, quad: [[X_PW, PLAZA_NORTH_IN], [X_PE, PLAZA_NORTH_IN], [X_PE, SOUTH_IN], [X_PW, SOUTH_IN]] }, // plaza deck
  { y: HE, bottom: G, quad: [[XE2, eastNorthIn(XE2)], [XE1, eastNorthIn(XE1)], [XE1, eastSouthIn(XE1)], [XE2, eastSouthIn(XE2)]] }, // NE landing
]

// The deck's outline [x, z]: the plaza inside its parapets, minus the library's corner
const LF = LIBRARY.footprint // [[LIB_X0, z1], [LIB_X0, ·], [·, ·], [x1, LIB_Z0], [x1, z1]]
const DECK_POLY = [[X_PW, PLAZA_NORTH_IN], [X_PE, PLAZA_NORTH_IN], [X_PE, LIB_Z0], LF[2], LF[1], [LIB_X0, SOUTH_IN], [X_PW, SOUTH_IN]]
// …and the paved floor under it, out to the plaza's outer faces
const UNDER_POLY = [[PZ.x0, PZ.z0], [PZ.x1, PZ.z0], [PZ.x1, LIB_Z0], LF[2], LF[1], LF[0], [PZ.x0, PZ.z1]]

// ---- Under the deck: pillars on a grid (~8 m), one café table + 4 chairs in the middle of each
// bay (lanes stay open either side), a potted plant beside each pillar
const PILLAR = { w: 0.55, edge: 1.6, maxSpan: 9 } // square pillar, first row this far in from the deck edge
const TABLE = { r: 0.5, top: 0.74, chairR: 0.85, clusterR: 1.1, jitter: 0.4 } // top radius / height, chair ring, collider
const POT = { r: 0.32, h: 0.55, leaf: 0.55, off: 0.75 }
// Inside the library footprint grown by d? (signed distance to each edge, outward normal (dz, -dx))
const nearLibrary = (x, z, d) =>
  LF.every(([ax, az], i) => {
    const [bx, bz] = LF[(i + 1) % LF.length]
    return ((x - ax) * (bz - az) - (z - az) * (bx - ax)) / Math.hypot(bx - ax, bz - az) <= d
  })
const gridLine = (a, b) => {
  const n = Math.ceil((b - a) / PILLAR.maxSpan)
  return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
}
// The Upper East Road runs straight in under the deck: the pillar rows either side of it stay 1 m
// clear of its edges, and its bay gets no tables
const ROAD_MID = (ROADS.upperEast.z0 + ROADS.upperEast.z1) / 2
const AISLE_HALF = (ROADS.upperEast.z1 - ROADS.upperEast.z0) / 2 + 1
const PX_LINE = gridLine(X_PW + PILLAR.edge, X_PE - PILLAR.edge)
const PZ_LINE = [...gridLine(PLAZA_NORTH_IN + PILLAR.edge, ROAD_MID - AISLE_HALF), ...gridLine(ROAD_MID + AISLE_HALF, SOUTH_IN - PILLAR.edge)]
const PILLARS = PX_LINE.flatMap((x) => PZ_LINE.map((z) => [x, z])).filter(([x, z]) => !nearLibrary(x, z, 1.0))
const TABLES = (() => {
  const rand = seeded(55)
  const out = []
  for (let i = 0; i < PX_LINE.length - 1; i++) {
    for (let j = 0; j < PZ_LINE.length - 1; j++) {
      if (PZ_LINE[j] < ROAD_MID && PZ_LINE[j + 1] > ROAD_MID) continue // the road's bay
      const x = (PX_LINE[i] + PX_LINE[i + 1]) / 2 + (rand() - 0.5) * 2 * TABLE.jitter
      const z = (PZ_LINE[j] + PZ_LINE[j + 1]) / 2 + (rand() - 0.5) * 2 * TABLE.jitter
      const yaw = rand() * Math.PI
      if (nearLibrary(x, z, 2.5)) continue
      out.push([x, z, yaw])
    }
  }
  return out
})()
const POTS = (() => {
  const rand = seeded(7)
  return PILLARS.map(([x, z]) => {
    const a = Math.floor(rand() * 4) * (Math.PI / 2) + Math.PI / 4 // a diagonal side of the pillar
    return [x + Math.cos(a) * POT.off, z + Math.sin(a) * POT.off, rand()]
  })
})()

// Ramps: low end x + height, high end x + height, north / south inner faces (functions of x).
// Ramps that start on the ground start at the paving layer (visual) so they never fight it.
const RAMPS = [
  { xl: XW0, yl: G, xh: XW1, yh: HW, n: westNorthIn, s: SOUTH_IN_F }, // west, short (at the tip)
  { xl: XW2, yl: HW, xh: X_PW, yh: H, n: westNorthIn, s: SOUTH_IN_F }, // west, long (to the plaza)
  { xl: XE2, yl: HE, xh: X_PE, yh: H, n: eastNorthIn, s: eastSouthIn }, // north-east, long (from the plaza)
  { xl: XE0, yl: G, xh: XE1, yh: HE, n: eastNorthIn, s: eastSouthIn }, // north-east, short (at the tip)
]

// Triangle helpers (skylights): incentre + inradius, inset copy
function incircle(tri) {
  const [a, b, c] = tri.map(([x, z]) => new THREE.Vector2(x, z))
  const la = b.distanceTo(c)
  const lb = c.distanceTo(a)
  const lc = a.distanceTo(b)
  const p = la + lb + lc
  const centre = new THREE.Vector2((la * a.x + lb * b.x + lc * c.x) / p, (la * a.y + lb * b.y + lc * c.y) / p)
  const s = p / 2
  const r = Math.sqrt(((s - la) * (s - lb) * (s - lc)) / s)
  return { centre, r }
}
function insetTri(tri, d) {
  const { centre, r } = incircle(tri)
  const k = 1 - d / r
  return tri.map(([x, z]) => [centre.x + (x - centre.x) * k, centre.y + (z - centre.y) * k])
}
// Flat shape [x, z] → horizontal geometry: Shape space (x, -z), rotateX(-π/2) → world, extruded up
function shapeXZ(outer, hole) {
  const s = new THREE.Shape(outer.map(([x, z]) => new THREE.Vector2(x, -z)))
  if (hole) s.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))))
  return s
}
function rimGeometry(tri) {
  const geo = new THREE.ExtrudeGeometry(shapeXZ(tri, insetTri(tri, RIM.t)), { depth: RIM.h, bevelEnabled: false })
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, H, 0)
  return worldUV(geo)
}
function openingGeometry(tri) {
  const geo = new THREE.ShapeGeometry(shapeXZ(insetTri(tri, RIM.t)))
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, H + 0.004, 0)
  return geo
}

// Horizontal outline [x, z] → flat geometry at y, facing up (or down: the deck's soffit)
function flatGeometry(poly, y, down = false) {
  const geo = new THREE.ShapeGeometry(down ? new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, z))) : shapeXZ(poly))
  geo.rotateX(down ? Math.PI / 2 : -Math.PI / 2)
  geo.translate(0, y, 0)
  return worldUV(geo)
}

// Copies of one part at [x, y, z, yaw] places, merged into one geometry (optional per-copy colour)
function placed(part, places, colours) {
  const m = new THREE.Matrix4()
  const geos = places.map(([x, y, z, yaw = 0], i) => {
    const g = part.clone().applyMatrix4(m.makeRotationY(yaw).setPosition(x, y, z))
    if (colours) {
      const c = colours[i]
      g.setAttribute('color', new THREE.Float32BufferAttribute(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat(), 3))
    }
    return g
  })
  part.dispose()
  const merged = mergeGeometries(geos)
  geos.forEach((g) => g.dispose())
  return merged
}

// Café furniture under the deck: round table (top, post, foot) + 4 chairs (seat, back, post)
function furnitureGeometry() {
  const chairs = TABLES.flatMap(([x, z, yaw]) =>
    [0, 1, 2, 3].map((k) => {
      const a = yaw + (k * Math.PI) / 2
      return [x + Math.sin(a) * TABLE.chairR, z + Math.cos(a) * TABLE.chairR, a]
    })
  )
  // Chair parts in chair space: +z points away from the table
  const seat = new THREE.BoxGeometry(0.44, 0.05, 0.42)
  const back = new THREE.BoxGeometry(0.44, 0.42, 0.04).translate(0, 0.24, 0.2)
  const chairWood = mergeGeometries([seat, back])
  seat.dispose()
  back.dispose()
  const post = new THREE.CylinderGeometry(0.025, 0.025, 0.45, 6)
  const foot = new THREE.CylinderGeometry(0.2, 0.22, 0.03, 12)
  return {
    tableTops: placed(new THREE.CylinderGeometry(TABLE.r, TABLE.r, 0.04, 20), TABLES.map(([x, z]) => [x, G + TABLE.top, z])),
    tableFrames: mergeGeometries([
      placed(new THREE.CylinderGeometry(0.04, 0.04, TABLE.top, 8), TABLES.map(([x, z]) => [x, G + TABLE.top / 2, z])),
      placed(foot.clone(), TABLES.map(([x, z]) => [x, G + 0.015, z])),
      placed(post, chairs.map(([x, z]) => [x, G + 0.225, z])),
      placed(foot, chairs.map(([x, z]) => [x, G + 0.015, z])),
    ]),
    chairs: placed(chairWood, chairs.map(([x, z, a]) => [x, G + 0.47, z, a])),
  }
}

// Potted plants beside the pillars: tapered pot + a low-poly leafy ball (greens vary)
function plantGeometry() {
  const rand = seeded(12)
  const leaves = POTS.map(([x, z, r]) => [x, G + POT.h + POT.leaf * (0.55 + r * 0.25), z, r * 6])
  const colours = POTS.map(() => new THREE.Color().setHSL(0.27 + rand() * 0.07, 0.35 + rand() * 0.15, 0.27 + rand() * 0.08))
  return {
    pots: placed(new THREE.CylinderGeometry(POT.r, POT.r * 0.75, POT.h, 12), POTS.map(([x, z]) => [x, G + POT.h / 2, z])),
    leaves: placed(new THREE.IcosahedronGeometry(POT.leaf, 0), leaves, colours),
  }
}

// See-through deck: while the slab stands between the follow camera and the cart (the cart under
// the deck, or on the ground just north / west of it) the deck fades. Only the slab counts (up to
// the paving): with the parapets in, the cart on the deck beside one would fade it too.
const DECK_FADE = { opacity: 0.2, lift: 1.0, rate: 6 }
const DECK_BOX = { lo: { x: PZ.x0, y: UNDER, z: PZ.z0 }, hi: { x: PZ.x1, y: H, z: PZ.z1 } }
const AXES = ['x', 'y', 'z']
function deckHides(a, b) {
  let t0 = 0
  let t1 = 1
  for (const k of AXES) {
    const d = b[k] - a[k]
    const lo = DECK_BOX.lo[k]
    const hi = DECK_BOX.hi[k]
    if (Math.abs(d) < 1e-9) {
      if (a[k] < lo || a[k] > hi) return false
    } else {
      const ta = (lo - a[k]) / d
      const tb = (hi - a[k]) / d
      t0 = Math.max(t0, Math.min(ta, tb))
      t1 = Math.min(t1, Math.max(ta, tb))
      if (t0 > t1) return false
    }
  }
  return true
}
const cartPoint = new THREE.Vector3()
const MAP_SOLID = { mapSolid: true } // the campus map capture draws the deck fully opaque

// ---------------------------------------------------------------------------

const hull = (pts) => new Float32Array(pts.flat())
// Collider shapes (made once: a new array each render would rebuild the collider)
const RAMP_HULLS = RAMPS.map(({ xl, yl, xh, yh, n, s }) =>
  hull([xl, xh].flatMap((x) => [n(x), s(x)].flatMap((z) => [[x, G, z], [x, x === xl ? yl : yh, z]])))
)
const FLAT_HULLS = FLATS.map(({ y, bottom, quad }) => hull(quad.flatMap(([x, z]) => [[x, bottom, z], [x, y, z]])))
const WALL_HULLS = RUNS.map(wallHull)
const Z_WALL_HULLS = Z_WALLS.map(({ x0, x1, z0, z1, y0, y1 }) => hull([x0, x1].flatMap((x) => [z0, z1].flatMap((z) => [[x, y0, z], [x, y1, z]]))))
const RIM_HULLS = SKYLIGHTS.map((tri) => hull(tri.flatMap(([x, z]) => [[x, H, z], [x, H + RIM.h, z]])))
const PILLAR_ARGS = [PILLAR.w / 2, (UNDER - G) / 2, PILLAR.w / 2]
const TABLE_ARGS = [0.45, TABLE.clusterR]
const POT_ARGS = [POT.h / 2 + 0.25, POT.r]

export default function Skywalk() {
  const tex = useMemo(() => ({ paving: makePaving(), cladding: makeCladding(), landing: makeLanding(), undercroft: makeUndercroft() }), [])
  const mats = useMemo(
    () => ({
      paving: new THREE.MeshStandardMaterial({ map: tex.paving, roughness: 0.9 }),
      cladding: new THREE.MeshStandardMaterial({ map: tex.cladding, roughness: 0.92 }),
      coping: new THREE.MeshStandardMaterial({ map: tex.cladding, color: '#f6e4df', roughness: 0.85 }),
      landing: new THREE.MeshStandardMaterial({ map: tex.landing, roughness: 0.55 }),
      undercroft: new THREE.MeshStandardMaterial({ map: tex.undercroft, roughness: 0.9 }),
      pillar: new THREE.MeshStandardMaterial({ map: tex.cladding, color: '#efe4e0', roughness: 0.9 }),
      tableTop: new THREE.MeshStandardMaterial({ color: '#ece7de', roughness: 0.5 }),
      metal: new THREE.MeshStandardMaterial({ color: '#3a3c40', roughness: 0.45, metalness: 0.5 }),
      chair: new THREE.MeshStandardMaterial({ color: '#b07a50', roughness: 0.75 }),
      pot: new THREE.MeshStandardMaterial({ color: '#9b948d', roughness: 0.85 }),
      leaves: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true }),
    }),
    [tex]
  )
  // The deck's own materials: always `transparent` (opacity 1 when not faded), so fading never
  // swaps shader programs
  const deckMats = useMemo(() => {
    const m = (props) => new THREE.MeshStandardMaterial({ ...props, transparent: true })
    return {
      paving: m({ map: tex.paving, roughness: 0.9 }),
      cladding: m({ map: tex.cladding, roughness: 0.92 }),
      coping: m({ map: tex.cladding, color: '#f6e4df', roughness: 0.85 }),
      soffit: m({ color: '#d9d2cc', roughness: 0.95 }),
      opening: m({ color: '#1d1517', roughness: 0.35, metalness: 0.2 }),
    }
  }, [tex])
  const opacity = useRef(1)
  useFrame((state, dt) => {
    const outside = useWorldStore.getState().worldMode !== 'IN_ROOM'
    cartPoint.copy(cartTelemetry.position).y += DECK_FADE.lift
    const target = outside && deckHides(state.camera.position, cartPoint) ? DECK_FADE.opacity : 1
    const o = THREE.MathUtils.damp(opacity.current, target, DECK_FADE.rate, dt)
    const next = Math.abs(o - target) < 0.002 ? target : o
    if (next === opacity.current) return
    opacity.current = next
    for (const mat of Object.values(deckMats)) {
      mat.opacity = next
      mat.depthWrite = next > 0.98
    }
  })
  const geo = useMemo(() => {
    const over = (COPE.w - WALL_T) / 2
    const zWall = (w) => box(w.x0, w.x1, w.y0, w.y1, w.z0, w.z1)
    // Along-Z copings sit 3 mm higher so they never z-fight the runs' copings at the corners
    const zCoping = (w) => box(w.x0 - over, w.x1 + over, TOP - COPE.t / 2 + 0.003, TOP + COPE.t / 2 + 0.003, w.z0, w.z1)
    const arm = RUNS.filter((r) => !r.deck)
    const deck = RUNS.filter((r) => r.deck)
    return {
      ramps: RAMPS.map(({ xl, yl, xh, yh, n, s }) => {
        const y0 = yl === G ? Y.paving : yl
        return surface([[xl, y0, n(xl)], [xh, yh, n(xh)], [xh, yh, s(xh)], [xl, y0, s(xl)]])
      }),
      flats: FLATS.filter((f) => !f.deck).map(({ y, quad }) => surface(quad.map(([x, z]) => [x, y, z]))),
      landings: [
        surface([[XW0 - landingL, Y.paving, WA.northTipZ], [XW0, Y.paving, WA.northTipZ], [XW0, Y.paving, WA.z1], [XW0 - landingL, Y.paving, WA.z1]]),
        surface([[XE0, Y.paving, EA.northTipZ], [XE0 + landingL, Y.paving, EA.northTipZ], [XE0 + landingL, Y.paving, EA.southTipZ], [XE0, Y.paving, EA.southTipZ]]),
      ],
      walls: [...arm.map(wallGeometry), ...Z_WALLS.filter((w) => !w.deck).map(zWall)],
      copings: arm.map((r) => copingGeometry(r, r.lift ?? 0)),
      deckTop: flatGeometry(DECK_POLY, H),
      soffit: flatGeometry(DECK_POLY, UNDER, true),
      deckWalls: [...deck.map(wallGeometry), ...Z_WALLS.filter((w) => w.deck).map(zWall)],
      deckCopings: [...deck.map((r) => copingGeometry(r, r.lift ?? 0)), ...Z_WALLS.filter((w) => w.deck).map(zCoping)],
      rims: SKYLIGHTS.map(rimGeometry),
      openings: SKYLIGHTS.map(openingGeometry),
      floor: flatGeometry(UNDER_POLY, Y.paving),
      pillars: placed(worldUV(new THREE.BoxGeometry(PILLAR.w, UNDER - G, PILLAR.w)), PILLARS.map(([x, z]) => [x, G + (UNDER - G) / 2, z])),
      ...furnitureGeometry(),
      ...plantGeometry(),
    }
  }, [])
  useEffect(
    () => () => {
      Object.values(geo).flat().forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      Object.values(deckMats).forEach((m) => m.dispose())
      Object.values(tex).forEach((t) => t.dispose())
    },
    [geo, mats, deckMats, tex]
  )

  return (
    <group>
      {/* ---- Visuals ---- */}
      {geo.landings.map((g, i) => (
        <mesh key={`l${i}`} geometry={g} material={mats.landing} />
      ))}
      {geo.ramps.map((g, i) => (
        <mesh key={`ra${i}`} geometry={g} material={mats.paving} userData={RAMP_MAP} />
      ))}
      {geo.flats.map((g, i) => (
        <mesh key={`p${i}`} geometry={g} material={mats.paving} />
      ))}
      {geo.walls.map((g, i) => (
        <mesh key={`w${i}`} geometry={g} material={mats.cladding} />
      ))}
      {geo.copings.map((g, i) => (
        <mesh key={`c${i}`} geometry={g} material={mats.coping} />
      ))}

      {/* ---- The plaza deck (fades see-through while it hides the cart) ---- */}
      <group userData={MAP_SOLID}>
        <mesh geometry={geo.deckTop} material={deckMats.paving} />
        <mesh geometry={geo.soffit} material={deckMats.soffit} />
        {geo.deckWalls.map((g, i) => (
          <mesh key={`dw${i}`} geometry={g} material={deckMats.cladding} />
        ))}
        {geo.deckCopings.map((g, i) => (
          <mesh key={`dc${i}`} geometry={g} material={deckMats.coping} />
        ))}
        {geo.rims.map((g, i) => (
          <mesh key={`r${i}`} geometry={g} material={deckMats.cladding} />
        ))}
        {geo.openings.map((g, i) => (
          <mesh key={`o${i}`} geometry={g} material={deckMats.opening} />
        ))}
      </group>

      {/* ---- Under the deck: paving, pillars, café tables, plants ---- */}
      <mesh geometry={geo.floor} material={mats.undercroft} />
      <mesh geometry={geo.pillars} material={mats.pillar} />
      <mesh geometry={geo.tableTops} material={mats.tableTop} />
      <mesh geometry={geo.tableFrames} material={mats.metal} />
      <mesh geometry={geo.chairs} material={mats.chair} />
      <mesh geometry={geo.pots} material={mats.pot} />
      <mesh geometry={geo.leaves} material={mats.leaves} />

      {/* ---- Fixed colliders ---- */}
      <RigidBody type="fixed" colliders={false}>
        {/* Ramp bodies, landings + the deck slab (convex hulls: the tapered pieces aren't boxes) */}
        {[...RAMP_HULLS, ...FLAT_HULLS].map((pts, i) => (
          <ConvexHullCollider key={`s${i}`} args={[pts]} />
        ))}
        {/* Walls: one hull per run (its profile, without the parapet dip) + the flat Z walls */}
        {WALL_HULLS.map((pts, i) => (
          <ConvexHullCollider key={`w${i}`} args={[pts]} />
        ))}
        {Z_WALL_HULLS.map((pts, i) => (
          <ConvexHullCollider key={`z${i}`} args={[pts]} />
        ))}
        {/* Skylight rims (solid: the cart can't drop into the opening) */}
        {RIM_HULLS.map((pts, i) => (
          <ConvexHullCollider key={`sk${i}`} args={[pts]} />
        ))}
        {/* Under the deck: pillars, table + chairs clusters, plant pots */}
        {PILLARS.map(([x, z], i) => (
          <CuboidCollider key={`pi${i}`} args={PILLAR_ARGS} position={[x, G + PILLAR_ARGS[1], z]} />
        ))}
        {TABLES.map(([x, z], i) => (
          <CylinderCollider key={`t${i}`} args={TABLE_ARGS} position={[x, G + TABLE_ARGS[0], z]} />
        ))}
        {POTS.map(([x, z], i) => (
          <CylinderCollider key={`po${i}`} args={POT_ARGS} position={[x, G + POT_ARGS[0], z]} />
        ))}
      </RigidBody>
    </group>
  )
}
