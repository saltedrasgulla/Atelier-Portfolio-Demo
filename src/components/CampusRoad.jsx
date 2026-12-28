/* Campus road network (Vibhu's top-down map "multiverse (tiet)", coordinates in
   src/data/campusLayout.js).
   - Major roads (2026-12-28 brief, from his night photo of a campus road): weathered charcoal
     tarmac with tyre tracks, low 3D concrete curbs (visual only: no colliders, the cart never
     snags), a faint gutter shadow along each curb, off-white shoulder lines and dashed centre
     lines that stop short of every junction (no stop lines: removed the same day, Vibhu didn't
     want the extra bars at the junctions). Textures and merged geometry come from
     campusRoadKit.js; one draw call per layer.
   - East arm past the bollards (unchanged): the Red Road (dashed white centre line), a brown
     verge and the cream walkway.
   All flat surfaces sit on the ground plane's layers (Y); the ground collider carries the cart. */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Y, ROADS, RED_STRIP, COS, PARKING_PAD_POS } from '../data/campusLayout'
import { makeTarmacTextures, makeCurbTexture, makePaintTexture, makeGutterTexture, flatQuads, curbGeometry } from './campusRoadKit'

// ---------------------------------------------------------------------------
// Major roads: layout
// ---------------------------------------------------------------------------

const CURB = { w: 0.2, h: 0.08, joint: 1.2 } // 20 cm wide, 8 cm above the tarmac, a block every 1.2 m
const GUTTER_W = 0.14
const EDGE_LINE = { inset: 0.28, w: 0.11 } // shoulder line, this far in from the curb
const CENTRE = { w: 0.12, dash: 2.2, gap: 2.6, clear: 1.0 } // dashes stop `clear` m before a junction
const PAINT_TILE = 3 // metres per repeat of the paint-wear texture
const TARMAC = { roughness: 0.9, bumpScale: 0.6 }
const PAINT = { color: '#d8d5cc', roughness: 0.86 }
const CURB_MAT = { roughness: 0.92 }
const GUTTER = { color: '#1a1b1e', opacity: 0.42 }

// Curb cross-section: [metres out from the road edge, height], road-side foot → rounded front
// arris → top → small back chamfer → back foot. The foot sits on the ground under the tarmac.
const yb = Y.ground
const yt = Y.road + CURB.h
const CURB_PROFILE = [
  [0, yb],
  [0, yt - 0.022],
  [0.0065, yt - 0.0065],
  [0.022, yt],
  [CURB.w - 0.012, yt],
  [CURB.w, yt - 0.012],
  [CURB.w, yb],
]

const { mainNS: NS, mainEW: EW, westNS: WNS, cosSpur: SPUR, upperEast: UE } = ROADS
const PAD = PARKING_PAD_POS
const DRIVE = [PAD.z - PAD.size / 2, PAD.z + PAD.size / 2] // driveway mouth on the main road's west edge
const span = (r, axis) => (axis === 'x' ? [r.x0, r.x1] : [r.z0, r.z1])
const grow = ([a, b], d = CURB.w) => [a - d, b + d]
const mid = ([a, b]) => (a + b) / 2
// Where the COS plaza's paving starts along the line x (the spur runs north into it)
const plazaZ = (x) => COS.centre.z + Math.sqrt(COS.plazaR ** 2 - (x - COS.centre.x) ** 2)

// [a, b] minus the break intervals → the open stretches
function openStretches(a, b, breaks = []) {
  const out = []
  let cur = a
  for (const [s, e] of [...breaks].sort((p, q) => p[0] - q[0])) {
    if (e <= cur || s >= b) continue
    if (s > cur) out.push([cur, s])
    cur = Math.max(cur, e)
  }
  if (b > cur) out.push([cur, b])
  return out.filter(([s, e]) => e - s > 0.01)
}

