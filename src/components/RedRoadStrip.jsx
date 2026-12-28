/* East arm past the bollards (2026-12-28 brief, from Vibhu's night photo of the Thapar Red Road),
   at the Skywalk's "architectural maquette" level: matte, soft-toned, no plastic.
   - Red Road: earthy terracotta cycle track with powdery mottling, faint transverse expansion
     joints every 3.75 m, solid off-white border strips along both edges and a weathered dashed
     centre line.
   - Soil planter bed on the strip between the Red Road and the walkway: low concrete edging
     (visual only, no colliders) framing a gently crowned, noise-sculpted earth surface with
     scattered clods and pebbles. Soil only for now: no plants yet.
   - Cream walkway with grey edging (unchanged).
   Everything is built once and disposed on unmount; no per-frame work. Layout in
   src/data/campusLayout.js (RED_STRIP). */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Y, RED_STRIP } from '../data/campusLayout'
import { seeded, valueNoise2D, makeRedRoadTextures, makeSoilTextures, makeCurbTexture, makePaintTexture, flatQuads, curbGeometry } from './campusRoadKit'

const X0 = RED_STRIP.x0
const RED = RED_STRIP.redRoad
const BED = { x0: X0, x1: RED_STRIP.verge.x1, z0: RED_STRIP.verge.z0, z1: RED_STRIP.verge.z1 }
const WALK = RED_STRIP.walkway

// ---------------------------------------------------------------------------
// Red Road
// ---------------------------------------------------------------------------

const RED_TILE = 3.75 // metres per texture repeat = the expansion-joint spacing
// bumpScale: three r185 normalises bump derivatives, so the brief's 0.005 would be invisible;
// 0.3 gives the same "barely there" grain and joint groove
const RED_MAT = { roughness: 0.92, bumpScale: 0.3 }
const BORDER = { w: 0.14, color: '#d4cfc2', roughness: 0.88 }
const DASH = { len: 1.0, gap: 1.4, w: 0.12, color: '#d8d3c6', roughness: 0.86 }
const PAINT_TILE = 3

const redUv = (t, c) => [(c - RED.z0) / RED_TILE, t / RED_TILE]
const RED_QUAD = [{ axis: 'x', a: X0, b: RED.x1, c0: RED.z0, c1: RED.z1, uv: redUv }]
const BORDER_QUADS = [
  { axis: 'x', a: X0, b: RED.x1, c0: RED.z0, c1: RED.z0 + BORDER.w, uv: redUv },
  { axis: 'x', a: X0, b: RED.x1, c0: RED.z1 - BORDER.w, c1: RED.z1, uv: redUv },
]
const DASH_QUADS = (() => {
  const mid = (RED.z0 + RED.z1) / 2
  const count = Math.floor((RED.x1 - X0) / (DASH.len + DASH.gap))
  return Array.from({ length: count }, (_, i) => {
    const a = X0 + DASH.gap / 2 + i * (DASH.len + DASH.gap)
    const c0 = mid - DASH.w / 2
    return { axis: 'x', a, b: a + DASH.len, c0, c1: c0 + DASH.w, uv: (t, c) => [(t - a) / PAINT_TILE, (c - c0) / DASH.w] }
  })
})()

// Disposes every geometry / material / texture in `parts` on unmount (or when rebuilt)
function useDisposeAll(parts) {
  useEffect(() => () => Object.values(parts).forEach((x) => x?.dispose?.()), [parts])
}

function RedRoad() {
  const p = useMemo(() => {
    const tex = makeRedRoadTextures()
    const paint = makePaintTexture()
    return {
      roadGeo: flatQuads(RED_QUAD, Y.road),
      roadMat: new THREE.MeshStandardMaterial({
        map: tex.map,
        roughnessMap: tex.roughness,
        bumpMap: tex.roughness,
        bumpScale: RED_MAT.bumpScale,
        roughness: RED_MAT.roughness,
        metalness: 0,
      }),
      // Solid off-white border strips: the joints' groove carries on across them (bump only)
      borderGeo: flatQuads(BORDER_QUADS, Y.line),
      borderMat: new THREE.MeshStandardMaterial({
        color: BORDER.color,
        roughness: BORDER.roughness,
        metalness: 0,
        bumpMap: tex.roughness,
        bumpScale: RED_MAT.bumpScale,
      }),
      dashGeo: flatQuads(DASH_QUADS, Y.line),
      dashMat: new THREE.MeshStandardMaterial({ color: DASH.color, roughness: DASH.roughness, metalness: 0, alphaMap: paint, transparent: true, depthWrite: false }),
      map: tex.map,
      roughnessMap: tex.roughness,
      paint,
    }
  }, [])
  useDisposeAll(p)
  return (
    <>
      <mesh geometry={p.roadGeo} material={p.roadMat} receiveShadow />
      <mesh geometry={p.borderGeo} material={p.borderMat} receiveShadow />
      <mesh geometry={p.dashGeo} material={p.dashMat} receiveShadow />
    </>
  )
}

