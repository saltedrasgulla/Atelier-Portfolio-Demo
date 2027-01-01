/* Start / finish on the east straight (Bruno Simon's gantry, from Vibhu's screenshots): two open
   lattice towers outside the guardrails carrying an open truss over all eight lanes, three hooded
   start lights on its south face, the checkered line and the white [ ] grid box behind it. The box's
   sensor shows the START RACE prompt (RaceHud). Only the towers are solid. */

import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CuboidCollider } from '@react-three/rapier'
import { useRaceStore } from '../../store/useRaceStore'
import { CX, RAIL_IN, RAIL_OUT, LANES_W, START_X, START_Z, GANTRY_Z, GRID } from '../../data/raceLayout'
import { useBuilt, at, beam, paint, merge, paintedMaterial, canvasTexture, castShadows, shadowDecal } from './raceKit'

// Look since 2027-01-01 (Vibhu's second brief): few big bays of chunky girders, charcoal-slate, each
// face shaded by where it points (was ~11 thin flat-grey bays)
const GANTRY_TRUSS_CONFIG = {
  trussSize: 1.15, // square section of the towers and the bridge
  legBayCount: 3, // per tower, ground to the very top
  spanBayCount: 6, // between the towers (plus the one over each tower)
  chordThickness: 0.16,
  strutThickness: 0.13,

  steelColor: '#484F5E',
  steelRoughness: 0.62,
  steelMetalness: 0.14,
  lensRecessColor: '#191C22', // inside the three light wells only
  visorThickness: 0.055,
}
const G = GANTRY_TRUSS_CONFIG
const TOWER = 1.2 // plan size of a tower's collider
const CLEAR = 4.2 // under the bridge
const X0 = CX + RAIL_IN - 0.35 - TOWER / 2 // tower centres
const X1 = CX + RAIL_OUT + 0.35 + TOWER / 2
const TOP = CLEAR + G.trussSize
// Centre lines of the corner girders, out from the truss's middle
const EDGE = (G.trussSize - G.chordThickness) / 2

// Lights: a box on the oncoming face, flush against the inner tower (left, seen from the grid)
const HOUSING = { w: 3.3, h: 0.92, d: 0.34 }
const LAMP = { x: X0 + EDGE + G.chordThickness / 2 + HOUSING.w / 2, gap: 1.05, r: 0.345, well: 0.08, visor: 0.17 } // (deeper hides the lights from the follow camera)
const LAMP_Y = CLEAR + HOUSING.h / 2
const FRONT = GANTRY_Z + G.trussSize / 2 + HOUSING.d // the box's front face
const OFF = new THREE.Color(G.lensRecessColor)
const AMBER = new THREE.Color('#FFC436')
const GREEN = new THREE.Color('#8CFF3B')

// Steel, lighter or darker by the way each face points: bright tops, mid fronts, dark undersides
function steel(geo, tone = 1) {
  paint(geo, G.steelColor)
  const n = geo.attributes.normal
  const c = geo.attributes.color
  for (let i = 0; i < n.count; i++) {
    const [x, y, z] = [n.getX(i), n.getY(i), n.getZ(i)]
    const k = tone * (0.72 + 1.7 * Math.max(0, y) + 1.15 * Math.max(0, z) + 0.3 * Math.max(0, x) - 0.4 * Math.max(0, -y))
    c.setXYZ(i, c.getX(i) * k, c.getY(i) * k, c.getZ(i) * k)
  }
  return geo
}

function trussParts() {
  const parts = []
  const bar = (a, b, t = G.strutThickness) => parts.push(steel(beam(a, b, t, G.steelColor)))
  const zs = [GANTRY_Z - EDGE, GANTRY_Z + EDGE]
  const top = TOP - G.chordThickness / 2
  const low = CLEAR + G.chordThickness / 2
  const [a, b] = [X0 + EDGE, X1 - EDGE] // the towers' inner girders: the bridge runs between them

  // Bridge: top girders over everything, bottom ones between the towers
  for (const z of zs) {
    bar([X0 - G.trussSize / 2, top, z], [X1 + G.trussSize / 2, top, z], G.chordThickness)
    bar([a, low, z], [b, low, z], G.chordThickness)
  }
  const dx = (b - a) / G.spanBayCount
  for (let i = 0; i <= G.spanBayCount; i++) {
    const x = a + i * dx
    for (const y of [low, top]) bar([x, y, zs[0]], [x, y, zs[1]])
    if (i > 0 && i < G.spanBayCount) for (const z of zs) bar([x, low, z], [x, top, z])
    if (i === G.spanBayCount) break
    // One diagonal per bay on the sides and the top, all leaning the same way
    for (const z of zs) bar([x, low, z], [x + dx, top, z])
    bar([x, top, zs[1]], [x + dx, top, zs[0]]) // (none underneath: cleaner from above)
  }

  // Towers: four girders from the ground to the top, tall bays with a rung and one diagonal
  const h = top / G.legBayCount
  for (const [xc, s] of [[X0, 1], [X1, -1]]) {
    const xs = [xc + s * EDGE, xc - s * EDGE] // inner, outer
    for (const x of xs) for (const z of zs) bar([x, 0, z], [x, TOP, z], G.chordThickness)
    bar([xs[1], top, zs[0]], [xs[1], top, zs[1]], G.chordThickness)
    bar([xs[0], top, zs[1]], [xs[1], top, zs[0]])
    for (let i = 0; i < G.legBayCount; i++) {
      const y0 = i * h
      const y1 = y0 + h
      for (const z of zs) {
        if (i) bar([xs[0], y0, z], [xs[1], y0, z])
        bar([xs[0], y1, z], [xs[1], y0 + (i ? 0 : 0.06), z])
      }
      for (const x of xs) {
        if (i) bar([x, y0, zs[0]], [x, y0, zs[1]])
        bar([x, y1, zs[0]], [x, y0 + (i ? 0 : 0.06), zs[1]])
      }
    }
  }
  return parts
}

