/* West straight, in driving order: four knockable traffic barrels in a zigzag, then two staggered
   chicane walls of concrete blocks with stacks of rubber tyres on the side you hit. The tyres throw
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
import { useBuilt, at, box, paint, merge, paintedMaterial, castShadows, shadowDecal } from './raceKit'

const ORANGE = '#F56A24'
const TYRE_ORANGE = '#F26422'
const RUBBER = '#2E3036'
const CONCRETE = '#9E9690'

/* ---------------- Barrels ---------------- */
const BARREL = { h: 1.12, r: 0.42, top: 0.33, base: 0.56, baseH: 0.12 }
const REST_Y = BARREL.h / 2 + 0.006 // body origin = middle of the whole barrel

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
  parts.forEach((g) => g.translate(0, -h / 2, 0))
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
      linearDamping={0.6}
      angularDamping={0.6}
      onCollisionEnter={(e) => e.other.rigidBodyObject?.name === 'golfCart' && cartTelemetry.speed > 1 && playBarrelKnock()}
    >
      <CylinderCollider args={[BARREL.h / 2, BARREL.r]} mass={0.4} friction={0.5} restitution={0.25} />
      <mesh geometry={geometry} material={material} />
    </RigidBody>
  ))
}

/* ---------------- Chicane ---------------- */
const TYRE_H = 2 * TYRE.minor * TYRE.flat
const OUTER = TYRE.major + TYRE.minor
const STACK_H = TYRE_H * TYRE.high
const BLOCK = { n: 4, h: 0.98, d: 0.78, top: 0.34, z: OUTER + 0.42 } // z = behind the tyres' line

// Every stack of both walls, from the free end inwards: { x, z, wall }
const STACKS = WALLS.flatMap((w) => {
  const dir = Math.sign(w.edge - w.tip)
  return Array.from({ length: TYRE.stacks }, (_, i) => ({ x: w.tip + dir * (OUTER + i * TYRE.pitch), z: w.z, i }))
})
const BLOCKS = WALLS.flatMap((w) => {
  const dir = Math.sign(w.edge - w.tip)
  const from = w.tip + dir * OUTER // the last stack sticks out past the concrete
  const len = Math.abs(w.edge - from) / BLOCK.n
  return Array.from({ length: BLOCK.n }, (_, i) => ({ x: from + dir * (i + 0.5) * len, z: w.z + BLOCK.z, len: len - 0.05 }))
})
const TYRES = STACKS.flatMap((s, k) => Array.from({ length: TYRE.high }, (_, j) => ({ stack: k, j, orange: (s.i + j) % 2 === 0 })))

// Jersey barrier: straight foot, then sloping in to a narrow top
function blockGeometry({ x, z, len }) {
  const { h, d, top } = BLOCK
  const shape = new THREE.Shape()
  const pts = [[-d / 2, 0], [d / 2, 0], [d / 2, 0.16], [top / 2 + 0.06, 0.42], [top / 2, h], [-top / 2, h], [-top / 2 - 0.06, 0.42], [-d / 2, 0.16]]
  pts.forEach(([a, b], i) => shape[i ? 'lineTo' : 'moveTo'](a, b))
  const g = new THREE.ExtrudeGeometry(shape, { depth: len, bevelEnabled: false })
  return paint(at(g, [x - len / 2, 0, z], [0, Math.PI / 2, 0]), CONCRETE)
}

function build() {
  const blocks = BLOCKS.map(blockGeometry)
  const stacks = STACKS.map((s) => new THREE.CylinderGeometry(OUTER, OUTER, STACK_H, 12).translate(s.x, STACK_H / 2, s.z))
  const shadow = shadowDecal(castShadows([...blocks, ...stacks]), 48)
  stacks.forEach((g) => g.dispose())
  return {
    shadow,
    blocks: merge(blocks),
    barrel: merge(barrelParts()),
    tyre: new THREE.TorusGeometry(TYRE.major, TYRE.minor, 7, 11).rotateX(Math.PI / 2).scale(1, TYRE.flat, 1),
    concrete: paintedMaterial({ glow: 0.25, roughness: 0.9 }),
    plastic: paintedMaterial({ glow: 0.32, roughness: 0.55 }),
    rubber: paintedMaterial({ glow: 0.3, roughness: 0.75, instanced: true }),
  }
}

const JIGGLE = 0.32 // s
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
    TYRES.forEach((t, i) => tyres.current.setColorAt(i, c.set(t.orange ? TYRE_ORANGE : RUBBER)))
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
    bounceCart(x, z, THREE.MathUtils.clamp(into * 0.68, 3.8, 9.5))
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
          <CuboidCollider key={i} args={[b.len / 2 + 0.03, 0.6, BLOCK.d / 2]} position={[b.x, 0.6, b.z]} friction={0.1} />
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
