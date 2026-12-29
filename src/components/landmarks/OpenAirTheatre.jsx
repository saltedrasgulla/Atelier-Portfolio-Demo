/* Thapar Open Air Theatre (OAT). First pass 2026-12-29 from Vibhu's render; rebuilt the same day
   from his two screenshots of the real one (top-down + a view from above COS). Right behind COS
   Market and on its centre, so the seat fan nests into the arcade's back:
   - Seats: 16 thin salmon rows (a pale nosing strip on every tread, so the rows read from the high
     follow camera) split by 2 grey radial aisles (half-height steps); a grey cross landing level
     with the top row, black railing on its front edge; then 3 broad salmon rows up to COS's roof.
   - Two flat-roofed concrete pavilions on columns over the aisle tops (landing + broad rows).
   - Pale concrete end walls with sloped parapets + coping, outer back wall + black railing where
     COS's roof doesn't take over.
   - North of the centre: a pale floor between two long white side walls (an entrance gap in each,
     the east one met by a path from the main road), a stage with a curved front (dark top, salmon
     front steps), stepped white wing blocks, a beige backdrop with the black OPEN AIR THEATRE
     board, and a dark-roofed backstage block that runs to the ground's north edge (so the cart
     can't get hidden behind the backdrop).
   - Fixed colliders: the seats are one convex hull per slice, solid from the first riser up (the
     cart drives in through the side-wall gaps, not up the seats or onto the stage).
   Layout: OAT in src/data/campusLayout.js. */

import { Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Text } from '@react-three/drei'
import { RigidBody, ConvexHullCollider, CuboidCollider } from '@react-three/rapier'
import { COS, CURB_W, OAT, ROADS, Y } from '../../data/campusLayout'

const FONT = '/fonts/YanoneKaffeesatz-Bold.ttf'
const C = COS.centre
const { a0: A0, a1: A1, rIn: R_IN, rTop: R_TOP, topY: TOP, rows: ROWS, stage: ST } = OAT
const G = Y.ground

/* ---------------- Section: the steps from the floor up ---------------- */

// kind: 'row' (thin seat row) · 'landing' (level with the top row, no riser) · 'broad' (upper rows)
const STEPS = []
for (let i = 0; i < ROWS.n; i++) {
  STEPS.push({ kind: 'row', r0: R_IN + i * ROWS.d, r1: R_IN + (i + 1) * ROWS.d, y0: i * ROWS.rise, y1: (i + 1) * ROWS.rise })
}
const R_LAND = R_IN + ROWS.n * ROWS.d // front edge of the landing
const LAND_Y = ROWS.n * ROWS.rise
const R_LAND1 = R_LAND + OAT.landing
STEPS.push({ kind: 'landing', r0: R_LAND, r1: R_LAND1, y0: LAND_Y, y1: LAND_Y })
const UP_D = (R_TOP - R_LAND1) / OAT.upperRows
const UP_RISE = (TOP - LAND_Y) / OAT.upperRows
for (let i = 0; i < OAT.upperRows; i++) {
  STEPS.push({ kind: 'broad', r0: R_LAND1 + i * UP_D, r1: R_LAND1 + (i + 1) * UP_D, y0: LAND_Y + i * UP_RISE, y1: LAND_Y + (i + 1) * UP_RISE })
}
const heightAt = (r) => STEPS.find((s) => r >= s.r0 && r < s.r1)?.y1 ?? TOP
const NOSE = 0.07 // pale strip along the front of every tread
const WALL_T = 0.35 // end walls (outside the fan's angles)
const PARAPET = 0.9
const COPING = 0.08
const AISLE_HALF = 0.8 / ((R_IN + R_LAND) / 2) // radial wedge, ≈ 1.6 m wide at mid-depth
const AISLE_ANGLES = Array.from({ length: OAT.aisles }, (_, k) => A0 + ((A1 - A0) * (k + 1)) / (OAT.aisles + 1))
// Columns from the east end wall to the west one: seat block, aisle, seat block, …
const EDGES = [A0, ...AISLE_ANGLES.flatMap((a) => [a - AISLE_HALF, a + AISLE_HALF]), A1]
const COLUMNS = EDGES.slice(0, -1).map((a, i) => ({ a, b: EDGES[i + 1], aisle: i % 2 === 1 }))
// Black railings: along the landing's front edge (gaps at the aisles) and along the open back edge
// (COS's roof takes over between its ends)
const LANDING_RAIL_SPANS = COLUMNS.filter((c) => !c.aisle).map((c) => [c.a, c.b])
const BACK_RAIL_SPANS = [
  [A0, COS.a0 - 0.03],
  [COS.a1 + 0.03, A1],
]
// Pavilions over the aisle tops: radial r0 → r1, w wide across the aisle, slab underside `clear` above the landing
const PAV = { r0: R_LAND + 0.25, r1: R_TOP - 0.9, w: 5.4, slabT: 0.45, clear: 2.7 }

