/* Light-grey plaza + concrete deck edge + curved staircase between the Red Road walkway and the
   Skywalk's raised plaza (Vibhu's brief + reference pictures, 2027-01-01; he calls this deck section
   "OAT", it is not the Open Air Theatre behind COS). Layout, textures and geometry; OATPlaza.jsx draws
   it, Skywalk.jsx uses the notch and fades the deck parts.
   - Ground, from the walkway north: grass verge · dark stone edging · striped block pavers,
     running on under the whole deck. All flat and flush: the campus ground collider carries the cart.
   - The deck has a notch cut out of its south edge beside the library; the staircase stands in it.
     South edge + notch edges = smooth concrete fascia with a red picket railing (the other deck edges
     and the arms keep the Skywalk's sandstone parapets).
   - Staircase: a C-shaped flight that leaves the notch's west edge heading east, swings round and
     lands heading back west in front of the deck. */

import * as THREE from 'three'
import { asLamp } from '../../utils/campusSkyShader'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { LIBRARY, RED_STRIP, SKYWALK, Y } from '../../data/campusLayout'
import { seeded } from './stoneCladding'

const OAT_PLAZA_CONFIG = {
  // Ground
  paverLightStrip: '#D2D6DC',
  paverDarkStrip: '#BCC2CA',
  paverGrout: '#9FA5AE',
  paverEdgingDark: '#5A6068',
  grassStripWidth: 2.78,
  paverStripBandWidth: 2.1, // each light / dark stripe (they run east–west)

  // Deck edge, underpass, staircase
  concreteDeck: '#8C9299', // fascia + pillars: mid-grey cement
  concreteStair: '#8F959C',
  concreteStairTread: '#A6ACB3', // the steps: a little lighter than the walls…
  riserGlow: 0.74, // …and their vertical faces a touch lighter than the flat ones (lower = less contrast)
  concreteFormSeam: '#71777F',

  oatRailingRed: '#8E4347', // dark, dusty red
  underpassPipeRed: '#874044',
  underpassLightColor: '#F5F8FF',

  // Self-glow of each surface's own colour, so it shows at about its hex under the dim campus light
  glow: 0.3,
}
const C = OAT_PLAZA_CONFIG
const GRASS = '#a8e06c' // the campus ground's green (GardenWorld), so the verge's ends blend in

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

export const WALL_T = 0.32 // deck edge + parapet thickness
export const PARAPET = 1.0 // parapet / railing height above the paving
export const DECK_T = 0.6 // deck slab thickness
const PZ = SKYWALK.plaza
const H = SKYWALK.h
const G = Y.ground
const UNDER = H - DECK_T
const TOP = H + PARAPET
const X_PW = PZ.x0 + WALL_T // west arm → deck seam

const EDGING_W = 0.14
const Z_GRASS = RED_STRIP.walkway.z0 // the walkway's north edge
const Z_EDGE = Z_GRASS - C.grassStripWidth
const Z_PAVE = Z_EDGE - EDGING_W
const STRIP = { x0: SKYWALK.westArm.x0 - SKYWALK.landingL, x1: PZ.x1 } // west tip's landing → the library's east end

// Notch: from x0 to the library's west wall, from z0 to the deck's south face
const [LIB_SW, LIB_NW, LIB_N] = LIBRARY.footprint
export const NOTCH = { x0: 85, x1: LIB_SW[0], z0: LIB_NW[1], z1: PZ.z1 }
// Where the library's slanted north-west wall crosses the inner line of the notch's north edge
const NOTCH_Z_IN = NOTCH.z0 - WALL_T
const LIB_CROSS_X = LIB_NW[0] + ((NOTCH_Z_IN - LIB_NW[1]) / (LIB_N[1] - LIB_NW[1])) * (LIB_N[0] - LIB_NW[0])
// The deck outline's points along these edges, from the library round to the west (inside the fascia)
export const DECK_EDGE_IN = [
  [LIB_CROSS_X, NOTCH_Z_IN],
  [NOTCH.x0 - WALL_T, NOTCH_Z_IN],
  [NOTCH.x0 - WALL_T, PZ.z1 - WALL_T],
  [X_PW, PZ.z1 - WALL_T],
]

