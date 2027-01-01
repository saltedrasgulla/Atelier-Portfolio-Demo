/* In driving order: seven knockable traffic barrels in a zigzag through the north-east bend, then, on the
   west straight, two staggered chicane walls of concrete blocks with stacks of rubber tyres on the side you hit. The tyres throw
   the cart back (raceCart.bounce → GolfCart's physics step) and the stack jiggles.
   They stand there in free roam too; barrels go back to their spots at every race start / restart. */

import { createRef, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RigidBody, CuboidCollider, CylinderCollider } from '@react-three/rapier'
import { useRaceStore, raceCart, bounceCart } from '../../store/useRaceStore'
import { useWorldStore, cartTelemetry } from '../../store/useWorldStore'
import { playTyreBoing, playBarrelKnock } from '../../utils/sfx'
import { BARRELS, WALLS, TYRE } from '../../data/raceLayout'
import { useBuilt, at, box, paint, merge, paintedMaterial, canvasTexture, castShadows, shadowDecal, quads, toGeometry, CHARCOAL } from './raceKit'

// The looks of the chicane. Its layout (spacing, stacks, gap to drive through) is TYRE / WALLS in raceLayout.js
const CHICANE_BARRIER_CONFIG = {
  // Tyre: ten corners seen from above, wide flat top, round belly, hole half as wide
  tyreOuterRadius: TYRE.major + TYRE.minor, // 0.70, the colliders' radius
  tyreInnerRadius: 0.35,
  tyreTopScale: 0.93, // the flat top's radius, as a share of the belly's
  tyreHeight: 2 * TYRE.minor * TYRE.flat, // 0.42
  tyreRadialSegments: 10,
  tyreGreyColor: '#535762', // just a little lighter than the charcoal
  tyreDarkColor: CHARCOAL, // the start line's dark squares
  tyreRoughness: 0.88,
  tyreMetalness: 0,
  tyreGlow: 0.4, // as the start line, so the two charcoals match

  // Concrete blocks behind the stacks
  blockCount: 3,
  blockGap: 0.13,
  blockBottomDepth: 0.78,
  blockTopDepth: 0.43,
  blockHeight: 1.2, // just under the stacks (1.25)
  blockChamfer: 0.045,
  concreteColor: '#8F9196', // × the texture below, which darkens it
  concreteTile: 2.4, // m one texture tile covers
  concreteRoughness: 0.91,
  concreteEnds: 0.42, // shade of the blocks' ends, so each one reads on its own
}
const C = CHICANE_BARRIER_CONFIG

const ORANGE = '#F56A24'

/* ---------------- Barrels ---------------- */
const BARREL = { h: 1.12, r: 0.42, top: 0.33, base: 0.56, baseH: 0.12 }
const BARREL_SCALE = 1.4 // everything above × this
// Heavy and grippy: a nudge hardly moves one, only a fast hit sends it sliding (the cart weighs 1.73)
const BARREL_WEIGHT = { mass: 1.1, friction: 1, damping: 0.8 }
const REST_Y = (BARREL.h / 2) * BARREL_SCALE + 0.006 // body origin = middle of the whole barrel

function barrelParts() {
  const { h, r, top, base, baseH } = BARREL
  const parts = [paint(at(new THREE.CylinderGeometry(base * 0.94, base, baseH, 8), [0, baseH / 2, 0], [0, Math.PI / 8, 0]), '#2C2E35')]
  // Five bands, orange - white - orange - white - orange, tapering up
  const body = h - baseH - 0.06
  const bands = [[0.24, ORANGE], [0.17, '#F7F5F0'], [0.18, ORANGE], [0.17, '#F7F5F0'], [0.24, ORANGE]]
  let t = 0
  const radius = (k) => r + (top - r) * k
  for (const [share, color] of bands) {
    parts.push(paint(at(new THREE.CylinderGeometry(radius(t + share), radius(t), share * body, 14), [0, baseH + (t + share / 2) * body, 0]), color))
    t += share
  }
  parts.push(paint(at(new THREE.CylinderGeometry(top * 0.8, top, 0.05, 14), [0, baseH + body + 0.025, 0]), ORANGE))
  // Moulded grab handle
  const y = baseH + body + 0.05
  for (const s of [-1, 1]) parts.push(box([0.06, 0.09, 0.1], [s * 0.11, y + 0.045, 0], '#DB5414'))
  parts.push(box([0.28, 0.05, 0.1], [0, y + 0.11, 0], '#DB5414'))
  parts.forEach((g) => g.translate(0, -h / 2, 0).scale(BARREL_SCALE, BARREL_SCALE, BARREL_SCALE))
  return parts
}

