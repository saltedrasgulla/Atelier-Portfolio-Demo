import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { useWorldStore, PARKING_PAD } from '../store/useWorldStore'
import CampusRoad from './CampusRoad'
import Skywalk from './landmarks/Skywalk'

/* The exterior world around the room (MULTIVERSE_PLAN.md): a 60 × 60 m stylized green ground,
   paths out of both doors, the golf-cart parking pad, the Red Road + placeholder blocks
   (CampusRoad) and the Thapar Skywalk. Always rendered; lives inside the exterior <Physics>
   (App.jsx), which is paused while you're in the room.
   - Fixed colliders: ground, the hostel pod, invisible perimeter walls near the ground's edge
     (buildings + Skywalk piers carry their own).
   - Parking-pad sensor: the cart resting on the pad sets isParkedOnPad → the pad's border
     lights up and the big ENTER ROOM prompt shows (WorldControls). Clicking the pad while
     outside also goes back in. */

const GROUND = '#8fc46a'
const PATH = '#e4cf9f'
const PAD = '#4b505a'
const PAD_LINE = '#f4efe4'

const DOOR_X = PARKING_PAD.x // doorway centre line (both doors share x = 0.497)

// Ground plane: 60 × 60 m centred on (1.3, 1.7), top at y = -0.02
const GROUND_C = { x: 1.3, z: 1.7, half: 30 }
// Hostel pod outer footprint (RoomExteriorShell skins + plinths, Entrance-Wall architrave)
const POD = { x0: -0.075, x1: 2.825, z0: -0.1, z1: 3.63, h: 3.3 }
const WALL_INSET = 1 // perimeter walls this far inside the ground's edge
const WALL_H = 3

function ExteriorColliders() {
  const { x, z, half } = GROUND_C
  const e = half - WALL_INSET
  return (
    <RigidBody type="fixed" colliders={false}>
      {/* Ground: thick slab whose top is the ground plane */}
      <CuboidCollider args={[half, 0.5, half]} position={[x, -0.52, z]} />
      {/* Hostel pod */}
      <CuboidCollider
        args={[(POD.x1 - POD.x0) / 2, POD.h / 2, (POD.z1 - POD.z0) / 2]}
        position={[(POD.x0 + POD.x1) / 2, POD.h / 2, (POD.z0 + POD.z1) / 2]}
      />
      {/* Invisible perimeter walls so the cart can't drive off the world */}
      <CuboidCollider args={[half, WALL_H / 2, 0.25]} position={[x, WALL_H / 2, z + e]} />
      <CuboidCollider args={[half, WALL_H / 2, 0.25]} position={[x, WALL_H / 2, z - e]} />
      <CuboidCollider args={[0.25, WALL_H / 2, half]} position={[x + e, WALL_H / 2, z]} />
      <CuboidCollider args={[0.25, WALL_H / 2, half]} position={[x - e, WALL_H / 2, z]} />
    </RigidBody>
  )
}

export default function GardenWorld() {
  const enterRoom = useWorldStore((s) => s.enterRoom)
  const parked = useWorldStore((s) => s.isParkedOnPad)
  const setParkedOnPad = useWorldStore((s) => s.setParkedOnPad)

  const pad = PARKING_PAD
  const line = 0.08

  return (
    <group>
      {/* Ground (2 cm below the room floor: no z-fighting) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[GROUND_C.x, -0.02, GROUND_C.z]} receiveShadow>
        <planeGeometry args={[GROUND_C.half * 2, GROUND_C.half * 2]} />
        <meshStandardMaterial color={GROUND} roughness={1} flatShading />
      </mesh>
      <ExteriorColliders />

      {/* Path out of the EE 305 entrance (+Z) to the parking pad */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[DOOR_X, -0.012, (3.62 + pad.z - pad.size / 2) / 2]}>
        <planeGeometry args={[0.9, pad.z - pad.size / 2 - 3.62]} />
        <meshStandardMaterial color={PATH} roughness={1} />
      </mesh>
      {/* Path out of the balcony door (-Z) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[DOOR_X, -0.012, -3.1]}>
        <planeGeometry args={[0.9, 6]} />
        <meshStandardMaterial color={PATH} roughness={1} />
      </mesh>

      {/* Red Road + placeholder campus blocks, and the Skywalk across the road */}
      <CampusRoad />
      <Skywalk />

      {/* Golf-cart parking pad */}
      <group
        position={[pad.x, -0.008, pad.z]}
        onClick={(e) => {
          if (useWorldStore.getState().worldMode !== 'OUTSIDE_ROOM') return
          e.stopPropagation()
          enterRoom()
        }}
        onPointerOver={() => {
          if (useWorldStore.getState().worldMode === 'OUTSIDE_ROOM') document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => (document.body.style.cursor = 'auto')}
      >
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <planeGeometry args={[pad.size, pad.size]} />
          <meshStandardMaterial color={PAD} roughness={0.9} />
        </mesh>
        {/* Painted border — glows softly while the cart is parked on the pad */}
        {[
          [0, pad.size / 2 - line / 2, pad.size, line],
          [0, -pad.size / 2 + line / 2, pad.size, line],
          [pad.size / 2 - line / 2, 0, line, pad.size],
          [-pad.size / 2 + line / 2, 0, line, pad.size],
        ].map(([x, z, w, d], i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.002, z]}>
            <planeGeometry args={[w, d]} />
            <meshStandardMaterial color={PAD_LINE} emissive="#ffe7a8" emissiveIntensity={parked ? 0.7 : 0} roughness={0.9} />
          </mesh>
        ))}
      </group>
      {/* Sensor in the middle of the pad: the cart counts as parked while its body is over it */}
      <CuboidCollider
        sensor
        args={[0.55, 0.6, 0.55]}
        position={[pad.x, 0.6, pad.z]}
        onIntersectionEnter={() => setParkedOnPad(true)}
        onIntersectionExit={() => setParkedOnPad(false)}
      />
    </group>
  )
}
