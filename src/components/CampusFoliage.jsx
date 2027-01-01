import { useEffect, useMemo } from 'react'
import LightPool from './LightPool'
import { RigidBody, CylinderCollider } from '@react-three/rapier'
import * as THREE from 'three'
import { NW_SHIFT, Y } from '../data/campusLayout'
import { asLamp } from '../utils/campusSkyShader'

/* Campus streetlamps (Phase 3): 5 minimal lamps along the main crossroads & COS plaza edge (warm
   emissive bulbs), each with a thin fixed Rapier collider.
   Foliage removed, to be redone better later (Vibhu), both back from git history if wanted:
   - the swaying grass tufts (3200, GPU wind sway), 2026-12-31: `git log -S makeGrassTuftGeo`;
   - the 12 low-poly canopy trees (3 icosahedron puffs on a trunk, trunk colliders), 2026-12-31:
     `git log -S canopyDarkMat`. (The coconut palms went 2026-12-28 / 29.) */

// 5 minimal streetlamps along the main crossroads & COS edge: [x, z, yaw (arm points toward road)]
const STREETLAMPS = [
  [14.5, -16.2 + NW_SHIFT.z, -Math.PI * 0.75],
  [5.5, -7.8 + NW_SHIFT.z, Math.PI * 0.25],
  [-6.6, -7.8 + NW_SHIFT.z, Math.PI * 0.75],
  [-2.6 + NW_SHIFT.x, -16.2 + NW_SHIFT.z, -Math.PI * 0.25],
  [-1.5 + NW_SHIFT.x, -22.2 + NW_SHIFT.z, Math.PI],
]

export default function CampusFoliage() {
  const assets = useMemo(() => {
    // Shared streetlamp geometries / materials
    const shared = {
      poleGeo: new THREE.CylinderGeometry(0.065, 0.095, 4.3, 8),
      armGeo: new THREE.BoxGeometry(0.75, 0.07, 0.07),
      housingGeo: new THREE.BoxGeometry(0.34, 0.08, 0.22),
      bulbGeo: new THREE.BoxGeometry(0.26, 0.05, 0.16),

      poleMat: new THREE.MeshStandardMaterial({ color: '#2a2d34', roughness: 0.65, flatShading: true }),
      bulbMat: asLamp(new THREE.MeshStandardMaterial({
        color: '#fff4cf',
        emissive: '#ffda75',
        emissiveIntensity: 1.5,
        roughness: 0.3,
      })),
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
      {/* ---- Minimal campus streetlamps ---- */}
      {STREETLAMPS.map(([x, z, yaw], idx) => (
        <group key={idx} position={[x, Y.ground, z]} rotation={[0, yaw, 0]}>
          <mesh geometry={shared.poleGeo} material={shared.poleMat} position={[0, 2.15, 0]} />
          <mesh geometry={shared.armGeo} material={shared.poleMat} position={[0.36, 4.26, 0]} />
          <mesh geometry={shared.housingGeo} material={shared.poleMat} position={[0.72, 4.22, 0]} />
          <mesh geometry={shared.bulbGeo} material={shared.bulbMat} position={[0.72, 4.17, 0]} />
          <LightPool position={[0.72, Y.line - Y.ground + 0.008, 0]} size={[9, 9]} strength={0.5} />
        </group>
      ))}

      {/* ---- Fixed Rapier colliders for the lamp posts ---- */}
      <RigidBody type="fixed" colliders={false}>
        {STREETLAMPS.map(([x, z], idx) => (
          <CylinderCollider key={`l-${idx}`} args={[2.1, 0.1]} position={[x, Y.ground + 2.1, z]} />
        ))}
      </RigidBody>
    </group>
  )
}