function Barrels({ geometry, material }) {
  const bodies = useMemo(() => BARRELS.map(() => createRef()), [])
  const raceSeq = useRaceStore((s) => s.raceSeq)
  const resetSeq = useWorldStore((s) => s.cartResetSeq)
  useEffect(() => {
    bodies.forEach((ref, i) => {
      const rb = ref.current
      if (!rb) return
      rb.setTranslation({ x: BARRELS[i].x, y: REST_Y, z: BARRELS[i].z }, true)
      rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true)
    })
  }, [raceSeq, resetSeq, bodies])
  return BARRELS.map((b, i) => (
    <RigidBody
      key={i}
      ref={bodies[i]}
      type="dynamic"
      colliders={false}
      position={[b.x, REST_Y, b.z]}
      linearDamping={BARREL_WEIGHT.damping}
      angularDamping={BARREL_WEIGHT.damping}
      onCollisionEnter={(e) => e.other.rigidBodyObject?.name === 'golfCart' && cartTelemetry.speed > 1 && playBarrelKnock()}
    >
      <CylinderCollider args={[(BARREL.h / 2) * BARREL_SCALE, BARREL.r * BARREL_SCALE]} mass={BARREL_WEIGHT.mass} friction={BARREL_WEIGHT.friction} restitution={0.1} />
      <mesh geometry={geometry} material={material} />
    </RigidBody>
  ))
}

/* ---------------- Chicane ---------------- */
const TYRE_H = C.tyreHeight
const OUTER = C.tyreOuterRadius
const STACK_H = TYRE_H * TYRE.high
const BLOCK_Z = OUTER + 0.03 + C.blockBottomDepth / 2 // behind the tyres' line

// Every stack of both walls, from the free end inwards: { x, z, wall }
const STACKS = WALLS.flatMap((w) => {
  const dir = Math.sign(w.edge - w.tip)
  return Array.from({ length: TYRE.stacks }, (_, i) => ({ x: w.tip + dir * (OUTER + i * TYRE.pitch), z: w.z, i }))
})
const BLOCKS = WALLS.flatMap((w) => {
  const dir = Math.sign(w.edge - w.tip)
  const from = w.tip + dir * OUTER // the last stack sticks out past the concrete
  const len = Math.abs(w.edge - from) / C.blockCount
  return Array.from({ length: C.blockCount }, (_, i) => ({ x: from + dir * (i + 0.5) * len, z: w.z + BLOCK_Z, len: len - C.blockGap }))
})
const TYRES = STACKS.flatMap((s, k) => Array.from({ length: TYRE.high }, (_, j) => ({ stack: k, j, grey: (s.i + j) % 2 === 0 })))

// Baked light: soft lambert from the race props' sun side (as their drawn shadows), 1 = facing it
const SUN_X = 0.5
const SUN_Z = 0.87
const sunlit = (x, z) => 0.66 + 0.42 * Math.max(0, x * SUN_X + z * SUN_Z) - 0.16 * Math.max(0, -x * SUN_X - z * SUN_Z)

