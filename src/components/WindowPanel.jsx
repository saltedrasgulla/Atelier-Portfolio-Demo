import { useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useElectricalStore } from '../store/useElectricalStore'
import { HOVER_HINTS } from '../data/dialogues'

/* Balcony doorway (world meters; the Window Wall is the plane z = 0, room is +z).
   Opening must match DOORWAY in Room.jsx (x 0.137 → 0.857, 0 → 1.85 m).
   No two surfaces are coplanar anywhere here — that's what caused the shimmer. */
const OPEN_X0 = 0.137
const OPEN_X1 = 0.857
const OPEN_H = 1.85
const OPEN_W = OPEN_X1 - OPEN_X0 // 0.72
const OPEN_CX = (OPEN_X0 + OPEN_X1) / 2 // 0.497

// Frame (posts + head): 40 mm members, 100 mm deep, front face 20 mm proud of the wall
const FRAME_W = 0.04
const FRAME_FRONT = 0.02
const FRAME_BACK = -0.08
const FRAME_D = FRAME_FRONT - FRAME_BACK
const FRAME_CZ = (FRAME_FRONT + FRAME_BACK) / 2
const HEAD_H = 0.04
const SILL_H = 0.012

// Door leaf: 3 mm gap all round, room face recessed 10 mm behind the frame face
const GAP = 0.003
const DOOR_T = 0.035
const DOOR_FRONT = FRAME_FRONT - 0.01
const DOOR_X0 = OPEN_X0 + GAP // hinge edge (opposite the handle)
const DOOR_W = OPEN_W - GAP * 2
const DOOR_Y0 = SILL_H + GAP
const DOOR_H = OPEN_H - GAP - DOOR_Y0
const HANDLE_X = 0.8

const DOOR_OPEN_ANGLE = THREE.MathUtils.degToRad(88) // into the room, just short of the Desk Wall
const DOOR_SPEED = 3.5

function DoorHandle({ position, onToggle }) {
  return (
    <mesh
      position={position}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto'
      }}
    >
      <boxGeometry args={[0.03, 0.15, 0.02]} />
      <meshStandardMaterial color="#555555" roughness={0.3} metalness={0.8} />
    </mesh>
  )
}