// Staircase: centre line radius r, clear width w, cheek walls t thick; angles from +X toward +Z,
// top (a0, north) → foot (a1). The foot stays inside the paving.
const STAIR = { x: NOTCH.x0, z: PZ.z1 - 1.05, r: 3.3, w: 2.2, t: 0.16, a0: -Math.PI / 2, a1: (70 * Math.PI) / 180, risers: 30, cheek: 0.95, slab: 0.45, seam: 1.2 }
const R_IN = STAIR.r - STAIR.w / 2
const R_OUT = STAIR.r + STAIR.w / 2
const nosing = (a) => H + ((a - STAIR.a0) / (STAIR.a1 - STAIR.a0)) * (Y.paving - H) // slope line over the steps
const under = (a) => Math.max(G, nosing(a) - STAIR.slab)
const cheekTop = (a) => nosing(a) + STAIR.cheek
const onArc = (r, a, y) => [STAIR.x + r * Math.cos(a), y, STAIR.z + r * Math.sin(a)]
const OPENING = { z0: STAIR.z - R_OUT - STAIR.t, z1: STAIR.z - R_IN + STAIR.t } // where it meets the deck

// Deck edges: { x0, x1, z0, z1 } plan boxes; `rail` = the railing's run along the edge (outer third)
const UPSTAND = 0.12
const EDGES = [
  { x0: X_PW, x1: NOTCH.x0, z0: PZ.z1 - WALL_T, z1: PZ.z1 }, // south face
  { x0: NOTCH.x0 - WALL_T, x1: NOTCH.x0, z0: OPENING.z1, z1: PZ.z1 - WALL_T }, // notch west, south of the stair
  { x0: NOTCH.x0 - WALL_T, x1: NOTCH.x0, z0: NOTCH.z0, z1: OPENING.z1, flush: true }, // the stair's opening
  { x0: NOTCH.x0 - WALL_T, x1: LIB_CROSS_X, z0: NOTCH_Z_IN, z1: NOTCH.z0 }, // notch north
]
const RAIL_IN = 0.12 // railing's centre line, in from the outer face
const RAILS = [
  { a: [X_PW + 0.03, PZ.z1 - RAIL_IN], b: [NOTCH.x0 - RAIL_IN, PZ.z1 - RAIL_IN] },
  { a: [NOTCH.x0 - RAIL_IN, PZ.z1 - RAIL_IN], b: [NOTCH.x0 - RAIL_IN, OPENING.z1 + 0.03] },
  { a: [NOTCH.x0 - RAIL_IN, NOTCH.z0 - RAIL_IN], b: [NOTCH.x1 - 0.03, NOTCH.z0 - RAIL_IN] },
]
const RAIL = { picket: 0.028, gap: 0.14, post: 0.06, postGap: 2.1, rail: 0.05 }

// ---------------------------------------------------------------------------
// Colliders (convex hull points): the deck edges up to the railing's top (the stair's opening only up
// to the deck), every step as its own block and the two cheek walls in short sectors. Open underneath
// only where the whole cart fits (CART_CLEAR): its own collider is just the body, without the roof, so
// under the low part of the flight it used to slip in and out through the concrete. There the
// colliders reach the ground.
// The golf cart drives the stairs: its tyres land on the real steps.
// ---------------------------------------------------------------------------

const hull = (pts) => new Float32Array(pts.flat())
const SECTORS = 16
const CART_CLEAR = 2.1 // the cart's roof + a little
const foot = (pair) => (under(pair[1]) < CART_CLEAR ? () => G : under) // pair[1] = the lower end
const RISE = (H - Y.paving) / STAIR.risers
const STEP_A = (STAIR.a1 - STAIR.a0) / (STAIR.risers - 1) // one tread's angle
const angles = (n) => Array.from({ length: n }, (_, i) => [STAIR.a0 + ((STAIR.a1 - STAIR.a0) * i) / n, STAIR.a0 + ((STAIR.a1 - STAIR.a0) * (i + 1)) / n])
export const OAT_HULLS = [
  ...EDGES.map(({ x0, x1, z0, z1, flush }) => hull([x0, x1].flatMap((x) => [z0, z1].flatMap((z) => [[x, UNDER, z], [x, flush ? H : TOP, z]])))),
  ...angles(STAIR.risers - 1).map((pair, i) => hull(pair.flatMap((a) => [R_IN, R_OUT].flatMap((r) => [onArc(r, a, foot(pair)(a)), onArc(r, a, H - (i + 1) * RISE)])))),
  ...angles(SECTORS).flatMap((pair) =>
    [[R_IN - STAIR.t, R_IN], [R_OUT, R_OUT + STAIR.t]].map((rs) => hull(pair.flatMap((a) => rs.flatMap((r) => [onArc(r, a, foot(pair)(a)), onArc(r, a, cheekTop(a))]))))
  ),
]

