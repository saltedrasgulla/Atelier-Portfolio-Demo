/* Campus cycle track beside the room — the Red Road (Vibhu's reference photos: brick-red
   surface, white edge lines, dashed white centre line). From Vibhu's top-down sketch: it runs
   along +Z on the Desk-Wall side of the room (-X). (The placeholder blocks that stood further
   out became the drivable Skywalk ramps — landmarks/Skywalk.jsx.)
   World coords; ground plane is y = -0.02 (GardenWorld). */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'

const ROAD = { x0: -4.0, x1: -1.8, z0: -28, z1: 31.5 }
const ROAD_COLOR = '#d0706a' // reads as the photos' brick-red under the scene light
const LINE_COLOR = '#f2efe8'
const EDGE_LINE = { w: 0.08, inset: 0.12 }
const DASH = { len: 1.0, gap: 2.0, w: 0.08 }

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
    </group>
  )
}
