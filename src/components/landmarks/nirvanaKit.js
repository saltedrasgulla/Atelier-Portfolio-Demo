/* Nirvana Park: layout, heights and geometry (rendered by NirvanaPark.jsx; the cart, the campus
   zones and the map read the same functions). World metres, -Z = North.
   - LAKE outline = Vibhu's picture, traced in its pixels (TRACE) and stretched onto the plot.
   - lakeDistance(x, z): metres to the shore, + in the water, - on land. Every height follows it.
   - PARK_RECT = the rectangle cut out of the campus ground, its lawn and its ground collider
     (GardenWorld); the park's own terrain fills it, so nothing flat is left over the water.
   - The pathway is a line x → z (pathZ); the hill, the path and its walls are all laid out from it. */

import * as THREE from 'three'
import { LAWNS, ROADS, CURB_W, Y } from '../../data/campusLayout'
import { at, merge, paint, pushQuad, quads, toGeometry } from '../race/raceKit'
import { seeded } from './stoneCladding'

const PLOT = LAWNS[1] // bottom-right lawn: east of the main road, south of the Red Road

export const NIRVANA_PARK_CONFIG = {
  // ~80 % of the plot's depth; the width follows the outline (stretched 1.1× like Vibhu's map sketch),
  // so there is more lawn left at its west and east ends
  center: [100, (PLOT.z0 + PLOT.z1) / 2],
  scaleX: 56, // half width
  scaleZ: 50, // half depth

  waterSurfaceY: -0.05,
  waterDepth: 1.05, // ~56 % of the cart's 1.875 m
  bankSlopeWidth: 3.2, // underwater ramp round the whole shore, ~20°

  hillHeight: 4.27, // 14 ft (Vibhu; 2.55 before)
  hillRun: 9.5, // m from the water up to the full height: ~34° at the steepest. Much steeper and the hill hides the cart from the follow camera
  hillCutSlope: 0.65, // …and how steeply it drops from there to the walls of the path
  pathwayClearWidth: 3.6,
  wallThickness: 0.38,
  wallHeightAbovePath: 1.85,
  pathRise: 0.7, // the path climbs this much to the middle of the hill

  waterShallowColor: '#69C7BF',
  waterDeepColor: '#378C8C',
  waterFoamColor: '#F3FAF9',
  waterOpacity: 0.8,
  lakebedSandColor: '#5B8B86',

  shoreStoneColor: '#C9CCC7',
  pondCurbColor: '#C26C5B',
  hillGrassTop: '#86B868',
  hillGrassBase: '#6C9E58',
  pathwayColor: '#C88D79',
  wallConcreteColor: '#C4C8CE',
}
const C = NIRVANA_PARK_CONFIG
const LAWN = '#acf59a' // GardenWorld's
const SHORE_SAND = '#C4BFA2' // wet sand at the waterline, darkening into lakebedSandColor
const COLLIDER_LIFT = Y.road - Y.lawn // the campus ground collider sits this far above the drawn lawn

/* ---------------- Lake outline ---------------- */

// Clockwise on the picture, x right, y down
const TRACE = [
  [240, 75], [250, 62], [275, 58], [325, 68], [345, 77], [350, 88], [350, 128], [360, 146], [437, 151], [445, 160],
  [497, 256], [497, 275], [490, 300], [465, 355], [445, 387], [380, 445], [368, 452], [320, 463], [203, 460], [170, 444],
  [154, 439], [146, 410], [147, 390], [160, 368], [210, 346], [232, 342], [262, 351], [320, 389], [355, 384], [365, 375],
  [378, 345], [378, 320], [373, 295], [362, 275], [337, 256], [295, 254], [245, 262], [135, 267], [113, 265], [98, 255],
  [83, 220], [85, 208], [115, 165], [143, 145], [195, 146], [258, 157], [325, 153], [326, 140], [320, 130], [308, 127],
  [297, 132], [287, 145], [262, 150], [255, 138], [247, 100],
]
const FRAME = { x0: 83, x1: 497, y0: 58, y1: 463 }
const px = (x) => C.center[0] + ((x - FRAME.x0) / (FRAME.x1 - FRAME.x0) - 0.5) * 2 * C.scaleX
const pz = (y) => C.center[1] + ((y - FRAME.y0) / (FRAME.y1 - FRAME.y0) - 0.5) * 2 * C.scaleZ

