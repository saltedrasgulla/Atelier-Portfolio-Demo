/* Start / finish on the east straight (Bruno Simon's gantry, from Vibhu's screenshots): two open
   lattice towers outside the guardrails carrying an open truss over all eight lanes, a box with
   three big hooded start lights on its south face, the checkered line and the white [ ] grid box behind it. The box's
   sensor shows the START RACE prompt (RaceHud). Only the towers are solid. */

import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { asLamp } from '../../utils/campusSkyShader'
import { CuboidCollider } from '@react-three/rapier'
import { useRaceStore } from '../../store/useRaceStore'
import { CX, RAIL_IN, RAIL_OUT, LANES_W, START_X, START_Z, GANTRY_Z, GRID } from '../../data/raceLayout'
import { CHARCOAL, useBuilt, at, beam, paint, merge, paintedMaterial, canvasTexture, castShadows, shadowDecal } from './raceKit'

// Look since 2027-01-01 (Vibhu's second brief): few big bays of chunky girders, charcoal-slate, each
// face shaded by where it points (was ~11 thin flat-grey bays)
const GANTRY_TRUSS_CONFIG = {
  trussSize: 1.4, // square section of the towers and the bridge (1.15 looked slight next to Bruno's)
  legBayCount: 3, // per tower, ground to the very top
  spanBayCount: 6, // between the towers (plus the one over each tower)
  chordThickness: 0.18,
  strutThickness: 0.145,

  steelColor: '#484F5E',
  steelRoughness: 0.62,
  steelMetalness: 0.14,

  // Light box
  boxShift: 1, // bays from the inner tower towards the middle
  lensRecessColor: '#191C22', // inside the three wells
  lensOffColor: '#1A1D24',
  visorInside: '#242830',
  visorThickness: 0.07,
  visorLength: 0.5, // in the middle; cut back to `visorSide` of it at the sides
  visorSide: 0.25,
  visorDrop: 0.4, // slope of the hood, down towards its front
  amber: ['#FFF7C2', '#FFA81A', '#FFB024'], // lit lens: core, rim · its halo
  green: ['#F2FFD0', '#8CFF2E', '#9EFF3B'],
  haloOpacity: 0.45,
}
const G = GANTRY_TRUSS_CONFIG
const TOWER = G.trussSize + 0.05 // plan size of a tower's collider
const CLEAR = 4.2 // under the bridge
const X0 = CX + RAIL_IN - 0.35 - TOWER / 2 // tower centres
const X1 = CX + RAIL_OUT + 0.35 + TOWER / 2
const TOP = CLEAR + G.trussSize
// Centre lines of the corner girders, out from the truss's middle
const EDGE = (G.trussSize - G.chordThickness) / 2

const BAY = (X1 - X0 - 2 * EDGE) / G.spanBayCount

// Lights: a box on the oncoming face, left of the middle seen from the grid (by the tower the RESTART
// LAP strip covered it). Ten-sided lamps, a flat side up and down.
const SIDES = 10
const LAMP = { r: 0.55, lens: 0.5, gap: 1.17, well: 0.1 } // well radius, lens radius, spacing, depth of the wells
const HOUSING = { w: 2 * LAMP.gap + 2 * LAMP.r + 0.28, h: G.trussSize * 0.96, d: 0.42, lip: 0.09, lipOut: 0.06 }
const LAMP_X = X0 + EDGE + G.chordThickness / 2 + 1.65 + G.boxShift * BAY
const LAMP_Y = CLEAR + G.trussSize / 2
const FRONT = GANTRY_Z + G.trussSize / 2 + HOUSING.d - HOUSING.lipOut // the plate the wells are cut in; the lip stands out from it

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

// Corners of a lamp from `from` to `to` (0 = right, 5 = left, over the top)
const ring = (r, from = 0, to = SIDES) =>
  Array.from({ length: to - from + 1 }, (_, i) => [r * Math.cos(((from + i) * 2 * Math.PI) / SIDES), r * Math.sin(((from + i) * 2 * Math.PI) / SIDES)])
function path(target, pts) {
  pts.forEach(([x, y], i) => target[i ? 'lineTo' : 'moveTo'](x, y))
  return target
}
const rect = (w, h) => [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]
const LAMP_XS = [-1, 0, 1].map((i) => i * LAMP.gap)

