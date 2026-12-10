import { useWorldStore } from '../store/useWorldStore'

/* Phase 1 starter world around the room (MULTIVERSE_PLAN.md): a 60 × 60 m stylized green
   ground, paths out of both doors, and a placeholder parking pad for Phase 2's car.
   Always rendered (seen through open doors, or when orbiting out of the room).
   Clicking the pad while outside goes back inside. */

const GROUND = '#8fc46a'
const PATH = '#e4cf9f'
const PAD = '#4b505a'
const PAD_LINE = '#f4efe4'

// Doorway centre line (both doors share x = 0.497)
const DOOR_X = 0.497
const PARKING_PAD = { x: DOOR_X, z: 9.6, size: 2.6 }

export default function GardenWorld() {
  const enterRoom = useWorldStore((s) => s.enterRoom)

  const pad = PARKING_PAD
  const line = 0.08

  return (
    <group>
      {/* Ground (2 cm below the room floor: no z-fighting) */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[1.3, -0.02, 1.7]} receiveShadow>
        <planeGeometry args={[60, 60]} />
        <meshStandardMaterial color={GROUND} roughness={1} flatShading />
      </mesh>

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

      {/* Placeholder parking pad (Phase 2: the car spawns / parks here) */}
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
        {/* Painted border */}
        {[
          [0, pad.size / 2 - line / 2, pad.size, line],
          [0, -pad.size / 2 + line / 2, pad.size, line],
          [pad.size / 2 - line / 2, 0, line, pad.size],
          [-pad.size / 2 + line / 2, 0, line, pad.size],
        ].map(([x, z, w, d], i) => (
          <mesh key={i} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.002, z]}>
            <planeGeometry args={[w, d]} />
            <meshStandardMaterial color={PAD_LINE} roughness={0.9} />
          </mesh>
        ))}
      </group>
    </group>
  )
}