// Closed smooth curve through the trace, evenly spaced: [x, z]
const SHORE_STEP = 0.9
const SHORE = (() => {
  const curve = new THREE.CatmullRomCurve3(TRACE.map(([x, y]) => new THREE.Vector3(px(x), 0, pz(y))), true, 'centripetal')
  curve.arcLengthDivisions = 1200
  const n = Math.round(curve.getLength() / SHORE_STEP)
  return Array.from({ length: n }, (_, i) => curve.getPointAt(i / n)).map((p) => [p.x, p.z])
})()

export function lakeDistance(x, z) {
  let best = Infinity
  let inside = false
  for (let i = 0, j = SHORE.length - 1; i < SHORE.length; j = i++) {
    const [ax, az] = SHORE[j]
    const [bx, bz] = SHORE[i]
    const ex = bx - ax
    const ez = bz - az
    const t = Math.min(1, Math.max(0, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez)))
    const dx = x - ax - ex * t
    const dz = z - az - ez * t
    best = Math.min(best, dx * dx + dz * dz)
    if (az > z !== bz > z && x < ax + (ex * (z - az)) / ez) inside = !inside
  }
  return (inside ? 1 : -1) * Math.sqrt(best)
}

const MARGIN = 2.4
export const PARK_RECT = {
  x0: C.center[0] - C.scaleX - MARGIN,
  x1: C.center[0] + C.scaleX + MARGIN,
  z0: C.center[1] - C.scaleZ - MARGIN,
  z1: C.center[1] + C.scaleZ + MARGIN,
}
export const inPark = (x, z) => x > PARK_RECT.x0 && x < PARK_RECT.x1 && z > PARK_RECT.z0 && z < PARK_RECT.z1

// The land inside the C (the hill's side of the shore: river stones instead of the brick edging)
const BAY = { x0: px(138), x1: px(384), z0: pz(248), z1: pz(396) }
const inBay = (x, z) => x > BAY.x0 && x < BAY.x1 && z > BAY.z0 && z < BAY.z1

/* ---------------- Heights ---------------- */

const smooth = (a, b, v) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}

// Straight ramp with rounded ends, 0 → 1
const ROUND = 0.12
const ramp = (t) => {
  if (t <= 0) return 0
  if (t >= 1) return 1
  const m = 1 / (1 - ROUND)
  if (t < ROUND) return (m * t * t) / (2 * ROUND)
  if (t > 1 - ROUND) return 1 - (m * (1 - t) ** 2) / (2 * ROUND)
  return m * (t - ROUND / 2)
}
export const BED_Y = C.waterSurfaceY - C.waterDepth
const bankY = (d) => Y.lawn + (BED_Y - Y.lawn) * ramp(d / C.bankSlopeWidth)

// The pathway's centre line: from the main road east through the hill and down into the lake
const PATH_KNOTS = [
  [ROADS.mainNS.x1 + CURB_W, 56.5], [34, 56.2], [60, 58.4], [78, 58.7], [94, 60.6], [108, 62.9], [122, 63.6], [134, 63.6],
]
export function pathZ(x) {
  const k = PATH_KNOTS
  const i = Math.min(k.length - 2, Math.max(0, k.findLastIndex(([kx]) => kx <= x)))
  const slope = (j) => {
    const a = k[Math.max(0, j - 1)]
    const b = k[Math.min(k.length - 1, j + 1)]
    return (b[1] - a[1]) / (b[0] - a[0])
  }
  const [[x0, z0], [x1, z1]] = [k[i], k[i + 1]]
  const w = x1 - x0
  const t = Math.min(1, Math.max(0, (x - x0) / w))
  return (
    (2 * t ** 3 - 3 * t ** 2 + 1) * z0 + (t ** 3 - 2 * t ** 2 + t) * w * slope(i) +
    (-2 * t ** 3 + 3 * t ** 2) * z1 + (t ** 3 - t ** 2) * w * slope(i + 1)
  )
}