// Flat colour on the faces `pick(centre x, y, normal)` chooses (after steel(); extruded = no shared corners)
function darken(geo, hex, pick) {
  const col = new THREE.Color(hex)
  const { position: p, normal: n, color: c } = geo.attributes
  for (let i = 0; i < p.count; i += 3) {
    const x = (p.getX(i) + p.getX(i + 1) + p.getX(i + 2)) / 3
    const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3
    if (pick(x, y, n.getX(i), n.getY(i), n.getZ(i))) for (let k = i; k < i + 3; k++) c.setXYZ(k, col.r, col.g, col.b)
  }
  return geo
}

// Light box: a steel slab, a plate with three wells (dark inside), a thick lip round it, slim dividers
function housingParts() {
  const { w, h, d, lip, lipOut } = HOUSING
  const slab = d - lipOut - LAMP.well
  const plate = path(new THREE.Shape(), rect(w, h))
  for (const x of LAMP_XS) plate.holes.push(path(new THREE.Path(), ring(LAMP.r, 0, SIDES - 1).reverse().map(([a, b]) => [a + x, b])))
  const wells = darken(steel(new THREE.ExtrudeGeometry(plate, { depth: LAMP.well, bevelEnabled: false })), G.lensRecessColor, (x, y, nx, ny, nz) =>
    Math.abs(nz) < 0.5 && LAMP_XS.some((lx) => Math.hypot(x - lx, y) < LAMP.r + 0.01)
  )
  const frame = path(new THREE.Shape(), rect(w, h))
  frame.holes.push(path(new THREE.Path(), rect(w - 2 * lip, h - 2 * lip).reverse()))
  const put = (g, x, z) => at(g, [LAMP_X + x, LAMP_Y, z])
  return [
    put(steel(new THREE.BoxGeometry(w, h, slab)), 0, FRONT - LAMP.well - slab / 2),
    put(wells, 0, FRONT - LAMP.well),
    put(steel(new THREE.ExtrudeGeometry(frame, { depth: lipOut, bevelEnabled: false })), 0, FRONT),
    ...[-0.5, 0.5].map((k) => put(steel(new THREE.BoxGeometry(0.045, h - 2 * lip, lipOut * 0.8)), k * LAMP.gap, FRONT + lipOut * 0.4)),
    ...LAMP_XS.map((x) => put(paint(new THREE.CircleGeometry(LAMP.r + 0.01, SIDES), G.lensRecessColor), x, FRONT - LAMP.well + 0.005)),
  ]
}

// Thick half hoods over the lamps: longest in the middle, cut back to the sides, sloping down
function visorParts() {
  const inner = ring(LAMP.r, 0, SIDES / 2).reverse()
  const outer = ring(LAMP.r + G.visorThickness, 0, SIDES / 2)
  return LAMP_XS.map((x) => {
    const g = new THREE.ExtrudeGeometry(path(new THREE.Shape(), [...outer, ...inner]), { depth: 1, bevelEnabled: false })
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      if (p.getZ(i) < 0.5) continue
      const z = G.visorLength * (G.visorSide + (1 - G.visorSide) * Math.min(1, Math.max(0, p.getY(i)) / (0.95 * LAMP.r)))
      p.setXYZ(i, p.getX(i), p.getY(i) * (1 - (G.visorDrop * z) / LAMP.r), z) // (flattens towards the front, the sides stay level)
    }
    g.computeVertexNormals()
    darken(steel(g, 0.7), G.visorInside, (cx, cy, nx, ny, nz) => Math.abs(nz) < 0.7 && cx * nx + cy * ny < 0)
    return at(g, [LAMP_X + x, LAMP_Y, FRONT])
  })
}

// Two rows of checks
const STRIP_D = 1.2
function stripTexture() {
  const px = 104
  return canvasTexture(Math.round(LANES_W * px), Math.round(STRIP_D * px), (g, W, H) => {
    const cols = Math.round(LANES_W / 0.52)
    const s = W / cols
    const y0 = H / 2 - s
    g.fillStyle = CHARCOAL // soft (shows darker in the campus light; #23252C looked black)
    g.fillRect(0, y0, W, 2 * s)
    g.fillStyle = '#F2F4F0'
    for (let i = 0; i < cols; i++) g.fillRect(Math.round(i * s), i % 2 ? y0 + s : y0, Math.ceil(s), s)
  })
}

