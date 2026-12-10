/* Campus cycle track beside the room (Vibhu's reference photos: brick-red surface, white
   edge lines, dashed white centre line) + three light-grey placeholder blocks behind it
   (buildings to be modelled later). From Vibhu's top-down sketch: the road runs along +Z on
   the Desk-Wall side of the room (-X), the blocks further out in that direction.
   World coords; ground plane is y = -0.02 (GardenWorld). */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RigidBody, CuboidCollider } from '@react-three/rapier'

const ROAD = { x0: -4.0, x1: -1.8, z0: -28, z1: 31.5 }
const ROAD_COLOR = '#d0706a' // reads as the photos' brick-red under the scene light
const LINE_COLOR = '#f2efe8'
const EDGE_LINE = { w: 0.08, inset: 0.12 }
const DASH = { len: 1.0, gap: 2.0, w: 0.08 }

// Placeholder buildings (x0..x1, z0..z1), light grey boxes — 1.5× the sketch's size, pushed
// out to 2 m from the ground's -X edge (x = -28.7), away from the road (Vibhu)
const BLOCK_H = 5.25
const BLOCK_COLOR = '#d5d6d4'
const BLOCKS = [
  { x0: -26.7, x1: -17.1, z0: 4.35, z1: 10.2 },
  { x0: -26.7, x1: -17.1, z0: -3.3, z1: 4.2 },
  { x0: -26.7, x1: -17.1, z0: -9.0, z1: -3.45 },
]

const flat = [-Math.PI / 2, 0, 0]

export default function CampusRoad() {
  const cx = (ROAD.x0 + ROAD.x1) / 2
  const cz = (ROAD.z0 + ROAD.z1) / 2
  const len = ROAD.z1 - ROAD.z0

  // Centre-line dashes as one instanced mesh
  const dashes = useMemo(() => {
    const count = Math.floor(len / (DASH.len + DASH.gap))
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(DASH.w, DASH.len),
      new THREE.MeshStandardMaterial({ color: LINE_COLOR, roughness: 0.9 }),
      count
    )
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...flat))
    for (let i = 0; i < count; i++) {
      const z = ROAD.z0 + DASH.gap / 2 + DASH.len / 2 + i * (DASH.len + DASH.gap)
      m.compose(new THREE.Vector3(cx, -0.006, z), q, new THREE.Vector3(1, 1, 1))
      mesh.setMatrixAt(i, m)
    }
    return mesh
  }, [cx, len])
  useEffect(
    () => () => {
      dashes.geometry.dispose()
      dashes.material.dispose()
    },
    [dashes]
  )

  return (
    <group>
      {/* Road surface (between the ground at -0.02 and the paths at -0.012) */}
      <mesh rotation={flat} position={[cx, -0.01, cz]} receiveShadow>
        <planeGeometry args={[ROAD.x1 - ROAD.x0, len]} />
        <meshStandardMaterial color={ROAD_COLOR} roughness={0.95} />
      </mesh>
      {/* White edge lines */}
      {[ROAD.x0 + EDGE_LINE.inset, ROAD.x1 - EDGE_LINE.inset].map((x) => (
        <mesh key={x} rotation={flat} position={[x, -0.006, cz]}>
          <planeGeometry args={[EDGE_LINE.w, len]} />
          <meshStandardMaterial color={LINE_COLOR} roughness={0.9} />
        </mesh>
      ))}
      {/* Dashed centre line */}
      <primitive object={dashes} />

      {/* Placeholder buildings + their fixed colliders (exterior physics world) */}
      <RigidBody type="fixed" colliders={false}>
        {BLOCKS.map((b) => (
          <CuboidCollider
            key={b.z0}
            args={[(b.x1 - b.x0) / 2, BLOCK_H / 2, (b.z1 - b.z0) / 2]}
            position={[(b.x0 + b.x1) / 2, BLOCK_H / 2 - 0.02, (b.z0 + b.z1) / 2]}
          />
        ))}
      </RigidBody>
      {BLOCKS.map((b) => (
        <mesh key={b.z0} position={[(b.x0 + b.x1) / 2, BLOCK_H / 2 - 0.02, (b.z0 + b.z1) / 2]}>
          <boxGeometry args={[b.x1 - b.x0, BLOCK_H, b.z1 - b.z0]} />
          <meshStandardMaterial color={BLOCK_COLOR} roughness={0.9} flatShading />
        </mesh>
      ))}
    </group>
  )
}
