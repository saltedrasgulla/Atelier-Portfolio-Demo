/* Almirah (wardrobe) in the corner of the wall opposite the desk and the Entrance Wall, back
   against the Entrance Wall, doors facing the bed's foot.
   Vibhu's sketch: 90 wide × 60 deep × 211 tall, 20 mm doors, round pulls 1 m below the top.
   Three parts: the carcass (hollow, wood back board + hanging rod) and two hinged doors with
   the photo's irregular vertical grooves. Click a door to swing it open / shut. */

import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useElectricalStore } from '../store/useElectricalStore'
import { HOVER_HINTS } from '../data/dialogues'
import { ALMIRAH, BED } from './furnitureConfig'
import { makeWoodTexture } from './woodTexture'
import { useAchievementStore } from '../store/useAchievementStore'

const { w, d, h, doorT, plinthH } = ALMIRAH
// Built in a local frame — back board at x = 0, door fronts at x = -d (doors face local -X),
// width centred on z = 0 — then turned -90° about Y so the doors face world -Z (towards the
// bed's foot) and the back sits against the Entrance Wall (see <Almirah> below)
const x0 = -d
const x1 = 0
const z0 = -w / 2
const z1 = w / 2
const PLACE = { position: [(ALMIRAH.x0 + ALMIRAH.x1) / 2, 0, ALMIRAH.z1], rotation: [0, -Math.PI / 2, 0] }
const BOARD = 0.018 // carcass board thickness
const XB = x0 + doorT // carcass front (doors sit in front of it)
const ZMID = (z0 + z1) / 2

const EDGE_GAP = 0.002 // door to carcass edge
const MID_GAP = 0.003 // between the two doors
const DOOR_Y0 = plinthH + 0.003
const DOOR_H = h - 0.003 - DOOR_Y0
const DOOR_W = (w - 2 * EDGE_GAP - MID_GAP) / 2
const HANDLE_Y = h - 1.0 - DOOR_Y0 // door-local; 1 m below the top (sketch)
// The doors swing towards the bed's foot: open 88°, or less if the bed is ever moved closer
// (keeps 1.5 cm between the door edge and the bed). Bed foot is ~79 cm away now → full 88°.
const BED_GAP = ALMIRAH.z0 - BED.z1
const OPEN_ANGLE = Math.min(THREE.MathUtils.degToRad(88), Math.asin(THREE.MathUtils.clamp((BED_GAP - 0.015) / DOOR_W, 0, 1)))
const DOOR_SPEED = 3.5

// Groove positions across each door, fraction from its left edge as seen from the room (photo)
const GROOVES = {
  left: [0.14, 0.35, 0.56, 0.68, 0.8],
  right: [0.2, 0.32, 0.44, 0.65, 0.86],
}

const GROOVE_COLOR = '#a69079'
const METAL = '#c4c6c9'

// Box from min/max corners (world coords)
function Box({ a, b, material, ...rest }) {
  return (
    <mesh position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} material={material} {...rest}>
      <boxGeometry args={[b[0] - a[0], b[1] - a[1], b[2] - a[2]]} />
    </mesh>
  )
}

// side -1 = left door (hinge at z0), +1 = right door (hinge at z1). Pivot = the door's front
// outer corner, so it swings out into the room (-X) without clipping the walls.
function AlmirahDoor({ side, woodMat, grooveMat, metalMat, darkMat }) {
  const [open, setOpen] = useState(false)
  const hingeRef = useRef()
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)

  useFrame((_, delta) => {
    const g = hingeRef.current
    if (g) g.rotation.y = THREE.MathUtils.damp(g.rotation.y, open ? side * OPEN_ANGLE : 0, DOOR_SPEED, delta)
  })

  const dir = -side // door extends from its hinge towards +z (left) or -z (right)
  // local z of a point `f` of the way across the door, from its left edge as seen from the room
  const zAt = (f) => (side < 0 ? f * DOOR_W : -(1 - f) * DOOR_W)
  const innerZ = dir * DOOR_W // the edge at the middle of the almirah
  const pullZ = innerZ - dir * 0.04

  return (
    <group
      ref={hingeRef}
      position={[x0, DOOR_Y0, side < 0 ? z0 + EDGE_GAP : z1 - EDGE_GAP]}
      onClick={(e) => {
        e.stopPropagation()
        if (!open) useAchievementStore.getState().recordProgress('almirah')
        setOpen((o) => !o)
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
        setHoverHint(HOVER_HINTS.almirah)
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto'
        clearHoverHint(HOVER_HINTS.almirah)
      }}
    >
      {/* Leaf */}
      <mesh position={[doorT / 2, DOOR_H / 2, (dir * DOOR_W) / 2]} material={woodMat} castShadow receiveShadow>
        <boxGeometry args={[doorT, DOOR_H, DOOR_W]} />
      </mesh>
      {/* Vertical grooves (thin darker strips on the front face) */}
      {GROOVES[side < 0 ? 'left' : 'right'].map((f) => (
        <mesh key={f} position={[-0.0006, DOOR_H / 2, zAt(f)]} material={grooveMat}>
          <boxGeometry args={[0.0012, DOOR_H, 0.007]} />
        </mesh>
      ))}
      {/* Round recessed pull: steel ring + darker cup + a half-moon lip */}
      <group position={[-0.002, HANDLE_Y, pullZ]} rotation={[0, 0, Math.PI / 2]}>
        <mesh material={metalMat}>
          <cylinderGeometry args={[0.03, 0.03, 0.004, 32]} />
        </mesh>
        {/* (group is turned 90° about z: local +y = world -x = out of the door face) */}
        <mesh position={[0, 0.0025, 0]} material={darkMat}>
          <cylinderGeometry args={[0.022, 0.022, 0.001, 32]} />
        </mesh>
        <mesh position={[0, 0.0035, 0]} rotation={[0, side < 0 ? 0 : Math.PI, 0]} material={metalMat}>
          <cylinderGeometry args={[0.019, 0.019, 0.002, 24, 1, false, 0, Math.PI]} />
        </mesh>
      </group>
      {/* Key lock under the right door's pull */}
      {side > 0 && (
        <mesh position={[-0.002, HANDLE_Y - 0.11, innerZ - dir * 0.035]} rotation={[0, 0, Math.PI / 2]} material={metalMat}>
          <cylinderGeometry args={[0.009, 0.009, 0.004, 20]} />
        </mesh>
      )}
    </group>
  )
}