/* ---------------- Stage end: floor, side walls, stage, wings, backdrop, backstage ---------------- */

const FW = OAT.floorHalfW
const STAGE_BACK = C.z - ST.back
const STAGE_FRONT = C.z - ST.front // where the straight sides end
const ARC_R = ((ST.w / 2) ** 2 + ST.bulge ** 2) / (2 * ST.bulge)
const ARC_CZ = STAGE_FRONT + ST.bulge - ARC_R
const ARC_A = Math.asin(ST.w / 2 / ARC_R)
const APEX_Z = STAGE_FRONT + ST.bulge
// Stage outline [x, z], convex: back edge, then the curved front from east to west
const STAGE_OUTLINE = [
  [C.x - ST.w / 2, STAGE_BACK],
  [C.x + ST.w / 2, STAGE_BACK],
  ...Array.from({ length: 17 }, (_, i) => {
    const t = ARC_A - (2 * ARC_A * i) / 16
    return [C.x + ARC_R * Math.sin(t), ARC_CZ + ARC_R * Math.cos(t)]
  }),
]
const FRONT_STEPS = { w: 2.6, d: 0.35, n: 2 }
const BACKDROP = { x0: C.x - 7.2, x1: C.x + 7.2, z0: STAGE_BACK - 0.6, z1: STAGE_BACK, h: 5 }
// (z0 = the old ground north edge + 1.1: the ground grew north to -98 later the same day)
const BACKSTAGE = { x0: C.x - 6.5, x1: C.x + 6.5, z0: -73.9, z1: BACKDROP.z0, h: 4.2 }
// Side walls: inner face FW from the axis, an entrance gap (GAP) in each; south end tucked into the end wall
const SIDE = { t: 0.3, z0: BACKDROP.z0, z1: C.z + 7.8, hNorth: 3, hSouth: 2 }
const GAP = { z0: C.z + 1, z1: C.z + 5 }
// Stepped white wing blocks between the stage and each side wall: [x offset from the axis, z from the stage back, height]
const WINGS = [0, 1, 2].map((k) => ({ x: 6.2 + k, w: 0.8, z: 1.6 * k, d: 2.2, h: 3.6 - 0.7 * k }))
// Concrete path from the main N–S road to the east entrance
const PATH = { x0: C.x + FW - 0.5, x1: ROADS.mainNS.x0 - CURB_W, z0: GAP.z0, z1: GAP.z1 }

const pt = (r, a, y) => [C.x + r * Math.cos(a), y, C.z + r * Math.sin(a)]
const radial = (a) => [Math.cos(a), 0, Math.sin(a)]
const tangent = (a) => [-Math.sin(a), 0, Math.cos(a)] // toward increasing angle

/* ---------------- Seat geometry: flat position lists, one per material ---------------- */