// ---------------------------------------------------------------------------
// Textures
// ---------------------------------------------------------------------------

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 16
  return t
}
function speckle(g, rand, w, h, n, alpha) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = rand() < 0.5 ? `rgba(70, 78, 90, ${alpha})` : `rgba(255, 255, 255, ${alpha})`
    g.fillRect(rand() * w, rand() * h, 1 + rand() * 2, 1 + rand() * 2)
  }
}

// One light + one dark stripe of rectangular blocks (0.42 × 0.21 m, running bond)
const PAVER_TILE = 2 * C.paverStripBandWidth
function makePavers() {
  const rand = seeded(341)
  return canvasTexture(1024, 1024, (g, S) => {
    g.fillStyle = C.paverGrout
    g.fillRect(0, 0, S, S)
    const cols = Math.round(PAVER_TILE / 0.42)
    const rows = 2 * Math.round(C.paverStripBandWidth / 0.21)
    const bw = S / cols
    const bh = S / rows
    for (let r = 0; r < rows; r++) {
      for (let k = 0; k < cols; k++) {
        const x = (k + (r % 2) / 2) * bw
        const tone = rand()
        for (const off of [0, -S]) {
          g.fillStyle = r < rows / 2 ? C.paverDarkStrip : C.paverLightStrip // canvas bottom = the stripe by the edging
          g.fillRect(x + off + 1, r * bh + 1, bw - 2, bh - 2)
          g.fillStyle = tone < 0.5 ? `rgba(80, 88, 100, ${tone * 0.14})` : `rgba(255, 255, 255, ${(tone - 0.5) * 0.24})`
          g.fillRect(x + off + 1, r * bh + 1, bw - 2, bh - 2)
        }
      }
    }
    speckle(g, rand, S, S, 6000, 0.06)
  })
}

// Mown grass: short blades, soft light / dark patches, a few dry spots
const GRASS_TILE = 5.2
function makeGrass() {
  const rand = seeded(58)
  return canvasTexture(1024, 1024, (g, S) => {
    g.fillStyle = GRASS
    g.fillRect(0, 0, S, S)
    const blob = (rgb, r, alpha) => {
      const x = rand() * S
      const y = rand() * S
      for (const ox of [-S, 0, S]) {
        for (const oy of [-S, 0, S]) {
          const grad = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r)
          grad.addColorStop(0, `rgba(${rgb}, ${alpha})`)
          grad.addColorStop(1, `rgba(${rgb}, 0)`)
          g.fillStyle = grad
          g.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r)
        }
      }
    }
    for (let i = 0; i < 40; i++) blob(i % 2 ? '96, 160, 48' : '200, 240, 130', 60 + rand() * 110, 0.22)
    for (let i = 0; i < 26; i++) blob('196, 160, 100', 10 + rand() * 24, 0.4)
    for (let i = 0; i < 16000; i++) {
      g.fillStyle = rand() < 0.5 ? 'rgba(70, 130, 35, 0.22)' : 'rgba(215, 250, 150, 0.2)'
      g.fillRect(rand() * S, rand() * S, 1.5, 3 + rand() * 6)
    }
  })
}