// Every road edge. axis = the direction it runs, at = the edge, dir = +1 if the asphalt lies on
// the + side of `at`. lineBreaks = junction / driveway mouths (shoulder line + gutter stop there).
// curbBreaks = the same, widened by a curb width wherever the crossing road's own curbs come up
// to this edge (they own the corners; the main N–S road is the through road at the crossroads).
const SIDES = [
  // Main N–S (both ends at the world edge)
  { axis: 'z', at: NS.x0, dir: 1, a: NS.z0, b: NS.z1, lineBreaks: [span(EW, 'z'), DRIVE], curbBreaks: [grow(span(EW, 'z')), DRIVE] },
  { axis: 'z', at: NS.x1, dir: -1, a: NS.z0, b: NS.z1, lineBreaks: [span(UE, 'z'), span(EW, 'z')], curbBreaks: [grow(span(UE, 'z')), grow(span(EW, 'z'))] },
  // Main E–W (west end at the world edge; the east end stays open to the bollards / Red Road,
  // lines stop 1 m short of it)
  { axis: 'x', at: EW.z0, dir: 1, a: EW.x0, b: EW.x1, lineB: EW.x1 - 1, lineBreaks: [span(SPUR, 'x'), span(NS, 'x')], curbBreaks: [grow(span(SPUR, 'x')), span(NS, 'x')] },
  { axis: 'x', at: EW.z1, dir: -1, a: EW.x0, b: EW.x1, lineB: EW.x1 - 1, lineBreaks: [span(WNS, 'x'), span(NS, 'x')], curbBreaks: [grow(span(WNS, 'x')), span(NS, 'x')] },
  // West N–S (from the main E–W road south to the world edge)
  { axis: 'z', at: WNS.x0, dir: 1, a: WNS.z0, b: WNS.z1 },
  { axis: 'z', at: WNS.x1, dir: -1, a: WNS.z0, b: WNS.z1 },
  // COS spur: curbs end flush with the plaza paving (open into the plaza), lines 0.5 m short of it
  { axis: 'z', at: SPUR.x0, dir: 1, a: plazaZ(SPUR.x0 - CURB.w / 2), b: SPUR.z1, lineA: plazaZ(SPUR.x0) + 0.5 },
  { axis: 'z', at: SPUR.x1, dir: -1, a: plazaZ(SPUR.x1 + CURB.w / 2), b: SPUR.z1, lineA: plazaZ(SPUR.x1) + 0.5 },
  // Upper East (from the main N–S road east to the world edge)
  { axis: 'x', at: UE.z0, dir: 1, a: UE.x0, b: UE.x1 },
  { axis: 'x', at: UE.z1, dir: -1, a: UE.x0, b: UE.x1 },
]

const CURB_RUNS = SIDES.flatMap((s) => openStretches(s.a, s.b, s.curbBreaks ?? s.lineBreaks).map(([a, b]) => ({ ...s, a, b })))

// Gutter shadow on the tarmac beside every curb run (v 0 against the curb)
const GUTTER_QUADS = CURB_RUNS.map((r) => ({
  axis: r.axis,
  a: r.a,
  b: r.b,
  c0: r.at,
  c1: r.at + r.dir * GUTTER_W,
  uv: (t, c) => [0.5, Math.abs(c - r.at) / GUTTER_W],
}))

// Painted strip: long direction `axis`, along a → b, across c0 → c1
const paintStrip = (axis, a, b, c0, c1) => ({
  axis,
  a,
  b,
  c0: Math.min(c0, c1),
  c1: Math.max(c0, c1),
  uv: (t, c) => [(t - a) / PAINT_TILE, (c - Math.min(c0, c1)) / Math.abs(c1 - c0)],
})

// Shoulder lines
const EDGE_IN = EDGE_LINE.inset + EDGE_LINE.w
const EDGE_STRIPS = SIDES.flatMap((s) =>
  openStretches(s.lineA ?? s.a, s.lineB ?? s.b, s.lineBreaks).map(([a, b]) =>
    paintStrip(s.axis, a, b, s.at + s.dir * EDGE_LINE.inset, s.at + s.dir * EDGE_IN)
  )
)

