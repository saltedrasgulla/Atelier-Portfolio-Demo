/* Three bollards on the grass across the west end of the Red Road. Since
   2026-12-31 (Vibhu's brief + photo): thick flat-topped 3-piece concrete posts — a tall grey shaft,
   a thin recessed black neck, a short flat grey cap (BOLLARD_CONFIG).
   Lightweight dynamic Rapier cylinders: the golf cart can't squeeze between them, but it can
   knock them flying. They stand back up in place on every cart reset (R / going back inside);
   one whose place is under the cart waits until it has driven off. */

import { createRef, useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RigidBody, CylinderCollider } from '@react-three/rapier'
import { BOLLARDS, Y } from '../data/campusLayout'
import { useWorldStore, cartTelemetry } from '../store/useWorldStore'
import { sayOnHit } from '../utils/sayOnHit'
import { cartCovers } from '../utils/cartCovers'

const BOLLARD_CONFIG = {
  // ~1.5× the old 0.13 m posts
  outerRadius: 0.19,
  innerGrooveRadius: 0.162, // ~85% of outerRadius, so the black band sits recessed
  totalHeight: 0.9,

  // 3-piece vertical proportions (bottom → top)
  bottomShaftRatio: 0.77,
  blackGrooveRatio: 0.055,
  topCapRatio: 0.175,

  concreteColor: '#DCDCD8', // very light grey (#C6C8C4 read mid-grey, #ECECE8 too white)
  concreteGlow: 0.2, // faint self-glow of the same colour so the shaded sides stay whitish too
  grooveColor: '#16171A',
  radialSegments: 28,
}

// Mr. Koal on your driving, a different line each time (one crash = one line, however many poles fall)
const onHit = (e) => {
  if (e.other.rigidBodyObject?.name === 'golfCart' && cartTelemetry.speed > 1) sayOnHit(['poles1', 'poles2', 'poles3'], 5000)
}

const { x, z0, z1, count } = BOLLARDS
const B = BOLLARD_CONFIG
const HB = B.totalHeight
const SPOTS = Array.from({ length: count }, (_, i) => [x, Y.road + HB / 2 + 0.002, z0 + ((z1 - z0) * (i + 0.5)) / count])
// Piece heights + centres in the body's frame (origin at mid-height)
const SHAFT_H = HB * B.bottomShaftRatio
const GROOVE_H = HB * B.blackGrooveRatio
const CAP_H = HB * B.topCapRatio
const SHAFT_Y = -HB / 2 + SHAFT_H / 2
const GROOVE_Y = -HB / 2 + SHAFT_H + GROOVE_H / 2
const CAP_Y = HB / 2 - CAP_H / 2

export default function Bollards() {
  const bodies = useMemo(() => SPOTS.map(() => createRef()), [])
  // Shared by all of them
  const parts = useMemo(() => {
    const seg = B.radialSegments
    return {
      shaft: new THREE.CylinderGeometry(B.outerRadius, B.outerRadius, SHAFT_H, seg),
      groove: new THREE.CylinderGeometry(B.innerGrooveRadius, B.innerGrooveRadius, GROOVE_H, seg),
      cap: new THREE.CylinderGeometry(B.outerRadius, B.outerRadius, CAP_H, seg),
      concrete: new THREE.MeshStandardMaterial({ color: B.concreteColor, emissive: B.concreteColor, emissiveIntensity: B.concreteGlow, roughness: 0.85 }),
      black: new THREE.MeshStandardMaterial({ color: B.grooveColor, roughness: 0.7 }),
    }
  }, [])
  useEffect(() => () => Object.values(parts).forEach((o) => o.dispose()), [parts])

  // Stand them back up on every cart reset
  const resetSeq = useWorldStore((s) => s.cartResetSeq)
  const waiting = useRef([]) // indexes still to stand up
  useEffect(() => {
    waiting.current = SPOTS.map((_, i) => i)
  }, [resetSeq])
  useFrame(() => {
    if (!waiting.current.length) return
    waiting.current = waiting.current.filter((i) => {
      const rb = bodies[i].current
      const [px, py, pz] = SPOTS[i]
      if (!rb || cartCovers(px, pz, B.outerRadius + 0.05)) return true
      rb.setTranslation({ x: px, y: py, z: pz }, true)
      rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true)
      return false
    })
  })

  return SPOTS.map((p, i) => (
    <RigidBody key={i} ref={bodies[i]} type="dynamic" colliders={false} position={p} linearDamping={0.4} angularDamping={0.6} onCollisionEnter={onHit}>
      <CylinderCollider args={[HB / 2, B.outerRadius]} density={30} friction={0.6} restitution={0.2} />
      <mesh geometry={parts.shaft} material={parts.concrete} position={[0, SHAFT_Y, 0]} />
      <mesh geometry={parts.groove} material={parts.black} position={[0, GROOVE_Y, 0]} />
      <mesh geometry={parts.cap} material={parts.concrete} position={[0, CAP_Y, 0]} />
    </RigidBody>
  ))
}