// Ten-cornered ring: a wide flat top, a round belly and a hole that narrows a little towards the middle
function tyreGeometry() {
  const r = C.tyreOuterRadius
  const top = r * C.tyreTopScale
  const hole = C.tyreInnerRadius
  const h = C.tyreHeight / 2
  // [radius, y, normal out, normal y, shade]; a side is smooth, top and bottom are flat
  const strips = [
    [[top, -h, 0.9, -0.43, 0.6], [r, -h * 0.35, 1, -0.1, 0.92], [r, h * 0.35, 1, 0.1, 1.05], [top, h, 0.9, 0.43, 1.12]],
    [[top, h, 0, 1, 1.22], [hole, h, 0, 1, 1.22]],
    [[hole, h, -1, 0, 0.85], [hole * 0.9, 0, -1, 0, 0.55], [hole, -h, -1, 0, 0.35]],
    [[hole, -h, 0, -1, 0.5], [top, -h, 0, -1, 0.5]],
  ]
  const out = quads()
  const n = C.tyreRadialSegments
  const put = ([rad, y, no, ny, shade], a) => {
    const [x, z] = [Math.cos(a), Math.sin(a)]
    out.position.push(rad * x, y, rad * z)
    out.normal.push(no * x, ny, no * z)
    const k = no ? shade * sunlit(Math.sign(no) * x, Math.sign(no) * z) : shade
    out.color.push(k, k, k)
  }
  for (let i = 0; i < n; i++) {
    const [a, b] = [(i * 2 * Math.PI) / n, ((i + 1) * 2 * Math.PI) / n]
    for (const strip of strips) {
      for (let k = 0; k < strip.length - 1; k++) {
        const [p, q] = [strip[k], strip[k + 1]]
        put(p, a), put(q, a), put(q, b), put(p, a), put(q, b), put(p, b)
      }
    }
  }
  return toGeometry(out)
}

// Chunky block, sloping in evenly to its top, its long top edges worn to a light chamfer
function blockGeometry({ x, z, len }, n) {
  const { blockHeight: h, blockBottomDepth: d, blockTopDepth: top, blockChamfer: e } = C
  const shape = new THREE.Shape()
  const pts = [[-d / 2, 0], [d / 2, 0], [top / 2, h - e], [top / 2 - e, h], [e - top / 2, h], [-top / 2, h - e]]
  pts.forEach(([a, b], i) => shape[i ? 'lineTo' : 'moveTo'](a, b))
  const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false })
  paint(at(g, [x - len / 2, 0, z], [0, Math.PI / 2, 0]), C.concreteColor)
  const { position, normal, color } = g.attributes
  const uv = new Float32Array(normal.count * 2)
  for (let i = 0; i < normal.count; i++) {
    const [nx, ny, nz] = [normal.getX(i), normal.getY(i), normal.getZ(i)]
    const up = position.getY(i) / h // darker towards the ground
    let k = (0.74 + 0.3 * up) * (nz > 0 ? 1 : 0.8)
    if (Math.abs(nx) > 0.9) k = C.concreteEnds * (0.75 + 0.35 * up)
    else if (ny > 0.9) k = 1.3
    else if (ny > 0.5) k = 1.75
    color.setXYZ(i, color.getX(i) * k, color.getY(i) * k, color.getZ(i) * k)
    // (every block from its own stretch of the texture)
    const side = Math.abs(nz) > 0.9
    const along = Math.abs(nx) > 0.9 ? position.getZ(i) : position.getX(i)
    const across = side ? position.getY(i) : Math.abs(nx) > 0.9 ? 1.2 + position.getY(i) : 1.4 + position.getZ(i) - z
    uv.set([along / C.concreteTile + n * 0.37, across / C.concreteTile], i * 2)
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  return g
}

/* Cast concrete, multiplied onto the blocks' grey. Lower half = the sides, ground to top edge (so the
   stains run down from the edge and the foot is grimy); upper half = tops and ends. */