// Light box: a steel slab with three eight-sided wells, dark plates at their backs
const OCT = Math.PI / 8 // turned so a flat side sits on top
const ring = (r, from = 0, to = 8) =>
  Array.from({ length: to - from + 1 }, (_, i) => [r * Math.cos(OCT + ((from + i) * Math.PI) / 4), r * Math.sin(OCT + ((from + i) * Math.PI) / 4)])
function path(target, pts) {
  pts.forEach(([x, y], i) => target[i ? 'lineTo' : 'moveTo'](x, y))
  return target
}
const LAMP_XS = [-1, 0, 1].map((i) => i * LAMP.gap)

function housingParts() {
  const { w, h, d } = HOUSING
  const face = path(new THREE.Shape(), [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]])
  for (const x of LAMP_XS) face.holes.push(path(new THREE.Path(), ring(LAMP.r + 0.02).reverse().map(([a, b]) => [a + x, b])))
  return [
    steel(at(new THREE.BoxGeometry(w, h, d - LAMP.well), [LAMP.x, LAMP_Y, FRONT - LAMP.well - (d - LAMP.well) / 2])),
    steel(at(new THREE.ExtrudeGeometry(face, { depth: LAMP.well, bevelEnabled: false }), [LAMP.x, LAMP_Y, FRONT - LAMP.well])),
  ]
}

// Thick visors over the top of each well, longest in the middle and cut back towards the sides
function visorParts() {
  const inner = ring(LAMP.r + 0.02, 0, 3)
  const outer = ring(LAMP.r + 0.02 + G.visorThickness, 0, 3)
  return LAMP_XS.map((x) => {
    const g = new THREE.ExtrudeGeometry(path(new THREE.Shape(), [...outer, ...inner.reverse()]), { depth: LAMP.visor, bevelEnabled: false })
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) if (p.getZ(i) > 0.01) p.setZ(i, LAMP.visor * (0.05 + 0.95 * Math.max(0, p.getY(i) / LAMP.r)))
    g.computeVertexNormals()
    return steel(at(g, [LAMP.x + x, LAMP_Y, FRONT]), 0.62)
  })
}

// Two rows of checks between double white lines
const STRIP_D = 1.7
function stripTexture() {
  const px = 104
  return canvasTexture(Math.round(LANES_W * px), Math.round(STRIP_D * px), (g, W, H) => {
    const cols = Math.round(LANES_W / 0.52)
    const s = W / cols
    const y0 = H / 2 - s
    g.fillStyle = '#23252C'
    g.fillRect(0, y0, W, 2 * s)
    g.fillStyle = '#F2F4F0'
    for (let i = 0; i < cols; i++) g.fillRect(Math.round(i * s), i % 2 ? y0 + s : y0, Math.ceil(s), s)
    const t = px * 0.07
    for (const k of [0.1, 0.24]) {
      g.fillRect(0, y0 - px * k - t, W, t)
      g.fillRect(0, y0 + 2 * s + px * k, W, t)
    }
  })
}

// Two facing brackets: [ ]
function gridGeometry() {
  const { x, z, w, l } = GRID
  const t = 0.17
  const leg = 0.95
  const parts = []
  for (const s of [-1, 1]) {
    const zc = z + (s * l) / 2
    parts.push([w, t, x, zc - (s * t) / 2])
    for (const k of [-1, 1]) parts.push([t, leg, x + k * (w / 2 - t / 2), zc - s * (t + leg / 2)])
  }
  return merge(parts.map(([sx, sz, px, pz]) => new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2).translate(px, 0.012, pz)))
}

