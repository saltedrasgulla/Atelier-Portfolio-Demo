import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import WindowPanel from './WindowPanel'
import DeskWall from './DeskWall'

const ROOM_DIMS = {
  deskWallLength: 3.40,   // Left wall (Z-axis)
  windowWallWidth: 2.67,  // Right wall (X-axis)
  height: 2.90,           // Room height (Y-axis)
  wallColor: '#d8d2c6',
  floorColor: '#96897b'
}

// Balcony doorway in the Window Wall — must match the door opening in WindowPanel.jsx
// (720mm leaf centred at x = 0.497, 1850mm tall)
const DOORWAY = { x0: 0.137, x1: 0.857, top: 1.85 }

// Window Wall outline in its own plane (x right, y up, z = 0) with a notch for the doorway
function makeWindowWallGeometry(width, height) {
  const s = new THREE.Shape()
  s.moveTo(0, 0)
  s.lineTo(DOORWAY.x0, 0)
  s.lineTo(DOORWAY.x0, DOORWAY.top)
  s.lineTo(DOORWAY.x1, DOORWAY.top)
  s.lineTo(DOORWAY.x1, 0)
  s.lineTo(width, 0)
  s.lineTo(width, height)
  s.lineTo(0, height)
  s.closePath()
  return new THREE.ShapeGeometry(s)
}

export default function Room() {
  const { deskWallLength, windowWallWidth, height, wallColor, floorColor } = ROOM_DIMS
  const windowWallGeometry = useMemo(
    () => makeWindowWallGeometry(windowWallWidth, height),
    [windowWallWidth, height]
  )
  useEffect(() => () => windowWallGeometry.dispose(), [windowWallGeometry])

  return (
    <group position={[0, 0, 0]}>
      {/* 1. Floor Plane */}
      <mesh 
        rotation={[-Math.PI / 2, 0, 0]} 
        position={[windowWallWidth / 2, 0, deskWallLength / 2]} 
        receiveShadow
      >
        <planeGeometry args={[windowWallWidth, deskWallLength]} />
        <meshStandardMaterial 
          color={floorColor} 
          roughness={0.4} 
          side={THREE.DoubleSide} 
        />
      </mesh>

      {/* 2. Window Wall (Right Wall - at Z = 0) with the balcony doorway cut out */}
      <mesh receiveShadow geometry={windowWallGeometry}>
        <meshStandardMaterial
          color={wallColor} 
          roughness={0.7} 
          side={THREE.DoubleSide} 
        />
      </mesh>

      {/* 3. Desk Wall (Left Wall - at X = 0) */}
      <mesh 
        position={[0, height / 2, deskWallLength / 2]} 
        rotation={[0, Math.PI / 2, 0]} 
        receiveShadow
      >
        <planeGeometry args={[deskWallLength, height]} />
        <meshStandardMaterial 
          color={wallColor} 
          roughness={0.7} 
          side={THREE.DoubleSide} 
        />
      </mesh>

      {/* 4. Floor Grid Guide */}
      <gridHelper 
        args={[4, 8, '#4a463f', '#7d776a']} 
        position={[windowWallWidth / 2, 0.002, deskWallLength / 2]} 
      />

      {/* 5. Wall Features */}
      <WindowPanel />
      <DeskWall />
    </group>
  )
}