function concreteTexture() {
  let seed = 7
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  return canvasTexture(1024, 1024, (g, S) => {
    g.fillStyle = '#D2D2D2'
    g.fillRect(0, 0, S, S)
    // Drawn again one tile over where it crosses an edge, so the tile repeats
    const wrapped = (x, r, draw) => {
      for (const d of [-S, 0, S]) if (x + d > -r && x + d < S + r) draw(x + d)
    }
    const blot = (x, y, r, rgb, alpha) =>
      wrapped(x, r, (px) => {
        const grad = g.createRadialGradient(px, y, 0, px, y, r)
        grad.addColorStop(0, `rgba(${rgb}, ${alpha})`)
        grad.addColorStop(1, `rgba(${rgb}, 0)`)
        g.fillStyle = grad
        g.fillRect(px - r, y - r, 2 * r, 2 * r)
      })
    // Cloudy mottling, big to small
    for (const [count, r, alpha] of [[60, 130, 0.13], [260, 45, 0.13], [900, 16, 0.17]]) {
      for (let i = 0; i < count; i++) blot(rand() * S, rand() * S, r * (0.5 + rand()), rand() < 0.5 ? '40, 42, 46' : '255, 254, 250', alpha * rand())
    }
    // Water stains from the top edge, grime at the foot
    for (let i = 0; i < 34; i++) {
      const w = 5 + rand() * 26
      const h = S * (0.08 + rand() * 0.3)
      const a = 0.05 + rand() * 0.13
      wrapped(rand() * S, w, (x) => {
        const grad = g.createLinearGradient(0, S / 2, 0, S / 2 + h)
        grad.addColorStop(0, `rgba(36, 36, 38, ${a})`)
        grad.addColorStop(1, 'rgba(36, 36, 38, 0)')
        g.fillStyle = grad
        g.fillRect(x - w / 2, S / 2, w, h)
      })
    }
    for (let i = 0; i < 120; i++) blot(rand() * S, S - rand() * 30, 20 + rand() * 60, '38, 36, 34', 0.16 * rand())
    // Fine grain
    const img = g.getImageData(0, 0, S, S)
    for (let i = 0; i < img.data.length; i += 4) {
      const d = (rand() - 0.5) * 44
      for (let k = 0; k < 3; k++) img.data[i + k] += d
    }
    g.putImageData(img, 0, 0)
    // Pale bits of gravel, then air holes with a lit lower lip
    for (let i = 0; i < 700; i++) {
      g.fillStyle = `rgba(250, 248, 242, ${0.15 + rand() * 0.4})`
      g.fillRect(rand() * S, rand() * S, 1.5 + rand() * 4, 1.5 + rand() * 4)
    }
    for (let i = 0; i < 200; i++) {
      const [x, y, r] = [rand() * S, rand() * S, 2 + rand() ** 3 * 8]
      for (const [dy, c] of [[r * 0.35, 'rgba(255, 255, 255, 0.5)'], [0, 'rgba(34, 34, 38, 0.8)']]) {
        g.fillStyle = c
        g.beginPath()
        g.ellipse(x, y + dy, r, r * (0.6 + rand() * 0.3), rand() * 3, 0, Math.PI * 2)
        g.fill()
      }
    }
  })
}

function build() {
  const cement = concreteTexture()
  cement.wrapS = cement.wrapT = THREE.RepeatWrapping

  const blocks = BLOCKS.map(blockGeometry)
  const stacks = STACKS.map((s) => new THREE.CylinderGeometry(OUTER, OUTER, STACK_H, 12).translate(s.x, STACK_H / 2, s.z))
  const shadow = shadowDecal(castShadows([...blocks, ...stacks]), 48)
  stacks.forEach((g) => g.dispose())
  return {
    shadow,
    cement,
    blocks: merge(blocks),
    barrel: merge(barrelParts()),
    tyre: tyreGeometry(),
    concrete: paintedMaterial({ glow: 0.25, roughness: C.concreteRoughness, map: cement }),
    plastic: paintedMaterial({ glow: 0.32, roughness: 0.55 }),
    rubber: paintedMaterial({ glow: C.tyreGlow, roughness: C.tyreRoughness, metalness: C.tyreMetalness }),
  }
}

