/* The campus wind, its breeze lines and the leaves it blows about (Step 2 of the Campus Atmosphere Upgrade,
   2027-01-02). Settings + the kill-switch: data/windConfig.js.

   Adapted from brunosimon/folio-2025 — MIT License, Copyright (c) 2025 Bruno Simon
   (sources/Game/Wind.js, World/WindLines.js, World/Leaves.js). His leaves run on the graphics card
   (WebGPU compute); ours are a plain loop here. Full notice: CREDITS.md.

   Runs only outside, through refs: no React state, no allocations per frame. */

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useWorldStore, cartTelemetry } from '../store/useWorldStore'
import { BREEZE_LINES as B, LEAVES as L, WIND, campusWind as wind } from '../data/windConfig'
import { campusSkyUniform } from '../utils/campusSkyShader'
import { BADMINTON, LIBRARY, Y } from '../data/campusLayout'
import { NIRVANA_PARK_CONFIG, PARK_RECT, inPark, parkGroundY } from './landmarks/nirvanaKit'

const { lerp, clamp, smoothstep } = THREE.MathUtils
const between = ([a, b]) => lerp(a, b, Math.random())
const MAX_STEP = 1 / 20

/* ---------------- Noise + ground ---------------- */

const hash = (x, y) => {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453
  return s - Math.floor(s)
}
// Smooth 0 → 1 hills, one every metre of (x, y)
function noise(x, y) {
  const ix = Math.floor(x)
  const iy = Math.floor(y)
  const fx = x - ix
  const fy = y - iy
  const u = fx * fx * (3 - 2 * fx)
  const v = fy * fy * (3 - 2 * fy)
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), u), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), u), v)
}

// Ground under a leaf. Nirvana Park's height costs a walk round the whole shore, so it's kept in a grid
// that fills up as leaves get there.
const CELL = 0.5
const COLS = Math.ceil((PARK_RECT.x1 - PARK_RECT.x0) / CELL) + 2
const ROWS = Math.ceil((PARK_RECT.z1 - PARK_RECT.z0) / CELL) + 2
const WATER = NIRVANA_PARK_CONFIG.waterSurfaceY
const parkGrid = new Float32Array(COLS * ROWS).fill(NaN)
function cellY(i, j) {
  const k = j * COLS + i
  if (Number.isNaN(parkGrid[k])) parkGrid[k] = parkGroundY(PARK_RECT.x0 + i * CELL, PARK_RECT.z0 + j * CELL)
  return parkGrid[k]
}
function groundY(x, z) {
  if (!inPark(x, z)) return Y.line
  const gx = (x - PARK_RECT.x0) / CELL
  const gz = (z - PARK_RECT.z0) / CELL
  const i = Math.floor(gx)
  const j = Math.floor(gz)
  return lerp(lerp(cellY(i, j), cellY(i + 1, j), gx - i), lerp(cellY(i, j + 1), cellY(i + 1, j + 1), gx - i), gz - j)
}

// No leaves on the floors inside these: the badminton hall, the library's glass ground floor
const libX = LIBRARY.footprint.map(([x]) => x)
const libZ = LIBRARY.footprint.map(([, z]) => z)
const INDOORS = [BADMINTON, { x0: Math.min(...libX), x1: Math.max(...libX), z0: Math.min(...libZ), z1: Math.max(...libZ) }]
const isIndoors = (x, z) => INDOORS.some((r) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1)

/* ---------------- Breeze lines ---------------- */

