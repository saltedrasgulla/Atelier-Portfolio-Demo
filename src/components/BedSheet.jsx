import { Suspense, useEffect, useMemo } from 'react'
import { useTexture } from '@react-three/drei'
import * as THREE from 'three'
import { toCreasedNormals } from 'three/addons/utils/BufferGeometryUtils.js'

/* ------------------------------------------------------------------
   Fitted dusty slate-teal cotton bedsheet over the mattress (2026-12-27). It IS the mattress
   surface: a box rounded on its top and vertical edges (radius = the old mattress's), no bottom
   face. Mostly taut and flat like a made hostel bed — 3 long soft diagonal creases on top and
   3 faint corner-tuck pinches on the sides; the bottom hem is locked flush to the bed frame.
   Fabric = the real photo public/textures/bedsheet.png, mapped ONCE over the bed (no tiling),
   unfolded continuously down the sides. Built once in useMemo — zero per-frame cost.
     size     — [width, height, length] of the mattress (m); length runs along local Z
     position — mattress centre. Top surface is at position.y + height / 2.
   ------------------------------------------------------------------ */

const TEXTURE_URL = '/textures/bedsheet.png'
// Plain-fabric part of the photo: left 84 % (the right edge has a stitched hem) and the top 42 %
// (below that a folded-back corner flap and the bottom hem show). In UV space (v up, flipY).
const CROP = { u0: 0, u1: 0.84, v0: 0.58, v1: 1 }

const RADIUS = 0.035
const SEG = { w: 48, h: 8, l: 110 }

const smoothstep = (a, b, x) => {
  const t = Math.min(Math.max((x - a) / (b - a), 0), 1)
  return t * t * (3 - 2 * t)
}

// 3 long, soft, asymmetric diagonal creases on the top (Gaussian across the line, fading
// along it), max 2.5–4.5 mm, faded to 0 near every edge. Positions are fractions of the
// half-width / half-length; dir is the crease direction in (x, z).
const CREASES = [
  { px: -0.25, pz: 0.1, dir: [0.42, 0.91], amp: 0.0042, width: 0.035, reach: 0.45 },
  { px: 0.3, pz: -0.35, dir: [-0.55, 0.83], amp: -0.003, width: 0.028, reach: 0.32 },
  { px: 0.1, pz: 0.55, dir: [0.8, 0.6], amp: 0.0028, width: 0.03, reach: 0.22 },
]

function creaseHeight(x, z, hx, hz) {
  const edge = Math.min(hx - Math.abs(x), hz - Math.abs(z))
  const fade = smoothstep(0.04, 0.2, edge)
  if (fade === 0) return 0
  let h = 0
  for (const c of CREASES) {
    const dx = x - c.px * hx
    const dz = z - c.pz * hz
    const len = Math.hypot(c.dir[0], c.dir[1])
    const ux = c.dir[0] / len
    const uz = c.dir[1] / len
    const along = dx * ux + dz * uz
    const across = dx * uz - dz * ux
    h += c.amp * Math.exp(-(across * across) / (2 * c.width * c.width)) * Math.exp(-(along * along) / (2 * c.reach * c.reach))
  }
  return h * fade
}

// Faint vertical tuck pinches near 3 corners (both foot corners + one head corner), ≤ 3 mm,
// fading to 0 at the bottom frame lip. `up` = 0 at the bottom → 1 at the top edge.
const PINCHES = [
  { sx: 1, sz: 1 },
  { sx: -1, sz: 1 },
  { sx: 1, sz: -1 },
]
function pinch(x, z, up, hx, hz) {
  let h = 0
  for (const p of PINCHES) {
    if (Math.sign(x) !== p.sx || Math.sign(z) !== p.sz) continue
    const d = Math.min(hx - Math.abs(x), hz - Math.abs(z)) // distance in from the nearer side's corner
    const off = Math.max(hx - Math.abs(x), hz - Math.abs(z)) // distance along the side from the corner
    if (d > 0.02) continue
    h += 0.0028 * Math.exp(-((off - 0.07) ** 2) / (2 * 0.012 * 0.012)) * up
  }
  return h
}

