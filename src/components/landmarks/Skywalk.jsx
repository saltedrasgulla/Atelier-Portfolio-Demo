/* Thapar "Skywalk" (campus map, North-East, in the box Vibhu drew between the Red Road walkway and
   the Upper East Road) — rebuilt 2026-12-28 from his photo, replacing the coral cartoon bridge:
   one wide red-sandstone ramp rising east to a flat plateau and the same ramp back down at the east
   end (added the same day, with the extra land east), all solid (no piers).
   - Paving: long sandstone planks laid across the ramp (running bond, colour varies per plank).
   - Solid side walls clad in sandstone panels that rise 1 m above the paving as parapets, with a
     flat stone coping on top; the south parapet dips once at the top of each ramp (like the photo).
   - Pale marbled stone landing at each foot; on the plateau a railed stair opening, a sandstone
     bench and three planters (two flank the east ramp top, one by the bench: the drive straight
     across stays clear).
   Textures are drawn on canvases (seeded, so the same every visit) and mapped in world metres.
   Drivable end to end: ramps ~12°, walls along both sides, open at both feet. Fixed colliders:
   ramps (convex hulls), plateau slab, walls, railing, bench, planters.
   Layout: src/data/campusLayout.js (SKYWALK). */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RigidBody, CuboidCollider, ConvexHullCollider } from '@react-three/rapier'
import { SKYWALK, Y } from '../../data/campusLayout'

const { x0: XF, rampL, topL, zc: ZC, w: W, h: H, landingL } = SKYWALK
const XT = XF + rampL // west ramp top / plateau start
const XP = XT + topL // plateau end / east ramp top
const XG = XP + rampL // east ramp foot
const G = Y.ground
const WALL_T = 0.32
const PARAPET = 1.0 // parapet height above the paving
const COPE = { t: 0.07, w: 0.44 } // coping slab thickness / width (overhangs the wall)
const ZN = ZC - W / 2 // north outer face
const ZS = ZC + W / 2 // south outer face
const ZNI = ZN + WALL_T
const ZSI = ZS - WALL_T
// South parapet dips, one at the top of each ramp (mirrored)
const NOTCHES = [
  { x0: XT + 0.6, x1: XT + 3.8, drop: 0.45, slope: 0.45 },
  { x0: XP - 3.8, x1: XP - 0.6, drop: 0.45, slope: 0.45 },
]
const TILE = 8 // metres covered by one texture
const STAIR = { x0: XT + 3, x1: XT + 7.5, z0: ZC - 3.6, z1: ZC - 1.8, h: 0.95 } // railed opening
const BENCH = { x0: XT + 8.2, x1: XT + 10.4, z: ZC - 2.7, d: 0.5, h: 0.45 }
const PLANTER = { s: 1.1, h: 0.55 }
const PLANTERS = [
  { x: XP - 1.5, z: ZNI + 1.1 },
  { x: XP - 1.5, z: ZSI - 1.1 },
  { x: BENCH.x1 + 1.6, z: ZNI + 1.1 },
]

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

// Parapet top line along a side wall, west foot → up → plateau → down → east foot; the south one
// dips at the top of each ramp
function topProfile(south) {
  const top = H + PARAPET
  const pts = [[XF, G + PARAPET], [XT, top]]
  if (south) {
    for (const n of NOTCHES) pts.push([n.x0, top], [n.x0 + n.slope, top - n.drop], [n.x1 - n.slope, top - n.drop], [n.x1, top])
  }
  pts.push([XP, top], [XG, G + PARAPET])
  return pts
}

// Side wall: ground up to the parapet line, WALL_T thick, from z0
function sideWall(south, z0) {
  const s = new THREE.Shape()
  s.moveTo(XF, G)
  s.lineTo(XG, G)
  for (const [x, y] of [...topProfile(south)].reverse()) s.lineTo(x, y)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, { depth: WALL_T, bevelEnabled: false })
  geo.translate(0, 0, z0)
  return worldUV(geo)
}

// Coping strip riding the parapet line, COPE.w wide, centred on the wall
function coping(south, zMid) {
  const line = topProfile(south)
  const s = new THREE.Shape()
  s.moveTo(line[0][0], line[0][1] + COPE.t / 2)
  for (const [x, y] of line.slice(1)) s.lineTo(x, y + COPE.t / 2)
  for (const [x, y] of [...line].reverse()) s.lineTo(x, y - COPE.t / 2)
  s.closePath()
  const geo = new THREE.ExtrudeGeometry(s, { depth: COPE.w, bevelEnabled: false })
  geo.translate(0, 0, zMid - COPE.w / 2)
  return worldUV(geo)
}

