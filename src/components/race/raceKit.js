/* Building blocks of the race props: coloured primitives merged into one mesh per structure, one
   painted material, and shadows drawn once into a texture (the campus sun's shadow map only covers
   the hostel plot, and a second shadow light would cost a pass per frame + a shader recompile). */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { ENABLE_CAMPUS_ATMOSPHERE } from '../../data/dayCycleConfig'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// The dark squares of the start line and the chicane's dark tyres: pastel charcoal
export const CHARCOAL = '#3C3F48'

const Y_AXIS = new THREE.Vector3(0, 1, 0)

// Solid colour into a geometry's vertices
export function paint(geo, color) {
  const c = new THREE.Color(color)
  const n = geo.attributes.position.count
  const a = new Float32Array(n * 3)
  for (let i = 0; i < n; i++) c.toArray(a, i * 3)
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3))
  geo.deleteAttribute('uv')
  return geo
}

export const at = (geo, [x, y, z], [rx, ry, rz] = [0, 0, 0]) =>
  geo.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z))

export const box = (size, pos, color, rot) => paint(at(new THREE.BoxGeometry(...size), pos, rot), color)

// Square bar between two points
export function beam(from, to, thickness, color) {
  const a = new THREE.Vector3(...from)
  const d = new THREE.Vector3(...to).sub(a)
  const g = new THREE.BoxGeometry(thickness, d.length(), thickness)
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(Y_AXIS, d.clone().normalize()))
  return paint(g.translate(...a.addScaledVector(d, 0.5).toArray()), color)
}

export function merge(parts) {
  const merged = mergeGeometries(parts)
  parts.forEach((g) => g.dispose())
  return merged
}

// Flat quad from four corners (in order round it), turned to face `n`
export function pushQuad(out, a, b, c, d, n, color) {
  const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
  const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
  const k = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
  const len = Math.hypot(...k) || 1
  const flip = k[0] * n[0] + k[1] * n[1] + k[2] * n[2] < 0
  const s = (flip ? -1 : 1) / len
  for (const p of flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]) {
    out.position.push(...p)
    out.normal.push(k[0] * s, k[1] * s, k[2] * s)
    if (color) out.color.push(color.r, color.g, color.b)
  }
}
export const quads = () => ({ position: [], normal: [], color: [] })
export function toGeometry(out) {
  const g = new THREE.BufferGeometry()
  for (const [name, data] of Object.entries(out)) if (data.length) g.setAttribute(name, new THREE.Float32BufferAttribute(data, 3))
  return g
}

// Vertex / instance colours with a faint glow of the same colour (the campus light is dim: without
// it the pastels turn muddy, see RunningTrack)
export function paintedMaterial({ glow = 0.3, roughness = 0.8, metalness = 0, instanced = false, ...rest } = {}) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: !instanced, roughness, metalness, ...rest })
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>\ntotalEmissiveRadiance += ${rest.map ? 'diffuseColor' : 'vColor'}.rgb * ${glow.toFixed(3)};`
    )
  }
  m.customProgramCacheKey = () => `race-paint-${glow}-${rest.map ? 'map' : 'flat'}`
  return m
}

export function canvasTexture(w, h, draw) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d'), w, h)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 16
  return t
}

// Redraw a screen's canvas
export function redraw(mesh, draw) {
  const map = mesh?.material.map
  if (!map) return
  draw(map.image.getContext('2d'), map.image.width, map.image.height)
  map.needsUpdate = true
}

/* ---------------- Drawn shadows (only while the campus atmosphere is off) ---------------- */

// High sun from the south-south-east, so the truss's lattice lands on the lanes past the line
const SUN = { azimuth: THREE.MathUtils.degToRad(60), elevation: THREE.MathUtils.degToRad(50) }
const SHEAR = { x: -Math.cos(SUN.azimuth) / Math.tan(SUN.elevation), z: -Math.sin(SUN.azimuth) / Math.tan(SUN.elevation) }

function hull(pts) {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const half = (list) => {
    const h = []
    for (const q of list) {
      while (h.length > 1) {
        const [a, b] = h.slice(-2)
        if ((b[0] - a[0]) * (q[1] - a[1]) - (b[1] - a[1]) * (q[0] - a[0]) > 0) break
        h.pop()
      }
      h.push(q)
    }
    h.pop()
    return h
  }
  return [...half(p), ...half(p.reverse())]
}

// Ground outline [x, z] of each (convex) part's shadow; call before merging the parts
export function castShadows(parts, matrix = new THREE.Matrix4()) {
  const v = new THREE.Vector3()
  return parts.map((g) => {
    const pos = g.attributes.position
    const pts = []
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i).applyMatrix4(matrix)
      const y = Math.max(0, v.y)
      pts.push([v.x + SHEAR.x * y, v.z + SHEAR.z * y])
    }
    return hull(pts)
  })
}

// One flat decal with every outline filled (drawn together, so overlaps don't darken twice)
export function shadowDecal(outlines, ppm = 72, y = 0.016) {
  const xs = outlines.flat().map((p) => p[0])
  const zs = outlines.flat().map((p) => p[1])
  const x0 = Math.min(...xs) - 0.3
  const z0 = Math.min(...zs) - 0.3
  const w = Math.max(...xs) + 0.3 - x0
  const d = Math.max(...zs) + 0.3 - z0
  const k = Math.min(ppm, 4096 / Math.max(w, d))
  const map = canvasTexture(Math.ceil(w * k), Math.ceil(d * k), (g) => {
    g.fillStyle = '#1d1422'
    g.filter = 'blur(1.5px)'
    for (const o of outlines) {
      g.beginPath()
      o.forEach(([x, z], i) => g[i ? 'lineTo' : 'moveTo']((x - x0) * k, (z - z0) * k))
      g.fill()
    }
  })
  const geometry = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2).translate(x0 + w / 2, y, z0 + d / 2)
  const material = new THREE.MeshBasicMaterial({ map, transparent: true, opacity: 0.38, depthWrite: false })
  material.visible = !ENABLE_CAMPUS_ATMOSPHERE // the campus sun casts real ones
  return { map, geometry, material }
}

/* ---------------- Lifetime ---------------- */

function disposeAll(o) {
  if (!o || typeof o !== 'object') return
  if (typeof o.dispose === 'function') o.dispose()
  else if (Array.isArray(o) || Object.getPrototypeOf(o) === Object.prototype) Object.values(o).forEach(disposeAll)
}

// build() once (a module-level function); every geometry, material and texture in it is freed on unmount
export function useBuilt(build) {
  const built = useMemo(() => build(), [build])
  useEffect(() => () => disposeAll(built), [built])
  return built
}