// Cement, 2.4 m tile: faint cloudy patches, very fine sand grain (two sizes, so it still shows from the
// follow camera) and a few pinholes; `seam` = a formwork joint at the tile's edge (one tile = one panel)
const CEMENT = { clouds: 90, cloudAlpha: 0.07, grain: 13, coarse: 9, pinholes: 420 }
function makeConcrete(colour, seam) {
  const rand = seeded(seam ? 77 : 78)
  return canvasTexture(1024, 1024, (g, S) => {
    g.fillStyle = colour
    g.fillRect(0, 0, S, S)
    for (let i = 0; i < CEMENT.clouds; i++) {
      const [x, y, r] = [rand() * S, rand() * S, 30 + rand() * 130]
      const rgb = i % 2 ? '45, 50, 58' : '235, 238, 242'
      for (const ox of [-S, 0, S]) {
        for (const oy of [-S, 0, S]) {
          const grad = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r)
          grad.addColorStop(0, `rgba(${rgb}, ${CEMENT.cloudAlpha})`)
          grad.addColorStop(1, `rgba(${rgb}, 0)`)
          g.fillStyle = grad
          g.fillRect(x + ox - r, y + oy - r, 2 * r, 2 * r)
        }
      }
    }
    // Grain: one offset per pixel + one per 4 px cell (~1 cm)
    const cells = S / 4
    const coarse = Float32Array.from({ length: cells * cells }, () => (rand() - 0.5) * 2 * CEMENT.coarse)
    const img = g.getImageData(0, 0, S, S)
    for (let i = 0; i < S * S; i++) {
      const d = (rand() - 0.5) * 2 * CEMENT.grain + coarse[(i >> 12) * cells + ((i % S) >> 2)]
      for (let k = 0; k < 3; k++) img.data[4 * i + k] += d
    }
    g.putImageData(img, 0, 0)
    g.fillStyle = 'rgba(45, 50, 58, 0.35)'
    for (let i = 0; i < CEMENT.pinholes; i++) {
      const d = 1.5 + rand() * 2
      g.fillRect(rand() * S, rand() * S, d, d)
    }
    if (seam) {
      g.fillStyle = seam
      g.fillRect(0, 0, 18, S)
    }
  })
}

// ---------------------------------------------------------------------------
// Materials. `fade` = everything on / under the deck (but the tube lights) + the staircase: always transparent, Skywalk
// fades them with the deck
// ---------------------------------------------------------------------------

export function makeOatMaterials() {
  const tex = {
    pavers: makePavers(),
    grass: makeGrass(),
    concrete: makeConcrete(C.concreteDeck),
    stair: makeConcrete(C.concreteStair, C.concreteFormSeam),
    tread: makeConcrete(C.concreteStairTread),
  }
  const std = (props) => new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, ...props })
  const plain = (hex) => ({ color: hex, emissive: hex, emissiveIntensity: C.glow })
  const mapped = (map) => ({ color: '#ffffff', map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: C.glow })
  const fading = (props) => std({ ...props, transparent: true })
  return {
    tex,
    solid: {
      pavers: std(mapped(tex.pavers)),
      grass: std({ color: '#ffffff', map: tex.grass, roughness: 1 }),
      edging: std(plain(C.paverEdgingDark)),
      pillar: std(mapped(tex.concrete)),
      // The tube lights stay at 60 % while the deck above them fades to 20 % (Vibhu; 100 % was too much).
      // They're drawn after the faded deck (renderOrder in OATPlaza), not tinted by it
      light: asLamp(fading({ color: C.underpassLightColor, emissive: C.underpassLightColor, emissiveIntensity: 1, opacity: 0.6 })),
    },
    fade: {
      concrete: fading(mapped(tex.concrete)),
      stair: fading(mapped(tex.stair)),
      tread: fading(mapped(tex.tread)),
      // Mostly self-lit, so every riser round the curve stays just lighter than its tread
      riser: fading({ ...mapped(tex.tread), color: '#a0a0a0', emissiveIntensity: C.riserGlow }),
      railing: fading({ ...plain(C.oatRailingRed), roughness: 0.55 }),
      pipe: fading({ ...plain(C.underpassPipeRed), roughness: 0.5 }),
    },
  }
}
export function disposeOatMaterials({ tex, solid, fade }) {
  for (const x of [tex, solid, fade].flatMap((o) => Object.values(o))) x.dispose()
}

// ---------------------------------------------------------------------------
// Geometry (world coordinates)
// ---------------------------------------------------------------------------

function merge(parts) {
  const merged = mergeGeometries(parts)
  parts.forEach((g) => g.dispose())
  return merged
}