// Grows out of the lawn from x0 on: a low neck (`neck` × the height), then steeply up in the round end of the bay
const HILL = { x0: px(160), neckTo: px(235), neck: 0.32, from: px(246), full: px(284) }
const PATH_END = { shore: px(377), into: px(377) + 2.6 } // last metres run down the bank under water
const WALL = { x0: px(222), x1: px(360), taper: 11, low: 0.3 } // wall ends this high above the path, full height after `taper`
const HALF_PATH = C.pathwayClearWidth / 2
const EDGE = HALF_PATH + C.wallThickness / 2 // where the hill and the path meet, inside the walls
export const HILL_CENTRE = { x: px(308), z: pathZ(px(308)) }
export const PATH_MOUTH = { x: px(146), z: pathZ(px(146)) } // in front of the hill, where fast travel lands

const pathBump = (x) => C.pathRise * smooth(HILL.x0 + 4, HILL_CENTRE.x, x) * (1 - smooth(HILL_CENTRE.x, PATH_END.shore - 1, x))
function pathY(x) {
  const d = x > HILL_CENTRE.x ? lakeDistance(x, pathZ(x)) : -1
  return (d > 0 ? bankY(d) + 0.02 : Y.paving) + pathBump(x)
}
const hasWall = (x) => x > WALL.x0 && x < WALL.x1
const wallRise = (x) => smooth(WALL.x0, WALL.x0 + WALL.taper, x) * (1 - smooth(WALL.x1 - WALL.taper, WALL.x1, x)) // 0 at the ends, 1 along the middle
const wallTop = (x) => pathY(x) + WALL.low + (C.wallHeightAbovePath - WALL.low) * wallRise(x)
const PARAPET = 0.6 // the walls stand this far out of the hill's grass (the cart bumps against them)

// The hill either side of the path, `v` = metres from the path's line (north negative)
const hillRise = (x, d) =>
  C.hillHeight * smooth(0, C.hillRun, -d) * (HILL.neck * smooth(HILL.x0, HILL.neckTo, x) + (1 - HILL.neck) * smooth(HILL.from, HILL.full, x))
// The lower of two heights with the crease between them rounded off
function softMin(a, b) {
  const k = Math.min(0.8, 0.35 * Math.min(a, b))
  if (k < 0.01) return Math.min(a, b)
  const h = Math.min(1, Math.max(0, 0.5 + (b - a) / (2 * k)))
  return b + (a - b) * h - k * h * (1 - h)
}
function hillY(x, v) {
  const d = lakeDistance(x, pathZ(x) + v)
  if (d > 0) return bankY(d) - 0.12
  const cap = (hasWall(x) ? wallTop(x) - 0.22 - (PARAPET - 0.22) * wallRise(x) : pathY(x) - 0.01) + C.hillCutSlope * (Math.abs(v) - EDGE)
  return softMin(Y.lawn + 0.01 + hillRise(x, d), Math.max(cap, Y.lawn - 0.03))
}

// Drawn ground height anywhere in the park (0 outside): the cart's R key checks it
export function parkGroundY(x, z) {
  if (!inPark(x, z)) return 0
  const d = lakeDistance(x, z)
  if (d > 0) return bankY(d)
  if (!inBay(x, z)) return Y.lawn
  const v = z - pathZ(x)
  return Math.abs(v) < EDGE ? pathY(x) : hillY(x, v)
}

/* ---------------- Ground ---------------- */

