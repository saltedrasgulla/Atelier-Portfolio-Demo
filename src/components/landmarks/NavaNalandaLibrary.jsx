/* Nava Nalanda Central Library, Thapar: rough massing (2026-12-29) from Vibhu's drawing on the
   campus map + an aerial photo; more photos to come, then the real details.
   - Pentagon footprint in the Skywalk plaza's south-east corner (LIBRARY in campusLayout.js); its
     south and east walls are flush with the plaza's outer faces and go down to the ground.
   - Four storeys of 3.6 m (LIBRARY.storeys, Vibhu 2026-12-31), counted from the ground: the Skywalk
     plaza deck meets it 1.5 storeys up, over the open seating area under the deck.
   - Facade (2026-12-31, Vibhu's brief + photo; since 2027-01-01 the Skywalk's own cladding texture,
     stoneCladding.js, with the louvers shaded into it: SHADE). Ground floor on a stone plinth = a
     colonnade of slim piers (groundPierCount along the 26 m south face, the other walls in
     proportion) in front of light-blue see-through glass, with a cream back wall, floor and ceiling
     behind it. Above it a plain fascia strip with LIBRARY (white, black outline) on the south face,
     then upperLouverTiers bands of dense vertical louvers with plain spandrels between (one canvas
     + bump map over the whole wall height). No protruding box windows (his photo's blue boxes are
     left out on purpose).
   - A light-blue glazed band at plaza-deck level on the three walls that face the plaza.
   - Flat grey roof behind a low parapet, a pale skylight strip and two rooftop plant boxes.
   - Fades to see-through while it stands between the follow camera and the cart (the camera
     sits high to the south-east, the library in the plaza's south-east corner, so it would hide
     the cart over much of the plaza): a segment-vs-prism test per frame, opacity damped.
   One fixed convex-hull collider (the footprint is convex). */

import { useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { asLamp } from '../../utils/campusSkyShader'
import { useFrame } from '@react-three/fiber'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RigidBody, ConvexHullCollider } from '@react-three/rapier'
import { LIBRARY, SKYWALK, Y } from '../../data/campusLayout'
import { useWorldStore, cartTelemetry } from '../../store/useWorldStore'
import { TILE, makeCladding } from './stoneCladding'
import { makeLibrarySign } from './librarySign'

const LIBRARY_PALETTE = {
  glassTint: '#86C6F2', // pastel sky-blue ground-floor glass
  glassOpacity: 0.58,
  glassMullion: '#C2CDD6',
  interiorBackWall: '#EAE5DC', // cream wall behind the glass
  interiorFloor: '#DDD6CA',

  signFill: '#FFFFFF',
  signBorder: '#0D0D0F',
}
const LIBRARY_FACADE_CONFIG = {
  groundPierCount: 28, // along the 26 m south face; the other walls in proportion
  upperLouverTiers: 3,
}
// Self-glow of the glass and interior (the walls have none: same stone, same light as the
// Skywalk)
const GLOW = 0.45
// Louver shading painted over the stone (alpha of a warm near-black / a warm white)
const SHADE = { recess: 0.38, finSide: 0.14, finLight: 0.12, finVary: 0.08, lip: 0.25 }
const SIGN_SIZE = { capHeight: 0.546, border: 0.03 } // metres (border, Vibhu: 0.05, 0.014, 0.02 before)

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
const FACADE_U = TILE // metres of wall per texture tile, horizontally (= the cladding's own tile)
const PLINTH_TOP = G + 0.18
const PIER = { w: 0.16, d: 0.2 } // colonnade pier width, depth
const GLASS_IN = 0.24 // ground-floor glass, set back from the wall plane (just behind the piers)
const INTERIOR_IN = 2.2 // cream back wall, set back from the wall plane
const MAIN_EDGE = 4 // the south face (along the walkway): the LIBRARY sign
// Glazed band at plaza-deck level on the three walls that face the plaza (edge i = F[i] → F[i + 1])
const GLAZE = [{ edges: [0, 1, 2], y0: H + 0.15, y1: H + 2.9, inset: 1.2, out: 0.03, mullion: 1.5 }]
// Roof details, as offsets from the plaza's south-east corner (the library moves with it when the
// Skywalk changes size, 2026-12-31)
const fromCorner = (b) => ({ ...b, x0: SKYWALK.plaza.x1 + b.x0, x1: SKYWALK.plaza.x1 + b.x1, z0: SKYWALK.plaza.z1 + b.z0, z1: SKYWALK.plaza.z1 + b.z1 })
const SKY_STRIP = fromCorner({ x0: -23, x1: -3, z0: -4.55, z1: -2.55, h: 0.6 })
const PLANT_BOXES = [
  fromCorner({ x0: -16, x1: -13, z0: -7.55, z1: -5.85, h: 1.6 }),
  fromCorner({ x0: -8, x1: -4, z0: -9.05, z1: -7.05, h: 1.3 }),
]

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