// Flat outline [x, z] facing up at y, UVs in metres / tile (v = 0 at the edging line)
function flat(poly, y, tile) {
  const geo = new THREE.ShapeGeometry(new THREE.Shape(poly.map(([x, z]) => new THREE.Vector2(x, -z))))
  geo.rotateX(-Math.PI / 2)
  geo.translate(0, y, 0)
  const p = geo.attributes.position
  for (let i = 0; i < p.count; i++) geo.attributes.uv.setXY(i, p.getX(i) / tile, (Z_PAVE - p.getZ(i)) / tile)
  return geo
}
const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]

const CONCRETE_TILE = 2.4
function box(x0, x1, y0, y1, z0, z1) {
  const geo = new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0)
  geo.translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2)
  const p = geo.attributes.position
  const n = geo.attributes.normal
  for (let i = 0; i < p.count; i++) {
    const u = Math.abs(n.getX(i)) > 0.5 ? p.getZ(i) : p.getX(i)
    const v = Math.abs(n.getY(i)) > 0.5 ? p.getZ(i) : p.getY(i)
    geo.attributes.uv.setXY(i, u / CONCRETE_TILE, v / CONCRETE_TILE)
  }
  return geo
}

function railingGeometry() {
  const parts = []
  const y0 = H + UPSTAND
  for (const { a, b } of RAILS) {
    const len = Math.hypot(b[0] - a[0], b[1] - a[1])
    const at = (s) => [a[0] + ((b[0] - a[0]) * s) / len, a[1] + ((b[1] - a[1]) * s) / len]
    const bar = (s0, s1, y, half) => {
      const [p, q] = [at(s0), at(s1)]
      return box(Math.min(p[0], q[0]) - half, Math.max(p[0], q[0]) + half, y - half, y + half, Math.min(p[1], q[1]) - half, Math.max(p[1], q[1]) + half)
    }
    parts.push(bar(0, len, TOP - RAIL.rail / 2, RAIL.rail / 2), bar(0, len, y0 + 0.1, RAIL.picket / 2))
    const upright = (s, w, top) => {
      const [x, z] = at(s)
      parts.push(box(x - w / 2, x + w / 2, y0, top, z - w / 2, z + w / 2))
    }
    const n = Math.round(len / RAIL.gap)
    for (let i = 1; i < n; i++) upright((i * len) / n, RAIL.picket, TOP - RAIL.rail)
    const posts = Math.max(1, Math.round(len / RAIL.postGap))
    for (let i = 0; i <= posts; i++) upright((i * len) / posts, RAIL.post, TOP - 0.002)
  }
  return merge(parts)
}

// Ribbon between two edges p(a) / q(a) over the angles, wound to face `out(a)`; UV = (arc metres, y),
// or mid-panel for the flat pieces (risers, end caps: `seams` off), so no formwork joint lands on them
const SEGS = 48
function ribbon(p, q, out, angles, seams = true) {
  const pos = []
  const uv = []
  const idx = []
  angles.forEach((a, i) => {
    for (const v of [p(a), q(a)]) {
      pos.push(...v)
      uv.push(seams ? ((a - STAIR.a0) * R_OUT) / STAIR.seam : 0.3 + 0.4 * a, v[1] / CONCRETE_TILE)
    }
    if (i) idx.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1)
  })
  const v = (i) => new THREE.Vector3().fromArray(pos, 3 * i)
  const normal = v(1).sub(v(0)).cross(v(2).sub(v(0)))
  if (normal.dot(new THREE.Vector3(...out(angles[0]))) < 0) idx.reverse()
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return geo
}