// Flat ground with a rectangular hole, facing up (GardenWorld)
export function rectWithHole({ x0, x1, z0, z1 }, h, y) {
  const g = new THREE.BufferGeometry()
  const p = [[x0, z0], [x1, z0], [x1, z1], [x0, z1], [h.x0, h.z0], [h.x1, h.z0], [h.x1, h.z1], [h.x0, h.z1]]
  g.setAttribute('position', new THREE.Float32BufferAttribute(p.flatMap(([x, z]) => [x, y, z]), 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(p.flatMap(() => [0, 1, 0]), 3))
  g.setIndex([0, 1, 2, 3].flatMap((i) => {
    const j = (i + 1) % 4
    return [i, i + 4, j, j, i + 4, j + 4]
  }))
  return g
}
// The same hole for the ground collider: four rectangles round it
export const aroundHole = (r, h) => [
  { ...r, z1: h.z0 },
  { ...r, z0: h.z1 },
  { ...r, x1: h.x0, z0: h.z0, z1: h.z1 },
  { ...r, x0: h.x1, z0: h.z0, z1: h.z1 },
]

const CELL = 0.6
// Ground colour + its glow at `d` metres from the shore: wet sand, the bay's hill grass, or the lawn
const GRASS_BASE = new THREE.Color(C.hillGrassBase)
const LAWN_COLOR = new THREE.Color(LAWN)
const SAND = [new THREE.Color(SHORE_SAND), new THREE.Color(C.lakebedSandColor)]
const hillBlend = (x) => smooth(HILL.x0, HILL.x0 + 9, x) // out of the lawn's own colour
function groundColor(x, z, d, grass = GRASS_BASE) {
  if (d > 0) return { color: SAND[0].clone().lerp(SAND[1], smooth(0.3, 2, d)), glow: 0.42 }
  const k = inBay(x, z) ? hillBlend(x) : 0
  return { color: LAWN_COLOR.clone().lerp(grass, k), glow: 0.4 * k }
}
// Lawn, banks and lake bed on one grid, which is also the Rapier heightfield and the water's distance map
export function buildTerrain() {
  const R = PARK_RECT
  const w = R.x1 - R.x0
  const h = R.z1 - R.z0
  const nx = Math.round(w / CELL)
  const nz = Math.round(h / CELL)
  const count = (nx + 1) * (nz + 1)
  const position = new Float32Array(count * 3)
  const color = new Float32Array(count * 3)
  const glow = new Float32Array(count)
  const heights = new Array(count)
  const distance = new Uint16Array(count)
  const index = []
  for (let j = 0; j <= nz; j++) {
    for (let i = 0; i <= nx; i++) {
      const n = j * (nx + 1) + i
      const x = R.x0 + (w * i) / nx
      const z = R.z0 + (h * j) / nz
      const d = lakeDistance(x, z)
      const y = bankY(d)
      position.set([x, y, z], n * 3)
      const ground = groundColor(x, z, d)
      ground.color.toArray(color, n * 3)
      glow[n] = ground.glow
      heights[i * (nz + 1) + j] = y + COLLIDER_LIFT // Rapier: column by column
      distance[n] = THREE.DataUtils.toHalfFloat(d)
      if (i < nx && j < nz) index.push(n, n + nx + 1, n + 1, n + 1, n + nx + 1, n + nx + 2)
    }
  }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3))
  geometry.setAttribute('color', new THREE.BufferAttribute(color, 3))
  geometry.setAttribute('aGlow', new THREE.BufferAttribute(glow, 1))
  geometry.setIndex(index)
  geometry.computeVertexNormals()

  const map = new THREE.DataTexture(distance, nx + 1, nz + 1, THREE.RedFormat, THREE.HalfFloatType)
  map.minFilter = THREE.LinearFilter
  map.magFilter = THREE.LinearFilter
  map.needsUpdate = true
  // Texel centres sit on the grid points: uv = (p - origin) * scale + offset
  const mapTransform = new THREE.Vector4(nx / (w * (nx + 1)), nz / (h * (nz + 1)), 0.5 / (nx + 1), 0.5 / (nz + 1))
  return {
    geometry,
    map,
    mapTransform,
    heightfield: { args: [nz, nx, heights, { x: w, y: 1, z: h }], position: [(R.x0 + R.x1) / 2, 0, (R.z0 + R.z1) / 2] },
  }
}

