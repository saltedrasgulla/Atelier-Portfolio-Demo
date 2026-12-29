/* Thapar "Skywalk" + raised plaza (campus map, North-East). Rebuilt 2026-12-29 from Vibhu's
   drawing on the map + photos of the CSED / Nava Nalanda plaza (was one straight ramp-plateau-ramp
   from his photo, 2026-12-28):
   - West ramp up from beside the main road, a flat arm east into the big plaza, a north-east arm
     running east past the old world edge and the same ramp back down at its end. Both arms taper
     on their north side like the real one (the west arm widens toward the plaza; the plaza's north
     edge bends and narrows the north-east arm toward the east ramp), so walls are runs between
     any two points, not just along X.
   - Paving: long sandstone planks (running bond, colour varies per plank).
   - Solid walls from the ground clad in sandstone panels, rising 1 m above the paving as parapets
     with a flat stone coping; the south parapet dips once at the top of the west ramp.
   - Two long triangular skylights cut into the paving (like the photos), with low clad rims.
   - Pale marbled stone landing at each ramp foot.
   - The Nava Nalanda library stands in the plaza's south-east corner (NavaNalandaLibrary.jsx); the
     plaza walls stop where its walls take over.
   Textures are drawn on canvases (seeded, so the same every visit) and mapped in world metres.
   Drivable end to end: ramps ~12°, open at both feet. Fixed colliders: ramps (convex hulls),
   plaza slabs, walls, skylight rims. Layout: src/data/campusLayout.js (SKYWALK, LIBRARY). */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RigidBody, ConvexHullCollider } from '@react-three/rapier'
import { LIBRARY, SKYWALK, Y } from '../../data/campusLayout'

const { h: H, rampL, landingL, westArm: WA, plaza: PZ, eastArm: EA } = SKYWALK
const G = Y.ground
const WALL_T = 0.32
const PARAPET = 1.0 // parapet height above the paving
const TOP = H + PARAPET
const COPE = { t: 0.07, w: 0.44 } // coping slab thickness / width (overhangs the wall)
const XWF = WA.x0 // west ramp foot
const XWT = WA.x0 + rampL // west ramp top
const XET = EA.x1 // east ramp top
const XEF = EA.x1 + rampL // east ramp foot
// Where the library takes over from the plaza walls: its corner on the south face / the east face
const LIB_X0 = Math.min(...LIBRARY.footprint.filter(([, z]) => z === PZ.z1).map(([x]) => x))
const LIB_Z0 = Math.min(...LIBRARY.footprint.filter(([x]) => x === PZ.x1).map(([, z]) => z))
// Tapered north edges (outer face z at x) and the matching inner faces (WALL_T in, measured
// square to the slanted wall)
const WK = (WA.z0 - WA.northFootZ) / (WA.x1 - XWF) // west arm north edge slope dz/dx
const EK = (EA.northFootZ - PZ.z0) / (XEF - EA.taperX) // plaza / north-east arm north edge slope
const westNorth = (x) => WA.northFootZ + (x - XWF) * WK
const eastNorth = (x) => (x <= EA.taperX ? PZ.z0 : PZ.z0 + (x - EA.taperX) * EK)
const westNorthIn = (x) => westNorth(x) + WALL_T * Math.hypot(1, WK)
const eastNorthIn = (x) => (x <= EA.taperX ? PZ.z0 + WALL_T : eastNorth(x) + WALL_T * Math.hypot(1, EK))
const SOUTH_IN = WA.z1 - WALL_T // west arm + plaza south wall, inner face
const EAST_SOUTH_IN = EA.z1 - WALL_T // north-east arm south wall, inner face
// South parapet dip at the top of the west ramp (like the photo)
const NOTCH = { x0: XWT + 0.6, x1: XWT + 3.8, drop: 0.45, slope: 0.45 }
const TILE = 8 // metres covered by one texture
// Triangular skylights [x, z] (long and thin, like the photos), each with a low clad rim: base
// 0.6 m off a tapered north wall (follows its slant), apex `depth` m south of the base line
const skylight = (x0, x1, northIn, apexX, depth) => [
  [x0, northIn(x0) + 0.6],
  [x1, northIn(x1) + 0.6],
  [apexX, northIn(apexX) + 0.6 + depth],
]
const SKYLIGHTS = [
  skylight(34.5, 45, westNorthIn, 39.5, 2.8), // west arm
  skylight(95, 107, eastNorthIn, 100, 2.4), // north-east arm (narrower: shallower)
]
const RIM = { h: 0.5, t: 0.22 }
// Campus map only (MapCapture): the ramps' paving tinted a little warmer so they read apart from
// the flat plaza (Vibhu, 2026-12-29)
const RAMP_MAP = { mapTint: '#ffd8a6' }

