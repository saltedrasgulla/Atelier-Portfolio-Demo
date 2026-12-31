import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { BUILDING_PIVOT, stepBuildingScale } from './buildingScale'

// Draws its children at the building's current outside scale (buildingScale.js), about the
// footprint's centre. Exactly 1 while in the room.
export default function BuildingScaleGroup({ children }) {
  const outer = useRef()
  useFrame((state, delta) => {
    const s = stepBuildingScale(state.clock.elapsedTime, delta)
    if (outer.current && outer.current.scale.x !== s) outer.current.scale.setScalar(s)
  })
  return (
    <group ref={outer} position={[BUILDING_PIVOT.x, 0, BUILDING_PIVOT.z]}>
      <group position={[-BUILDING_PIVOT.x, 0, -BUILDING_PIVOT.z]}>{children}</group>
    </group>
  )
}