// Water surface: coarse squares wherever there is lake (the shader trims them at the shore)
export function buildWater() {
  const R = PARK_RECT
  const S = 2.4
  const position = []
  for (let x = R.x0; x < R.x1; x += S) {
    for (let z = R.z0; z < R.z1; z += S) {
      if (lakeDistance(x + S / 2, z + S / 2) < -S) continue
      const [a, b, c, e] = [[x, z], [x, z + S], [x + S, z + S], [x + S, z]].map(([u, v]) => [u, C.waterSurfaceY, v])
      position.push(...a, ...b, ...c, ...a, ...c, ...e)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  return g
}

/* ---------------- Hill + path ---------------- */

// Triangle grid over columns `xs` and rows `vs`; `vertex(x, v)` → { y, color, glow, far }
function sheet(xs, vs, vertex) {
  const position = []
  const color = []
  const glow = []
  const far = []
  const uv = []
  for (const x of xs) {
    for (const v of vs) {
      const p = vertex(x, v)
      position.push(x, p.y, pathZ(x) + v)
      color.push(p.color.r, p.color.g, p.color.b)
      glow.push(p.glow)
      far.push(p.far)
      uv.push(x, v)
    }
  }
  const index = []
  const n = vs.length
  for (let i = 0; i < xs.length - 1; i++) {
    for (let j = 0; j < n - 1; j++) {
      const a = i * n + j
      const quad = [a, a + 1, a + n, a + n + 1]
      if (quad.every((k) => far[k])) continue
      index.push(a, a + 1, a + n, a + n, a + 1, a + n + 1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 3))
  g.setAttribute('aGlow', new THREE.Float32BufferAttribute(glow, 1))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
const steps = (a, b, s) => {
  const n = Math.ceil((b - a) / s)
  return Array.from({ length: n + 1 }, (_, i) => a + ((b - a) * i) / n)
}
const HILL_SPAN = 21 // m either side of the path the hill can reach

export function buildHill() {
  const top = new THREE.Color(C.hillGrassTop)
  const xs = steps(HILL.x0 - 0.6, px(380), CELL)
  const vertex = (x, v) => {
    const z = pathZ(x) + v
    const d = lakeDistance(x, z)
    const y = hillY(x, v)
    return { y, ...groundColor(x, z, d, GRASS_BASE.clone().lerp(top, smooth(0.1, C.hillHeight, y))), far: d > 0.9 }
  }
  return merge([sheet(xs, steps(-HILL_SPAN, -EDGE, CELL), vertex), sheet(xs, steps(EDGE, HILL_SPAN, CELL), vertex)])
}

export function buildPath() {
  const color = new THREE.Color(C.pathwayColor)
  const xs = [...steps(PATH_KNOTS[0][0], HILL.x0, 1.5), ...steps(HILL.x0, PATH_END.into, CELL).slice(1)]
  return sheet(xs, [-EDGE, EDGE], (x) => ({ y: pathY(x), color, glow: 0.35, far: false }))
}

// Collision triangles of drawn geometries, lifted like the campus ground collider
export const colliderMesh = (g) => {
  const vertices = new Float32Array(g.attributes.position.array)
  for (let i = 1; i < vertices.length; i += 3) vertices[i] += COLLIDER_LIFT
  return [vertices, new Uint32Array(g.index.array)]
}

/* ---------------- Walls, edging, stones, planting ---------------- */

const shade = (hex, k) => new THREE.Color(hex).multiplyScalar(k)

function buildWalls(out) {
  const face = new THREE.Color(C.wallConcreteColor)
  const coping = shade(C.wallConcreteColor, 1.1)
  const xs = steps(WALL.x0 + 0.01, WALL.x1 - 0.01, 0.5)
  const BEVEL = 0.05
  for (const s of [-1, 1]) {
    const inner = s * HALF_PATH
    const outer = s * (HALF_PATH + C.wallThickness)
    // Cross-section from the path side over the top to the hill side
    const section = (x) => {
      const z = pathZ(x)
      const t = wallTop(x)
      const b = pathY(x) - 0.4
      return [[inner, b], [inner, t - BEVEL], [inner + s * BEVEL, t], [outer - s * BEVEL, t], [outer, t - BEVEL], [outer, b]].map(([v, y]) => [x, y, z + v])
    }
    const normals = [[0, 0, -s], [0, 1, -s], [0, 1, 0], [0, 1, s], [0, 0, s]]
    for (let i = 0; i < xs.length - 1; i++) {
      const a = section(xs[i])
      const b = section(xs[i + 1])
      normals.forEach((n, k) => pushQuad(out, a[k], a[k + 1], b[k + 1], b[k], n, k === 0 || k === 4 ? face : coping))
    }
    for (const [x, n] of [[xs[0], -1], [xs.at(-1), 1]]) {
      const p = section(x)
      pushQuad(out, p[0], p[1], p[4], p[5], [n, 0, 0], face)
      pushQuad(out, p[1], p[2], p[3], p[4], [n, 0, 0], face)
    }
  }
}
// Solid pieces along the walls, 3 m taller than drawn: the cart can't fly or rear up over them off the hill.
// Each one reaches past its neighbours with its path side sloping back at the ends, so there is no
// end face for the cart to catch on while it slides along the wall
// (WALL_GROUP: GolfCart's tyres ignore them, only its body hits; with its nose up on the hill the tyre
// springs pushed off the wall's side and the cart climbed it)
export const WALL_GROUP = 1
const PIECE = { length: 3, past: 0.5, back: 0.07 }
export const WALL_COLLIDERS = [-1, 1].flatMap((s) => {
  const xs = steps(WALL.x0, WALL.x1, PIECE.length)
  return xs.slice(0, -1).map((xa, i) => {
    const xb = xs[i + 1]
    const za = pathZ(xa)
    const zb = pathZ(xb)
    const len = Math.hypot(xb - xa, zb - za)
    const e = { x: (xb - xa) / len, z: (zb - za) / len }
    const top = Math.max(wallTop(xa), wallTop(xb)) + 3
    const end = len / 2 + PIECE.past
    const plan = [[-len / 2, 0], [len / 2, 0], [end, PIECE.back], [end, C.wallThickness], [-end, C.wallThickness], [-end, PIECE.back]]
    const points = plan.flatMap(([u, v]) => {
      const x = (xa + xb) / 2 + e.x * u - e.z * s * (HALF_PATH + v)
      const z = (za + zb) / 2 + e.z * u + e.x * s * (HALF_PATH + v)
      return [x, -0.5, z, x, top, z]
    })
    return [new Float32Array(points)]
  })
})

// Shore points with the direction away from the water
const SHORE_EDGE = SHORE.map(([x, z], i) => {
  const [ax, az] = SHORE.at(i - 1)
  const [bx, bz] = SHORE[(i + 1) % SHORE.length]
  const len = Math.hypot(bx - ax, bz - az)
  const n = [(bz - az) / len, -(bx - ax) / len]
  const s = lakeDistance(x + n[0] * 0.3, z + n[1] * 0.3) > 0 ? -1 : 1
  return { x, z, nx: n[0] * s, nz: n[1] * s }
})

function buildEdging(out, rnd) {
  const TOP = 0.03
  for (let i = 0; i < SHORE_EDGE.length; i++) {
    const a = SHORE_EDGE[i]
    const b = SHORE_EDGE[(i + 1) % SHORE_EDGE.length]
    if (inBay(a.x, a.z) && inBay(b.x, b.z)) continue
    // Two bricks per step
    const mid = { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, nx: (a.nx + b.nx) / 2, nz: (a.nz + b.nz) / 2 }
    for (const [p, q] of [[a, mid], [mid, b]]) {
      const c = shade(C.pondCurbColor, 0.9 + rnd() * 0.2)
      const at3 = (e, out_, y) => [e.x + e.nx * out_, y, e.z + e.nz * out_]
      pushQuad(out, at3(p, 0.48, TOP), at3(q, 0.48, TOP), at3(q, -0.28, TOP), at3(p, -0.28, TOP), [0, 1, 0], c)
      pushQuad(out, at3(p, 0.48, TOP), at3(q, 0.48, TOP), at3(q, 0.5, -0.05), at3(p, 0.5, -0.05), [p.nx, 0, p.nz], c)
      pushQuad(out, at3(p, -0.28, TOP), at3(q, -0.28, TOP), at3(q, -0.3, -0.4), at3(p, -0.3, -0.4), [-p.nx, 0, -p.nz], c)
    }
  }
}

const rock = (rnd, x, y, z, r, color) => {
  const g = new THREE.IcosahedronGeometry(1, 0).scale(r * (0.8 + rnd() * 0.5), r * (0.55 + rnd() * 0.25), r * (0.8 + rnd() * 0.5))
  return paint(at(g, [x, y, z], [rnd() * 0.5, rnd() * 6.28, rnd() * 0.5]), color)
}

// River stones along the hill's water edge (not where the path runs into the lake)
function stones(rnd) {
  const list = []
  SHORE_EDGE.forEach(({ x, z, nx, nz }) => {
    if (!inBay(x, z) || (x > HILL_CENTRE.x && Math.abs(z - pathZ(x)) < HALF_PATH + 0.6)) return
    for (let k = 0; k < 4; k++) {
      const off = -0.55 + rnd() * 1.05
      const slide = (rnd() - 0.5) * SHORE_STEP
      const sx = x + nx * off - nz * slide
      const sz = z + nz * off + nx * slide
      const r = 0.13 + rnd() * 0.2
      list.push(rock(rnd, sx, (off < 0 ? bankY(-off) : Y.lawn) + r * 0.2, sz, r, shade(C.shoreStoneColor, 0.82 + rnd() * 0.25)))
    }
  })
  // A few larger ones on the hill
  for (const [x, v, r] of [[px(262), -6.5, 0.5], [px(266), -7.3, 0.32], [px(300), 7.4, 0.55], [px(306), 8.1, 0.34], [px(338), -8, 0.42]])
    list.push(rock(rnd, x, hillY(x, v) + r * 0.15, pathZ(x) + v, r, shade(C.shoreStoneColor, 0.9)))
  return list
}

// Kept few on purpose: [x, z, size]
const onHill = (pxX, v, s) => [px(pxX), pathZ(px(pxX)) + v, s]
const BUSHES = [
  onHill(242, -6.2, 0.7), onHill(247, -7, 0.5), onHill(286, 9.4, 0.8), onHill(292, 8.5, 0.55), onHill(330, 9.6, 0.65), onHill(322, -9.5, 0.75),
  onHill(328, -8.8, 0.5), [px(70), pz(205), 0.8], [px(66), pz(212), 0.6], [px(505), pz(240), 0.8], [px(470), pz(368), 0.7], [px(130), pz(428), 0.75],
  [px(366), pz(118), 0.7], [px(371), pz(124), 0.5],
]
export const TREES = [[px(73), pz(262), 1.1], [px(226), pz(112), 1], [px(415), pz(128), 1.15], [px(482), pz(385), 1.05], [px(128), pz(448), 1]]

const LEAF = ['#7FB069', '#6FA35C', '#8DBB73']
function puff(rnd, x, y, z, r, squash = 0.85) {
  return paint(at(new THREE.IcosahedronGeometry(r, 1).scale(1, squash, 1), [x, y, z], [0, rnd() * 6.28, 0]), LEAF[Math.floor(rnd() * 3)])
}
function planting(rnd) {
  const list = []
  for (const [x, z, s] of BUSHES) {
    const y = parkGroundY(x, z)
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * 6.28 + rnd()
      list.push(puff(rnd, x + Math.cos(a) * s * 0.55, y + s * 0.32, z + Math.sin(a) * s * 0.55, s * (0.55 + rnd() * 0.2)))
    }
  }
  for (const [x, z, s] of TREES) {
    list.push(paint(at(new THREE.CylinderGeometry(0.11 * s, 0.17 * s, 2.2 * s, 7), [x, 1.05 * s, z]), '#9A7358'))
    for (const [dx, dy, dz, r] of [[0, 2.9, 0, 1.15], [0.75, 2.45, 0.3, 0.8], [-0.6, 2.5, -0.5, 0.85]])
      list.push(puff(rnd, x + dx * s, dy * s, z + dz * s, r * s, 0.9))
  }
  return list
}

// Everything painted, in one mesh
export function buildDetails() {
  const rnd = seeded(41)
  const out = quads()
  buildWalls(out)
  buildEdging(out, rnd)
  const parts = [...stones(rnd), ...planting(rnd)].map((g) => {
    const flat = g.index ? g.toNonIndexed() : g
    if (flat !== g) g.dispose()
    return flat
  })
  return merge([toGeometry(out), ...parts])
}
