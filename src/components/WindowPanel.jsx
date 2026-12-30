import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { useWorldStore } from '../store/useWorldStore'
import DoorPortal from './DoorPortal'
import { useDoorRattle, rattleOffset, blockIfLocked } from './useDoorRattle'
import * as THREE from 'three'
import { useElectricalStore } from '../store/useElectricalStore'
import { HOVER_HINTS } from '../data/dialogues'
import { makeSteppedCasing, casingZ } from './doorCasing'
import { newLeverState, stepLever, HANDLE_HIT } from './doorLever'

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
const FRAME_COLOR = '#b8bcc2' // Light architectural grey
// Balcony side (Vibhu, 2026-12-30): the EE 305 door's 2-tier stepped casing (doorCasing.js) in the
// frame grey, round the whole door + transom unit — up to the transom glass top, so the head bar
// and the transom's side strips still show inside it. The room side is unchanged.
const CASING_TOP = 2.41

// Door leaf: 3 mm gap all round, room face recessed 10 mm behind the frame face
const GAP = 0.003
const DOOR_T = 0.035
const DOOR_FRONT = FRAME_FRONT - 0.01
const DOOR_X0 = OPEN_X0 + GAP // hinge edge (opposite the handle)
const DOOR_W = OPEN_W - GAP * 2
const DOOR_Y0 = SILL_H + GAP
const DOOR_H = OPEN_H - GAP - DOOR_Y0
const HANDLE_X = 0.8
const HANDLE_Y = 1.0 // handle height off the floor

const DOOR_OPEN_ANGLE = THREE.MathUtils.degToRad(88) // into the room, just short of the Desk Wall
const DOOR_SPEED = 3.5

// Matte black lever handle on a square rose (Vibhu's reference, 2026-12-27; was a plain grey bar).
// `side` 1 = on the room face (sticks out +Z), -1 = on the outer face. The lever points towards
// the hinge (-X), so it never overhangs the door's free edge. Neck + lever sit in a pivot group on
// the spindle axis (`leverRef`), turned about +z by the shared lever motion (doorLever.js, same as
// the EE 305 door): a positive angle drops the free tip on both faces.
const HANDLE_MAT = { color: '#1b1b1d', roughness: 0.55, metalness: 0.3 }
const ROSE = 0.05 // square rose plate
const ROSE_T = 0.008
const NECK = 0.016 // square neck
const NECK_L = 0.045 // rose face → lever centre
const LEVER_L = 0.11 // lever length (was 0.13)
const LEVER_H = 0.02
const LEVER_T = 0.016

function DoorHandle({ position, side = 1, onToggle, leverRef, onHover }) {
  return (
    <group
      position={position}
      scale={[1, 1, side]}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      onPointerOver={() => {
        document.body.style.cursor = 'pointer'
        onHover(true)
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto'
        onHover(false)
      }}
    >
      <mesh position={[0, 0, ROSE_T / 2]}>
        <boxGeometry args={[ROSE, ROSE, ROSE_T]} />
        <meshStandardMaterial {...HANDLE_MAT} />
      </mesh>
      <group ref={leverRef}>
        <mesh position={[0, 0, ROSE_T + NECK_L / 2]}>
          <boxGeometry args={[NECK, NECK, NECK_L]} />
          <meshStandardMaterial {...HANDLE_MAT} />
        </mesh>
        <mesh position={[NECK / 2 - LEVER_L / 2, 0, ROSE_T + NECK_L + LEVER_T / 2 - 0.004]}>
          <boxGeometry args={[LEVER_L, LEVER_H, LEVER_T]} />
          <meshStandardMaterial {...HANDLE_MAT} />
        </mesh>
      </group>
    </group>
  )
}

// Clear, faintly blue glass (plain transparency — no transmission pass, it's much cheaper)
const GLASS = { color: '#d6ecf7', opacity: 0.16 }

// (The fake daylight — window-shaped RectAreaLight + a sun spot outside the glass — was removed
// 2026-12-30: the room sits in a black void, and the sun spot left a round highlight on the glass.)

// Frame bar from x0..x1, y0..y1, spanning the wall depth (z -0.08 → +0.02 like the door frame)
function Bar({ x0, x1, y0, y1, color }) {
  return (
    <mesh position={[(x0 + x1) / 2, (y0 + y1) / 2, FRAME_CZ]}>
      <boxGeometry args={[x1 - x0, y1 - y0, FRAME_D]} />
      <meshStandardMaterial color={color} roughness={0.7} />
    </mesh>
  )
}