// ---------------------------------------------------------------------------
// Textures (canvas, seeded)
// ---------------------------------------------------------------------------

function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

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
  const shape = new THREE.Shape()
  shape.moveTo(s(p[0][0]), G)
  shape.lineTo(s(p[p.length - 1][0]), G)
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
    at(prof[0][0], G, inner)
    at(prof[prof.length - 1][0], G, inner)
  }
  return hull(pts)
}

// Profiles: up the west ramp then flat · flat then down the east ramp
const upWest = (x1, notch = false) => [
  [XWF, G + PARAPET],
  [XWT, TOP],
  ...(notch ? [[NOTCH.x0, TOP], [NOTCH.x0 + NOTCH.slope, TOP - NOTCH.drop], [NOTCH.x1 - NOTCH.slope, TOP - NOTCH.drop], [NOTCH.x1, TOP]] : []),
  [x1, TOP],
]
const downEast = (x0) => [
  [x0, TOP],
  [XET, TOP],
  [XEF, G + PARAPET],
]

// Wall runs. Corners: the north wall owns the plaza's north-west corner; the arm walls run on
// past the plaza faces into the inside corners so no gap opens there.
const RUNS = [
  // West arm, north side (tapered)
  { a: [XWF, westNorth(XWF)], b: [PZ.x0 + WALL_T, westNorth(PZ.x0 + WALL_T)], inside: 1, profile: upWest(PZ.x0 + WALL_T) },
  // West arm + plaza, south side, to the library
  { a: [XWF, WA.z1], b: [LIB_X0, WA.z1], inside: -1, profile: upWest(LIB_X0, true), colliderProfile: upWest(LIB_X0) },
  // Plaza north side: straight to the bend, then slanting down the north-east arm and the east ramp
  { a: [PZ.x0, PZ.z0], b: [EA.taperX, PZ.z0], inside: 1, profile: [[PZ.x0, TOP], [EA.taperX, TOP]] },
  { a: [EA.taperX, PZ.z0], b: [XEF, EA.northFootZ], inside: 1, profile: downEast(EA.taperX), lift: 0.0015 },
  // North-east arm, south side
  { a: [PZ.x1 - WALL_T, EA.z1], b: [XEF, EA.z1], inside: -1, profile: downEast(PZ.x1 - WALL_T) },
]
// Walls along Z (flat top): [x0, x1, z0, z1]
const Z_WALLS = [
  [PZ.x0, PZ.x0 + WALL_T, PZ.z0 + WALL_T, WA.z0], // plaza west face, north of the arm
  [PZ.x1 - WALL_T, PZ.x1, EA.z1, LIB_Z0], // plaza east face, south of the arm (to the library)
]