export default function Almirah() {
  const doorTex = useMemo(() => makeWoodTexture({ vertical: true, seed: 11 }), [])
  const bodyTex = useMemo(() => makeWoodTexture({ vertical: true, seed: 29 }), [])
  const mats = useMemo(
    () => ({
      // Slight self-glow: this wall faces away from the main light (same trick as the door sign)
      door: new THREE.MeshStandardMaterial({ map: doorTex, emissiveMap: doorTex, emissive: '#ffffff', emissiveIntensity: 0.2, roughness: 0.62 }),
      body: new THREE.MeshStandardMaterial({ map: bodyTex, emissiveMap: bodyTex, emissive: '#ffffff', emissiveIntensity: 0.12, roughness: 0.65 }),
      groove: new THREE.MeshStandardMaterial({ color: GROOVE_COLOR, emissive: GROOVE_COLOR, emissiveIntensity: 0.15, roughness: 0.8 }),
      // no metalness: there is no env map, metal renders near-black
      metal: new THREE.MeshStandardMaterial({ color: METAL, roughness: 0.35 }),
      dark: new THREE.MeshStandardMaterial({ color: '#8f9195', roughness: 0.45 }),
    }),
    [doorTex, bodyTex]
  )
  useEffect(
    () => () => {
      doorTex.dispose()
      bodyTex.dispose()
      Object.values(mats).forEach((m) => m.dispose())
    },
    [doorTex, bodyTex, mats]
  )

  const inZ0 = z0 + BOARD
  const inZ1 = z1 - BOARD
  return (
    <group {...PLACE}>
      {/* ---------- Carcass ---------- */}
      <Box a={[XB, 0, z0]} b={[x1, h, inZ0]} material={mats.body} castShadow receiveShadow />
      <Box a={[XB, 0, inZ1]} b={[x1, h, z1]} material={mats.body} castShadow receiveShadow />
      <Box a={[XB, h - BOARD, inZ0]} b={[x1, h, inZ1]} material={mats.body} castShadow receiveShadow />
      <Box a={[XB, plinthH, inZ0]} b={[x1 - BOARD, plinthH + BOARD, inZ1]} material={mats.body} receiveShadow />
      {/* Back board (wood, same as the sides — Vibhu didn't want the plain wall look inside) */}
      <Box a={[x1 - BOARD, plinthH, inZ0]} b={[x1, h - BOARD, inZ1]} material={mats.body} receiveShadow />
      {/* Plinth board under the doors */}
      <Box a={[XB, 0, inZ0]} b={[XB + BOARD, plinthH, inZ1]} material={mats.body} receiveShadow />
      {/* Inside: hanging rod (the top shelf was removed — Vibhu) */}
      <mesh position={[(XB + x1) / 2, 1.7, ZMID]} rotation={[Math.PI / 2, 0, 0]} material={mats.metal}>
        <cylinderGeometry args={[0.012, 0.012, inZ1 - inZ0, 16]} />
      </mesh>

      {/* ---------- Doors ---------- */}
      {[-1, 1].map((side) => (
        <AlmirahDoor key={side} side={side} woodMat={mats.door} grooveMat={mats.groove} metalMat={mats.metal} darkMat={mats.dark} />
      ))}
    </group>
  )
}