// Dashed centre lines, one arm per stretch between junctions (pattern centred in each arm)
const CLEAR = CENTRE.clear
const WEST_JUNCTIONS = [WNS.x0, SPUR.x1] // the west N–S and COS spur T-junctions overlap along x
const ARMS = [
  { axis: 'z', at: mid(span(NS, 'x')), a: NS.z0, b: NS.z1, breaks: [grow(span(UE, 'z'), CLEAR), grow(span(EW, 'z'), CLEAR)] },
  { axis: 'x', at: mid(span(EW, 'z')), a: EW.x0, b: EW.x1 - CLEAR, breaks: [grow(WEST_JUNCTIONS, CLEAR), grow(span(NS, 'x'), CLEAR)] },
  { axis: 'z', at: mid(span(WNS, 'x')), a: WNS.z0 + CLEAR, b: WNS.z1 },
  { axis: 'z', at: mid(span(SPUR, 'x')), a: plazaZ(mid(span(SPUR, 'x'))) + 0.5, b: SPUR.z1 - CLEAR },
  { axis: 'x', at: mid(span(UE, 'z')), a: UE.x0 + CLEAR, b: UE.x1 },
]
const period = CENTRE.dash + CENTRE.gap
const DASH_STRIPS = ARMS.flatMap((arm) =>
  openStretches(arm.a, arm.b, arm.breaks).flatMap(([a, b]) => {
    const n = Math.floor((b - a + CENTRE.gap) / period)
    if (n < 1) return []
    const start = a + (b - a - (n * CENTRE.dash + (n - 1) * CENTRE.gap)) / 2
    return Array.from({ length: n }, (_, i) => {
      const d0 = start + i * period
      return paintStrip(arm.axis, d0, d0 + CENTRE.dash, arm.at - CENTRE.w / 2, arm.at + CENTRE.w / 2)
    })
  })
)

const PAINT_QUADS = [...EDGE_STRIPS, ...DASH_STRIPS]

// Tarmac pieces (never overlapping: the main N–S road owns the crossroads box). `along` = travel
// direction; the texture spans the road's width once and repeats along it in world metres, so
// the grain is never stretched and continues across the split main E–W pieces.
const TARMAC_PIECES = [
  { ...NS, along: 'z' },
  { ...EW, x1: NS.x0, along: 'x' },
  { ...EW, x0: NS.x1, along: 'x' },
  { ...WNS, along: 'z' },
  { ...SPUR, along: 'z' },
  { ...UE, along: 'x' },
  // Parking-pad driveway apron (pad → main N–S road); a 6 m tile so its grain matches the roads
  { x0: PAD.x + PAD.size / 2, x1: NS.x0, z0: DRIVE[0], z1: DRIVE[1], along: 'x', tile: 6 },
]
const TARMAC_QUADS = TARMAC_PIECES.map((r) => {
  const [a, b] = span(r, r.along)
  const [c0, c1] = span(r, r.along === 'x' ? 'z' : 'x')
  const tile = r.tile ?? c1 - c0
  return { axis: r.along, a, b, c0, c1, uv: (t, cc) => [(cc - c0) / tile, t / tile] }
})

// ---------------------------------------------------------------------------
// Major roads: components (built once, disposed on unmount)
// ---------------------------------------------------------------------------

// Disposes every geometry / material / texture in `parts` on unmount (or when rebuilt)
function useDisposeAll(parts) {
  useEffect(() => () => Object.values(parts).forEach((x) => x.dispose?.()), [parts])
}

// Tarmac surfaces
function RoadSegments({ quads }) {
  const p = useMemo(() => {
    const tex = makeTarmacTextures()
    return {
      geometry: flatQuads(quads, Y.road),
      material: new THREE.MeshStandardMaterial({
        map: tex.map,
        roughnessMap: tex.roughness,
        bumpMap: tex.roughness,
        bumpScale: TARMAC.bumpScale,
        roughness: TARMAC.roughness,
        metalness: 0,
      }),
      map: tex.map,
      roughnessMap: tex.roughness,
    }
  }, [quads])
  useDisposeAll(p)
  return <mesh geometry={p.geometry} material={p.material} receiveShadow />
}

// Low concrete curbs (visual only) + the faint gutter shadow beside them
function RoadCurbs({ runs, gutters }) {
  const p = useMemo(() => {
    const map = makeCurbTexture()
    const alpha = makeGutterTexture()
    return {
      curbGeo: curbGeometry(runs, CURB_PROFILE, CURB.joint),
      curbMat: new THREE.MeshStandardMaterial({ map, roughness: CURB_MAT.roughness, metalness: 0 }),
      map,
      gutterGeo: flatQuads(gutters, Y.line),
      gutterMat: new THREE.MeshBasicMaterial({ color: GUTTER.color, alphaMap: alpha, transparent: true, opacity: GUTTER.opacity, depthWrite: false }),
      alpha,
    }
  }, [runs, gutters])
  useDisposeAll(p)
  return (
    <>
      <mesh geometry={p.curbGeo} material={p.curbMat} castShadow receiveShadow />
      <mesh geometry={p.gutterGeo} material={p.gutterMat} />
    </>
  )
}