// One quad (two triangles), wound so it faces `out`
function quad(buf, p0, p1, p2, p3, out) {
  const ux = p1[0] - p0[0], uy = p1[1] - p0[1], uz = p1[2] - p0[2]
  const vx = p2[0] - p0[0], vy = p2[1] - p0[1], vz = p2[2] - p0[2]
  const n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]
  const flip = n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0
  const tri = flip ? [p0, p2, p1, p0, p3, p2] : [p0, p1, p2, p0, p2, p3]
  tri.forEach((p) => buf.push(p[0], p[1], p[2]))
}
// Angle steps for a column: the same split at every radius (no T-junctions between tiers)
const arcSteps = (a0, a1) => {
  const n = Math.max(1, Math.ceil(((a1 - a0) * R_TOP) / 1.5))
  return Array.from({ length: n + 1 }, (_, i) => a0 + ((a1 - a0) * i) / n)
}
// Horizontal annulus-sector face r0 → r1 at height y
function ringTop(buf, r0, r1, a0, a1, y) {
  const as = arcSteps(a0, a1)
  for (let i = 0; i < as.length - 1; i++) {
    quad(buf, pt(r0, as[i], y), pt(r1, as[i], y), pt(r1, as[i + 1], y), pt(r0, as[i + 1], y), [0, 1, 0])
  }
}
// Vertical arc face at radius r, y0 → y1, facing away from the centre (dir 1) or toward it (-1)
function ringWall(buf, r, a0, a1, y0, y1, dir) {
  const as = arcSteps(a0, a1)
  for (let i = 0; i < as.length - 1; i++) {
    const n = radial((as[i] + as[i + 1]) / 2)
    quad(buf, pt(r, as[i], y0), pt(r, as[i + 1], y0), pt(r, as[i + 1], y1), pt(r, as[i], y1), [n[0] * dir, 0, n[2] * dir])
  }
}
// Vertical radial face at angle a, facing +tangent (dir 1) or -tangent (-1)
function radialWall(buf, a, r0, r1, y0, y1, dir) {
  const t = tangent(a)
  quad(buf, pt(r0, a, y0), pt(r1, a, y0), pt(r1, a, y1), pt(r0, a, y1), [t[0] * dir, 0, t[2] * dir])
}
// Small closed block (railing posts / rails): top, front, back, both ends
function ringBox(buf, r0, r1, a0, a1, y0, y1) {
  ringTop(buf, r0, r1, a0, a1, y1)
  ringWall(buf, r0, a0, a1, y0, y1, -1)
  ringWall(buf, r1, a0, a1, y0, y1, 1)
  radialWall(buf, a0, r0, r1, y0, y1, -1)
  radialWall(buf, a1, r0, r1, y0, y1, 1)
}
// Railing along an arc: posts every ~1.5 m + mid rail + top rail
function railing(buf, r0, r1, s0, s1, y, h) {
  const n = Math.max(1, Math.round(((s1 - s0) * r1) / 1.5))
  const half = 0.025 / r1
  for (let i = 0; i <= n; i++) {
    const am = s0 + ((s1 - s0) * i) / n
    ringBox(buf, r0, r1, am - half, am + half, y, y + h)
  }
  ringBox(buf, r0, r1, s0, s1, y + h, y + h + 0.05)
  ringBox(buf, r0 + 0.01, r1 - 0.01, s0, s1, y + h / 2, y + h / 2 + 0.035)
}

function seatBuffers() {
  const b = { row: [], edge: [], riser: [], aisle: [], wall: [], rail: [] }
  for (const { a, b: e, aisle } of COLUMNS) {
    for (const s of STEPS) {
      const yb = s.y0 === 0 ? G : s.y0
      const rh = (s.r0 + s.r1) / 2
      const ym = (s.y0 + s.y1) / 2
      if (s.kind === 'landing') {
        ringTop(b.aisle, s.r0, s.r1, a, e, s.y1)
      } else if (aisle && s.kind === 'row') {
        // the aisle climbs each thin row in two half-steps
        ringTop(b.aisle, s.r0, rh, a, e, ym)
        ringWall(b.aisle, s.r0, a, e, yb, ym, -1)
        ringTop(b.aisle, rh, s.r1, a, e, s.y1)
        ringWall(b.aisle, rh, a, e, ym, s.y1, -1)
      } else if (aisle) {
        ringTop(b.aisle, s.r0, s.r1, a, e, s.y1)
        ringWall(b.aisle, s.r0, a, e, yb, s.y1, -1)
      } else {
        ringWall(b.riser, s.r0, a, e, yb, s.y1, -1)
        ringTop(b.edge, s.r0, s.r0 + NOSE, a, e, s.y1)
        ringTop(b.row, s.r0 + NOSE, rh, a, e, s.y1)
        ringTop(b.row, rh, s.r1, a, e, s.y1)
        if (s.kind === 'row') {
          // the bit of the block's side left showing above an aisle's first half-step
          if (a !== A0) radialWall(b.riser, a, s.r0, rh, ym, s.y1, -1)
          if (e !== A1) radialWall(b.riser, e, s.r0, rh, ym, s.y1, 1)
        }
      }
    }
    ringWall(b.wall, R_TOP, a, e, G, TOP, 1) // outer back wall (inside COS's span it meets COS)
  }
  for (const [s0, s1] of LANDING_RAIL_SPANS) railing(b.rail, R_LAND + 0.06, R_LAND + 0.11, s0, s1, LAND_Y, 0.9)
  for (const [s0, s1] of BACK_RAIL_SPANS) railing(b.rail, R_TOP - 0.16, R_TOP - 0.11, s0, s1, TOP, 1.0)
  return b
}