// Paving inside the walls, flat pieces as [x, z] quads (never overlapping); ramps start at the
// paving layer so they never fight the ground
const X_PW = PZ.x0 + WALL_T // west arm → plaza seam
const X_PE = PZ.x1 - WALL_T // plaza → north-east arm seam
const FLATS = [
  [[XWT, westNorthIn(XWT)], [X_PW, westNorthIn(X_PW)], [X_PW, SOUTH_IN], [XWT, SOUTH_IN]], // west arm
  [[X_PW, PZ.z0 + WALL_T], [EA.taperX, PZ.z0 + WALL_T], [EA.taperX, SOUTH_IN], [X_PW, SOUTH_IN]], // plaza, west of the bend
  [[EA.taperX, PZ.z0 + WALL_T], [X_PE, eastNorthIn(X_PE)], [X_PE, SOUTH_IN], [EA.taperX, SOUTH_IN]], // plaza, east of the bend
  [[X_PE, eastNorthIn(X_PE)], [XET, eastNorthIn(XET)], [XET, EAST_SOUTH_IN], [X_PE, EAST_SOUTH_IN]], // north-east arm
]
// Ramps: [foot x, top x, north inner z at foot, at top, south inner z]
const RAMPS = [
  [XWF, XWT, westNorthIn(XWF), westNorthIn(XWT), SOUTH_IN],
  [XEF, XET, eastNorthIn(XEF), eastNorthIn(XET), EAST_SOUTH_IN],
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

// ---------------------------------------------------------------------------

const hull = (pts) => new Float32Array(pts.flat())
// Collider shapes (made once: a new array each render would rebuild the collider)
const RAMP_HULLS = RAMPS.map(([xf, xt, nf, nt, zs]) => hull([[xf, G, nf], [xf, G, zs], [xt, H, nt], [xt, H, zs], [xt, G, nt], [xt, G, zs]]))
const FLAT_HULLS = FLATS.map((q) => hull(q.flatMap(([x, z]) => [[x, G, z], [x, H, z]])))
const WALL_HULLS = RUNS.map(wallHull)
const Z_WALL_HULLS = Z_WALLS.map(([x0, x1, z0, z1]) => hull([x0, x1].flatMap((x) => [z0, z1].flatMap((z) => [[x, G, z], [x, TOP, z]]))))
const RIM_HULLS = SKYLIGHTS.map((tri) => hull(tri.flatMap(([x, z]) => [[x, H, z], [x, H + RIM.h, z]])))

export default function Skywalk() {
  const tex = useMemo(() => ({ paving: makePaving(), cladding: makeCladding(), landing: makeLanding() }), [])
  const mats = useMemo(
    () => ({
      paving: new THREE.MeshStandardMaterial({ map: tex.paving, roughness: 0.9 }),
      cladding: new THREE.MeshStandardMaterial({ map: tex.cladding, roughness: 0.92 }),
      coping: new THREE.MeshStandardMaterial({ map: tex.cladding, color: '#f6e4df', roughness: 0.85 }),
      landing: new THREE.MeshStandardMaterial({ map: tex.landing, roughness: 0.55 }),
      opening: new THREE.MeshStandardMaterial({ color: '#1d1517', roughness: 0.35, metalness: 0.2 }),
    }),
    [tex]
  )
  const geo = useMemo(() => {
    const over = (COPE.w - WALL_T) / 2
    return {
      ramps: RAMPS.map(([xf, xt, nf, nt, zs]) => surface([[xf, Y.paving, nf], [xt, H, nt], [xt, H, zs], [xf, Y.paving, zs]])),
      flats: FLATS.map((q) => surface(q.map(([x, z]) => [x, H, z]))),
      landings: [
        surface([[XWF - landingL, Y.paving, westNorth(XWF)], [XWF, Y.paving, westNorth(XWF)], [XWF, Y.paving, WA.z1], [XWF - landingL, Y.paving, WA.z1]]),
        surface([[XEF, Y.paving, EA.northFootZ], [XEF + landingL, Y.paving, EA.northFootZ], [XEF + landingL, Y.paving, EA.z1], [XEF, Y.paving, EA.z1]]),
      ],
      walls: [...RUNS.map(wallGeometry), ...Z_WALLS.map(([x0, x1, z0, z1]) => box(x0, x1, G, TOP, z0, z1))],
      // Along-Z copings sit 3 mm higher so they never z-fight the runs' copings at the corners
      copings: [
        ...RUNS.map((r) => copingGeometry(r, r.lift ?? 0)),
        ...Z_WALLS.map(([x0, x1, z0, z1]) => box(x0 - over, x1 + over, TOP - COPE.t / 2 + 0.003, TOP + COPE.t / 2 + 0.003, z0, z1)),
      ],
      rims: SKYLIGHTS.map(rimGeometry),
      openings: SKYLIGHTS.map(openingGeometry),
    }
  }, [])
  useEffect(
    () => () => {
      Object.values(geo).flat().forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      Object.values(tex).forEach((t) => t.dispose())
    },
    [geo, mats, tex]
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
      {geo.rims.map((g, i) => (
        <mesh key={`r${i}`} geometry={g} material={mats.cladding} />
      ))}
      {geo.openings.map((g, i) => (
        <mesh key={`o${i}`} geometry={g} material={mats.opening} />
      ))}

      {/* ---- Fixed colliders ---- */}
      <RigidBody type="fixed" colliders={false}>
        {/* Ramp bodies + plaza slabs (convex hulls: the tapered pieces aren't boxes) */}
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
      </RigidBody>
    </group>
  )
}
