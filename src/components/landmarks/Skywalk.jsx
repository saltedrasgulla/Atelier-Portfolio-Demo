/* Thapar Skywalk — stylized low-poly blockout (Phase 2; real campus details in Phase 3).
   An enclosed, glazed footbridge spanning the Red Road ~20 m down from the hostel pod:
   concrete piers just off both road edges (fixed colliders), 4.5 m clear underneath for the
   golf cart, floor slab, tinted blue-grey glass sides with steel mullions, a roof with an
   overhang, and angled struts from the piers to the deck. World coords: the road runs along
   +Z between x -4.0 and -1.8 (CampusRoad.jsx). */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RigidBody, CuboidCollider } from '@react-three/rapier'

const ROAD_CX = -2.9 // road centre line
const Z = 21.5 // ~20 m down the road from the pod (pod centre z ≈ 1.8)

const CLEAR_H = 4.5 // clear height under the deck
const SLAB_T = 0.35
const GLASS_H = 2.6
const ROOF_T = 0.22
const SPAN_X = 4.4 // half-length across the road (local x)
const DEPTH = 3.2 // along the road (local z)
const OVERHANG = 0.4
const PIER = { x: 1.65, w: 0.6, d: 1.0 } // centre offset from the road centre; road half-width is 1.1

const FLOOR_TOP = CLEAR_H + SLAB_T
const ROOF_Y = FLOOR_TOP + GLASS_H

function Box({ args, position, rotation, material }) {
  return (
    <mesh position={position} rotation={rotation} material={material}>
      <boxGeometry args={args} />
    </mesh>
  )
}

// A strut from (x0, y0) to (x1, y1) in the bridge's local XY plane, at depth z
function Strut({ from, to, z, material }) {
  const dx = to[0] - from[0]
  const dy = to[1] - from[1]
  const len = Math.hypot(dx, dy)
  return (
    <Box
      args={[len, 0.16, 0.16]}
      position={[(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, z]}
      rotation={[0, 0, Math.atan2(dy, dx)]}
      material={material}
    />
  )
}

export default function Skywalk() {
  const m = useMemo(
    () => ({
      concrete: new THREE.MeshStandardMaterial({ color: '#c3bfb7', roughness: 0.9, flatShading: true }),
      steel: new THREE.MeshStandardMaterial({ color: '#4b5058', roughness: 0.5, flatShading: true }),
      roof: new THREE.MeshStandardMaterial({ color: '#e7e4de', roughness: 0.7, flatShading: true }),
      glass: new THREE.MeshStandardMaterial({ color: '#7d93a6', roughness: 0.1, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false }),
    }),
    []
  )
  useEffect(() => () => Object.values(m).forEach((mat) => mat.dispose()), [m])

  const mullions = []
  for (let x = -SPAN_X; x <= SPAN_X + 1e-6; x += SPAN_X / 4) mullions.push(x)

  return (
    <group position={[ROAD_CX, -0.02, Z]}>
      {/* ---- Piers (just off both road edges) + their colliders ---- */}
      {[-1, 1].map((s) => (
        <Box key={s} args={[PIER.w, CLEAR_H, PIER.d]} position={[s * PIER.x, CLEAR_H / 2, 0]} material={m.concrete} />
      ))}
      <RigidBody type="fixed" colliders={false}>
        {[-1, 1].map((s) => (
          <CuboidCollider key={s} args={[PIER.w / 2, CLEAR_H / 2, PIER.d / 2]} position={[s * PIER.x, CLEAR_H / 2, 0]} />
        ))}
        {/* the deck too (nothing reaches it today, but it's solid) */}
        <CuboidCollider args={[SPAN_X, (FLOOR_TOP + GLASS_H + ROOF_T - CLEAR_H) / 2, DEPTH / 2]} position={[0, (CLEAR_H + ROOF_Y + ROOF_T) / 2, 0]} />
      </RigidBody>

      {/* ---- Angled struts: pier shoulders out to the deck's ends and in to mid-span ---- */}
      {[-DEPTH / 2 + 0.25, DEPTH / 2 - 0.25].map((z) =>
        [-1, 1].map((s) => (
          <group key={`${z}${s}`}>
            <Strut from={[s * PIER.x, CLEAR_H - 1.4]} to={[s * (SPAN_X - 0.6), CLEAR_H]} z={z} material={m.steel} />
            <Strut from={[s * PIER.x, CLEAR_H - 1.4]} to={[s * 0.5, CLEAR_H]} z={z} material={m.steel} />
          </group>
        ))
      )}

      {/* ---- Deck: floor slab with a dark steel fascia ---- */}
      <Box args={[SPAN_X * 2, SLAB_T, DEPTH]} position={[0, CLEAR_H + SLAB_T / 2, 0]} material={m.concrete} />
      {[-1, 1].map((s) => (
        <Box key={s} args={[SPAN_X * 2 + 0.04, 0.18, 0.06]} position={[0, CLEAR_H + SLAB_T - 0.09, s * (DEPTH / 2 + 0.03)]} material={m.steel} />
      ))}

      {/* ---- Enclosure: tinted glass sides + steel mullions, glazed ends ---- */}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[0, FLOOR_TOP + GLASS_H / 2, s * (DEPTH / 2 - 0.05)]} material={m.glass}>
          <planeGeometry args={[SPAN_X * 2, GLASS_H]} />
        </mesh>
      ))}
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * SPAN_X, FLOOR_TOP + GLASS_H / 2, 0]} rotation={[0, Math.PI / 2, 0]} material={m.glass}>
          <planeGeometry args={[DEPTH - 0.1, GLASS_H]} />
        </mesh>
      ))}
      {mullions.map((x) =>
        [-1, 1].map((s) => (
          <Box key={`${x}${s}`} args={[0.08, GLASS_H, 0.08]} position={[x, FLOOR_TOP + GLASS_H / 2, s * (DEPTH / 2 - 0.05)]} material={m.steel} />
        ))
      )}
      {/* sill + head rails */}
      {[FLOOR_TOP + 0.05, ROOF_Y - 0.05].map((y) =>
        [-1, 1].map((s) => (
          <Box key={`${y}${s}`} args={[SPAN_X * 2, 0.1, 0.1]} position={[0, y, s * (DEPTH / 2 - 0.05)]} material={m.steel} />
        ))
      )}

      {/* ---- Roof with an overhang + thin dark edge ---- */}
      <Box args={[SPAN_X * 2 + OVERHANG * 2, ROOF_T, DEPTH + OVERHANG * 2]} position={[0, ROOF_Y + ROOF_T / 2, 0]} material={m.roof} />
      <Box args={[SPAN_X * 2 + OVERHANG * 2 + 0.02, 0.06, DEPTH + OVERHANG * 2 + 0.02]} position={[0, ROOF_Y + 0.03, 0]} material={m.steel} />
    </group>
  )
}