// A ribbon along a wavy line (+Z), one of them with a loop in the middle; the shader gives it its width
function ribbonGeometry(loop) {
  const half = B.length / 2
  const curl = Array.from({ length: 17 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2
    return [(i / 16 - 0.5) * 1.1 + B.loop * Math.sin(a), B.loop * (1 - Math.cos(a))] // forward, up, over and back, on
  })
  const points = loop
    ? [[-half, 0.55], [-half * 0.62, 0.12], ...curl, [half * 0.62, 0.3], [half, 0.05]]
    : [0, 1, 2, 3].map((i) => [-half + (i * B.length) / 3, ((i % 2) - 0.5) * B.wave])
  const line = new THREE.CatmullRomCurve3(points.map(([z, y]) => new THREE.Vector3(0, y, z)), false, 'centripetal').getSpacedPoints(loop ? 90 : 30)
  const position = []
  const direction = []
  const along = [] // 0 → 1 down the line, and which side of it
  const index = []
  line.forEach((p, i) => {
    const d = line[Math.min(i + 1, line.length - 1)].clone().sub(line[Math.max(i - 1, 0)]).normalize()
    for (const side of [-0.5, 0.5]) {
      position.push(p.x, p.y, p.z)
      direction.push(d.x, d.y, d.z)
      along.push(i / (line.length - 1), side)
    }
    if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1)
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('direction', new THREE.Float32BufferAttribute(direction, 3))
  g.setAttribute('along', new THREE.Float32BufferAttribute(along, 2))
  g.setIndex(index)
  return g
}

const ribbonMaterial = () =>
  new THREE.ShaderMaterial({
    vertexShader: /* glsl */ `
      attribute vec3 direction;
      attribute vec2 along;
      uniform float uProgress;
      uniform float uThickness;
      void main() {
        vec4 world = modelMatrix * vec4( position, 1.0 );
        vec3 across = normalize( cross( mat3( modelMatrix ) * direction, cameraPosition - world.xyz ) );
        // thin at both ends; a swell runs down it from before its start to past its end
        float body = smoothstep( 0.0, 1.0, 1.0 - abs( along.x - 0.5 ) * 2.0 );
        float swell = smoothstep( 0.0, 1.0, 1.0 - abs( along.x - ( uProgress * 3.0 - 1.0 ) ) );
        world.xyz += across * along.y * uThickness * body * swell;
        gl_Position = projectionMatrix * viewMatrix * world;
      }
    `,
    fragmentShader: /* glsl */ `
      struct CampusSky { vec3 top; vec3 horizon; vec3 sunGlow; vec3 sun; vec2 size; vec3 unlit; float glow; float lamp; };
      uniform CampusSky campusSky;
      uniform float uOpacity;
      void main() {
        gl_FragColor = vec4( mix( vec3( 1.0 ), campusSky.unlit, 0.6 ), uOpacity ); // white, in the mood's light
      }
    `,
    uniforms: {
      campusSky: campusSkyUniform,
      uProgress: { value: 0 },
      uThickness: { value: B.thickness },
      uOpacity: { value: B.opacity },
    },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  })

function BreezeLines() {
  const group = useRef()
  const sim = useRef({ next: 1, lines: Array.from({ length: B.count }, () => ({ t: 1, lasts: 1, x: 0, z: 0 })) })
  const ribbons = useMemo(
    () => Array.from({ length: B.count }, (_, i) => ({ geometry: ribbonGeometry(i === B.count - 1), material: ribbonMaterial() })),
    []
  )
  useEffect(
    () => () =>
      ribbons.forEach((r) => {
        r.geometry.dispose()
        r.material.dispose()
      }),
    [ribbons]
  )

  useFrame(({ controls }, delta) => {
    const s = sim.current
    if (useWorldStore.getState().worldMode !== 'OUTSIDE_ROOM') {
      if (group.current.visible) {
        group.current.visible = false
        s.lines.forEach((l) => (l.t = 1))
      }
      return
    }
    group.current.visible = true
    const dt = Math.min(delta, 0.1)
    s.next -= dt
    if (s.next <= 0 && controls) {
      s.next = between(B.every)
      const free = s.lines.filter((l) => l.t >= 1)
      const line = free[Math.floor(Math.random() * free.length)]
      if (line) {
        line.t = 0
        line.lasts = lerp(B.lasts[0], B.lasts[1], wind.strength)
        line.x = controls.target.x + (Math.random() - 0.5) * 24
        line.z = controls.target.z + (Math.random() - 0.5) * 24
        const mesh = group.current.children[s.lines.indexOf(line)]
        mesh.rotation.y = wind.angle
        mesh.position.y = Math.max(groundY(line.x, line.z), 0) + between(B.height)
      }
    }
    s.lines.forEach((l, i) => {
      const mesh = group.current.children[i]
      l.t += dt / l.lasts
      mesh.visible = l.t < 1
      if (!mesh.visible) return
      const gone = 1 - (1 - l.t) ** 2
      mesh.position.x = l.x + Math.sin(mesh.rotation.y) * B.drift * gone
      mesh.position.z = l.z + Math.cos(mesh.rotation.y) * B.drift * gone
      mesh.material.uniforms.uProgress.value = l.t
    })
  })

  return (
    <group ref={group} name="breezeLines" userData={{ mapHide: true }}>
      {ribbons.map((r, i) => (
        <mesh key={i} geometry={r.geometry} material={r.material} visible={false} frustumCulled={false} renderOrder={3} />
      ))}
    </group>
  )
}

/* ---------------- Leaves ---------------- */

// A pointed leaf folded along its middle, lying flat, 1 m long
function leafGeometry() {
  const g = new THREE.BufferGeometry()
  const [tip, back, left, right] = [[0, 0, 0.5], [0, 0, -0.5], [-0.3, 0.1, -0.06], [0.3, 0.1, -0.06]]
  g.setAttribute('position', new THREE.Float32BufferAttribute([...back, ...left, ...tip, ...back, ...tip, ...right], 3))
  g.computeVertexNormals()
  return g
}

const matrix = new THREE.Matrix4()
const spot = new THREE.Vector3()
const turn = new THREE.Quaternion()
const euler = new THREE.Euler()
const scale = new THREE.Vector3()
const ahead = new THREE.Vector3()
const AHEAD = 7 // m: the square sits this far up the screen from the cart, like the sun's shadow box
const EDGE = 4 // m over which leaves shrink away at the square's rim

function makeLeaves() {
  const mesh = new THREE.InstancedMesh(leafGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.9, side: THREE.DoubleSide }), L.count)
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.frustumCulled = false
  mesh.name = 'campusLeaves'
  mesh.userData = { mapHide: true, cast: true }
  const colors = L.colors.map((c) => new THREE.Color(c))
  const c = new THREE.Color()
  matrix.makeScale(0, 0, 0)
  for (let i = 0; i < L.count; i++) {
    const k = Math.random() * (colors.length - 1)
    mesh.setColorAt(i, c.lerpColors(colors[Math.floor(k)], colors[Math.ceil(k)], k % 1))
    mesh.setMatrixAt(i, matrix)
  }
  return mesh
}
// Simulation state (kept in a ref, mutated every frame). Patchy, not evenly sprinkled.
function makeLeafSim() {
  const list = []
  while (list.length < L.count) {
    const x = Math.random() * L.area
    const z = Math.random() * L.area
    if (noise(x * 0.16, z * 0.16) < 0.25 + Math.random() * 0.6) continue
    list.push({
      x, z, y: 0, vx: 0, vy: 0, vz: 0, // y = above the ground
      yaw: Math.random() * Math.PI * 2, tiltX: (Math.random() - 0.5) * 0.5, tiltZ: (Math.random() - 0.5) * 0.5,
      size: between(L.size), weight: between(L.weight),
    })
  }
  return list
}
// Into the square [from, from + area), wherever the leaf was
const wrap = (v, from) => v - Math.floor((v - from) / L.area) * L.area

