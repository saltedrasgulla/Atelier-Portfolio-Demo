/* Campus road network (Vibhu's top-down map "multiverse (tiet)", coordinates in
   src/data/campusLayout.js): dark asphalt roads with light-grey curb strips, and the East arm
   past the bollards — the Red Road (dashed white centre line), a brown verge and the cream
   walkway. All flat visuals on the ground plane (the ground collider carries the cart). */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Y, ROADS, CURB_W, RED_STRIP } from '../data/campusLayout'

const ASPHALT = '#1e2024'
const CURB = '#b9bcbf'
const RED_ROAD = '#d65a62'
const RED_EDGE = '#e98a90'
const VERGE = '#b5754f'
const WALKWAY = '#efe0b0'
const WALK_EDGE = '#c4c2bc'
const LINE = '#f4f1ea'
const DASH = { len: 1.0, gap: 1.4, w: 0.12 }

const flat = [-Math.PI / 2, 0, 0]

// Flat rectangle on layer y
function Rect({ x0, x1, z0, z1, y, color }) {
  return (
    <mesh rotation={flat} position={[(x0 + x1) / 2, y, (z0 + z1) / 2]}>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
      <meshStandardMaterial color={color} roughness={0.95} />
    </mesh>
  )
}

export default function CampusRoad() {
  const { x0 } = RED_STRIP
  const red = RED_STRIP.redRoad
  const walk = RED_STRIP.walkway
  const redMid = (red.z0 + red.z1) / 2

  // Red Road centre-line dashes: one instanced mesh
  const dashes = useMemo(() => {
    const count = Math.floor((red.x1 - x0) / (DASH.len + DASH.gap))
    const mesh = new THREE.InstancedMesh(
      new THREE.PlaneGeometry(DASH.len, DASH.w),
      new THREE.MeshStandardMaterial({ color: LINE, roughness: 0.9 }),
      count
    )
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(...flat))
    const one = new THREE.Vector3(1, 1, 1)
    for (let i = 0; i < count; i++) {
      const x = x0 + DASH.gap / 2 + DASH.len / 2 + i * (DASH.len + DASH.gap)
      m.compose(new THREE.Vector3(x, Y.line, redMid), q, one)
      mesh.setMatrixAt(i, m)
    }
    return mesh
  }, [x0, red.x1, redMid])
  useEffect(
    () => () => {
      dashes.geometry.dispose()
      dashes.material.dispose()
    },
    [dashes]
  )

  return (
    <group>
      {/* Asphalt grid: a grey curb layer 0.25 m wider under every road, asphalt on top — where
          roads cross, the asphalt always covers the other road's curb */}
      {Object.entries(ROADS).map(([name, r]) => (
        <group key={name}>
          <Rect x0={r.x0 - CURB_W} x1={r.x1 + CURB_W} z0={r.z0 - CURB_W} z1={r.z1 + CURB_W} y={Y.curb} color={CURB} />
          <Rect {...r} y={Y.road} color={ASPHALT} />
        </group>
      ))}

      {/* East arm: Red Road (south lane) */}
      <Rect x0={x0} x1={red.x1} z0={red.z0} z1={red.z1} y={Y.road} color={RED_ROAD} />
      {[red.z0 + 0.1, red.z1 - 0.1].map((z) => (
        <Rect key={z} x0={x0} x1={red.x1} z0={z - 0.06} z1={z + 0.06} y={Y.line} color={RED_EDGE} />
      ))}
      <primitive object={dashes} />
      {/* Brown verge / planter border, then the cream walkway with grey edging */}
      <Rect x0={x0} x1={RED_STRIP.verge.x1} z0={RED_STRIP.verge.z0} z1={RED_STRIP.verge.z1} y={Y.road} color={VERGE} />
      <Rect x0={x0} x1={walk.x1} z0={walk.z0} z1={walk.z1} y={Y.road} color={WALKWAY} />
      {[walk.z0 + 0.08, walk.z1 - 0.08].map((z) => (
        <Rect key={z} x0={x0} x1={walk.x1} z0={z - 0.08} z1={z + 0.08} y={Y.line} color={WALK_EDGE} />
      ))}
    </group>
  )
}
