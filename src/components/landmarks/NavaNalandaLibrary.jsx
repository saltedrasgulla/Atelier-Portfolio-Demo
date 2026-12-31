/* Nava Nalanda Central Library, Thapar: rough massing (2026-12-29) from Vibhu's drawing on the
   campus map + an aerial photo; more photos to come, then the real details.
   - Pentagon footprint in the Skywalk plaza's south-east corner (LIBRARY in campusLayout.js); its
     south and east walls are flush with the plaza's outer faces and go down to the ground.
   - Four storeys of 3.6 m (LIBRARY.storeys, Vibhu 2026-12-31), counted from the ground: the Skywalk
     plaza deck meets it 1.5 storeys up, over the open seating area under the deck.
   - Facade (2026-12-31, Vibhu's brief + photo; LIBRARY_FACADE_CONFIG): Skywalk-sandstone a shade
     darker. Ground floor = a colonnade: dense piers (groundPierCount along the 26 m south face,
     the other walls in proportion) in front of dark glass set back PIER.d. Above it a plain fascia
     strip with LIBRARY (white caps, grey outline) on the south face, then upperLouverTiers bands of
     dense vertical louvers with plain spandrels between (one canvas + bump map over the whole wall
     height). No protruding box windows (his photo's blue boxes are left out on purpose).
   - A dark glazed band at plaza-deck level on the three walls that face the plaza.
   - Flat grey roof behind a low parapet, a pale skylight strip and two rooftop plant boxes.
   - Fades to see-through while it stands between the follow camera and the cart (the camera
     sits high to the south-east, the library in the plaza's south-east corner, so it would hide
     the cart over much of the plaza): a segment-vs-prism test per frame, opacity damped.
   One fixed convex-hull collider (the footprint is convex). */

import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RigidBody, ConvexHullCollider } from '@react-three/rapier'
import { LIBRARY, SKYWALK, Y } from '../../data/campusLayout'
import { useWorldStore, cartTelemetry } from '../../store/useWorldStore'

const LIBRARY_FACADE_CONFIG = {
  // Skywalk.jsx cladding ≈ hsl(12, 26%, 57%) = #AE8075; a little darker (measured on screen in the
  // same light: Skywalk wall #5F4038, the first try #A26F62 came out #4E2B23 — too dark)
  wallBaseColor: '#A47669',
  wallBandAccent: '#9E6D61', // spandrels / fascia edge lines, a touch darker
  louverRecessColor: '#2B1F1D', // warm shaded backing behind the vertical louvers
  glassColor: '#23323F',
  glassMullionColor: '#1A242D',
  signTextColor: '#FFFFFF',
  signBorderColor: '#8B9198',
  groundPierCount: 28, // along the 26 m south face; the other walls in proportion
  upperLouverTiers: 3,
}
const FONT = '/fonts/YanoneKaffeesatz-Bold.ttf'

const F = LIBRARY.footprint // [x, z], counter-clockwise
const G = Y.ground
const H = SKYWALK.h // plaza level
const ROOF = LIBRARY.roofY
const PARAPET = { h: 0.9, t: 0.3 }
// Vertical layout of the facade (world y): colonnade G → COLONNADE_TOP, fascia up to FASCIA_TOP,
// then the louver tiers (spandrel + louvers each) up to the roof
const COLONNADE_TOP = 3.3
const FASCIA_TOP = 4.5
const TIER = { h: (ROOF - FASCIA_TOP) / LIBRARY_FACADE_CONFIG.upperLouverTiers, spandrel: 0.7 }
const FACADE_U = 3.6 // metres of wall per texture tile, horizontally
const PIER = { w: 0.32, d: 0.4 } // colonnade pier width, glass set-back
const MAIN_EDGE = 4 // the south face (along the walkway): the LIBRARY sign
// Dark glazed band at plaza-deck level on the three walls that face the plaza (edge i = F[i] → F[i + 1])
const GLAZE = [{ edges: [0, 1, 2], y0: H + 0.15, y1: H + 2.9, inset: 1.2, out: 0.03, mullion: 1.5 }]
// Roof details, as offsets from the plaza's south-east corner (the library moves with it when the
// Skywalk changes size, 2026-12-31)
const fromCorner = (b) => ({ ...b, x0: SKYWALK.plaza.x1 + b.x0, x1: SKYWALK.plaza.x1 + b.x1, z0: SKYWALK.plaza.z1 + b.z0, z1: SKYWALK.plaza.z1 + b.z1 })
const SKY_STRIP = fromCorner({ x0: -23, x1: -3, z0: -4.55, z1: -2.55, h: 0.6 })
const PLANT_BOXES = [
  fromCorner({ x0: -16, x1: -13, z0: -7.55, z1: -5.85, h: 1.6 }),
  fromCorner({ x0: -8, x1: -4, z0: -9.05, z1: -7.05, h: 1.3 }),
]

