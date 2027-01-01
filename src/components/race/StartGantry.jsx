/* Start / finish on the east straight (Bruno Simon's gantry, from Vibhu's screenshots): two open
   lattice towers outside the guardrails carrying an open truss over all eight lanes, three hooded
   start lights on its south face, the checkered line and the white [ ] grid box behind it. The box's
   sensor shows the START RACE prompt (RaceHud). Only the towers are solid. */

import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CuboidCollider } from '@react-three/rapier'
import { useRaceStore } from '../../store/useRaceStore'
import { CX, RAIL_IN, RAIL_OUT, R_IN, LANES_W, START_X, START_Z, GANTRY_Z, GRID } from '../../data/raceLayout'
import { useBuilt, at, beam, box, paint, merge, paintedMaterial, canvasTexture, castShadows, shadowDecal } from './raceKit'

const STEEL = '#7A7678'
const TOWER = 1.2 // plan size of a tower = depth of the bridge
const CLEAR = 4.2 // under the bridge
const DEEP = 1.3 // bridge height
const CHORD = 0.19
const STRUT = 0.12
const X0 = CX + RAIL_IN - 0.35 - TOWER // inner tower's far side
const X1 = CX + RAIL_OUT + 0.35 + TOWER
const Z0 = GANTRY_Z - TOWER / 2
const Z1 = GANTRY_Z + TOWER / 2
const TOP = CLEAR + DEEP

// Lights: on the inner (left, seen from the grid) half of the oncoming face
const LAMP = { x: CX + R_IN + 2.5, gap: 1.02, r: 0.39 }
const HOUSING = { w: 3.2, h: 1.12, d: 0.36 }
const HOUSING_Z = Z1 + CHORD / 2 + HOUSING.d / 2
const LAMP_Y = CLEAR + DEEP / 2
const VISOR = 0.24
const OFF = new THREE.Color('#1B1C20')
const AMBER = new THREE.Color('#FFC436')
const GREEN = new THREE.Color('#8CFF3B')

function trussParts() {
  const c = CHORD / 2
  const parts = []
  const bar = (a, b, t = STRUT) => parts.push(beam(a, b, t, STEEL))
  // Bridge: four chords, then every face in bays with a post and a diagonal that switches direction
  for (const y of [CLEAR + c, TOP - c]) for (const z of [Z0 + c, Z1 - c]) bar([X0, y, z], [X1, y, z], CHORD)
  const bays = Math.round((X1 - X0) / 1.3)
  const dx = (X1 - X0 - CHORD) / bays
  for (let i = 0; i <= bays; i++) {
    const x = X0 + c + i * dx
    const up = i % 2 === 0
    for (const z of [Z0 + c, Z1 - c]) {
      bar([x, CLEAR, z], [x, TOP, z])
      if (i < bays) bar([x, up ? CLEAR + c : TOP - c, z], [x + dx, up ? TOP - c : CLEAR + c, z])
    }
    for (const y of [CLEAR + c, TOP - c]) {
      bar([x, y, Z0], [x, y, Z1])
      if (i < bays) bar([x, y, up ? Z0 + c : Z1 - c], [x + dx, y, up ? Z1 - c : Z0 + c])
    }
  }
  // Towers: four legs, three bays of rungs + diagonals on each side
  for (const x0 of [X0, X1 - TOWER]) {
    const xa = x0 + c
    const xb = x0 + TOWER - c
    const za = Z0 + c
    const zb = Z1 - c
    for (const x of [xa, xb]) for (const z of [za, zb]) bar([x, 0, z], [x, CLEAR + c, z], CHORD)
    const h = CLEAR / 3
    for (let i = 0; i < 3; i++) {
      const lo = i * h + 0.05
      const hi = (i + 1) * h
      for (const z of [za, zb]) {
        if (i) bar([xa, i * h, z], [xb, i * h, z])
        bar([xa, hi, z], [xb, lo, z])
      }
      for (const x of [xa, xb]) {
        if (i) bar([x, i * h, za], [x, i * h, zb])
        bar([x, hi, za], [x, lo, zb])
      }
    }
  }
  return parts
}

function lampParts() {
  const dark = '#3D3B42'
  const front = HOUSING_Z + HOUSING.d / 2
  const parts = [box([HOUSING.w, HOUSING.h, HOUSING.d], [LAMP.x, LAMP_Y, HOUSING_Z], dark)]
  for (const i of [-1, 0, 1]) {
    const x = LAMP.x + i * LAMP.gap
    parts.push(paint(at(new THREE.TorusGeometry(LAMP.r + 0.02, 0.045, 6, 16), [x, LAMP_Y, front]), '#2a292f'))
  }
  return parts
}

// Short visor over each lens (longer ones hid the lights from the follow camera): the top of a tube along +z
function hoodGeometry() {
  return merge(
    [-1, 0, 1].map((i) => {
      const g = new THREE.CylinderGeometry(LAMP.r + 0.09, LAMP.r + 0.05, VISOR, 12, 1, true, Math.PI * 0.6, Math.PI * 0.8)
      return paint(at(g, [LAMP.x + i * LAMP.gap, LAMP_Y, HOUSING_Z + HOUSING.d / 2 + VISOR / 2], [Math.PI / 2, 0, 0]), '#34323a')
    })
  )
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
  const parts = [...trussParts(), ...lampParts()]
  const shadow = shadowDecal(castShadows(parts))
  const halo = haloTexture()
  const strip = stripTexture()
  const lens = () => new THREE.MeshBasicMaterial({ color: OFF, toneMapped: false })
  const glow = () => new THREE.MeshBasicMaterial({ map: halo, transparent: true, opacity: 0, depthWrite: false, toneMapped: false })
  return {
    shadow,
    halo,
    strip,
    geo: {
      truss: merge(parts),
      hoods: hoodGeometry(),
      lens: new THREE.CircleGeometry(LAMP.r, 12),
      glow: new THREE.PlaneGeometry(2.1, 2.1),
      strip: new THREE.PlaneGeometry(LANES_W, STRIP_D).rotateX(-Math.PI / 2),
      grid: gridGeometry(),
    },
    mat: {
      steel: paintedMaterial({ glow: 0.42, roughness: 0.6, metalness: 0.25 }),
      hood: paintedMaterial({ glow: 0.42, roughness: 0.7, side: THREE.DoubleSide }),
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

  const lensZ = HOUSING_Z + HOUSING.d / 2 + 0.012
  return (
    <group name="startGantry">
      <mesh geometry={p.geo.truss} material={p.mat.steel} />
      <mesh geometry={p.geo.hoods} material={p.mat.hood} />
      {[0, 1, 2].map((i) => (
        <group key={i} position={[LAMP.x + (i - 1) * LAMP.gap, LAMP_Y, lensZ]}>
          <mesh ref={(m) => void (lenses.current[i] = m)} geometry={p.geo.lens} material={p.lenses[i]} />
          <mesh ref={(m) => void (glows.current[i] = m)} geometry={p.geo.glow} material={p.glows[i]} position={[0, 0, 0.5]} renderOrder={3} />
        </group>
      ))}
      <mesh geometry={p.geo.strip} material={p.mat.strip} position={[START_X, 0.012, START_Z]} />
      <mesh geometry={p.geo.grid} material={p.mat.grid} />
      <mesh geometry={p.shadow.geometry} material={p.shadow.material} renderOrder={1} />

      {[X0 + TOWER / 2, X1 - TOWER / 2].map((x) => (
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