// Dark metal railing round the stair opening: corner posts, top + bottom rails, close balusters
function railingGeometry() {
  const { x0, x1, z0, z1, h } = STAIR
  const parts = []
  const add = (sx, sy, sz, x, y, z) => parts.push(new THREE.BoxGeometry(sx, sy, sz).translate(x, y, z))
  const sides = [
    [x0, z0, x1, z0],
    [x1, z0, x1, z1],
    [x1, z1, x0, z1],
    [x0, z1, x0, z0],
  ]
  for (const [ax, az, bx, bz] of sides) {
    const len = Math.hypot(bx - ax, bz - az)
    const count = Math.round(len / 0.13)
    for (let i = 1; i < count; i++) {
      const t = i / count
      add(0.022, h, 0.022, ax + (bx - ax) * t, H + h / 2, az + (bz - az) * t)
    }
    const alongX = Math.abs(bx - ax) > Math.abs(bz - az)
    for (const y of [H + h, H + 0.12]) {
      add(alongX ? len : 0.05, 0.05, alongX ? 0.05 : len, (ax + bx) / 2, y, (az + bz) / 2)
    }
  }
  for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) add(0.07, h + 0.04, 0.07, x, H + (h + 0.04) / 2, z)
  const geo = mergeGeometries(parts)
  parts.forEach((p) => p.dispose())
  return geo
}

// ---------------------------------------------------------------------------

const hull = (pts) => new Float32Array(pts.flat())
// Convex-hull collider points (made once: a new array each render would rebuild the collider).
// Each ramp: [foot x, top x]
const RAMPS = [
  [XF, XT],
  [XG, XP],
]
const RAMP_HULLS = RAMPS.map(([xf, xt]) => hull([[xf, G, ZNI], [xf, G, ZSI], [xt, H, ZNI], [xt, H, ZSI], [xt, G, ZNI], [xt, G, ZSI]]))
const WALL_SIDES = [
  [ZN, ZNI],
  [ZSI, ZS],
].map(([z0, z1]) => ({
  z0,
  z1,
  rampHulls: RAMPS.map(([xf, xt]) =>
    hull([
      [xf, G, z0], [xf, G, z1], [xf, G + PARAPET, z0], [xf, G + PARAPET, z1],
      [xt, H + PARAPET, z0], [xt, H + PARAPET, z1], [xt, G, z0], [xt, G, z1],
    ])
  ),
}))