export default function WindowPanel() {
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)
  const triggerDialogue = useElectricalStore((s) => s.triggerDialogue)

  const [doorOpen, setDoorOpen] = useState(false)
  const hingeRef = useRef()

  const toggleDoor = () => {
    if (!doorOpen) triggerDialogue('balcony')
    setDoorOpen(!doorOpen)
  }

  // Smooth swing; negative Y rotation swings the leaf toward +Z (into the room)
  useFrame((_, delta) => {
    const hinge = hingeRef.current
    if (!hinge) return
    const target = doorOpen ? -DOOR_OPEN_ANGLE : 0
    hinge.rotation.y = THREE.MathUtils.damp(hinge.rotation.y, target, DOOR_SPEED, delta)
  })

  // Shared materials to match your CAD aesthetics
  const frameColor = "#b8bcc2" // Light architectural grey
  const doorColor = "#ffffff"  // Pure white door
  
  return (
    <group position={[0, 0, 0]}>
      {/* 0. Outdoor Sky backdrop — far behind the Window Wall and large, so it reads as
          distant sky through the doorway instead of a sheet stuck behind the wall.
          Front-face only (faces the room), so it's invisible when orbiting outside. */}
      <mesh position={[1.33, 1.5, -3]}>
        <planeGeometry args={[14, 10]} />
        <meshBasicMaterial color="#e6f4ff" />
      </mesh>

      {/* ========================================================
          1. BALCONY DOOR UNIT 
          Left Gap: 97mm -> Starts at X: 0.097m
          Width: 800mm -> Center X: 0.097 + 0.40 = 0.497m
          ======================================================== */}
      <group>
        {/* Frame posts (stop at the head so their front faces never overlap it) */}
        <mesh position={[OPEN_X0 - FRAME_W / 2, OPEN_H / 2, FRAME_CZ]} castShadow receiveShadow>
          <boxGeometry args={[FRAME_W, OPEN_H, FRAME_D]} />
          <meshStandardMaterial color={frameColor} roughness={0.7} />
        </mesh>
        <mesh position={[OPEN_X1 + FRAME_W / 2, OPEN_H / 2, FRAME_CZ]} castShadow receiveShadow>
          <boxGeometry args={[FRAME_W, OPEN_H, FRAME_D]} />
          <meshStandardMaterial color={frameColor} roughness={0.7} />
        </mesh>
        {/* Frame head (full 800 mm width, sits on the posts) */}
        <mesh position={[OPEN_CX, OPEN_H + HEAD_H / 2, FRAME_CZ]} castShadow receiveShadow>
          <boxGeometry args={[OPEN_W + FRAME_W * 2, HEAD_H, FRAME_D]} />
          <meshStandardMaterial color={frameColor} roughness={0.7} />
        </mesh>
        {/* Transom panel above the head (front face 5 mm behind the head's) */}
        <mesh position={[OPEN_CX, (OPEN_H + HEAD_H + 2.45) / 2, 0.0025]}>
          <boxGeometry args={[OPEN_W + FRAME_W * 2, 2.45 - OPEN_H - HEAD_H, 0.025]} />
          <meshStandardMaterial color={frameColor} roughness={0.7} />
        </mesh>
        {/* Sill / threshold between the posts */}
        <mesh position={[OPEN_CX, SILL_H / 2, FRAME_CZ]} receiveShadow>
          <boxGeometry args={[OPEN_W, SILL_H, FRAME_D]} />
          <meshStandardMaterial color={frameColor} roughness={0.7} />
        </mesh>

        {/* Hinged door: pivots on its left room-side edge and swings into the room.
            Closed, the leaf sits inside the frame with a 3 mm gap all round. */}
        <group
          ref={hingeRef}
          position={[DOOR_X0, 0, DOOR_FRONT]}
          onPointerOver={() => setHoverHint(HOVER_HINTS.balcony)}
          onPointerOut={() => clearHoverHint(HOVER_HINTS.balcony)}
        >
          {/* White Door Leaf. While open, clicking anywhere on it closes it. */}
          <mesh
            position={[DOOR_W / 2, DOOR_Y0 + DOOR_H / 2, -DOOR_T / 2]}
            castShadow
            receiveShadow
            onClick={(e) => {
              if (!doorOpen) return
              e.stopPropagation()
              toggleDoor()
            }}
            onPointerOver={() => {
              if (doorOpen) document.body.style.cursor = 'pointer'
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto'
            }}
          >
            <boxGeometry args={[DOOR_W, DOOR_H, DOOR_T]} />
            <meshStandardMaterial color={doorColor} roughness={0.4} />
          </mesh>

          {/* Door Handles (1m from floor) on both faces — click to open/close */}
          <DoorHandle position={[HANDLE_X - DOOR_X0, 1.0, 0.01]} onToggle={toggleDoor} />
          <DoorHandle position={[HANDLE_X - DOOR_X0, 1.0, -DOOR_T - 0.01]} onToggle={toggleDoor} />
        </group>

        {/* Top Transom Glass (660 x 520 mm), just in front of the transom panel */}
        <mesh position={[OPEN_CX, (OPEN_H + HEAD_H + 2.45) / 2, 0.02]}>
          <planeGeometry args={[0.66, 2.45 - OPEN_H - HEAD_H - 0.04]} />
          <meshPhysicalMaterial
            color="#aed2eb"
            transparent
            opacity={0.6}
            roughness={0.1}
            transmission={0.9}
            thickness={0.02}
          />
        </mesh>
      </group>


      {/* ========================================================
          2. WINDOW UNIT
          Mid Gap: 250mm -> Starts at X: 0.097 + 0.800 + 0.250 = 1.147m
          Width: 1350mm -> Center X: 1.147 + 0.675 = 1.822m
          Height: 1600mm -> Top aligned to 2450mm -> Center Y = 1.65m
          ======================================================== */}
      <group position={[0, 0, 0.02]}>
        {/* Main Outer Frame (1350mm x 1600mm) */}
        <mesh position={[1.822, 1.65, 0]}>
          <planeGeometry args={[1.35, 1.60]} />
          <meshStandardMaterial color={frameColor} roughness={0.7} />
        </mesh>

        {/* A. Top Horizontal Glass Pane (1230mm wide) */}
        <mesh position={[1.822, 2.18, 0.01]}>
          <planeGeometry args={[1.23, 0.42]} />
          <meshPhysicalMaterial
            color="#aed2eb"
            transparent
            opacity={0.6}
            roughness={0.1}
            transmission={0.9}
            thickness={0.02}
          />
        </mesh>

        {/* B. Lower Left Glass Pane (Height: 998mm) */}
        {/* Start X: 1.147 + 0.06 (frame) + 0.39 (half of 780mm pane) = 1.597m */}
        <mesh position={[1.597, 1.41, 0.01]}>
          <planeGeometry args={[0.78, 0.998]} />
          <meshPhysicalMaterial
            color="#aed2eb"
            transparent
            opacity={0.6}
            roughness={0.1}
            transmission={0.9}
            thickness={0.02}
          />
        </mesh>

        {/* C. Lower Right Glass Pane (Height: 998mm) */}
        {/* Center X: 1.597 + 0.39 (half L-pane) + 0.06 (mullion) + 0.195 (half R-pane) = 2.242m */}
        <mesh position={[2.242, 1.41, 0.01]}>
          <planeGeometry args={[0.39, 0.998]} />
          <meshPhysicalMaterial
            color="#aed2eb"
            transparent
            opacity={0.6}
            roughness={0.1}
            transmission={0.9}
            thickness={0.02}
          />
        </mesh>
      </group>
    </group>
  )
}