function Leaves() {
  const object = useMemo(() => makeLeaves(), [])
  const mesh = useRef()
  const sim = useRef(null)
  useEffect(
    () => () => {
      object.geometry.dispose()
      object.material.dispose()
      object.dispose()
    },
    [object]
  )

  useFrame(({ camera, controls }, delta) => {
    if (useWorldStore.getState().worldMode === 'IN_ROOM' || !controls) return
    const leaves = (sim.current ??= makeLeafSim())
    const dt = Math.min(delta, MAX_STEP)
    ahead.setFromMatrixColumn(camera.matrixWorld, 2).setY(0).normalize().multiplyScalar(-AHEAD).add(controls.target)
    const x0 = ahead.x - L.area / 2
    const z0 = ahead.z - L.area / 2
    const { position: cart, velocity, speed } = cartTelemetry
    const take = 1 - Math.exp(-14 * dt)
    const array = mesh.current.instanceMatrix.array

    for (let i = 0; i < leaves.length; i++) {
      const l = leaves[i]
      l.x = wrap(l.x, x0)
      l.z = wrap(l.z, z0)
      const ground = groundY(l.x, l.z)
      const afloat = ground < WATER - 0.01
      const floor = afloat ? WATER : ground

      // The cart sweeps them along and parts them to its sides
      const dx = l.x - cart.x
      const dz = l.z - cart.z
      const far = Math.hypot(dx, dz)
      if (far < L.cartReach && speed > 0.3 && Math.abs(floor + l.y - cart.y) < 1.6) {
        const near = Math.min(1, (L.cartReach - far) / (L.cartReach - 0.9)) * take
        const aside = (speed * L.cartAside) / Math.max(far, 0.2)
        l.vx += (velocity.x * L.cartPush + dx * aside - l.vx) * near
        l.vz += (velocity.z * L.cartPush + dz * aside - l.vz) * near
      }

      // Gusts roll over the ground with the wind
      const gust = wind.strength - noise(l.x * 0.07 - wind.x * wind.time, l.z * 0.07 - wind.z * wind.time)
      if (gust > 0) {
        l.vx += wind.x * gust * l.weight * L.windPush * dt
        l.vz += wind.z * gust * l.weight * L.windPush * dt
      }

      // Fast enough for its weight: up it goes (Bruno's rule)
      const flat = Math.hypot(l.vx, l.vz)
      l.vy = Math.min(flat, 3) * L.lift * clamp(1 - l.y / L.ceiling, 0, 1) - 9.81 * l.weight
      if (afloat && l.y < 0.05) l.vy = Math.min(l.vy, 0) // wet: stays on the water
      const keep = Math.exp(-(afloat && l.y < 0.05 ? L.waterDamping : L.damping) * dt)
      l.vx *= keep
      l.vz *= keep
      l.x += l.vx * dt
      l.z += l.vz * dt
      l.y = Math.max(0, l.y + l.vy * dt)

      const rim = Math.min(l.x - x0, x0 + L.area - l.x, l.z - z0, z0 + L.area - l.z)
      const size = isIndoors(l.x, l.z) ? 0 : l.size * smoothstep(rim, 0, EDGE)
      // Lying: a little askew. In the air: tumbling with where it is
      euler.set(l.tiltX + Math.sin(l.z * 3) * l.y, l.yaw, l.tiltZ + Math.sin(l.x * 3) * l.y)
      matrix.compose(spot.set(l.x, floor + 0.025 + l.y, l.z), turn.setFromEuler(euler), scale.setScalar(size)).toArray(array, i * 16)
    }
    mesh.current.instanceMatrix.needsUpdate = true
  })

  return <primitive ref={mesh} object={object} />
}

/* ---------------- Wind ---------------- */

export default function CampusWind() {
  const sway = useRef(40) // s, its own clock
  useFrame((_, delta) => {
    if (useWorldStore.getState().worldMode === 'IN_ROOM') return
    const dt = Math.min(delta, MAX_STEP)
    wind.time += dt * 0.35 * (0.4 + wind.strength)
    const now = (sway.current += dt) * WIND.change
    wind.strength = lerp(WIND.min, WIND.max, smoothstep(noise(now, 3.7), 0.15, 0.85))
    wind.angle = WIND.angle + (noise(now * 0.6, 9.2) - 0.5) * 2 * WIND.swing
    wind.x = Math.sin(wind.angle)
    wind.z = Math.cos(wind.angle)
  })
  return (
    <>
      <BreezeLines />
      <Leaves />
    </>
  )
}