export default function Skywalk() {
  const tex = useMemo(() => ({ paving: makePaving(), cladding: makeCladding(), landing: makeLanding() }), [])
  const mats = useMemo(
    () => ({
      paving: new THREE.MeshStandardMaterial({ map: tex.paving, roughness: 0.9 }),
      cladding: new THREE.MeshStandardMaterial({ map: tex.cladding, roughness: 0.92 }),
      coping: new THREE.MeshStandardMaterial({ map: tex.cladding, color: '#f6e4df', roughness: 0.85 }),
      landing: new THREE.MeshStandardMaterial({ map: tex.landing, roughness: 0.55 }),
      metal: new THREE.MeshStandardMaterial({ color: '#3d2b27', roughness: 0.55, metalness: 0.5 }),
      opening: new THREE.MeshStandardMaterial({ color: '#1d1517', roughness: 1 }),
      shrub: new THREE.MeshStandardMaterial({ color: '#3f6a34', roughness: 0.95, flatShading: true }),
    }),
    [tex]
  )
  const geo = useMemo(
    () => ({
      // Paving (the ramps start at the paving layer so they never fight the ground)
      ramp: surface([[XF, Y.paving, ZNI], [XT, H, ZNI], [XT, H, ZSI], [XF, Y.paving, ZSI]]),
      rampEast: surface([[XP, H, ZNI], [XG, Y.paving, ZNI], [XG, Y.paving, ZSI], [XP, H, ZSI]]),
      plateau: surface([[XT, H, ZNI], [XP, H, ZNI], [XP, H, ZSI], [XT, H, ZSI]]),
      landing: surface([[XF - landingL, Y.paving, ZN], [XF, Y.paving, ZN], [XF, Y.paving, ZS], [XF - landingL, Y.paving, ZS]]),
      landingEast: surface([[XG, Y.paving, ZN], [XG + landingL, Y.paving, ZN], [XG + landingL, Y.paving, ZS], [XG, Y.paving, ZS]]),
      // Side walls + coping (no end walls: open at both feet)
      walls: [sideWall(false, ZN), sideWall(true, ZSI)],
      copings: [coping(false, ZN + WALL_T / 2), coping(true, ZS - WALL_T / 2)],
      // Plateau furniture
      opening: surface([[STAIR.x0, H + 0.004, STAIR.z0], [STAIR.x1, H + 0.004, STAIR.z0], [STAIR.x1, H + 0.004, STAIR.z1], [STAIR.x0, H + 0.004, STAIR.z1]]),
      railing: railingGeometry(),
      bench: box(BENCH.x0, BENCH.x1, H, H + BENCH.h, BENCH.z - BENCH.d / 2, BENCH.z + BENCH.d / 2),
      planters: PLANTERS.map(({ x, z }) => box(x - PLANTER.s / 2, x + PLANTER.s / 2, H, H + PLANTER.h, z - PLANTER.s / 2, z + PLANTER.s / 2)),
      shrub: new THREE.IcosahedronGeometry(0.5, 1),
    }),
    []
  )
  useEffect(
    () => () => {
      const { walls, copings, planters, ...rest } = geo
      ;[...walls, ...copings, ...planters, ...Object.values(rest)].forEach((g) => g.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      Object.values(tex).forEach((t) => t.dispose())
    },
    [geo, mats, tex]
  )

  return (
    <group>
      {/* ---- Visuals ---- */}
      <mesh geometry={geo.landing} material={mats.landing} />
      <mesh geometry={geo.landingEast} material={mats.landing} />
      <mesh geometry={geo.ramp} material={mats.paving} />
      <mesh geometry={geo.rampEast} material={mats.paving} />
      <mesh geometry={geo.plateau} material={mats.paving} />
      {geo.walls.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.cladding} />
      ))}
      {geo.copings.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.coping} />
      ))}
      <mesh geometry={geo.opening} material={mats.opening} />
      <mesh geometry={geo.railing} material={mats.metal} />
      <mesh geometry={geo.bench} material={mats.cladding} />
      {geo.planters.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.cladding} />
      ))}
      {PLANTERS.map(({ x, z }, i) => (
        <mesh
          key={i}
          geometry={geo.shrub}
          material={mats.shrub}
          position={[x, H + PLANTER.h + 0.32, z]}
          scale={[1, 0.8 + (i % 2) * 0.2, 1]}
          rotation={[0, i * 1.3, 0]}
        />
      ))}

      {/* ---- Fixed colliders ---- */}
      <RigidBody type="fixed" colliders={false}>
        {/* Ramp bodies + plateau slab */}
        {RAMP_HULLS.map((pts, i) => (
          <ConvexHullCollider key={i} args={[pts]} />
        ))}
        <CuboidCollider args={[(XP - XT) / 2, (H - G) / 2, (ZSI - ZNI) / 2]} position={[(XT + XP) / 2, (H + G) / 2, ZC]} />
        {/* Side walls: sloped parts along both ramps + straight part along the plateau */}
        {WALL_SIDES.map(({ z0, z1, rampHulls }) => (
          <group key={z0}>
            {rampHulls.map((pts, i) => (
              <ConvexHullCollider key={i} args={[pts]} />
            ))}
            <CuboidCollider args={[(XP - XT) / 2, (H + PARAPET - G) / 2, (z1 - z0) / 2]} position={[(XT + XP) / 2, (H + PARAPET + G) / 2, (z0 + z1) / 2]} />
          </group>
        ))}
        {/* Railed opening, bench, planters */}
        <CuboidCollider
          args={[(STAIR.x1 - STAIR.x0) / 2 + 0.05, STAIR.h / 2, (STAIR.z1 - STAIR.z0) / 2 + 0.05]}
          position={[(STAIR.x0 + STAIR.x1) / 2, H + STAIR.h / 2, (STAIR.z0 + STAIR.z1) / 2]}
        />
        <CuboidCollider args={[(BENCH.x1 - BENCH.x0) / 2, BENCH.h / 2, BENCH.d / 2]} position={[(BENCH.x0 + BENCH.x1) / 2, H + BENCH.h / 2, BENCH.z]} />
        {PLANTERS.map(({ x, z }, i) => (
          <CuboidCollider key={i} args={[PLANTER.s / 2, PLANTER.h / 2, PLANTER.s / 2]} position={[x, H + PLANTER.h / 2, z]} />
        ))}
      </RigidBody>
    </group>
  )
}
