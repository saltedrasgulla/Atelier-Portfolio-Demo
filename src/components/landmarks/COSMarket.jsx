/* Thapar COS Market (campus map + Vibhu's reference photos): a single-storey red-brick shop
   arcade on a sweeping curve, its face looking South / South-East over a tiled plaza.
   - Brick piers between recessed shop bays (warm interior glow), a brick band over each
     opening. (The 4 low concrete benches in front of the shops were removed 2026-12-29, the
     round glowing signboards on three piers 2026-12-31, Vibhu.)
   - The signature pale-concrete ribs: one per pier, rising up its face and sweeping forward
     to hold the overhanging canopy (ExtrudeGeometry of a curved 2D shape).
   - Roof: pink-terracotta deck over the shops, grey concrete canopy rim with skylight cutouts.
   - Brick (2026-12-31, Vibhu's brief, cut off after the config): the piers, the building mass and
     the bands over the openings are oversized running-bond brick (COS_BRICK_CONFIG), one canvas
     texture + bump map, with box UVs scaled to metres so every face shows the same brick size.
   - Plaza (2026-12-31, Vibhu's brief): pink / grey checker blocks following the curve, small
     running-bond pavers inside each (COS_PLAZA_TILE_CONFIG); polar UVs on the ring, one canvas.
   - Walkway (2026-12-31): the asphalt spur from the main E–W road is now a tiled path on the same
     footprint (ROADS.cosSpur): grey 90° herringbone with pinkish-red edge rows (COS_WALKWAY_CONFIG).
   Fixed colliders on the shop fronts / piers; the plaza is drivable
   (reached by the asphalt spur off the main E–W road). Layout: src/data/campusLayout.js. */

import { Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { asLamp } from '../../utils/campusSkyShader'
import { Text } from '@react-three/drei'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { COS, COS_BAYS, COS_KIOSKS, ROADS, Y } from '../../data/campusLayout'
import { useWorldStore } from '../../store/useWorldStore'

const FONT = '/fonts/YanoneKaffeesatz-Bold.ttf'

const COS_BRICK_CONFIG = {
  // ~2× larger, chunky architectural-maquette bricks (~2 bricks across a pier's front face)
  brickWidthMeters: 0.62,
  brickHeightMeters: 0.28,
  mortarThicknessRatio: 0.075,

  // Bright warm terracotta red, so the piers still read brick-red in the canopy's shade
  brickShades: [
    '#A84334', // core warm terracotta red
    '#B64D3C', // brighter sunlit clay red
    '#9B3B2D', // deeper brick red (never muddy brown/black)
    '#BE5644', // warm terracotta highlight brick
    '#A03F31', // balanced roasted terracotta
  ],
  mortarColor: '#CFC4B8', // light warm stone-cream mortar so courses stay crisp in shade
  bumpScale: 0.012, // subtle relief without dark shadow noise
}

const COS_PLAZA_TILE_CONFIG = {
  // Two-tone palette from Vibhu's reference
  pinkBase: '#DDAFA4', // soft sun-washed blush terracotta-pink paver blocks
  pinkShades: ['#D6A69A', '#DDAFA4', '#E3B9AE', '#CFA094'],
  pinkGrout: '#BA8E83',

  greyBase: '#D5D6D2', // soft pale stone-grey paver blocks
  greyShades: ['#CCCDC9', '#D5D6D2', '#DDDEDB', '#C4C5C1'],
  greyGrout: '#AEAFAB',

  // Big checkerboard blocks that follow the curve
  arcCheckers: 16, // alternating colour blocks along the arc
  radialBands: 3, // rings from the shop line out to the plaza edge
  dividerBandWidthRatio: 0.04, // slim pale-grey strip between the inner walkway band and the rest (0 = off)

  // Small pavers inside every block
  paversPerBlockAlongArc: 10,
  paversPerBlockRadial: 6,
  bumpScale: 0.008,
}

// Tiled walkway from the main E–W road into the plaza (where the asphalt spur was): light grey
// 90° herringbone, a few rows of pinkish-red pavers along both edges (Vibhu's reference).
const COS_WALKWAY_CONFIG = {
  herringboneLengthMeters: 0.4, // paver length (2:1 pavers)
  greyShades: ['#DCDDD9', '#D2D3CF', '#E4E5E1', '#CACBC7'],
  greyGrout: '#A9AAA6',
  borderRows: 2, // pink rows along each edge
  borderPaverMeters: { length: 0.4, width: 0.2 }, // long side along the walkway
  pinkShades: ['#CF8F84', '#D69A8F', '#C8877B', '#DBA297'],
  pinkGrout: '#A9776D',
  bumpScale: 0.008,
}

const { centre: C, r: R, a0: A0, a1: A1 } = COS
const BAYS = COS_BAYS
const STEP = (A1 - A0) / BAYS
const R_IN = R - 6 // back of the building
// Ribs + canopy: a faint self-glow of their own colour so they show on screen at about their hex
// under the dim campus light (Vibhu, 2026-12-31; 0.45 measured: lit faces ≈ the hex)
const paleGlow = (hex) => ({ color: hex, emissive: hex, emissiveIntensity: 0.45 })
const SHOP_D = 3.2 // shop recess depth
const H = 4.2 // brick height
const OPEN_H = 3.0 // shop opening height
const PIER = { w: 1.1, out: 0.6 } // tangential width, projection in front of the shop line
const CANOPY = { r1: R + 3.5, y0: 4.25, t: 0.32 }
const DECK = { y0: 4.2, t: 0.3 }
// Drive-up kiosk pads (shared with the campus map via campusLayout.js)
const KIOSK_R = COS_KIOSKS.r
const KIOSK_PAD = COS_KIOSKS.pad
const KIOSKS = COS_KIOSKS.list

const polar = (r, a, y = 0) => [C.x + r * Math.cos(a), y, C.z + r * Math.sin(a)]
const chord = (r, half) => 2 * r * Math.sin(half)

/* Flat annulus sector (r0 → r1, angles a0 → a1) extruded up from y0 by t, with optional
   polar-rectangle holes [{ r0, r1, a0, a1 }]. Shape space (x, -z) → rotateX(-π/2) → world. */
function ringSlab(r0, r1, a0, a1, y0, t, holes = []) {
  const pt = (r, a) => new THREE.Vector2(C.x + r * Math.cos(a), -(C.z + r * Math.sin(a)))
  const seg = 48
  const shape = new THREE.Shape()
  for (let i = 0; i <= seg; i++) {
    const p = pt(r1, a0 + ((a1 - a0) * i) / seg)
    if (i === 0) shape.moveTo(p.x, p.y)
    else shape.lineTo(p.x, p.y)
  }
  for (let i = seg; i >= 0; i--) {
    const p = pt(r0, a0 + ((a1 - a0) * i) / seg)
    shape.lineTo(p.x, p.y)
  }
  holes.forEach((h) => {
    const path = new THREE.Path()
    const c = [pt(h.r0, h.a0), pt(h.r1, h.a0), pt(h.r1, h.a1), pt(h.r0, h.a1)]
    path.moveTo(c[0].x, c[0].y)
    c.slice(1).forEach((p) => path.lineTo(p.x, p.y))
    path.lineTo(c[0].x, c[0].y)
    shape.holes.push(path)
  })
  const g = new THREE.ExtrudeGeometry(shape, { depth: t, bevelEnabled: false, curveSegments: 1 })
  g.rotateX(-Math.PI / 2)
  g.translate(0, y0, 0)
  return g
}

// The curved concrete rib, in (radial out, up), extruded 0.32 m along the facade
function ribGeometry() {
  const reach = CANOPY.r1 - (R + PIER.out) - 0.15
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.lineTo(0.38, 0)
  s.lineTo(0.38, 2.2)
  s.quadraticCurveTo(0.5, CANOPY.y0 - 0.3, reach, CANOPY.y0 - 0.3)
  s.lineTo(reach, CANOPY.y0 + 0.01)
  s.quadraticCurveTo(0.12, CANOPY.y0 - 0.05, 0, 2.3)
  s.lineTo(0, 0)
  const g = new THREE.ExtrudeGeometry(s, { depth: 0.32, bevelEnabled: false, curveSegments: 12 })
  g.translate(0, 0, -0.16)
  return g
}

// Running-bond brick: colour map + bump map from one layout. One texture tile = 4 bricks across
// × 4 courses (every other course shifted half a brick), so it repeats seamlessly.
const BRICK_TILE = { cols: 4, rows: 4 }
function brickTextures() {
  const B = COS_BRICK_CONFIG
  const bw = 128 // px per brick (incl. its share of mortar)
  const bh = Math.round((bw * B.brickHeightMeters) / B.brickWidthMeters)
  const W = bw * BRICK_TILE.cols
  const Hh = bh * BRICK_TILE.rows
  const mortar = Math.max(2, Math.round(bh * B.mortarThicknessRatio))
  const make = () => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = Hh
    return [c, c.getContext('2d')]
  }
  const [cc, col] = make()
  const [bc, bump] = make()
  col.fillStyle = B.mortarColor
  col.fillRect(0, 0, W, Hh)
  bump.fillStyle = '#000000'
  bump.fillRect(0, 0, W, Hh)
  let k = 0
  for (let r = 0; r < BRICK_TILE.rows; r++) {
    const off = r % 2 ? bw / 2 : 0
    for (let i = -1; i <= BRICK_TILE.cols; i++) {
      const x = i * bw + off + mortar / 2
      const y = r * bh + mortar / 2
      col.fillStyle = B.brickShades[(k * 3 + r * 2 + (k % 3)) % B.brickShades.length]
      k++
      col.fillRect(x, y, bw - mortar, bh - mortar)
      // a faint lighter top edge + darker bottom edge so each brick reads a little bevelled
      col.fillStyle = 'rgba(255,255,255,0.05)'
      col.fillRect(x, y, bw - mortar, 2)
      col.fillStyle = 'rgba(0,0,0,0.07)'
      col.fillRect(x, y + bh - mortar - 3, bw - mortar, 3)
      bump.fillStyle = '#ffffff'
      bump.fillRect(x, y, bw - mortar, bh - mortar)
    }
  }
  const tile = (c, srgb) => {
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    // UVs are in metres (brickBoxGeometry): one tile covers cols × rows bricks
    t.repeat.set(1 / (BRICK_TILE.cols * B.brickWidthMeters), 1 / (BRICK_TILE.rows * B.brickHeightMeters))
    t.anisotropy = 8
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  return { map: tile(cc, true), bump: tile(bc, false) }
}

// Box with UVs in metres on every face, so the brick texture keeps one size on boxes of any size
// (BoxGeometry face order: +x, -x, +y, -y, +z, -z; 4 vertices each)
function brickBoxGeometry(sx, sy, sz) {
  const g = new THREE.BoxGeometry(sx, sy, sz)
  const uv = g.attributes.uv
  const faceSize = [[sz, sy], [sz, sy], [sx, sz], [sx, sz], [sx, sy], [sx, sy]]
  for (let f = 0; f < 6; f++) {
    for (let v = 0; v < 4; v++) {
      const i = f * 4 + v
      uv.setXY(i, uv.getX(i) * faceSize[f][0], uv.getY(i) * faceSize[f][1])
    }
  }
  return g
}

// Plaza paving: big pink / grey checker blocks that follow the curve, each filled with small
// running-bond pavers. The ring gets polar UVs (u along the arc, v outward), so one canvas
// covers the whole plaza without repeating. Colour map + bump map from one layout.
const PLAZA_R0 = R - SHOP_D
const PLAZA_ARC = { start: -A1 - 0.06, length: A1 - A0 + 0.12 }
function plazaGeometry() {
  const thetaSeg = 96
  const phiSeg = 4
  const g = new THREE.RingGeometry(PLAZA_R0, COS.plazaR, thetaSeg, phiSeg, PLAZA_ARC.start, PLAZA_ARC.length)
  const uv = g.attributes.uv
  // RingGeometry vertex order: rings outward (j), each from thetaStart along the arc (i)
  for (let j = 0; j <= phiSeg; j++) {
    for (let i = 0; i <= thetaSeg; i++) uv.setXY(j * (thetaSeg + 1) + i, i / thetaSeg, j / phiSeg)
  }
  uv.needsUpdate = true
  return g
}
function plazaTextures() {
  const P = COS_PLAZA_TILE_CONFIG
  const nA = P.arcCheckers * P.paversPerBlockAlongArc // pavers along the arc
  const nR = P.radialBands * P.paversPerBlockRadial // pavers outward
  // paver size in metres (arc measured at mid radius), so the canvas keeps their shape
  const arcM = (PLAZA_ARC.length * (PLAZA_R0 + COS.plazaR)) / 2 / nA
  const radM = (COS.plazaR - PLAZA_R0) / nR
  const pa = Math.min(20, Math.max(8, Math.floor(4096 / nA))) // px per paver along the arc
  const pr = Math.min(64, Math.max(8, Math.round((pa * radM) / arcM)))
  const W = nA * pa
  const Hh = nR * pr
  const grout = Math.max(1, Math.round(Math.min(pa, pr) * 0.1))
  const make = () => {
    const c = document.createElement('canvas')
    c.width = W
    c.height = Hh
    return [c, c.getContext('2d')]
  }
  const [cc, col] = make()
  const [bc, bump] = make()
  bump.fillStyle = '#000000'
  bump.fillRect(0, 0, W, Hh)
  const hash = (a, b) => {
    const x = Math.sin(a * 127.1 + b * 311.7) * 43758.5453
    return x - Math.floor(x)
  }
  const blockW = P.paversPerBlockAlongArc * pa
  const blockH = P.paversPerBlockRadial * pr
  for (let bj = 0; bj < P.radialBands; bj++) {
    for (let bi = 0; bi < P.arcCheckers; bi++) {
      const pink = (bi + bj) % 2 === 0
      const shades = pink ? P.pinkShades : P.greyShades
      const x0 = bi * blockW
      const y0 = bj * blockH
      col.fillStyle = pink ? P.pinkGrout : P.greyGrout
      col.fillRect(x0, y0, blockW, blockH)
      col.save()
      col.beginPath()
      col.rect(x0, y0, blockW, blockH)
      col.clip()
      bump.save()
      bump.beginPath()
      bump.rect(x0, y0, blockW, blockH)
      bump.clip()
      for (let r = 0; r < P.paversPerBlockRadial; r++) {
        const off = r % 2 ? pa / 2 : 0
        for (let i = -1; i <= P.paversPerBlockAlongArc; i++) {
          const x = x0 + i * pa + off + grout / 2
          const y = y0 + r * pr + grout / 2
          col.fillStyle = shades[Math.floor(hash(bi * 97 + i, bj * 53 + r) * shades.length)]
          col.fillRect(x, y, pa - grout, pr - grout)
          bump.fillStyle = '#ffffff'
          bump.fillRect(x, y, pa - grout, pr - grout)
        }
      }
      col.restore()
      bump.restore()
    }
  }
  // slim pale-grey strip between the inner walkway band and the rest
  const dh = Math.round(Hh * P.dividerBandWidthRatio)
  if (dh > 0 && P.radialBands > 1) {
    const y = blockH - dh / 2
    col.fillStyle = P.greyGrout
    col.fillRect(0, y, W, dh)
    col.fillStyle = P.greyShades[2]
    col.fillRect(0, y + grout, W, dh - 2 * grout)
    bump.fillStyle = '#000000'
    bump.fillRect(0, y, W, dh)
    bump.fillStyle = '#ffffff'
    bump.fillRect(0, y + grout, W, dh - 2 * grout)
  }
  const tex = (c, srgb) => {
    const t = new THREE.CanvasTexture(c)
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping
    t.anisotropy = 8
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    return t
  }
  return { map: tex(cc, true), bump: tex(bc, false) }
}

// ---- COS walkway (ROADS.cosSpur footprint: main road edge → plaza edge) ----
const WALK = ROADS.cosSpur
const plazaEdgeZ = (x) => C.z + Math.sqrt(COS.plazaR ** 2 - (x - C.x) ** 2) // plaza's outer rim on line x
// Flat strip x0 → x1 from the road edge (WALK.z1) north to the plaza rim; uvOf(x, z) sets its UVs
function walkStrip(x0, x1, uvOf) {
  const s = new THREE.Shape() // shape space (x, -z)
  s.moveTo(x0, -WALK.z1)
  s.lineTo(x1, -WALK.z1)
  const n = 12
  for (let i = 0; i <= n; i++) {
    const x = x1 + ((x0 - x1) * i) / n
    s.lineTo(x, -plazaEdgeZ(x))
  }
  const g = new THREE.ShapeGeometry(s)
  const pos = g.attributes.position
  const uv = g.attributes.uv
  for (let i = 0; i < pos.count; i++) uv.setXY(i, ...uvOf(pos.getX(i), -pos.getY(i)))
  g.rotateX(-Math.PI / 2)
  return g
}
const canvas2 = (w, h) => {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')]
}
const repeatTex = (c, srgb) => {
  const t = new THREE.CanvasTexture(c)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.anisotropy = 8
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  return t
}
const pick = (list, a, b) => list[Math.abs(Math.floor(Math.sin(a * 91.7 + b * 47.3) * 9973)) % list.length]
// 45°-turned herringbone (rows of zigzags run along the walkway). Pattern unit u = half a paver;
// in the turned frame it repeats every √2·u along and 2√2·u across, so the canvas holds 8 × 4
// such periods (√2·u = 64 px) and the shades repeat with it → seamless.
const HB = { along: 8, across: 4, px: 64 }
function herringboneTextures() {
  const P = COS_WALKWAY_CONFIG
  const W = HB.across * 2 * HB.px
  const H = HB.along * HB.px
  const [cc, col] = canvas2(W, H)
  const [bc, bump] = canvas2(W, H)
  col.fillStyle = P.greyGrout
  col.fillRect(0, 0, W, H)
  bump.fillStyle = '#000000'
  bump.fillRect(0, 0, W, H)
  const u = HB.px / Math.SQRT2
  const c = Math.SQRT1_2 * u
  const g = 0.07 // grout, in units of u
  ;[col, bump].forEach((ctx) => ctx.setTransform(c, c, -c, c, 0, 0)) // rotate 45°, scale to u
  const mod = (a, m) => ((a % m) + m) % m
  for (let k = -HB.along - 6; k <= HB.along + 2 * HB.across + 6; k++) {
    for (let m = -HB.across - 4; m <= HB.across + 4; m++) {
      const bx = k + 2 * m
      const by = k - 2 * m
      const kk = mod(k, HB.along)
      const mm = mod(m, HB.across)
      // horizontal paver [bx, bx+2] × [by, by+1], vertical one [bx, bx+1] × [by+1, by+3]
      col.fillStyle = pick(P.greyShades, kk, mm * 2)
      col.fillRect(bx + g / 2, by + g / 2, 2 - g, 1 - g)
      col.fillStyle = pick(P.greyShades, kk, mm * 2 + 1)
      col.fillRect(bx + g / 2, by + 1 + g / 2, 1 - g, 2 - g)
      bump.fillStyle = '#ffffff'
      bump.fillRect(bx + g / 2, by + g / 2, 2 - g, 1 - g)
      bump.fillRect(bx + g / 2, by + 1 + g / 2, 1 - g, 2 - g)
    }
  }
  const unitM = P.herringboneLengthMeters / 2
  return {
    map: repeatTex(cc, true),
    bump: repeatTex(bc, false),
    tileAcross: HB.across * 2 * Math.SQRT2 * unitM,
    tileAlong: HB.along * Math.SQRT2 * unitM,
  }
}
// Edge strip: running-bond pinkish-red pavers, long side along the walkway; 8 pavers per tile
function borderTextures() {
  const P = COS_WALKWAY_CONFIG
  const cw = 64
  const ch = Math.round((cw * P.borderPaverMeters.length) / P.borderPaverMeters.width)
  const rows = 8
  const W = cw * P.borderRows
  const H = ch * rows
  const [cc, col] = canvas2(W, H)
  const [bc, bump] = canvas2(W, H)
  col.fillStyle = P.pinkGrout
  col.fillRect(0, 0, W, H)
  bump.fillStyle = '#000000'
  bump.fillRect(0, 0, W, H)
  const g = 4
  for (let i = 0; i < P.borderRows; i++) {
    const off = i % 2 ? ch / 2 : 0
    for (let j = -1; j <= rows; j++) {
      const x = i * cw + g / 2
      const y = j * ch + off + g / 2
      col.fillStyle = pick(P.pinkShades, i, (j + rows) % rows)
      col.fillRect(x, y, cw - g, ch - g)
      bump.fillStyle = '#ffffff'
      bump.fillRect(x, y, cw - g, ch - g)
    }
  }
  return { map: repeatTex(cc, true), bump: repeatTex(bc, false), tileAlong: rows * P.borderPaverMeters.length }
}
function COSWalkway() {
  const parts = useMemo(() => {
    const P = COS_WALKWAY_CONFIG
    const bw = P.borderRows * P.borderPaverMeters.width
    const hb = herringboneTextures()
    const bd = borderTextures()
    const mat = (t) =>
      new THREE.MeshStandardMaterial({ map: t.map, bumpMap: t.bump, bumpScale: P.bumpScale, roughness: 0.92, metalness: 0 })
    return {
      centre: walkStrip(WALK.x0 + bw, WALK.x1 - bw, (x, z) => [x / hb.tileAcross, z / hb.tileAlong]),
      left: walkStrip(WALK.x0, WALK.x0 + bw, (x, z) => [(x - WALK.x0) / bw, z / bd.tileAlong]),
      right: walkStrip(WALK.x1 - bw, WALK.x1, (x, z) => [(WALK.x1 - x) / bw, z / bd.tileAlong]),
      hbMat: mat(hb),
      bdMat: mat(bd),
      textures: [hb.map, hb.bump, bd.map, bd.bump],
    }
  }, [])
  useEffect(
    () => () => {
      ;[parts.centre, parts.left, parts.right, parts.hbMat, parts.bdMat, ...parts.textures].forEach((x) => x.dispose())
    },
    [parts]
  )
  return (
    <group position={[0, Y.paving, 0]}>
      <mesh geometry={parts.centre} material={parts.hbMat} />
      <mesh geometry={parts.left} material={parts.bdMat} />
      <mesh geometry={parts.right} material={parts.bdMat} />
    </group>
  )
}

// A box oriented to the ring: radial span r0 → r1, tangential width w, heights y0 → y1
function RBox({ r0, r1, a, w, y0, y1, material }) {
  return (
    <mesh position={polar((r0 + r1) / 2, a, (y0 + y1) / 2)} rotation={[0, -a, 0]} material={material}>
      <boxGeometry args={[r1 - r0, y1 - y0, w]} />
    </mesh>
  )
}
// RBox in brick: same placement, metre-scaled UVs (geometry built once per box)
function BrickBox({ r0, r1, a, w, y0, y1, material }) {
  const geometry = useMemo(() => brickBoxGeometry(r1 - r0, y1 - y0, w), [r0, r1, y0, y1, w])
  useEffect(() => () => geometry.dispose(), [geometry])
  return <mesh geometry={geometry} position={polar((r0 + r1) / 2, a, (y0 + y1) / 2)} rotation={[0, -a, 0]} material={material} />
}
function RCollider({ r0, r1, a, w, y0, y1 }) {
  return <CuboidCollider args={[(r1 - r0) / 2, (y1 - y0) / 2, w / 2]} position={polar((r0 + r1) / 2, a, (y0 + y1) / 2)} rotation={[0, -a, 0]} />
}

export default function COSMarket() {
  const activeZone = useWorldStore((s) => s.activeCampusZone)
  const setActiveCampusZone = useWorldStore((s) => s.setActiveCampusZone)
  const clearActiveCampusZone = useWorldStore((s) => s.clearActiveCampusZone)
  const isCart = (e) => e.other.rigidBodyObject?.name === 'golfCart'
  const geo = useMemo(() => {
    const holes = Array.from({ length: BAYS }, (_, i) => {
      const am = A0 + STEP * (i + 0.5)
      const half = 0.55 / (R + 2)
      return { r0: R + 1.4, r1: R + 2.4, a0: am - half, a1: am + half }
    })
    return {
      deck: ringSlab(R_IN, R - 0.2, A0 - 0.03, A1 + 0.03, DECK.y0, DECK.t),
      canopy: ringSlab(R - 0.2, CANOPY.r1, A0 - 0.03, A1 + 0.03, CANOPY.y0, CANOPY.t, holes),
      rib: ribGeometry(),
      plaza: plazaGeometry(),
    }
  }, [])
  const brickTex = useMemo(() => brickTextures(), [])
  const plazaTex = useMemo(() => plazaTextures(), [])
  const mats = useMemo(
    () => ({
      // White base colour (never tint the map darker) + a faint warm self-bounce so the canopy's shade can't crush it
      brick: new THREE.MeshStandardMaterial({
        map: brickTex.map,
        bumpMap: brickTex.bump,
        bumpScale: COS_BRICK_CONFIG.bumpScale,
        color: '#ffffff',
        emissive: '#4a1812',
        emissiveIntensity: 0.14,
        roughness: 0.88,
        metalness: 0,
      }),
      concrete: new THREE.MeshStandardMaterial({ ...paleGlow('#C0BEB9'), roughness: 0.85, flatShading: true }),
      canopy: new THREE.MeshStandardMaterial({ ...paleGlow('#9B9B99'), roughness: 0.85, flatShading: true }),
      deck: new THREE.MeshStandardMaterial({ color: '#d98a84', roughness: 0.95, flatShading: true }),
      shop: asLamp(new THREE.MeshStandardMaterial({ color: '#4a3326', emissive: '#ffb562', emissiveIntensity: 0.35, roughness: 0.9 })),
      ceiling: new THREE.MeshStandardMaterial({ color: '#3a2c25', roughness: 0.9 }),
      plaza: new THREE.MeshStandardMaterial({
        map: plazaTex.map,
        bumpMap: plazaTex.bump,
        bumpScale: COS_PLAZA_TILE_CONFIG.bumpScale,
        roughness: 0.92,
        metalness: 0,
      }),
      kioskPad: new THREE.MeshStandardMaterial({ color: '#2b2f36', roughness: 0.92 }),
      kioskBorderIdle: asLamp(new THREE.MeshStandardMaterial({
        color: '#f4efe4',
        emissive: '#ffe7a8',
        emissiveIntensity: 0.18,
        roughness: 0.85,
      })),
      kioskBorderActive: asLamp(new THREE.MeshStandardMaterial({
        color: '#fff6d6',
        emissive: '#ffe7a8',
        emissiveIntensity: 0.95,
        roughness: 0.6,
      })),
    }),
    [brickTex, plazaTex]
  )
  useEffect(
    () => () => {
      ;['deck', 'canopy', 'rib', 'plaza'].forEach((k) => geo[k].dispose())
      plazaTex.map.dispose()
      plazaTex.bump.dispose()
      brickTex.map.dispose()
      brickTex.bump.dispose()
      Object.values(mats).forEach((m) => m.dispose())
    },
    [geo, mats, brickTex, plazaTex]
  )

  const piers = Array.from({ length: BAYS + 1 }, (_, i) => A0 + STEP * i)
  const bays = Array.from({ length: BAYS }, (_, i) => A0 + STEP * (i + 0.5))
  const half = STEP / 2

  return (
    <group>
      {/* ---- Tiled walkway from the main road ---- */}
      <COSWalkway />

      {/* ---- Plaza tiles (also the shop floors) ---- */}
      <mesh geometry={geo.plaza} material={mats.plaza} rotation={[-Math.PI / 2, 0, 0]} position={[C.x, Y.paving, C.z]} />

      {/* ---- Shop bays ---- */}
      {bays.map((a, i) => (
        <group key={i}>
          {/* building mass behind the shops */}
          <BrickBox r0={R_IN} r1={R - SHOP_D} a={a} w={chord(R - SHOP_D, half) + 0.2} y0={0} y1={H} material={mats.brick} />
          {/* glowing back wall of the recessed shop */}
          <RBox r0={R - SHOP_D} r1={R - SHOP_D + 0.06} a={a} w={chord(R - SHOP_D, half)} y0={0} y1={OPEN_H} material={mats.shop} />
          {/* shop ceiling + brick band over the opening */}
          <RBox r0={R - SHOP_D} r1={R} a={a} w={chord(R, half)} y0={OPEN_H} y1={OPEN_H + 0.08} material={mats.ceiling} />
          <BrickBox r0={R - 0.45} r1={R} a={a} w={chord(R, half)} y0={OPEN_H} y1={H} material={mats.brick} />
          {/* pale lintel edge */}
          <RBox r0={R - 0.02} r1={R + 0.06} a={a} w={chord(R, half) - PIER.w} y0={OPEN_H - 0.02} y1={OPEN_H + 0.12} material={mats.concrete} />
        </group>
      ))}

      {/* ---- Piers, ribs ---- */}
      {piers.map((a, i) => (
        <group key={i}>
          <BrickBox r0={R - SHOP_D} r1={R + PIER.out} a={a} w={PIER.w} y0={0} y1={H} material={mats.brick} />
          <mesh geometry={geo.rib} material={mats.concrete} position={polar(R + PIER.out, a)} rotation={[0, -a, 0]} />
        </group>
      ))}

      {/* ---- Roof: terracotta deck + grey canopy rim with skylights ---- */}
      <mesh geometry={geo.deck} material={mats.deck} />
      <mesh geometry={geo.canopy} material={mats.canopy} />

      {/* ---- Drive-up COS Market kiosk pads ---- */}
      {KIOSKS.map(({ bay, id }) => {
        const a = bays[bay]
        const active = activeZone === id
        const borderMat = active ? mats.kioskBorderActive : mats.kioskBorderIdle
        const { depth, width, line } = KIOSK_PAD
        return (
          <group key={id} position={polar(KIOSK_R, a, Y.paving + 0.004)} rotation={[0, -a, 0]}>
            <mesh rotation={[-Math.PI / 2, 0, 0]} material={mats.kioskPad}>
              <planeGeometry args={[depth, width]} />
            </mesh>
            {[
              [depth / 2 - line / 2, 0, line, width],
              [-depth / 2 + line / 2, 0, line, width],
              [0, width / 2 - line / 2, depth, line],
              [0, -width / 2 + line / 2, depth, line],
            ].map(([lx, lz, sx, sz], bi) => (
              <mesh key={bi} rotation={[-Math.PI / 2, 0, 0]} position={[lx, 0.002, lz]} material={borderMat}>
                <planeGeometry args={[sx, sz]} />
              </mesh>
            ))}
            <Suspense fallback={null}>
              <Text
                font={FONT}
                fontSize={0.44}
                letterSpacing={0.08}
                color={active ? '#ffe7a8' : '#ffffff'}
                anchorX="center"
                anchorY="middle"
                rotation={[-Math.PI / 2, 0, Math.PI / 2]}
                position={[0, 0.004, 0]}
              >
                {id}
              </Text>
            </Suspense>
          </group>
        )
      })}

      {/* ---- Fixed colliders: shop fronts, piers (+ rib feet), kiosk sensors ---- */}
      <RigidBody type="fixed" colliders={false}>
        {bays.map((a, i) => (
          <RCollider key={i} r0={R_IN} r1={R} a={a} w={chord(R, half)} y0={0} y1={H} />
        ))}
        {piers.map((a, i) => (
          <RCollider key={i} r0={R - SHOP_D} r1={R + PIER.out + 0.4} a={a} w={PIER.w} y0={0} y1={H} />
        ))}
        {KIOSKS.map(({ bay, id }) => {
          const a = bays[bay]
          return (
            <CuboidCollider
              key={id}
              sensor
              args={[KIOSK_PAD.depth / 2, 0.6, KIOSK_PAD.width / 2]}
              position={polar(KIOSK_R, a, 0.6)}
              rotation={[0, -a, 0]}
              onIntersectionEnter={(e) => isCart(e) && setActiveCampusZone(id)}
              onIntersectionExit={(e) => isCart(e) && clearActiveCampusZone(id)}
            />
          )
        })}
      </RigidBody>
    </group>
  )
}