function stairGeometry() {
  const { a0, a1, t, risers } = STAIR
  const sweep = Array.from({ length: SEGS + 1 }, (_, i) => a0 + ((a1 - a0) * i) / SEGS)
  const outward = (a) => [Math.cos(a), 0, Math.sin(a)]
  const inward = (a) => [-Math.cos(a), 0, -Math.sin(a)]
  const up = () => [0, 1, 0]
  const down = () => [0, -1, 0]
  const downhill = (a) => [-Math.sin(a), 0, Math.cos(a)]
  const uphill = (a) => [Math.sin(a), 0, -Math.cos(a)]
  const edge = (r, y) => (a) => onArc(r, a, y(a))
  const body = [ribbon(edge(R_IN - t, under), edge(R_OUT + t, under), down, sweep)]
  for (const [rIn, rOut] of [[R_IN - t, R_IN], [R_OUT, R_OUT + t]]) {
    body.push(
      ribbon(edge(rOut, under), edge(rOut, cheekTop), outward, sweep),
      ribbon(edge(rIn, under), edge(rIn, cheekTop), inward, sweep),
      ribbon(edge(rIn, cheekTop), edge(rOut, cheekTop), up, sweep)
    )
    // end caps: a quad across the wall at one angle
    for (const [a, out] of [[a0, uphill], [a1, downhill]]) {
      const cap = ribbon((k) => onArc(k ? rOut : rIn, a, under(a)), (k) => onArc(k ? rOut : rIn, a, cheekTop(a)), () => out(a), [0, 1], false)
      body.push(cap)
    }
  }
  // Steps: riser i drops from the level above, then tread i
  const treads = []
  const faces = []
  for (let i = 0; i < risers; i++) {
    const a = a0 + i * STEP_A
    const y = H - (i + 1) * RISE
    faces.push(ribbon((k) => onArc(k ? R_OUT : R_IN, a, y), (k) => onArc(k ? R_OUT : R_IN, a, y + RISE), () => downhill(a), [0, 1], false))
    if (i === 0) faces[0].translate(0.005, 0, 0) // the top one lies on the deck's concrete edge: 5 mm off it, or the two flicker
    if (i < risers - 1) treads.push(ribbon(edge(R_IN, () => y), edge(R_OUT, () => y), up, [a, a + STEP_A / 2, a + STEP_A]))
  }
  return { body: merge(body), treads: merge(treads), faces: merge(faces) }
}

// Under the soffit: red conduits along the deck edges, rows of linear tube lights behind them
const PIPE_R = 0.05
const TUBE = { len: 1.6, every: 4, rows: [1.6, 6, 10.5], drop: 0.28 }
function underpassGeometry() {
  const y = UNDER - 0.14
  const pipe = (x0, x1, z) => new THREE.CylinderGeometry(PIPE_R, PIPE_R, x1 - x0, 10).rotateZ(Math.PI / 2).translate((x0 + x1) / 2, y, z)
  const west = X_PW + 0.4
  const tubes = []
  for (const d of TUBE.rows) {
    const z = PZ.z1 - d
    const end = z > NOTCH.z0 - 0.5 ? NOTCH.x0 - 0.6 : NOTCH.x1 - 1
    for (let x = west + 1; x + TUBE.len < end; x += TUBE.every) tubes.push(box(x, x + TUBE.len, UNDER - TUBE.drop, UNDER - TUBE.drop + 0.05, z - 0.04, z + 0.04))
  }
  return {
    pipes: merge([pipe(west, NOTCH.x0 - 0.4, PZ.z1 - 0.7), pipe(west, NOTCH.x0 - 0.4, PZ.z1 - 1.0), pipe(NOTCH.x0, NOTCH.x1 - 0.2, NOTCH.z0 - 0.7)]),
    tubes: merge(tubes),
  }
}

// `underPoly` = the paved floor under the deck, `pillars` = [x, z] centres (Skywalk's grid)
export function makeOatGeometry({ underPoly, pillars, pillarW }) {
  const stair = stairGeometry()
  const under = underpassGeometry()
  const { x0, x1 } = STRIP
  const w = pillarW / 2
  return {
    pavers: merge([flat(rect(x0, x1, PZ.z1, Z_PAVE), Y.paving, PAVER_TILE), flat(underPoly, Y.paving, PAVER_TILE)]),
    grass: flat(rect(x0, x1, Z_EDGE, Z_GRASS), Y.lawn, GRASS_TILE),
    edging: merge([
      box(x0 - EDGING_W, x1 + EDGING_W, G, Y.road, Z_PAVE, Z_EDGE),
      box(x0 - EDGING_W, x0, G, Y.road, PZ.z1, Z_PAVE),
      box(x1, x1 + EDGING_W, G, Y.road, PZ.z1, Z_PAVE),
    ]),
    pillars: merge(pillars.map(([x, z]) => box(x - w, x + w, G, UNDER, z - w, z + w))),
    fascia: merge(EDGES.map((e) => box(e.x0, e.x1, UNDER, e.flush ? H : H + UPSTAND, e.z0, e.z1))),
    railing: railingGeometry(),
    stair: stair.body,
    treads: stair.treads,
    risers: stair.faces,
    pipes: under.pipes,
    tubes: under.tubes,
  }
}
