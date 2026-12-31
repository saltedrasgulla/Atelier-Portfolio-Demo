/* Nava Nalanda Central Library, Thapar: rough massing (2026-12-29) from Vibhu's drawing on the
   campus map + an aerial photo; more photos to come, then the real details.
   - Pentagon footprint in the Skywalk plaza's south-east corner (LIBRARY in campusLayout.js); its
     south and east walls are flush with the plaza's outer faces and go down to the ground.
   - Four storeys of 3.6 m (LIBRARY.storeys, Vibhu 2026-12-31), counted from the ground: the Skywalk
     plaza deck meets it 1.5 storeys up, over the open seating area under the deck.
   - Walls: deep terracotta-red panels with vertical perforations, a lighter slab band per storey
     (canvas texture, seeded, mapped in world metres: one storey × one 7.2 m bay per tile).
   - Glazed ground floor with vertical mullions all round (like Vibhu's screenshot of the library)
     + a dark glazed band at plaza-deck level on the three walls that face the plaza.
   - Flat grey roof behind a low parapet, a pale skylight strip and two rooftop plant boxes.
   - Fades to see-through while it stands between the follow camera and the cart (the camera
     sits high to the south-east, the library in the plaza's south-east corner, so it would hide
     the cart over much of the plaza): a segment-vs-prism test per frame, opacity damped.
   One fixed convex-hull collider (the footprint is convex). */

import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { RigidBody, ConvexHullCollider } from '@react-three/rapier'
import { LIBRARY, SKYWALK, Y } from '../../data/campusLayout'
import { useWorldStore, cartTelemetry } from '../../store/useWorldStore'

const F = LIBRARY.footprint // [x, z], counter-clockwise
const G = Y.ground
const H = SKYWALK.h // plaza level
const ROOF = LIBRARY.roofY
const PARAPET = { h: 0.9, t: 0.3 }
const FLOOR = LIBRARY.storeyH // facade tile: one storey tall…
const BAY = 7.2 // …and one bay wide
// Glazed bands (edge i = F[i] → F[i + 1]): the ground floor all round, the plaza-deck level on
// the three walls that face the plaza
const GLAZE = [
  { edges: [0, 1, 2, 3, 4], y0: G + 0.15, y1: FLOOR - 0.35, inset: 1.2, out: 0.03, mullion: 1.2 },
  { edges: [0, 1, 2], y0: H + 0.15, y1: H + 2.9, inset: 1.2, out: 0.03, mullion: 1.5 },
]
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

function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.wrapS = THREE.RepeatWrapping
  t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  return t
}

// One storey × one bay: red panels 1.2 m wide, rows of vertical slits (some panels left solid,
// like the photo's irregular perforation), slab band at the bottom (v = 0 = floor level)
function makeFacade() {
  return canvasTexture(1024, 512, (g, W, Hc) => {
    const rand = seeded(1956)
    const pxm = W / BAY
    g.fillStyle = 'hsl(354, 40%, 44%)'
    g.fillRect(0, 0, W, Hc)
    const band = 0.4 * pxm
    const panel = 1.2 * pxm
    const rows = 4
    const rowH = (Hc - band) / rows
    for (let r = 0; r < rows; r++) {
      for (let p = 0; p < Math.round(W / panel); p++) {
        if (rand() < 0.22) continue
        const keep = 0.45 + rand() * 0.55
        for (let s = 0; s < 6; s++) {
          if (rand() > keep) continue
          g.fillStyle = `hsl(350, 30%, ${17 + rand() * 6}%)`
          g.fillRect(p * panel + ((s + 0.5) * panel) / 6 - 3, r * rowH + rowH * 0.18, 6, rowH * 0.64)
        }
      }
    }
    for (let p = 0; p <= Math.round(W / panel); p++) {
      g.fillStyle = 'hsla(354, 40%, 28%, 0.55)'
      g.fillRect(p * panel - 1, 0, 2, Hc - band)
    }
    g.fillStyle = 'hsl(354, 32%, 52%)'
    g.fillRect(0, Hc - band, W, band)
    g.fillStyle = 'hsla(354, 40%, 30%, 0.6)'
    g.fillRect(0, Hc - band, W, 2)
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = rand() < 0.5 ? 'rgba(60, 20, 25, 0.07)' : 'rgba(255, 220, 220, 0.06)'
      g.fillRect(rand() * W, rand() * Hc, 1 + rand() * 2, 1 + rand() * 2)
    }
  })
}

// Glass: one mullion bay wide, full band height; dark blue-grey with a soft sky sheen
function makeGlass() {
  return canvasTexture(128, 256, (g, W, Hc) => {
    const grad = g.createLinearGradient(0, 0, 0, Hc)
    grad.addColorStop(0, '#5d7180')
    grad.addColorStop(1, '#2c3740')
    g.fillStyle = grad
    g.fillRect(0, 0, W, Hc)
    g.fillStyle = '#1f2326'
    g.fillRect(0, 0, 6, Hc)
    g.fillRect(0, Hc * 0.3, W, 4)
  })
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
const MAP_SOLID = { mapSolid: true } // the campus map capture draws it fully opaque, faded or not

export default function NavaNalandaLibrary() {
  const tex = useMemo(() => ({ facade: makeFacade(), glass: makeGlass() }), [])
  // Always `transparent` (opacity 1 when not faded), so fading never swaps shader programs
  const mats = useMemo(() => {
    const m = (props) => new THREE.MeshStandardMaterial({ ...props, transparent: true })
    return {
      facade: m({ map: tex.facade, roughness: 0.88 }),
      glass: m({ map: tex.glass, roughness: 0.25, metalness: 0.25 }),
      parapet: m({ color: '#a14f57', roughness: 0.85 }),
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
  })
  const geo = useMemo(() => {
    const roof = new THREE.ShapeGeometry(shapeXZ(F))
    roof.rotateX(-Math.PI / 2)
    roof.translate(0, ROOF, 0)
    const parapet = new THREE.ExtrudeGeometry(shapeXZ(F, insetPolygon(F, PARAPET.t)), { depth: PARAPET.h, bevelEnabled: false })
    parapet.rotateX(-Math.PI / 2)
    parapet.translate(0, ROOF, 0)
    return {
      walls: edgeQuads(F.map((_, i) => i), { y0: G, y1: ROOF, uTile: BAY, v0: G, vTile: FLOOR }),
      glass: GLAZE.map((b) => edgeQuads(b.edges, { y0: b.y0, y1: b.y1, inset: b.inset, out: b.out, uTile: b.mullion, v0: b.y0, vTile: b.y1 - b.y0 })),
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