// Two facing brackets: [ ]
function gridGeometry() {
  const { x, z, w, l } = GRID
  const t = 0.2
  const leg = 0.95
  const parts = []
  for (const s of [-1, 1]) {
    const zc = z + (s * l) / 2
    parts.push([w, t, x, zc - (s * t) / 2])
    for (const k of [-1, 1]) parts.push([t, leg, x + k * (w / 2 - t / 2), zc - s * (t + leg / 2)])
  }
  return merge(parts.map(([sx, sz, px, pz]) => new THREE.PlaneGeometry(sx, sz).rotateX(-Math.PI / 2).translate(px, 0.012, pz)))
}

// Lit lens: hot core → saturated rim
const lensTexture = ([core, rim]) =>
  canvasTexture(256, 256, (g, S) => {
    const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
    r.addColorStop(0, core)
    r.addColorStop(0.25, core)
    r.addColorStop(0.9, rim)
    g.fillStyle = r
    g.fillRect(0, 0, S, S)
  })

function haloTexture() {
  return canvasTexture(256, 256, (g, S) => {
    const r = g.createRadialGradient(S / 2, S / 2, 0, S / 2, S / 2, S / 2)
    for (let i = 0; i <= 10; i++) r.addColorStop(i / 10, `rgba(255,255,255,${(Math.cos((Math.PI * i) / 10) + 1) / 2})`)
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
  const lit = { amber: lensTexture(G.amber), green: lensTexture(G.green) }
  const see = { transparent: true, opacity: 0, depthWrite: false, toneMapped: false }
  const lens = () => asLamp(new THREE.MeshBasicMaterial({ map: lit.amber, ...see }))
  const glow = () => new THREE.MeshBasicMaterial({ map: halo, blending: THREE.AdditiveBlending, fog: false, ...see })
  return {
    shadow,
    halo,
    lit,
    strip,
    geo: {
      truss: merge(flat),
      lens: new THREE.CircleGeometry(LAMP.lens, SIDES),
      glow: new THREE.PlaneGeometry(2.2, 2.2),
      strip: new THREE.PlaneGeometry(LANES_W, STRIP_D).rotateX(-Math.PI / 2),
      grid: gridGeometry(),
    },
    mat: {
      steel: paintedMaterial({ glow: 0.3, roughness: G.steelRoughness, metalness: G.steelMetalness }),
      off: new THREE.MeshBasicMaterial({ color: G.lensOffColor }),
      strip: new THREE.MeshStandardMaterial({ map: strip, emissive: '#ffffff', emissiveMap: strip, emissiveIntensity: 0.4, roughness: 0.95, transparent: true, depthWrite: false }),
      grid: new THREE.MeshStandardMaterial({ color: '#F2F4F0', emissive: '#F2F4F0', emissiveIntensity: 0.4, roughness: 0.95 }),
    },
    lenses: [lens(), lens(), lens()],
    glows: [glow(), glow(), glow()],
  }
}

const HALO = { amber: new THREE.Color(G.amber[2]), green: new THREE.Color(G.green[2]) }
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
      const colour = green ? 'green' : 'amber'
      const halo = glows.current[i]
      if (on) {
        mesh.material.map = p.lit[colour]
        halo.material.color.copy(HALO[colour])
      }
      mesh.material.opacity += ((on ? 1 : 0) - mesh.material.opacity) * k
      mesh.visible = mesh.material.opacity > 0.01
      halo.material.opacity = mesh.material.opacity * G.haloOpacity
      halo.visible = mesh.visible
    })
  })

  const lensZ = FRONT - LAMP.well + 0.03
  return (
    <group name="startGantry">
      <mesh geometry={p.geo.truss} material={p.mat.steel} />
      {[0, 1, 2].map((i) => (
        <group key={i} position={[LAMP_X + LAMP_XS[i], LAMP_Y, lensZ]}>
          <mesh geometry={p.geo.lens} material={p.mat.off} />
          <mesh ref={(m) => void (lenses.current[i] = m)} geometry={p.geo.lens} material={p.lenses[i]} position={[0, 0, 0.01]} renderOrder={2} />
          <mesh ref={(m) => void (glows.current[i] = m)} geometry={p.geo.glow} material={p.glows[i]} position={[0, 0, LAMP.well + HOUSING.lipOut]} renderOrder={3} />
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
