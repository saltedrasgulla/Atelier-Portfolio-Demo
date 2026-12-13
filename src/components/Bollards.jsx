/* Five light-grey bollards between the main road's East stub and the Red Road (campus map).
   Lightweight dynamic Rapier cylinders: the golf cart can't squeeze between them, but it can
   knock them flying. They stand back up in place whenever the cart is reset (R / going back
   inside). */

import { createRef, useEffect, useMemo } from 'react'
import { RigidBody, CylinderCollider } from '@react-three/rapier'
import { BOLLARDS, Y } from '../data/campusLayout'
import { useWorldStore } from '../store/useWorldStore'

const { x, z0, z1, count, r, h } = BOLLARDS
const SPOTS = Array.from({ length: count }, (_, i) => [x, Y.road + h / 2 + 0.002, z0 + ((z1 - z0) * (i + 0.5)) / count])

export default function Bollards() {
  const bodies = useMemo(() => SPOTS.map(() => createRef()), [])

  // Stand them back up on every cart reset
  const resetSeq = useWorldStore((s) => s.cartResetSeq)
  useEffect(() => {
    bodies.forEach((ref, i) => {
      const rb = ref.current
      if (!rb) return
      const [px, py, pz] = SPOTS[i]
      rb.setTranslation({ x: px, y: py, z: pz }, true)
      rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true)
    })
  }, [resetSeq, bodies])

  return SPOTS.map((p, i) => (
    <RigidBody key={i} ref={bodies[i]} type="dynamic" colliders={false} position={p} linearDamping={0.4} angularDamping={0.6}>
      <CylinderCollider args={[h / 2, r]} density={30} friction={0.6} restitution={0.2} />
      <mesh>
        <cylinderGeometry args={[r, r * 1.08, h, 14]} />
        <meshStandardMaterial color="#e9e9e6" roughness={0.6} />
      </mesh>
      {/* dark reflective band + rounded cap */}
      <mesh position={[0, h * 0.28, 0]}>
        <cylinderGeometry args={[r * 1.01, r * 1.01, 0.08, 14]} />
        <meshStandardMaterial color="#3b3d42" roughness={0.5} />
      </mesh>
      <mesh position={[0, h / 2, 0]}>
        <sphereGeometry args={[r, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color="#e9e9e6" roughness={0.6} />
      </mesh>
    </RigidBody>
  ))
}