function buildSheetGeometry(width, height, length) {
  const hx = width / 2
  const hy = height / 2
  const hz = length / 2
  const box = new THREE.BoxGeometry(width, height, length, SEG.w, SEG.h, SEG.l)
  const pos = box.attributes.position
  const nor = box.attributes.normal
  const uv = box.attributes.uv
  const p = new THREE.Vector3()
  const inner = new THREE.Vector3()
  const n = new THREE.Vector3()
  // Unfolded extents: the sheet laid flat (top + both sides along each axis)
  const spanX = 2 * (hx + height)
  const spanZ = 2 * (hz + height)

  for (let i = 0; i < pos.count; i++) {
    p.fromBufferAttribute(pos, i)
    const fx = nor.getX(i)
    const fz = nor.getZ(i)
    const bottom = p.y <= -hy + 1e-6

    // Round the top and vertical edges (the bottom sits flat on the bed box)
    inner.set(
      THREE.MathUtils.clamp(p.x, -(hx - RADIUS), hx - RADIUS),
      Math.min(p.y, hy - RADIUS),
      THREE.MathUtils.clamp(p.z, -(hz - RADIUS), hz - RADIUS)
    )
    n.subVectors(p, inner)
    if (n.lengthSq() < 1e-12) n.set(fx, nor.getY(i), fz)
    n.normalize()
    p.copy(inner).addScaledVector(n, RADIUS)

    // Continuous UVs: unfold the sides outward from the top, then map the plain-fabric crop
    // once over the whole sheet (bed length → image width)
    const drop = hy - p.y // 0 on the top → height at the bottom hem
    let ux = p.x
    let uz = p.z
    if (Math.abs(fx) >= Math.abs(fz)) ux += Math.sign(p.x) * drop
    else uz += Math.sign(p.z) * drop
    uv.setXY(
      i,
      CROP.u0 + (uz / spanZ + 0.5) * (CROP.u1 - CROP.u0),
      CROP.v0 + (ux / spanX + 0.5) * (CROP.v1 - CROP.v0)
    )

    // Displacement along the surface normal: creases on top, pinches on the sides, none at the hem
    if (!bottom) {
      const topW = smoothstep(0.35, 0.9, n.y)
      const up = (p.y + hy) / height
      const disp = topW * creaseHeight(p.x, p.z, hx, hz) + (1 - topW) * pinch(p.x, p.z, up, hx, hz)
      p.addScaledVector(n, disp)
    } else {
      p.y = -hy
    }
    pos.setXYZ(i, p.x, p.y, p.z)
  }

  // Drop the bottom face (BoxGeometry group 3 = -Y)
  const index = box.index.array
  const keep = []
  for (const g of box.groups) {
    if (g.materialIndex === 3) continue
    for (let k = g.start; k < g.start + g.count; k++) keep.push(index[k])
  }
  box.setIndex(keep)
  box.clearGroups()

  // Vertex normals, smoothed across the box's face seams so edges and creases shade continuously
  const geo = toCreasedNormals(box, Math.PI / 3)
  box.dispose()
  return geo
}

function Sheet({ size, position }) {
  const [w, h, l] = size
  const texture = useTexture(TEXTURE_URL, (t) => {
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
  })
  const geometry = useMemo(() => buildSheetGeometry(w, h, l), [w, h, l])
  useEffect(() => () => geometry.dispose(), [geometry])

  return (
    <mesh geometry={geometry} position={position} castShadow receiveShadow>
      <meshStandardMaterial map={texture} color="#ffffff" roughness={0.96} metalness={0} />
    </mesh>
  )
}

export default function BedSheet(props) {
  // Own boundary: the room never waits on (or blanks for) the fabric photo
  return (
    <Suspense fallback={null}>
      <Sheet {...props} />
    </Suspense>
  )
}