// Upper wall, COLONNADE_TOP → ROOF in one tile (v 0 = bottom), FACADE_U wide: the Skywalk's stone
// panels all over (fascia + spandrels stay plain), and per tier a band of vertical louvers (0.2 m
// every ~0.3 m, two staggered rows) shaded into it. Colour + bump map from one layout.
function makeFacade(stone) {
  const pxm = 128
  const W = Math.round(FACADE_U * pxm)
  const Hc = Math.round((ROOF - COLONNADE_TOP) * pxm)
  const yPx = (y) => Hc - (y - COLONNADE_TOP) * pxm // world height → canvas row (canvas y down)
  const dark = (a) => `rgba(34, 14, 10, ${a})`
  const pitch = W / Math.round(FACADE_U / 0.3) // whole number of fins per tile
  const fw = pitch * 0.67
  const draw = (g, bump) => {
    if (bump) {
      g.fillStyle = '#808080'
      g.fillRect(0, 0, W, Hc)
    } else {
      for (let y = Hc; y > 0; y -= W) g.drawImage(stone, 0, y - W, W, W)
    }
    for (let t = 0; t < LIBRARY_FACADE_CONFIG.upperLouverTiers; t++) {
      const y0 = FASCIA_TOP + t * TIER.h
      const bottom = yPx(y0 + TIER.spandrel)
      const top = yPx(y0 + TIER.h)
      const rowH = (bottom - top) / 2
      for (let row = 0; row < 2; row++) {
        const y = top + row * rowH
        for (let k = -1; k * pitch < W; k++) {
          const x = (k + row / 2) * pitch
          if (bump) {
            g.fillStyle = '#000000'
            g.fillRect(x + fw, y, pitch - fw, rowH)
            g.fillStyle = '#ffffff'
            g.fillRect(x, y, fw, rowH)
            continue
          }
          g.fillStyle = dark(SHADE.recess) // gap between two fins
          g.fillRect(x + fw, y, pitch - fw, rowH)
          // the fin: lit edge → shaded edge, each one a slightly different tone
          const n = Math.round(W / pitch)
          const vary = ((((k + n) % n) * 7 + row * 3 + t * 5) % 11) / 11
          g.fillStyle = dark(vary * SHADE.finVary)
          g.fillRect(x, y, fw, rowH)
          const grad = g.createLinearGradient(x, 0, x + fw, 0)
          grad.addColorStop(0, `rgba(255, 225, 210, ${SHADE.finLight})`)
          grad.addColorStop(0.35, dark(0))
          grad.addColorStop(1, dark(SHADE.finSide))
          g.fillStyle = grad
          g.fillRect(x, y, fw, rowH)
        }
      }
      if (!bump) {
        const lip = g.createLinearGradient(0, top, 0, top + 0.45 * pxm) // soft shadow under the spandrel above
        lip.addColorStop(0, dark(SHADE.lip))
        lip.addColorStop(1, dark(0))
        g.fillStyle = lip
        g.fillRect(0, top, W, 0.45 * pxm)
      }
    }
  }
  return {
    map: canvasTexture(W, Hc, (g) => draw(g, false)),
    bump: canvasTexture(W, Hc, (g) => draw(g, true), false),
  }
}