function haloTexture() {
  return canvasTexture(128, 128, (g, S) => {
    const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
    r.addColorStop(0, 'rgba(255,255,255,0.85)')
    r.addColorStop(0.4, 'rgba(255,255,255,0.3)')
    r.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = r
    g.fillRect(0, 0, S, S)
  })
}

function build() {
  const parts = [...trussParts(), ...housingParts(), ...visorParts()]
  // (extruded parts come without an index; merging needs all alike)
  const flat = parts.map((g) => (g.index ? g.toNonIndexed() : g))
  const shadow = shadowDecal(castShadows(parts))
  parts.forEach((g) => g.dispose())
  const halo = haloTexture()
  const strip = stripTexture()
  const lens = () => new THREE.MeshBasicMaterial({ color: OFF, toneMapped: false })
  const glow = () => new THREE.MeshBasicMaterial({ map: halo, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
  return {
    shadow,
    halo,
    strip,
    geo: {
      truss: merge(flat),
      lens: new THREE.CircleGeometry(LAMP.r + 0.03, 8, OCT),
      glow: new THREE.PlaneGeometry(2.1, 2.1),
      strip: new THREE.PlaneGeometry(LANES_W, STRIP_D).rotateX(-Math.PI / 2),
      grid: gridGeometry(),
    },
    mat: {
      steel: paintedMaterial({ glow: 0.3, roughness: G.steelRoughness, metalness: G.steelMetalness }),
      strip: new THREE.MeshStandardMaterial({ map: strip, emissive: '#ffffff', emissiveMap: strip, emissiveIntensity: 0.4, roughness: 0.95, transparent: true, depthWrite: false }),
      grid: new THREE.MeshStandardMaterial({ color: '#F2F4F0', emissive: '#F2F4F0', emissiveIntensity: 0.4, roughness: 0.95 }),
    },
    lenses: [lens(), lens(), lens()],
    glows: [glow(), glow(), glow()],
  }
}

const isCart = (e) => e.other.rigidBodyObject?.name === 'golfCart'

export default function StartGantry() {
  const p = useBuilt(build)
  const lenses = useRef([])
  const glows = useRef([])
  const finishedAt = useRef(0)

  useFrame(({ clock }, delta) => {
    const { raceState, countdownStep } = useRaceStore.getState()
    if (raceState !== 'FINISHED') finishedAt.current = clock.elapsedTime
    // Finish: a few quick green blinks, then steady
    const t = clock.elapsedTime - finishedAt.current
    const blinkOff = raceState === 'FINISHED' && t < 1.2 && Math.floor(t / 0.15) % 2 === 1
    const k = 1 - Math.exp(-28 * Math.min(delta, 1 / 30))
    lenses.current.forEach((mesh, i) => {
      if (!mesh) return
      const green = countdownStep === 4 || raceState === 'FINISHED'
      const on = green ? !blinkOff : countdownStep > i
      const colour = on ? (green ? GREEN : AMBER) : OFF
      mesh.material.color.lerp(colour, k)
      const halo = glows.current[i]
      if (on) halo.material.color.copy(colour)
      halo.material.opacity += ((on ? 0.75 : 0) - halo.material.opacity) * k
      halo.visible = halo.material.opacity > 0.01
    })
  })

  const lensZ = FRONT - LAMP.well + 0.01
  return (
    <group name="startGantry">
      <mesh geometry={p.geo.truss} material={p.mat.steel} />
      {[0, 1, 2].map((i) => (
        <group key={i} position={[LAMP.x + LAMP_XS[i], LAMP_Y, lensZ]}>
          <mesh ref={(m) => void (lenses.current[i] = m)} geometry={p.geo.lens} material={p.lenses[i]} />
          <mesh ref={(m) => void (glows.current[i] = m)} geometry={p.geo.glow} material={p.glows[i]} position={[0, 0, 0.5]} renderOrder={3} />
        </group>
      ))}
      <mesh geometry={p.geo.strip} material={p.mat.strip} position={[START_X, 0.012, START_Z]} />
      <mesh geometry={p.geo.grid} material={p.mat.grid} />
      <mesh geometry={p.shadow.geometry} material={p.shadow.material} renderOrder={1} />

      {[X0, X1].map((x) => (
        <CuboidCollider key={x} args={[TOWER / 2, CLEAR / 2, TOWER / 2]} position={[x, CLEAR / 2, GANTRY_Z]} friction={0.1} />
      ))}
      <CuboidCollider
        sensor
        args={[GRID.w / 2, 0.6, GRID.l / 2 - 0.4]}
        position={[GRID.x, 0.7, GRID.z]}
        onIntersectionEnter={(e) => isCart(e) && useRaceStore.getState().setInStartBox(true)}
        onIntersectionExit={(e) => isCart(e) && useRaceStore.getState().setInStartBox(false)}
      />
    </group>
  )
}