const JIGGLE = 0.32 // s
const BOUNCE = 0.65 // how hard the tyres throw the cart back (1 felt unreal, Vibhu)
const m4 = new THREE.Matrix4()
const q4 = new THREE.Quaternion()
const pos = new THREE.Vector3()
const scl = new THREE.Vector3()

export default function RaceObstacles() {
  const p = useBuilt(build)
  const tyres = useRef()
  const jiggle = useRef(STACKS.map(() => ({ t: JIGGLE, x: 0, z: 0 })))

  const place = (k) => {
    const j = jiggle.current[k]
    const s = STACKS[k]
    const life = 1 - Math.min(1, j.t / JIGGLE)
    const wave = life * Math.cos(j.t * 34)
    for (const [i, t] of TYRES.entries()) {
      if (t.stack !== k) continue
      const lift = (t.j + 0.5) / TYRE.high
      // Pushed back at the hit, squashed flat and wide, then swinging home; the top moves most
      pos.set(s.x - j.x * 0.2 * wave * lift, (t.j + 0.5) * TYRE_H * (1 - 0.16 * wave), s.z - j.z * 0.2 * wave * lift)
      tyres.current.setMatrixAt(i, m4.compose(pos, q4, scl.set(1 + 0.1 * wave, 1 - 0.16 * wave, 1 + 0.1 * wave)))
    }
    tyres.current.instanceMatrix.needsUpdate = true
  }

  useEffect(() => {
    const c = new THREE.Color()
    TYRES.forEach((t, i) => tyres.current.setColorAt(i, c.set(t.grey ? C.tyreGreyColor : C.tyreDarkColor)))
    tyres.current.instanceColor.needsUpdate = true
    STACKS.forEach((_, k) => place(k))
    tyres.current.computeBoundingSphere()
  })

  useFrame((_, delta) => {
    jiggle.current.forEach((j, k) => {
      if (j.t >= JIGGLE) return
      j.t = Math.min(JIGGLE, j.t + Math.min(delta, 1 / 30))
      place(k)
    })
  })

  const hit = (k) => {
    const s = STACKS[k]
    const c = cartTelemetry.position
    // Away from the wall: straight back north on its face, sideways round its free end
    let x = c.x - s.x
    let z = c.z - s.z
    if (z < -OUTER * 0.5) x *= 0.25
    const len = Math.hypot(x, z) || 1
    x /= len
    z /= len
    // (the telemetry still holds the speed from just before the contact)
    const into = -(cartTelemetry.velocity.x * x + cartTelemetry.velocity.z * z)
    const j = jiggle.current[k]
    if (into < 0.8 || raceCart.bounce || j.t < 0.12) return // a brush along them isn't a hit
    Object.assign(j, { t: 0, x, z })
    bounceCart(x, z, BOUNCE * THREE.MathUtils.clamp(into * 0.68, 3.8, 9.5))
    playTyreBoing(into / 9)
  }

  return (
    <group name="raceObstacles">
      <Barrels geometry={p.barrel} material={p.plastic} />
      <mesh geometry={p.blocks} material={p.concrete} />
      <instancedMesh ref={tyres} args={[p.tyre, p.rubber, TYRES.length]} />
      <mesh geometry={p.shadow.geometry} material={p.shadow.material} renderOrder={1} />
      <RigidBody type="fixed" colliders={false}>
        {BLOCKS.map((b, i) => (
          <CuboidCollider key={i} args={[b.len / 2 + C.blockGap / 2, 0.6, C.blockBottomDepth / 2]} position={[b.x, 0.6, b.z]} friction={0.1} />
        ))}
        {STACKS.map((s, k) => (
          <CylinderCollider
            key={k}
            args={[STACK_H / 2, OUTER]}
            position={[s.x, STACK_H / 2, s.z]}
            restitution={0.95}
            friction={0.12}
            onCollisionEnter={(e) => e.other.rigidBodyObject?.name === 'golfCart' && hit(k)}
          />
        ))}
      </RigidBody>
    </group>
  )
}