// Shoulder lines and centre dashes
function RoadMarkings({ quads }) {
  const p = useMemo(() => {
    const alpha = makePaintTexture()
    return {
      geometry: flatQuads(quads, Y.line),
      material: new THREE.MeshStandardMaterial({ color: PAINT.color, roughness: PAINT.roughness, metalness: 0, alphaMap: alpha, transparent: true, depthWrite: false }),
      alpha,
    }
  }, [quads])
  useDisposeAll(p)
  return <mesh geometry={p.geometry} material={p.material} receiveShadow />
}

// ---------------------------------------------------------------------------
// East arm: Red Road strip (unchanged)
// ---------------------------------------------------------------------------

const RED_ROAD = '#d65a62'
const RED_EDGE = '#e98a90'
const VERGE = '#b5754f'
const WALKWAY = '#efe0b0'
const WALK_EDGE = '#c4c2bc'
const LINE = '#f4f1ea'
const DASH = { len: 1.0, gap: 1.4, w: 0.12 }

const flat = [-Math.PI / 2, 0, 0]

// Flat rectangle on layer y
function Rect({ x0, x1, z0, z1, y, color }) {
  return (
    <mesh rotation={flat} position={[(x0 + x1) / 2, y, (z0 + z1) / 2]}>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
      <meshStandardMaterial color={color} roughness={0.95} />
    </mesh>
  )
}

export default function CampusRoad() {
  const { x0 } = RED_STRIP
  const red = RED_STRIP.redRoad
  const walk = RED_STRIP.walkway
  const redMid = (red.z0 + red.z1) / 2

  // Red Road centre-line dashes: one instanced mesh
  const dashes = useMemo(() => {
    const count = Math.floor((red.x1 - x0) / (DASH.len + DASH.gap))
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(DASH.len, DASH.w),
      new THREE.MeshStandardMaterial({ color: LINE, roughness: 0.9 }),
      count
    )
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...flat))
    const one = new THREE.Vector3(1, 1, 1)
    for (let i = 0; i < count; i++) {
      const x = x0 + DASH.gap / 2 + DASH.len / 2 + i * (DASH.len + DASH.gap)
      m.compose(new THREE.Vector3(x, Y.line, redMid), q, one)
      mesh.setMatrixAt(i, m)
    }
    return mesh
  }, [x0, red.x1, redMid])
  useEffect(
    () => () => {
      dashes.geometry.dispose()
      dashes.material.dispose()
    },
    [dashes]
  )

  return (
    <group>
      {/* Major roads: tarmac, curbs + gutter shadow, painted markings */}
      <RoadSegments quads={TARMAC_QUADS} />
      <RoadCurbs runs={CURB_RUNS} gutters={GUTTER_QUADS} />
      <RoadMarkings quads={PAINT_QUADS} />

      {/* East arm: Red Road (south lane) */}
      <Rect x0={x0} x1={red.x1} z0={red.z0} z1={red.z1} y={Y.road} color={RED_ROAD} />
      {[red.z0 + 0.1, red.z1 - 0.1].map((z) => (
        <Rect key={z} x0={x0} x1={red.x1} z0={z - 0.06} z1={z + 0.06} y={Y.line} color={RED_EDGE} />
      ))}
      <primitive object={dashes} />
      {/* Brown verge / planter border, then the cream walkway with grey edging */}
      <Rect x0={x0} x1={RED_STRIP.verge.x1} z0={RED_STRIP.verge.z0} z1={RED_STRIP.verge.z1} y={Y.road} color={VERGE} />
      <Rect x0={x0} x1={walk.x1} z0={walk.z0} z1={walk.z1} y={Y.road} color={WALKWAY} />
      {[walk.z0 + 0.08, walk.z1 - 0.08].map((z) => (
        <Rect key={z} x0={x0} x1={walk.x1} z0={z - 0.08} z1={z + 0.08} y={Y.line} color={WALK_EDGE} />
      ))}
    </group>
  )
}