// ---------------------------------------------------------------------------
// Soil planter bed
// ---------------------------------------------------------------------------

// Concrete edging: 12 cm wide, 7 cm above the road surface, a block joint every metre
const EDGING = { w: 0.12, h: 0.07, joint: 1.0, tint: '#f3f1ec', roughness: 0.92 }
// Soil: tucked 1.5 cm below the edging top at the rim, crowned 2.5–4 cm in the middle.
// bumpScale: unitless in three r185 (see RED_MAT); 0.9 ≈ the brief's "clearly gritty" 0.018
// Mesh detail and clod count scale with the bed's size: a vertex every 25 cm along and 6 cm across
// (at least 10 rows), 12 clods per m²
const SOIL = { tile: 1.2, tuck: 0.015, crown: [0.025, 0.04], taper: 0.3, segLen: 0.25, segWid: 0.06, roughness: 0.97, bumpScale: 0.9 }
const CLODS = { perSqMetre: 12, stoneShare: 0.35 }
// Earth and stone tints, lifted for ACES like the soil texture (brief tones #3d2d21 → #6b5441, #7c766c)
const EARTH_TINTS = ['#7a634f', '#8d735c', '#9a806b', '#6d594a']
const STONE_TINTS = ['#a9a297', '#b8b2a6', '#9b968d']

const eTop = Y.road + EDGING.h
const ew = EDGING.w
// Cross-section from the outer foot over the softened top to the inner foot (s = metres into the bed)
const EDGING_PROFILE = [
  [0, Y.ground],
  [0, eTop - 0.012],
  [0.004, eTop - 0.004],
  [0.012, eTop],
  [ew - 0.012, eTop],
  [ew - 0.004, eTop - 0.004],
  [ew, eTop - 0.012],
  [ew, Y.ground],
]
// Both long sides run the full length; the two end pieces fit between them
const EDGING_RUNS = [
  { axis: 'x', at: BED.z1, dir: 1, a: BED.x0, b: BED.x1 }, // Red Road side
  { axis: 'x', at: BED.z0, dir: -1, a: BED.x0, b: BED.x1 }, // walkway side
  { axis: 'z', at: BED.x0, dir: -1, a: BED.z0 + ew, b: BED.z1 - ew }, // west end (bollards)
  { axis: 'z', at: BED.x1, dir: 1, a: BED.z0 + ew, b: BED.z1 - ew }, // east end
]
// Soil inside the edging
const IN = { x0: BED.x0 + ew, x1: BED.x1 - ew, z0: BED.z0 + ew, z1: BED.z1 - ew }
const rimY = eTop - SOIL.tuck

const noise = valueNoise2D(305)
const smoothstep = (t) => {
  const k = Math.min(1, Math.max(0, t))
  return k * k * (3 - 2 * k)
}

// Soil height: a low crown across the bed (zero at the rim), a slow wander in crown height along
// it, small organic lumps, all eased to the rim height at the edging. Multi-octave value noise:
// no repeating sine grid.
function soilHeight(x, z) {
  const t = (z - IN.z0) / (IN.z1 - IN.z0)
  const across = Math.max(0, 4 * t * (1 - t))
  const ends = smoothstep((x - IN.x0) / SOIL.taper) * smoothstep((IN.x1 - x) / SOIL.taper)
  const [c0, c1] = SOIL.crown
  const crown = c0 + (c1 - c0) * (0.5 + 0.5 * noise(x * 0.45, 3.7, 3))
  const lumps = 0.008 * noise(x * 1.8, z * 1.8 + 11, 3)
  return rimY + (crown + lumps) * across * ends
}