function toGeometry(list) {
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3))
  g.computeVertexNormals()
  return g
}

/* ---------------- End walls: a radial profile (r, y) extruded across the wall ---------------- */

const WALL_PROFILE = [[R_IN, G], [R_TOP, G], [R_TOP, TOP + PARAPET], [R_LAND, LAND_Y + PARAPET], [R_IN, ROWS.rise + PARAPET]]
const COPING_PROFILE = [
  [R_IN, ROWS.rise + PARAPET],
  [R_LAND, LAND_Y + PARAPET],
  [R_TOP + 0.05, TOP + PARAPET],
  [R_TOP + 0.05, TOP + PARAPET + COPING],
  [R_LAND, LAND_Y + PARAPET + COPING],
  [R_IN, ROWS.rise + PARAPET + COPING],
]
// A0's wall lies on the -tangent side of its radial plane, A1's on the +tangent side
const END_WALLS = [
  { a: A0, side: -1 },
  { a: A1, side: 1 },
]
// local x = radial distance from the centre, y = up, z = tangential offset from the plane at `a`
function radialBasis(a) {
  const [ux, , uz] = radial(a)
  const [tx, , tz] = tangent(a)
  return new THREE.Matrix4()
    .makeBasis(new THREE.Vector3(ux, 0, uz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(tx, 0, tz))
    .setPosition(C.x, 0, C.z)
}
function profileGeometry(profile, a, z0, depth) {
  const shape = new THREE.Shape(profile.map(([r, y]) => new THREE.Vector2(r, y)))
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false })
  g.translate(0, 0, z0)
  g.applyMatrix4(radialBasis(a))
  return g
}
// Stage slab: outline in shape space (x, -z), extruded up from the ground (groups: caps, sides)
function stageGeometry() {
  const shape = new THREE.Shape(STAGE_OUTLINE.map(([x, z]) => new THREE.Vector2(x, -z)))
  const g = new THREE.ExtrudeGeometry(shape, { depth: ST.h - G, bevelEnabled: false })
  g.rotateX(-Math.PI / 2)
  g.translate(0, G, 0)
  return g
}

/* ---------------- Colliders ---------------- */

const hull = (pts) => new Float32Array(pts.flat())
const FRONT_H = 1.2 // collider front: well above the 0.24 m riser (the cart's ball would hop it)
const SEAT_SLICES = 24
const SEAT_HULLS = Array.from({ length: SEAT_SLICES }, (_, i) => {
  const a = A0 + ((A1 - A0) * i) / SEAT_SLICES
  const e = A0 + ((A1 - A0) * (i + 1)) / SEAT_SLICES
  return hull([a, e].flatMap((ang) => [pt(R_IN, ang, G), pt(R_IN, ang, FRONT_H), pt(R_LAND, ang, LAND_Y), pt(R_TOP, ang, TOP), pt(R_TOP, ang, G)]))
})
const wallPt = (a, r, y, z) => {
  const [tx, , tz] = tangent(a)
  return [C.x + r * Math.cos(a) + tx * z, y, C.z + r * Math.sin(a) + tz * z]
}
const WALL_HULLS = END_WALLS.map(({ a, side }) => hull([0, side * WALL_T].flatMap((z) => WALL_PROFILE.map(([r, y]) => wallPt(a, r, y, z)))))
const STAGE_HULL = hull(STAGE_OUTLINE.flatMap(([x, z]) => [[x, G, z], [x, ST.h, z]]))
const box = (x0, x1, y0, y1, z0, z1) => ({ x0, x1, y0, y1, z0, z1 })
const sideX = (side) => (side > 0 ? [C.x + FW, C.x + FW + SIDE.t] : [C.x - FW - SIDE.t, C.x - FW])
const wingX = (side, w) => (side > 0 ? [C.x + w.x, C.x + w.x + w.w] : [C.x - w.x - w.w, C.x - w.x])
// Every box-shaped solid of the stage end (drawn with these colours, collided as cuboids)
const BOXES = [
  // front steps: the collider is full stage height (a stepped body would let the cart hop up)
  { ...box(C.x - FRONT_STEPS.w / 2, C.x + FRONT_STEPS.w / 2, G, ST.h, APEX_Z - 0.12, APEX_Z + FRONT_STEPS.n * FRONT_STEPS.d), mat: null },
  { ...box(BACKDROP.x0, BACKDROP.x1, G, BACKDROP.h, BACKDROP.z0, BACKDROP.z1), mat: 'backdrop' },
  { ...box(BACKSTAGE.x0, BACKSTAGE.x1, G, BACKSTAGE.h, BACKSTAGE.z0, BACKSTAGE.z1), mat: 'backstage' },
  ...[-1, 1].flatMap((side) => [
    { ...box(...sideX(side), G, SIDE.hNorth, SIDE.z0, GAP.z0), mat: 'white' },
    { ...box(...sideX(side), G, SIDE.hSouth, GAP.z1, SIDE.z1), mat: 'white' },
    ...WINGS.map((w) => ({ ...box(...wingX(side, w), G, w.h, STAGE_BACK + w.z, STAGE_BACK + w.z + w.d), mat: 'white' })),
  ]),
]

