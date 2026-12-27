import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import WindowPanel from './WindowPanel'
import DeskWall from './DeskWall'
import EntranceDoor from './EntranceDoor'
import Almirah from './Almirah'
import Bed from './Bed'
import TubeLight from './TubeLight'
import MainSwitchBox from './MainSwitchBox'
import WallMirror from './WallMirror'

const ROOM_DIMS = {
  deskWallLength: 3.40,   // Left wall (Z-axis)
  windowWallWidth: 2.67,  // Right wall (X-axis)
  height: 2.90,           // Room height (Y-axis)
  wallColor: '#d8d2c6',
  floorColor: '#96897b'
}

// Render-only offset for wall planes that furniture sits flush against (avoids z-fighting)
const WALL_GAP = 0.002

// Balcony doorway in the Window Wall — must match the door frame in WindowPanel.jsx:
// 720mm opening (x 0.137 → 0.857, 1850mm tall) + 40mm frame posts and head, so the hole
// is the frame's OUTER outline and the frame fills it exactly.
// Window Wall is solid, as thick as that frame is deep (FRAME_BACK -0.08 → room face z = 0),
// so from outside the frame sits flush with the wall face. (The frame's 20mm room-side lip
// still stands proud of the wall inside, like an architrave.)
const WINDOW_WALL_T = 0.08
// The Entrance Wall + door opposite it are built in EntranceDoor.jsx (200mm solid wall).
// The notch runs up to the transom top (2.45): the door frame + see-through transom fill it.
const DOORWAY = { x0: 0.137 - 0.04, x1: 0.857 + 0.04, top: 2.45 }
// Window unit opening (WindowPanel.jsx: 1350 × 1600 mm, x 1.147 → 2.497, sill 0.85, top 2.45)
const WINDOW = { x0: 1.147, x1: 2.497, y0: 0.85, y1: 2.45 }

// Window Wall outline in its own plane (x right, y up, z = 0) with a notch for the doorway
// (+ transom) and a hole for the window.
// Starts at x = -WALL_GAP so it still meets the (offset) Desk Wall at the corner.
function makeWindowWallGeometry(width, height) {
  const s = new THREE.Shape()
  s.moveTo(-WALL_GAP, 0)
  s.lineTo(DOORWAY.x0, 0)
  s.lineTo(DOORWAY.x0, DOORWAY.top)
  s.lineTo(DOORWAY.x1, DOORWAY.top)
  s.lineTo(DOORWAY.x1, 0)
  s.lineTo(width, 0)
  s.lineTo(width, height)
  s.lineTo(-WALL_GAP, height)
  s.closePath()
  // Real hole for the window, so the glass is see-through (garden + sky + daylight)
  const hole = new THREE.Path()
  hole.moveTo(WINDOW.x0, WINDOW.y0)
  hole.lineTo(WINDOW.x0, WINDOW.y1)
  hole.lineTo(WINDOW.x1, WINDOW.y1)
  hole.lineTo(WINDOW.x1, WINDOW.y0)
  hole.closePath()
  s.holes.push(hole)
  // Extrude outward: room face stays at z = 0, outer face at z = -WINDOW_WALL_T
  const geo = new THREE.ExtrudeGeometry(s, { depth: WINDOW_WALL_T, bevelEnabled: false })
  geo.translate(0, 0, -WINDOW_WALL_T)
  return geo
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
      {/* 1. Floor Plane (extends WALL_GAP under the offset Desk Wall so there's no seam) */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[(windowWallWidth - WALL_GAP) / 2, 0, deskWallLength / 2]}
        receiveShadow
      >
        <planeGeometry args={[windowWallWidth + WALL_GAP, deskWallLength]} />
        <meshStandardMaterial 
          color={floorColor} 
          roughness={0.4} 
          side={THREE.DoubleSide} 
        />
      </mesh>

      {/* 2. Window Wall (Right Wall - room face at Z = 0, 80mm solid outward) with the balcony doorway cut out */}
      <mesh receiveShadow geometry={windowWallGeometry}>
        <meshStandardMaterial
          color={wallColor} 
          roughness={0.7} 
          side={THREE.DoubleSide} 
        />
      </mesh>

      {/* 3. Desk Wall (Left Wall - at X = 0).
          Drawn WALL_GAP behind x = 0: the desk, backing ply, light box and cupboard backs
          all sit exactly at x = 0, and a coplanar wall z-fights with them (stripy furniture
          outline visible from outside). Furniture positions are untouched. */}
      <mesh
        position={[-WALL_GAP, height / 2, deskWallLength / 2]}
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

      {/* 3a. Fourth wall (x = 2.67, parallel to the Desk Wall), facing into the room only.
          You stand inside the room now (RoomLookControls), so the room has 4 real walls. */}
      <mesh position={[windowWallWidth, height / 2, deskWallLength / 2]} rotation={[0, -Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[deskWallLength, height]} />
        <meshStandardMaterial color={wallColor} roughness={0.7} />
      </mesh>

      {/* 3b. Ceiling — plain plane at 2.90 m (ceiling fan goes here later).
          Faces down only (FrontSide), so it's invisible when orbiting above the room. */}
      <mesh
        rotation={[Math.PI / 2, 0, 0]}
        position={[(windowWallWidth - WALL_GAP) / 2, height, deskWallLength / 2]}
        receiveShadow
      >
        <planeGeometry args={[windowWallWidth + WALL_GAP, deskWallLength]} />
        <meshStandardMaterial color={wallColor} roughness={0.8} />
      </mesh>

      {/* 4. (Floor grid removed: the always-on garden ground sits under the room now) */}

      {/* 5. Wall Features */}
      <WindowPanel />
      <EntranceDoor
        wallZ={deskWallLength}
        roomWidth={windowWallWidth}
        roomHeight={height}
        thickness={0.2}
        recess={0.06}
        wallGap={WALL_GAP}
        wallColor={wallColor}
        floorColor={floorColor}
      />
      <DeskWall />
      {/* 6. Wall opposite the desk: bed + almirah (furnitureConfig.js) */}
      <Bed />
      <Almirah />
      {/* 7. Main tube light above the bed + its wall switch plate left of the desk */}
      <TubeLight />
      <MainSwitchBox />
      {/* 8. Wall mirror on the Entrance Wall between the door and the almirah (live reflection,
          click → surprise webcam selfie) */}
      <WallMirror />
    </group>
  )
}