function soilGeometry() {
  const L = IN.x1 - IN.x0
  const W = IN.z1 - IN.z0
  const g = new THREE.PlaneGeometry(L, W, Math.max(1, Math.round(L / SOIL.segLen)), Math.max(10, Math.round(W / SOIL.segWid)))
  g.rotateX(-Math.PI / 2)
  g.translate((IN.x0 + IN.x1) / 2, 0, (IN.z0 + IN.z1) / 2)
  const pos = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    pos.setY(i, soilHeight(x, z))
    uv.setXY(i, x / SOIL.tile, -z / SOIL.tile) // world-planar, so the 1.2 m texture keeps its scale
  }
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}

// Clods and pebbles half-sunk into the soil, one instanced draw call
function clodMesh() {
  const rand = seeded(1234)
  const geo = new THREE.IcosahedronGeometry(1, 0)
  const mat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, metalness: 0, flatShading: true })
  const count = Math.round((IN.x1 - IN.x0) * (IN.z1 - IN.z0) * CLODS.perSqMetre)
  const mesh = new THREE.InstancedMesh(geo, mat, count)
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const p = new THREE.Vector3()
  const s = new THREE.Vector3()
  const col = new THREE.Color()
  for (let i = 0; i < count; i++) {
    const w = 0.03 + rand() * 0.05
    const d = w * (0.7 + rand() * 0.3)
    const h = 0.015 + rand() * 0.02
    const margin = w / 2 + 0.012
    const x = IN.x0 + margin + rand() * (IN.x1 - IN.x0 - 2 * margin)
    const z = IN.z0 + margin + rand() * (IN.z1 - IN.z0 - 2 * margin)
    p.set(x, soilHeight(x, z) + h * 0.15, z)
    e.set((rand() - 0.5) * 0.5, rand() * Math.PI * 2, (rand() - 0.5) * 0.5)
    q.setFromEuler(e)
    s.set(w / 2, h / 2, d / 2)
    m.compose(p, q, s)
    mesh.setMatrixAt(i, m)
    const stone = rand() < CLODS.stoneShare
    const tints = stone ? STONE_TINTS : EARTH_TINTS
    mesh.setColorAt(i, col.set(tints[Math.floor(rand() * tints.length)]))
  }
  mesh.instanceMatrix.needsUpdate = true
  mesh.instanceColor.needsUpdate = true
  mesh.computeBoundingSphere()
  return { mesh, geo, mat }
}

function SoilPlanterBed() {
  const p = useMemo(() => {
    const soil = makeSoilTextures()
    const curbMap = makeCurbTexture()
    const clods = clodMesh()
    return {
      soilGeo: soilGeometry(),
      soilMat: new THREE.MeshStandardMaterial({
        map: soil.map,
        bumpMap: soil.bump,
        bumpScale: SOIL.bumpScale,
        roughness: SOIL.roughness,
        metalness: 0,
      }),
      soilMap: soil.map,
      soilBump: soil.bump,
      edgingGeo: curbGeometry(EDGING_RUNS, EDGING_PROFILE, EDGING.joint),
      edgingMat: new THREE.MeshStandardMaterial({ map: curbMap, color: EDGING.tint, roughness: EDGING.roughness, metalness: 0 }),
      curbMap,
      clods: clods.mesh,
      clodGeo: clods.geo,
      clodMat: clods.mat,
    }
  }, [])
  useDisposeAll(p)
  return (
    <>
      <mesh geometry={p.soilGeo} material={p.soilMat} receiveShadow />
      <mesh geometry={p.edgingGeo} material={p.edgingMat} castShadow receiveShadow />
      <primitive object={p.clods} />
    </>
  )
}

// ---------------------------------------------------------------------------
// Cream walkway (unchanged)
// ---------------------------------------------------------------------------

const WALKWAY = '#efe0b0'
const WALK_EDGE = '#c4c2bc'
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

export default function RedRoadStrip() {
  return (
    <group>
      <RedRoad />
      <SoilPlanterBed />
      <Rect x0={X0} x1={WALK.x1} z0={WALK.z0} z1={WALK.z1} y={Y.road} color={WALKWAY} />
      {[WALK.z0 + 0.08, WALK.z1 - 0.08].map((z) => (
        <Rect key={z} x0={X0} x1={WALK.x1} z0={z - 0.08} z1={z + 0.08} y={Y.line} color={WALK_EDGE} />
      ))}
    </group>
  )
}
