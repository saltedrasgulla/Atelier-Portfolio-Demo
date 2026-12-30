import { useEffect, useMemo } from 'react'
import { RigidBody, CylinderCollider } from '@react-three/rapier'
import * as THREE from 'three'
import { Y } from '../data/campusLayout'

/* Low-poly campus foliage & streetlamps (Phase 3):
   - The swaying grass tufts (one InstancedMesh, 3200 tufts with GPU wind sway on the lawns) were
     removed 2026-12-31 (Vibhu: better grass later). Bring them back from git history (`git log -S
     makeGrassTuftGeo`).
   - 12 stylized low-poly campus canopy trees (outer lawn edges, round the OAT stage + the courts), each with a
     thin fixed Rapier trunk collider. (No coconut palms: the 5 lining the Red Road were removed
     2026-12-28, the last one behind COS Market 2026-12-29.)
   - 5 minimal streetlamps along the main crossroads & COS plaza edge (warm emissive bulbs). */

// 12 campus trees: [x, z, scale, yaw]
const TREES = [
  // Around the Open Air Theatre's stage (moved from right behind COS Market, where the OAT's
  // seats are now, 2026-12-29)
  [-33.0, -69.5, 1.05, 0.4],
  [-37.0, -61.0, 1.15, 2.1],
  [1.0, -69.5, 1.0, 4.0],
  // Outer lawn edges (SW, SE, NE)
  [-16.5, 2.0, 1.05, 0.8],
  [-17.5, 16.0, 1.15, 2.5],
  [-32.0, -5.0, 0.95, 1.4],
  [17.5, 12.0, 1.1, 3.7],
  [17.5, 26.0, 1.0, 5.1],
  [22.0, -42.5, 1.05, 1.9],
  // Round the sports courts (2026-12-29)
  [33.5, -88.0, 1.15, 0.7],
  [54.0, -75.5, 1.05, 2.4],
  [24.0, -61.0, 1.0, 1.2],
]

// 5 minimal streetlamps along the main crossroads & COS edge: [x, z, yaw (arm points toward road)]
const STREETLAMPS = [
  [14.5, -16.2, -Math.PI * 0.75],
  [5.5, -7.8, Math.PI * 0.25],
  [-6.6, -7.8, Math.PI * 0.75],
  [-2.6, -16.2, -Math.PI * 0.25],
  [-1.5, -22.2, Math.PI],
]

export default function CampusFoliage() {
  const assets = useMemo(() => {
    // Shared tree & streetlamp geometries / materials
    const shared = {
      campusTrunkGeo: new THREE.CylinderGeometry(0.17, 0.27, 2.5, 7),
      canopyGeo: new THREE.IcosahedronGeometry(1.15, 0),
      poleGeo: new THREE.CylinderGeometry(0.065, 0.095, 4.3, 8),
      armGeo: new THREE.BoxGeometry(0.75, 0.07, 0.07),
      housingGeo: new THREE.BoxGeometry(0.34, 0.08, 0.22),
      bulbGeo: new THREE.BoxGeometry(0.26, 0.05, 0.16),

      trunkMat: new THREE.MeshStandardMaterial({ color: '#7a5438', roughness: 0.95, flatShading: true }),
      canopyDarkMat: new THREE.MeshStandardMaterial({ color: '#2b8a44', roughness: 0.9, flatShading: true }),
      canopyMidMat: new THREE.MeshStandardMaterial({ color: '#39a453', roughness: 0.9, flatShading: true }),
      canopyLightMat: new THREE.MeshStandardMaterial({ color: '#4cb85f', roughness: 0.9, flatShading: true }),
      poleMat: new THREE.MeshStandardMaterial({ color: '#2a2d34', roughness: 0.65, flatShading: true }),
      bulbMat: new THREE.MeshStandardMaterial({
        color: '#fff4cf',
        emissive: '#ffda75',
        emissiveIntensity: 1.5,
        roughness: 0.3,
      }),
    }

    return { shared }
  }, [])

  useEffect(
    () => () => {
      Object.values(assets.shared).forEach((item) => item.dispose())
    },
    [assets]
  )

  const { shared } = assets

  return (
    <group>
      {/* ---- Stylized low-poly campus trees ---- */}
      {TREES.map(([x, z, scale, yaw], idx) => (
        <group key={idx} position={[x, Y.ground, z]} rotation={[0, yaw, 0]} scale={scale}>
          <mesh geometry={shared.campusTrunkGeo} material={shared.trunkMat} position={[0, 1.25, 0]} />
          {/* (mapCanopy: the campus-map capture hides canopies that cover a road / path) */}
          <group userData={{ mapCanopy: true }}>
            <mesh geometry={shared.canopyGeo} material={shared.canopyDarkMat} position={[0, 2.85, 0]} scale={[1.25, 0.95, 1.2]} />
            <mesh geometry={shared.canopyGeo} material={shared.canopyMidMat} position={[0.42, 3.25, 0.28]} scale={[0.9, 0.85, 0.9]} />
            <mesh geometry={shared.canopyGeo} material={shared.canopyLightMat} position={[-0.36, 3.35, -0.25]} scale={[0.85, 0.8, 0.85]} />
          </group>
        </group>
      ))}

      {/* ---- Minimal campus streetlamps ---- */}
      {STREETLAMPS.map(([x, z, yaw], idx) => (
        <group key={idx} position={[x, Y.ground, z]} rotation={[0, yaw, 0]}>
          <mesh geometry={shared.poleGeo} material={shared.poleMat} position={[0, 2.15, 0]} />
          <mesh geometry={shared.armGeo} material={shared.poleMat} position={[0.36, 4.26, 0]} />
          <mesh geometry={shared.housingGeo} material={shared.poleMat} position={[0.72, 4.22, 0]} />
          <mesh geometry={shared.bulbGeo} material={shared.bulbMat} position={[0.72, 4.17, 0]} />
        </group>
      ))}

      {/* ---- Fixed Rapier colliders for tree trunks & lamp posts ---- */}
      <RigidBody type="fixed" colliders={false}>
        {TREES.map(([x, z, scale], idx) => (
          <CylinderCollider key={`t-${idx}`} args={[1.3, 0.25 * scale]} position={[x, Y.ground + 1.3, z]} />
        ))}
        {STREETLAMPS.map(([x, z], idx) => (
          <CylinderCollider key={`l-${idx}`} args={[2.1, 0.1]} position={[x, Y.ground + 2.1, z]} />
        ))}
      </RigidBody>
    </group>
  )
}