// Glass: one mullion bay wide, full band height. The tint's see-through part is in the canvas alpha
// (mullions solid), so the material's own opacity stays free for the fade. `backed` = over cream
// instead of see-through, for the plaza band (there is a wall right behind it).
function makeGlass(backed) {
  const C = LIBRARY_PALETTE
  return canvasTexture(128, 256, (g, W, Hc) => {
    if (backed) {
      g.fillStyle = C.interiorBackWall
      g.fillRect(0, 0, W, Hc)
    }
    g.globalAlpha = C.glassOpacity
    g.fillStyle = C.glassTint
    g.fillRect(0, 0, W, Hc)
    g.globalAlpha = 1
    g.fillStyle = C.glassMullion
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
      const b = new THREE.BoxGeometry(PIER.w, COLONNADE_TOP - PLINTH_TOP, PIER.d)
      // cladding UVs in metres / TILE, each pier from its own spot on the stone
      const uv = b.attributes.uv
      for (let j = 0; j < uv.count; j++) uv.setXY(j, (uv.getX(j) * PIER.w + k * 0.77 + i * 1.3) / TILE, (uv.getY(j) * (COLONNADE_TOP - PLINTH_TOP)) / TILE)
      b.rotateY(ang)
      b.translate(cx, (PLINTH_TOP + COLONNADE_TOP) / 2, cz)
      boxes.push(b)
    }
  })
  const merged = mergeGeometries(boxes)
  boxes.forEach((b) => b.dispose())
  return merged
}