function seeded(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function canvasTexture(w, h, draw, srgb = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

// Upper wall, COLONNADE_TOP → ROOF in one tile (v 0 = bottom), FACADE_U wide: plain fascia,
// then per tier a plain spandrel and a band of dense vertical louvers (fins 0.2 m every 0.3 m)
// over a dark recess. Colour + bump map from one layout.
function makeFacade() {
  const C = LIBRARY_FACADE_CONFIG
  const pxm = 100
  const W = Math.round(FACADE_U * pxm)
  const Hc = Math.round((ROOF - COLONNADE_TOP) * pxm)
  const yPx = (y) => Hc - (y - COLONNADE_TOP) * pxm // world height → canvas row (canvas y down)
  const rand = seeded(1956)
  const draw = (g, bump) => {
    g.fillStyle = bump ? '#808080' : C.wallBaseColor
    g.fillRect(0, 0, W, Hc)
    // fascia: thin darker lines top + bottom
    if (!bump) {
      g.fillStyle = C.wallBandAccent
      g.fillRect(0, yPx(FASCIA_TOP) - 3, W, 3)
      g.fillRect(0, yPx(COLONNADE_TOP) - 4, W, 4)
    }
    const fin = 0.3 * pxm
    for (let t = 0; t < C.upperLouverTiers; t++) {
      const y0 = FASCIA_TOP + t * TIER.h
      const sTop = yPx(y0 + TIER.spandrel)
      if (!bump) {
        g.fillStyle = C.wallBandAccent
        g.fillRect(0, sTop, W, yPx(y0) - sTop)
      }
      const lTop = yPx(y0 + TIER.h)
      g.fillStyle = bump ? '#000000' : C.louverRecessColor
      g.fillRect(0, lTop, W, sTop - lTop)
      for (let x = 0; x < W; x += fin) {
        const fw = 0.2 * pxm
        if (bump) {
          g.fillStyle = '#ffffff'
          g.fillRect(x, lTop, fw, sTop - lTop)
        } else {
          const grad = g.createLinearGradient(x, 0, x + fw, 0)
          grad.addColorStop(0, C.wallBaseColor)
          grad.addColorStop(1, C.wallBandAccent)
          g.fillStyle = grad
          g.fillRect(x, lTop, fw, sTop - lTop)
          g.fillStyle = 'rgba(0, 0, 0, 0.25)' // fin's shadow on the recess
          g.fillRect(x + fw, lTop, 4, sTop - lTop)
        }
      }
      if (!bump) {
        g.fillStyle = 'rgba(0, 0, 0, 0.3)' // shadow under the spandrel's lip
        g.fillRect(0, lTop, W, 5)
      }
    }
    if (!bump) {
      for (let i = 0; i < 5000; i++) {
        g.fillStyle = rand() < 0.5 ? 'rgba(60, 25, 20, 0.06)' : 'rgba(255, 225, 210, 0.06)'
        g.fillRect(rand() * W, rand() * Hc, 1 + rand() * 2, 1 + rand() * 2)
      }
    }
  }
  return {
    map: canvasTexture(W, Hc, (g) => draw(g, false)),
    bump: canvasTexture(W, Hc, (g) => draw(g, true), false),
  }
}

// Glass: one mullion bay wide, full band height; dark slate-blue with a soft sky sheen at the top
function makeGlass() {
  const C = LIBRARY_FACADE_CONFIG
  return canvasTexture(128, 256, (g, W, Hc) => {
    const grad = g.createLinearGradient(0, 0, 0, Hc)
    grad.addColorStop(0, '#41566a')
    grad.addColorStop(0.45, C.glassColor)
    grad.addColorStop(1, C.glassColor)
    g.fillStyle = grad
    g.fillRect(0, 0, W, Hc)
    g.fillStyle = C.glassMullionColor
    g.fillRect(0, 0, 6, Hc)
    g.fillRect(0, Hc * 0.3, W, 4)
  })
}

// Colonnade piers: per edge, n boxes from the wall plane PIER.d inward, the end ones flush with
// the corners (so the corners read solid); n scales with the edge length
function pierGeometry() {
  const boxes = []
  F.forEach(([ax, az], i) => {
    const [bx, bz] = F[(i + 1) % F.length]
    const len = Math.hypot(bx - ax, bz - az)
    const n = Math.max(2, Math.round((LIBRARY_FACADE_CONFIG.groundPierCount * len) / 26))
    const ang = Math.atan2(-(bz - az), bx - ax)
    for (let k = 0; k < n; k++) {
      const s = PIER.w / 2 + (k * (len - PIER.w)) / (n - 1)
      const dx = (bx - ax) / len
      const dz = (bz - az) / len
      // inward = -outward normal (outward = (dz, -dx))
      const cx = ax + dx * s - dz * (PIER.d / 2)
      const cz = az + dz * s + dx * (PIER.d / 2)
      const b = new THREE.BoxGeometry(PIER.w, COLONNADE_TOP - G, PIER.d)
      b.rotateY(ang)
      b.translate(cx, (G + COLONNADE_TOP) / 2, cz)
      boxes.push(b)
    }
  })
  const merged = mergeGeometries(boxes)
  boxes.forEach((b) => b.dispose())
  return merged
}

// Wall quads (one per footprint edge, or a strip of one) with outward normals and UVs:
// u = metres along the edge / uTile, v = (y - v0) / vTile
function edgeQuads(edges, { y0, y1, inset = 0, out = 0, uTile, v0, vTile }) {
  const pos = []
  const nor = []
  const uv = []
  for (const i of edges) {
    const [ax, az] = F[i]
    const [bx, bz] = F[(i + 1) % F.length]
    const len = Math.hypot(bx - ax, bz - az)
    const dx = (bx - ax) / len
    const dz = (bz - az) / len
    const nx = dz // outward (counter-clockwise footprint)
    const nz = -dx
    const s0 = inset
    const s1 = len - inset
    const at = (s, y) => [ax + dx * s + nx * out, y, az + dz * s + nz * out]
    const corners = [at(s0, y0), at(s1, y0), at(s1, y1), at(s0, y1)]
    const uvs = [[s0, y0], [s1, y0], [s1, y1], [s0, y1]].map(([s, y]) => [s / uTile, (y - v0) / vTile])
    for (const k of [0, 2, 1, 0, 3, 2]) {
      pos.push(...corners[k])
      nor.push(nx, 0, nz)
      uv.push(...uvs[k])
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  return geo
}

// Convex polygon [x, z] moved inward by d (each edge offset, neighbours intersected)
function insetPolygon(pts, d) {
  const n = pts.length
  const lines = pts.map(([ax, az], i) => {
    const [bx, bz] = pts[(i + 1) % n]
    const len = Math.hypot(bx - ax, bz - az)
    const dx = bx - ax
    const dz = bz - az
    return { px: ax - (dz / len) * d, pz: az + (dx / len) * d, dx, dz }
  })
  return pts.map((_, i) => {
    const l1 = lines[(i - 1 + n) % n]
    const l2 = lines[i]
    const t = ((l2.px - l1.px) * l2.dz - (l2.pz - l1.pz) * l2.dx) / (l1.dx * l2.dz - l1.dz * l2.dx)
    return [l1.px + t * l1.dx, l1.pz + t * l1.dz]
  })
}

// Horizontal shape [x, z] → Shape space (x, -z); rotateX(-π/2) puts it back in world XZ facing up
function shapeXZ(outer, hole) {
  const s = new THREE.Shape(outer.map(([x, z]) => new THREE.Vector2(x, -z)))
  if (hole) s.holes.push(new THREE.Path(hole.map(([x, z]) => new THREE.Vector2(x, -z))))
  return s
}

function boxGeo({ x0, x1, z0, z1, h }, y) {
  return new THREE.BoxGeometry(x1 - x0, h, z1 - z0).translate((x0 + x1) / 2, y + h / 2, (z0 + z1) / 2)
}

const HULL = new Float32Array(F.flatMap(([x, z]) => [x, G, z, x, ROOF + PARAPET.h, z]))

// See-through fade: footprint grown by `margin` (the cart's size + a little), a point `lift` above
// the cart's body centre, opacity while in the way, damping rate
const FADE = { opacity: 0.22, margin: 1.5, lift: 1.0, rate: 6 }
const FADE_POLY = insetPolygon(F, -FADE.margin)
const FADE_EDGES = FADE_POLY.map(([ax, az], i) => {
  const [bx, bz] = FADE_POLY[(i + 1) % FADE_POLY.length]
  return { ax, az, nx: bz - az, nz: ax - bx } // outward normal (unnormalised)
})
const FADE_Y = [G, ROOF + PARAPET.h + FADE.margin]

// Does the segment a → b pass through the grown library prism? (Cyrus–Beck clipping)
function blocksView(a, b) {
  let t0 = 0
  let t1 = 1
  const dx = b.x - a.x
  const dy = b.y - a.y
  const dz = b.z - a.z
  if (Math.abs(dy) < 1e-6) {
    if (a.y < FADE_Y[0] || a.y > FADE_Y[1]) return false
  } else {
    const ta = (FADE_Y[0] - a.y) / dy
    const tb = (FADE_Y[1] - a.y) / dy
    t0 = Math.max(t0, Math.min(ta, tb))
    t1 = Math.min(t1, Math.max(ta, tb))
  }
  for (const e of FADE_EDGES) {
    const num = (a.x - e.ax) * e.nx + (a.z - e.az) * e.nz // > 0: a is outside this edge
    const den = dx * e.nx + dz * e.nz
    if (Math.abs(den) < 1e-9) {
      if (num > 0) return false
    } else {
      const t = -num / den
      if (den < 0) t0 = Math.max(t0, t)
      else t1 = Math.min(t1, t)
    }
    if (t0 > t1) return false
  }
  return t0 <= t1
}
const cartPoint = new THREE.Vector3()
// LIBRARY sign: middle of the fascia on the main face, just proud of the wall, facing out
const SIGN = (() => {
  const [ax, az] = F[MAIN_EDGE]
  const [bx, bz] = F[(MAIN_EDGE + 1) % F.length]
  const len = Math.hypot(bx - ax, bz - az)
  const nx = (bz - az) / len
  const nz = -(bx - ax) / len
  return {
    position: [(ax + bx) / 2 + nx * 0.02, (COLONNADE_TOP + FASCIA_TOP) / 2, (az + bz) / 2 + nz * 0.02],
    rotY: Math.atan2(nx, nz),
  }
})()
const MAP_SOLID = { mapSolid: true } // the campus map capture draws it fully opaque, faded or not

export default function NavaNalandaLibrary() {
  const tex = useMemo(() => {
    const facade = makeFacade()
    return { facade: facade.map, facadeBump: facade.bump, glass: makeGlass() }
  }, [])
  const signRef = useRef()
  // Always `transparent` (opacity 1 when not faded), so fading never swaps shader programs
  const mats = useMemo(() => {
    const m = (props) => new THREE.MeshStandardMaterial({ ...props, transparent: true })
    return {
      facade: m({ map: tex.facade, bumpMap: tex.facadeBump, bumpScale: 0.04, roughness: 0.88 }),
      glass: m({ map: tex.glass, roughness: 0.25, metalness: 0.25 }),
      pier: m({ color: LIBRARY_FACADE_CONFIG.wallBaseColor, roughness: 0.88 }),
      parapet: m({ color: LIBRARY_FACADE_CONFIG.wallBaseColor, roughness: 0.85 }),
      roof: m({ color: '#aaa59d', roughness: 0.95 }),
      skylight: m({ color: '#e9e6df', roughness: 0.6 }),
      plant: m({ color: '#8e8a84', roughness: 0.8 }),
    }
  }, [tex])
  const opacity = useRef(1)
  useFrame((state, dt) => {
    const outside = useWorldStore.getState().worldMode !== 'IN_ROOM'
    cartPoint.copy(cartTelemetry.position).y += FADE.lift
    const target = outside && blocksView(state.camera.position, cartPoint) ? FADE.opacity : 1
    const o = THREE.MathUtils.damp(opacity.current, target, FADE.rate, dt)
    const next = Math.abs(o - target) < 0.002 ? target : o
    if (next === opacity.current) return
    opacity.current = next
    for (const mat of Object.values(mats)) {
      mat.opacity = next
      mat.depthWrite = next > 0.98
    }
    const sign = signRef.current // troika text: its own material, faded through its props (applied at render, no re-layout)
    if (sign) {
      sign.fillOpacity = next
      sign.outlineOpacity = next
    }
  })
  const geo = useMemo(() => {
    const roof = new THREE.ShapeGeometry(shapeXZ(F))
    roof.rotateX(-Math.PI / 2)
    roof.translate(0, ROOF, 0)
    const parapet = new THREE.ExtrudeGeometry(shapeXZ(F, insetPolygon(F, PARAPET.t)), { depth: PARAPET.h, bevelEnabled: false })
    parapet.rotateX(-Math.PI / 2)
    parapet.translate(0, ROOF, 0)
    return {
      walls: edgeQuads(F.map((_, i) => i), { y0: COLONNADE_TOP, y1: ROOF, uTile: FACADE_U, v0: COLONNADE_TOP, vTile: ROOF - COLONNADE_TOP }),
      glass: [
        // colonnade glass, set back behind the piers
        edgeQuads(F.map((_, i) => i), { y0: G, y1: COLONNADE_TOP, inset: PIER.w, out: -PIER.d, uTile: 1.0, v0: G, vTile: COLONNADE_TOP - G }),
        ...GLAZE.map((b) => edgeQuads(b.edges, { y0: b.y0, y1: b.y1, inset: b.inset, out: b.out, uTile: b.mullion, v0: b.y0, vTile: b.y1 - b.y0 })),
      ],
      piers: pierGeometry(),
      roof,
      parapet,
      skylight: boxGeo(SKY_STRIP, ROOF),
      plants: PLANT_BOXES.map((b) => boxGeo(b, ROOF)),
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
    <group name="navaNalandaLibrary" userData={MAP_SOLID}>
      <mesh geometry={geo.walls} material={mats.facade} />
      <mesh geometry={geo.piers} material={mats.pier} />
      <Suspense fallback={null}>
        <Text
          ref={signRef}
          font={FONT}
          position={SIGN.position}
          rotation={[0, SIGN.rotY, 0]}
          fontSize={0.78}
          letterSpacing={0.18}
          anchorX="center"
          anchorY="middle"
          color={LIBRARY_FACADE_CONFIG.signTextColor}
          outlineWidth={0.035}
          outlineColor={LIBRARY_FACADE_CONFIG.signBorderColor}
        >
          LIBRARY
        </Text>
      </Suspense>
      {geo.glass.map((g, i) => (
        <mesh key={`g${i}`} geometry={g} material={mats.glass} />
      ))}
      <mesh geometry={geo.roof} material={mats.roof} />
      <mesh geometry={geo.parapet} material={mats.parapet} />
      <mesh geometry={geo.skylight} material={mats.skylight} />
      {geo.plants.map((g, i) => (
        <mesh key={i} geometry={g} material={mats.plant} />
      ))}
      <RigidBody type="fixed" colliders={false}>
        <ConvexHullCollider args={[HULL]} />
      </RigidBody>
    </group>
  )
}