export default function WindowPanel() {
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)
  const triggerDialogue = useElectricalStore((s) => s.triggerDialogue)

  // Open state lives in useWorldStore (shared with the LEAVE ROOM portal + Enter/Esc keys)
  const doorOpen = useWorldStore((s) => s.openDoors.balcony)
  const setDoorOpen = useWorldStore((s) => s.setDoorOpen)
  const hingeRef = useRef()
  const swing = useRef(0) // damped swing angle; the locked-door rattle is added on top
  const rattleAt = useDoorRattle('balcony')
  // Handle levers (both faces), driven together from refs in useFrame
  const roomLeverRef = useRef()
  const outerLeverRef = useRef()
  const lever = useRef(newLeverState())
  const setLeverHover = (on) => (lever.current.hovering = on)

  const toggleDoor = () => {
    if (!doorOpen) {
      if (blockIfLocked('balcony')) return // campus gate locked: rattle + banner
      triggerDialogue('balcony')
    }
    setDoorOpen('balcony', !doorOpen)
  }

  // Smooth swing; negative Y rotation swings the leaf toward +Z (into the room). The handle levers
  // press first and the leaf waits for the latch, like the EE 305 door.
  useFrame((_, rawDelta) => {
    const hinge = hingeRef.current
    if (!hinge) return
    const delta = Math.min(rawDelta, 0.05)
    const lv = lever.current
    stepLever(lv, doorOpen, rattleAt.current, delta)
    swing.current = THREE.MathUtils.damp(swing.current, lv.swingOpen ? -DOOR_OPEN_ANGLE : 0, DOOR_SPEED, delta)
    hinge.rotation.y = swing.current + rattleOffset(rattleAt.current)
    if (roomLeverRef.current) roomLeverRef.current.rotation.z = lv.angle
    if (outerLeverRef.current) outerLeverRef.current.rotation.z = lv.angle
  })

  const glassMat = useMemo(
    () =>
      // Glossy on purpose: the desk / room lights glint in it (Vibhu likes that)
      new THREE.MeshStandardMaterial({
        color: GLASS.color,
        transparent: true,
        opacity: GLASS.opacity,
        roughness: 0.05,
        metalness: 0.1,
        depthWrite: false,
        side: THREE.DoubleSide,
      }),
    []
  )

  const casing = useMemo(
    () => ({ geo: makeSteppedCasing(OPEN_X0, OPEN_X1, CASING_TOP), mat: new THREE.MeshStandardMaterial({ color: FRAME_COLOR, roughness: 0.7 }) }),
    []
  )
  useEffect(
    () => () => {
      casing.geo.tier1.dispose()
      casing.geo.tier2.dispose()
      casing.mat.dispose()
    },
    [casing]
  )

  // Shared materials to match your CAD aesthetics
  const frameColor = FRAME_COLOR
  const doorColor = "#ffffff"  // Pure white door
  
  return (
    <group position={[0, 0, 0]}>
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
        {/* Transom frame above the head (the wall notch runs up to 2.45): side + top bars */}
        <Bar x0={OPEN_X0 - FRAME_W} x1={OPEN_CX - 0.33} y0={OPEN_H + HEAD_H} y1={2.45} color={frameColor} />
        <Bar x0={OPEN_CX + 0.33} x1={OPEN_X1 + FRAME_W} y0={OPEN_H + HEAD_H} y1={2.45} color={frameColor} />
        <Bar x0={OPEN_CX - 0.33} x1={OPEN_CX + 0.33} y0={2.41} y1={2.45} color={frameColor} />
        {/* Sill / threshold between the posts */}
        <mesh position={[OPEN_CX, SILL_H / 2, FRAME_CZ]} receiveShadow>
          <boxGeometry args={[OPEN_W, SILL_H, FRAME_D]} />
          <meshStandardMaterial color={frameColor} roughness={0.7} />
        </mesh>

        {/* Balcony side: stepped casing on the wall's outer face (z = FRAME_BACK) */}
        <mesh geometry={casing.geo.tier2} material={casing.mat} position={[0, 0, casingZ(FRAME_BACK).tier2]} castShadow receiveShadow />
        <mesh geometry={casing.geo.tier1} material={casing.mat} position={[0, 0, casingZ(FRAME_BACK).tier1]} castShadow receiveShadow />

        {/* Hinged door: pivots on its left room-side edge and swings into the room.
            Closed, the leaf sits inside the frame with a 3 mm gap all round. */}
        <group
          ref={hingeRef}
          position={[DOOR_X0, 0, DOOR_FRONT]}
          onPointerOver={() => setHoverHint(HOVER_HINTS.balcony)}
          onPointerOut={() => clearHoverHint(HOVER_HINTS.balcony)}
        >
          {/* White Door Leaf. While open, clicking anywhere on it closes it; shut, it swallows the
              click (only the handle area opens it, and nothing behind the leaf should react) */}
          <mesh
            position={[DOOR_W / 2, DOOR_Y0 + DOOR_H / 2, -DOOR_T / 2]}
            castShadow
            receiveShadow
            onClick={(e) => {
              e.stopPropagation()
              if (doorOpen) toggleDoor()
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

          {/* Door Handles (HANDLE_Y off the floor) on both faces — click to open/close */}
          <DoorHandle position={[HANDLE_X - DOOR_X0, HANDLE_Y, 0]} onToggle={toggleDoor} leverRef={roomLeverRef} onHover={setLeverHover} />
          <DoorHandle position={[HANDLE_X - DOOR_X0, HANDLE_Y, -DOOR_T]} side={-1} onToggle={toggleDoor} leverRef={outerLeverRef} onHover={setLeverHover} />
          {/* Handle area (HANDLE_HIT, same as the EE 305 door): an invisible click patch on each face
              round the handle, out to the leaf's free edge */}
          {[0.002, -DOOR_T - 0.002].map((z) => (
            <mesh
              key={z}
              position={[(HANDLE_X - HANDLE_HIT.reach - DOOR_X0 + DOOR_W) / 2, (HANDLE_HIT.y0 + HANDLE_HIT.y1) / 2, z]}
              onClick={(e) => {
                e.stopPropagation()
                toggleDoor()
              }}
              onPointerOver={() => {
                document.body.style.cursor = 'pointer'
                setLeverHover(true)
              }}
              onPointerOut={() => {
                document.body.style.cursor = 'auto'
                setLeverHover(false)
              }}
            >
              <planeGeometry args={[DOOR_W - (HANDLE_X - HANDLE_HIT.reach - DOOR_X0), HANDLE_HIT.y1 - HANDLE_HIT.y0]} />
              <meshBasicMaterial colorWrite={false} depthWrite={false} side={THREE.DoubleSide} />
            </mesh>
          ))}
        </group>

        {/* Black LEAVE ROOM portal inside the opening, recessed behind the closed leaf
            (leaf back face z = -0.025, frame back -0.08) */}
        <DoorPortal door="balcony" position={[OPEN_CX, SILL_H, -0.06]} width={OPEN_W} height={OPEN_H - SILL_H} />

        {/* Top Transom Glass (660 x 520 mm), see-through, set into the frame */}
        <mesh position={[OPEN_CX, (OPEN_H + HEAD_H + 2.41) / 2, -0.03]} material={glassMat}>
          <planeGeometry args={[0.66, 2.41 - OPEN_H - HEAD_H]} />
        </mesh>
      </group>


      {/* ========================================================
          2. WINDOW UNIT
          Mid Gap: 250mm -> Starts at X: 0.097 + 0.800 + 0.250 = 1.147m
          Width: 1350mm -> Center X: 1.147 + 0.675 = 1.822m
          Height: 1600mm -> Top aligned to 2450mm -> Center Y = 1.65m
          ======================================================== */}
      {/* Frame bars (60 mm) around real see-through panes; the wall has a hole behind it */}
      <group>
        {/* Outer frame */}
        <Bar x0={1.147} x1={2.497} y0={2.39} y1={2.45} color={frameColor} />
        <Bar x0={1.147} x1={2.497} y0={0.85} y1={0.911} color={frameColor} />
        <Bar x0={1.147} x1={1.207} y0={0.911} y1={2.39} color={frameColor} />
        <Bar x0={2.437} x1={2.497} y0={0.911} y1={2.39} color={frameColor} />
        {/* Transom bar between the top pane and the lower panes */}
        <Bar x0={1.207} x1={2.437} y0={1.909} y1={1.97} color={frameColor} />
        {/* Mullion between the lower panes */}
        <Bar x0={1.987} x1={2.047} y0={0.911} y1={1.909} color={frameColor} />

        {/* A. Top pane (1230 × 420 mm) */}
        <mesh position={[1.822, 2.18, -0.03]} material={glassMat}>
          <planeGeometry args={[1.23, 0.42]} />
        </mesh>
        {/* B. Lower left pane (780 × 998 mm) */}
        <mesh position={[1.597, 1.41, -0.03]} material={glassMat}>
          <planeGeometry args={[0.78, 0.998]} />
        </mesh>
        {/* C. Lower right pane (390 × 998 mm) */}
        <mesh position={[2.242, 1.41, -0.03]} material={glassMat}>
          <planeGeometry args={[0.39, 0.998]} />
        </mesh>
      </group>
    </group>
  )
}