/* ---------------- Pieces ---------------- */

// Flat-roofed pavilion on four columns over an aisle top (frame: local x = radial, z = tangent)
function Pavilion({ a, mats }) {
  const { r0, r1, w, slabT, clear } = PAV
  const rm = (r0 + r1) / 2
  const yU = LAND_Y + clear
  const cols = [r0 + 0.35, r1 - 0.35].flatMap((r) => [-1, 1].map((s) => [r, s * (w / 2 - 0.35)]))
  return (
    <group position={[C.x, 0, C.z]} rotation={[0, -a, 0]}>
      <mesh position={[rm, yU + slabT / 2, 0]} material={mats.pavilion}>
        <boxGeometry args={[r1 - r0, slabT, w]} />
      </mesh>
      {cols.map(([r, z], i) => {
        const yb = heightAt(Math.hypot(r, z))
        return (
          <mesh key={i} position={[r, (yb + yU) / 2, z]} material={mats.column}>
            <boxGeometry args={[0.28, yU - yb, 0.28]} />
          </mesh>
        )
      })}
      {/* two small dark rooftop boxes (as on the real one) */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[rm, yU + slabT + 0.2, s * 1.2]} material={mats.dark}>
          <boxGeometry args={[0.6, 0.4, 0.6]} />
        </mesh>
      ))}
    </group>
  )
}

function Box({ x0, x1, y0, y1, z0, z1, material }) {
  return (
    <mesh position={[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]} material={material}>
      <boxGeometry args={[x1 - x0, y1 - y0, z1 - z0]} />
    </mesh>
  )
}