// Wall quads (one per footprint edge, or a strip of one) with outward normals and UVs:
// u = metres along the edge / uTile, v = (y - v0) / vTile. `pts` = the polygon, the footprint by default
function edgeQuads(edges, { pts = F, y0, y1, inset = 0, out = 0, uTile, v0, vTile }) {
  const pos = []
  const nor = []
  const uv = []
  for (const i of edges) {
    const [ax, az] = pts[i]
    const [bx, bz] = pts[(i + 1) % pts.length]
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
    const stone = makeCladding()
    const facade = makeFacade(stone.image)
    return { stone, facade: facade.map, facadeBump: facade.bump, glass: makeGlass(false), band: makeGlass(true) }
  }, [])
  const sign = useMemo(
    () => makeLibrarySign({ ...SIGN_SIZE, fill: LIBRARY_PALETTE.signFill, borderColor: LIBRARY_PALETTE.signBorder }),
    []
  )
  // Always `transparent` (opacity 1 when not faded), so fading never swaps shader programs
  const mats = useMemo(() => {
    const P = LIBRARY_PALETTE
    const m = (props) => new THREE.MeshStandardMaterial({ ...props, transparent: true })
    const glow = (hex) => ({ color: hex, emissive: hex, emissiveIntensity: GLOW })
    const glowMap = (map) => ({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: GLOW })
    return {
      facade: m({ map: tex.facade, bumpMap: tex.facadeBump, bumpScale: 0.04, roughness: 0.92 }),
      // never writes depth: the interior behind it has to show through
      glass: m({ ...glowMap(tex.glass), roughness: 0.25, depthWrite: false }),
      band: m({ ...glowMap(tex.band), roughness: 0.25 }),
      pier: m({ map: tex.stone, roughness: 0.92 }),
      parapet: m({ map: tex.stone, roughness: 0.92 }),
      plinth: m({ map: tex.stone, roughness: 0.92 }),
      interiorWall: m({ ...glow(P.interiorBackWall), roughness: 0.95 }),
      interiorFloor: m({ ...glow(P.interiorFloor), roughness: 0.95 }),
      roof: m({ color: '#aaa59d', roughness: 0.95 }),
      skylight: m({ color: '#e9e6df', roughness: 0.6 }),
      plant: m({ color: '#8e8a84', roughness: 0.8 }),
      // never writes depth: its see-through background would cut a hole into the wall
      sign: asLamp(new THREE.MeshBasicMaterial({ map: sign.map, transparent: true, depthWrite: false })),
    }
  }, [tex, sign])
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
      mat.depthWrite = next > 0.98 && mat !== mats.glass && mat !== mats.sign
    }
  })
  const geo = useMemo(() => {
    const roof = new THREE.ShapeGeometry(shapeXZ(F))
    roof.rotateX(-Math.PI / 2)
    roof.translate(0, ROOF, 0)
    const parapet = new THREE.ExtrudeGeometry(shapeXZ(F, insetPolygon(F, PARAPET.t)), { depth: PARAPET.h, bevelEnabled: false })
    parapet.rotateX(-Math.PI / 2)
    parapet.translate(0, ROOF, 0)
    const puv = parapet.attributes.uv // extrude UVs are in metres
    for (let i = 0; i < puv.count; i++) puv.setXY(i, puv.getX(i) / TILE, puv.getY(i) / TILE)
    const all = F.map((_, i) => i)
    const plinth = new THREE.ExtrudeGeometry(shapeXZ(F), { depth: PLINTH_TOP - G, bevelEnabled: false })
    plinth.rotateX(-Math.PI / 2)
    plinth.translate(0, G, 0)
    for (let i = 0, uv = plinth.attributes.uv; i < uv.count; i++) uv.setXY(i, uv.getX(i) / TILE, uv.getY(i) / TILE) // the walls' stone, same size
    const glassLine = insetPolygon(F, GLASS_IN)
    const floor = new THREE.ShapeGeometry(shapeXZ(glassLine))
    floor.rotateX(-Math.PI / 2)
    floor.translate(0, PLINTH_TOP + 0.02, 0)
    // ceiling + soffit, facing down
    const ceiling = new THREE.ShapeGeometry(new THREE.Shape(F.map(([x, z]) => new THREE.Vector2(x, z))))
    ceiling.rotateX(Math.PI / 2)
    ceiling.translate(0, COLONNADE_TOP, 0)
    return {
      walls: edgeQuads(all, { y0: COLONNADE_TOP, y1: ROOF, uTile: FACADE_U, v0: COLONNADE_TOP, vTile: ROOF - COLONNADE_TOP }),
      glass: edgeQuads(all, { pts: glassLine, y0: PLINTH_TOP, y1: COLONNADE_TOP, uTile: 1.0, v0: PLINTH_TOP, vTile: COLONNADE_TOP - PLINTH_TOP }),
      bands: GLAZE.map((b) => edgeQuads(b.edges, { y0: b.y0, y1: b.y1, inset: b.inset, out: b.out, uTile: b.mullion, v0: b.y0, vTile: b.y1 - b.y0 })),
      interiorWall: edgeQuads(all, { pts: insetPolygon(F, INTERIOR_IN), y0: PLINTH_TOP, y1: COLONNADE_TOP, uTile: 1, v0: 0, vTile: 1 }),
      plinth,
      floor,
      ceiling,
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
      sign.map.dispose()
    },
    [geo, mats, tex, sign]
  )

  return (
    <group name="navaNalandaLibrary" userData={MAP_SOLID}>
      <mesh geometry={geo.walls} material={mats.facade} />
      <mesh geometry={geo.piers} material={mats.pier} />
      {/* behind the glass: drawn before it (everything here is in the transparent queue) */}
      <mesh geometry={geo.plinth} material={mats.plinth} renderOrder={-1} />
      <mesh geometry={geo.floor} material={mats.interiorFloor} renderOrder={-1} />
      <mesh geometry={geo.ceiling} material={mats.interiorWall} renderOrder={-1} />
      <mesh geometry={geo.interiorWall} material={mats.interiorWall} renderOrder={-1} />
      <mesh geometry={geo.glass} material={mats.glass} />
      {/* after the wall it hangs on (both are in the transparent queue) */}
      <mesh position={SIGN.position} rotation={[0, SIGN.rotY, 0]} material={mats.sign} renderOrder={1}>
        <planeGeometry args={[sign.width, sign.height]} />
      </mesh>
      {geo.bands.map((g, i) => (
        <mesh key={`b${i}`} geometry={g} material={mats.band} />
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