export default function OpenAirTheatre() {
  const geo = useMemo(() => {
    const b = seatBuffers()
    return {
      ...Object.fromEntries(Object.entries(b).map(([k, list]) => [k, toGeometry(list)])),
      walls: END_WALLS.map(({ a, side }) => profileGeometry(WALL_PROFILE, a, side > 0 ? 0 : -WALL_T, WALL_T)),
      copings: END_WALLS.map(({ a, side }) => profileGeometry(COPING_PROFILE, a, side > 0 ? -0.05 : -WALL_T - 0.05, WALL_T + 0.1)),
      stage: stageGeometry(),
      orchestra: new THREE.CircleGeometry(R_IN + 0.1, 72),
    }
  }, [])
  const mats = useMemo(() => {
    const std = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.92, flatShading: true, ...extra })
    return {
      row: std('#f0a08d'),
      edge: std('#fbe6de'),
      riser: std('#d4806d'),
      aisle: std('#cfceca'),
      wall: std('#e2dfd7'),
      coping: std('#f1efe9'),
      rail: std('#1f2023', { metalness: 0.3, roughness: 0.5 }),
      pavilion: std('#d7d6d1'),
      column: std('#ebeae5'),
      dark: std('#2b2c30', { roughness: 0.6 }),
      floor: std('#d5d3ce', { flatShading: false }),
      stageTop: std('#6f7177'),
      stageSide: std('#d9d7d1'),
      backdrop: std('#e8dfcc'),
      sign: std('#151515', { roughness: 0.6 }),
      white: std('#f1f0eb'),
      backstage: std('#d8d6cf'),
      backRoof: std('#717379'),
    }
  }, [])
  useEffect(
    () => () => {
      Object.values(geo).flat().forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => m.dispose())
    },
    [geo, mats]
  )

  return (
    <group name="openAirTheatre">
      {/* ---- Floor (round front + the strip between the side walls), path from the main road ---- */}
      <mesh geometry={geo.orchestra} material={mats.floor} rotation={[-Math.PI / 2, 0, 0]} position={[C.x, Y.paving, C.z]} />
      <mesh material={mats.floor} rotation={[-Math.PI / 2, 0, 0]} position={[C.x, Y.paving, (SIDE.z0 + SIDE.z1) / 2]}>
        <planeGeometry args={[2 * FW, SIDE.z1 - SIDE.z0]} />
      </mesh>
      <mesh material={mats.floor} rotation={[-Math.PI / 2, 0, 0]} position={[(PATH.x0 + PATH.x1) / 2, Y.paving, (PATH.z0 + PATH.z1) / 2]}>
        <planeGeometry args={[PATH.x1 - PATH.x0, PATH.z1 - PATH.z0]} />
      </mesh>

      {/* ---- Seats, aisles, landing, broad rows, back wall, railings ---- */}
      {['row', 'edge', 'riser', 'aisle', 'wall', 'rail'].map((k) => (
        <mesh key={k} geometry={geo[k]} material={mats[k]} />
      ))}
      {geo.walls.map((g, i) => (
        <mesh key={`w${i}`} geometry={g} material={mats.wall} />
      ))}
      {geo.copings.map((g, i) => (
        <mesh key={`c${i}`} geometry={g} material={mats.coping} />
      ))}
      {AISLE_ANGLES.map((a, i) => (
        <Pavilion key={i} a={a} mats={mats} />
      ))}

      {/* ---- Stage (curved front, dark top), front steps, wings, side walls, backdrop, backstage ---- */}
      <mesh geometry={geo.stage} material={[mats.stageTop, mats.stageSide]} />
      {Array.from({ length: FRONT_STEPS.n }, (_, j) => (
        <Box
          key={`fs${j}`}
          x0={C.x - FRONT_STEPS.w / 2}
          x1={C.x + FRONT_STEPS.w / 2}
          y0={G}
          y1={(ST.h * (FRONT_STEPS.n - j)) / (FRONT_STEPS.n + 1)}
          z0={j === 0 ? APEX_Z - 0.12 : APEX_Z + j * FRONT_STEPS.d}
          z1={APEX_Z + (j + 1) * FRONT_STEPS.d}
          material={mats.row}
        />
      ))}
      {BOXES.filter((b) => b.mat).map((b, i) => (
        <Box key={`b${i}`} {...b} material={mats[b.mat]} />
      ))}
      <Box x0={BACKSTAGE.x0 - 0.3} x1={BACKSTAGE.x1 + 0.3} y0={BACKSTAGE.h} y1={BACKSTAGE.h + 0.25} z0={BACKSTAGE.z0} z1={BACKSTAGE.z1} material={mats.backRoof} />
      <Box x0={BACKDROP.x0 - 0.05} x1={BACKDROP.x1 + 0.05} y0={BACKDROP.h} y1={BACKDROP.h + 0.12} z0={BACKDROP.z0 - 0.05} z1={BACKDROP.z1 + 0.05} material={mats.coping} />
      {/* black name board on the backdrop */}
      <Box x0={C.x - 3.3} x1={C.x + 3.3} y0={3.6} y1={4.4} z0={STAGE_BACK} z1={STAGE_BACK + 0.06} material={mats.sign} />
      <Suspense fallback={null}>
        <Text font={FONT} fontSize={0.5} letterSpacing={0.14} color="#f4f1ea" anchorX="center" anchorY="middle" position={[C.x, 4.0, STAGE_BACK + 0.07]}>
          OPEN AIR THEATRE
        </Text>
      </Suspense>

      {/* ---- Fixed colliders ---- */}
      <RigidBody type="fixed" colliders={false}>
        {SEAT_HULLS.map((pts, i) => (
          <ConvexHullCollider key={`s${i}`} args={[pts]} />
        ))}
        {WALL_HULLS.map((pts, i) => (
          <ConvexHullCollider key={`w${i}`} args={[pts]} />
        ))}
        <ConvexHullCollider args={[STAGE_HULL]} />
        {BOXES.map(({ x0, x1, y0, y1, z0, z1 }, i) => (
          <CuboidCollider key={`b${i}`} args={[(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]} position={[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]} />
        ))}
      </RigidBody>
    </group>
  )
}
