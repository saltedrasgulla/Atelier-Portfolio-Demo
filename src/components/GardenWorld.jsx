import { createRef, useEffect, useMemo } from 'react'
import { RigidBody, CuboidCollider, CylinderCollider } from '@react-three/rapier'
import * as THREE from 'three'
import { useWorldStore, PARKING_PAD } from '../store/useWorldStore'
import { Y, GROUND, LAWNS, ROADS, DOOR_X } from '../data/campusLayout'
import CampusRoad from './CampusRoad'
import CampusFoliage from './CampusFoliage'
import Bollards from './Bollards'
import COSMarket from './landmarks/COSMarket'
import Skywalk from './landmarks/Skywalk'

/* The Thapar campus around the room (MULTIVERSE_PLAN.md; coordinates in
   src/data/campusLayout.js, from Vibhu's top-down map): a 120 × 120 m light-green ground,
   deep-green lawn blocks, the dark asphalt road grid + Red Road strip (CampusRoad), five
   knockable bollards, COS Market (NW) and the Skywalk (NE). The hostel room sits in its plot
   south of the main E–W road; a path runs from the EE 305 entrance to the golf-cart parking
   pad beside the main N–S road. Always rendered; lives inside the exterior <Physics> (App.jsx),
   which is paused while you're in the room.
   - Fixed colliders: ground, the hostel pod, invisible perimeter walls (landmarks carry theirs).
   - Parking-pad sensor: the cart resting on the pad sets isParkedOnPad → the pad's border
     lights up and the big ENTER ROOM prompt shows (WorldControls). Clicking the pad while
     outside also goes back in. */

const GRASS = '#a8e06c'
const LAWN = '#1ca84d'
const PATH = '#e4cf9f'
const PAD = '#4b505a'
const PAD_LINE = '#f4efe4'
const ASPHALT = '#1e2024'

const GW = GROUND.x1 - GROUND.x0
const GD = GROUND.z1 - GROUND.z0
const GC = { x: (GROUND.x0 + GROUND.x1) / 2, z: (GROUND.z0 + GROUND.z1) / 2 }
// Hostel pod outer footprint (RoomExteriorShell skins + plinths, Entrance-Wall architrave)
const POD = { x0: -0.075, x1: 2.825, z0: -0.1, z1: 3.63, h: 3.3 }
const WALL_INSET = 1 // perimeter walls this far inside the ground's edge
const WALL_H = 3

const CONE_H = 0.56
const CONE_R = 0.2
const CONE_SPOTS = [
  [16.2, -7.2],
  [17.6, -7.4],
  [19.0, -7.1],
  [20.6, -7.5],
  [22.8, -7.3],
  [16.6, -5.5],
  [18.4, -5.2],
].map(([x, z]) => [x, Y.road + CONE_H / 2 + 0.002, z])

function TrafficCones() {
  const bodies = useMemo(() => CONE_SPOTS.map(() => createRef()), [])
  const assets = useMemo(
    () => ({
      baseGeo: new THREE.BoxGeometry(0.42, 0.05, 0.42),
      coneGeo: new THREE.CylinderGeometry(0.055, CONE_R, CONE_H - 0.05, 10),
      stripeGeo: new THREE.CylinderGeometry(0.11, 0.145, 0.12, 10),
      baseMat: new THREE.MeshStandardMaterial({ color: '#2b2d32', roughness: 0.85, flatShading: true }),
      coneMat: new THREE.MeshStandardMaterial({ color: '#ef5d28', roughness: 0.65, flatShading: true }),
      stripeMat: new THREE.MeshStandardMaterial({ color: '#f4f1ea', roughness: 0.55, flatShading: true }),
    }),
    []
  )
  useEffect(
    () => () => {
      assets.baseGeo.dispose()
      assets.coneGeo.dispose()
      assets.stripeGeo.dispose()
      assets.baseMat.dispose()
      assets.coneMat.dispose()
      assets.stripeMat.dispose()
    },
    [assets]
  )

  const resetSeq = useWorldStore((s) => s.cartResetSeq)
  useEffect(() => {
    bodies.forEach((ref, i) => {
      const rb = ref.current
      if (!rb) return
      const [px, py, pz] = CONE_SPOTS[i]
      rb.setTranslation({ x: px, y: py, z: pz }, true)
      rb.setRotation({ x: 0, y: 0, z: 0, w: 1 }, true)
      rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
      rb.setAngvel({ x: 0, y: 0, z: 0 }, true)
    })
  }, [resetSeq, bodies])

  return CONE_SPOTS.map((p, i) => (
    <RigidBody key={i} ref={bodies[i]} type="dynamic" colliders={false} position={p} linearDamping={0.45} angularDamping={0.6}>
      <CylinderCollider args={[CONE_H / 2, CONE_R]} density={8} friction={0.6} restitution={0.25} />
      <mesh geometry={assets.baseGeo} material={assets.baseMat} position={[0, -CONE_H / 2 + 0.025, 0]} />
      <mesh geometry={assets.coneGeo} material={assets.coneMat} position={[0, 0.025, 0]} />
      <mesh geometry={assets.stripeGeo} material={assets.stripeMat} position={[0, 0.04, 0]} />
    </RigidBody>
  ))
}

const flat = [-Math.PI / 2, 0, 0]
function Rect({ x0, x1, z0, z1, y, color }) {
  return (
    <mesh rotation={flat} position={[(x0 + x1) / 2, y, (z0 + z1) / 2]}>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  )
}

function ExteriorColliders() {
  const hx = GW / 2
  const hz = GD / 2
  return (
    <RigidBody type="fixed" colliders={false}>
      {/* Ground: thick slab whose top is the road surface (the cart's wheels sit on the asphalt;
          grass / lawns a few mm lower don't show the difference) */}
      <CuboidCollider args={[hx, 0.5, hz]} position={[GC.x, Y.road - 0.5, GC.z]} />
      {/* Hostel pod */}
      <CuboidCollider
        args={[(POD.x1 - POD.x0) / 2, POD.h / 2, (POD.z1 - POD.z0) / 2]}
        position={[(POD.x0 + POD.x1) / 2, POD.h / 2, (POD.z0 + POD.z1) / 2]}
      />
      {/* Invisible perimeter walls so the cart can't drive off the world */}
      <CuboidCollider args={[hx, WALL_H / 2, 0.25]} position={[GC.x, WALL_H / 2, GROUND.z1 - WALL_INSET]} />
      <CuboidCollider args={[hx, WALL_H / 2, 0.25]} position={[GC.x, WALL_H / 2, GROUND.z0 + WALL_INSET]} />
      <CuboidCollider args={[0.25, WALL_H / 2, hz]} position={[GROUND.x1 - WALL_INSET, WALL_H / 2, GC.z]} />
      <CuboidCollider args={[0.25, WALL_H / 2, hz]} position={[GROUND.x0 + WALL_INSET, WALL_H / 2, GC.z]} />
    </RigidBody>
  )
}

export default function GardenWorld() {
  const enterRoom = useWorldStore((s) => s.enterRoom)
  const parked = useWorldStore((s) => s.isParkedOnPad)
  const setParkedOnPad = useWorldStore((s) => s.setParkedOnPad)

  const pad = PARKING_PAD
  const line = 0.08
  const half = pad.size / 2
  const pathW = 0.9
  const turnZ = pad.z // the entrance path turns east toward the pad here
  const isCart = (e) => e.other.rigidBodyObject?.name === 'golfCart' // (not a knocked bollard)

  return (
    <group>
      {/* Ground (2 cm below the room floor: no z-fighting) */}
      <mesh rotation={flat} position={[GC.x, Y.ground, GC.z]} receiveShadow>
        <planeGeometry args={[GW, GD]} />
        <meshStandardMaterial color={GRASS} roughness={1} />
      </mesh>
      <ExteriorColliders />

      {/* Deep-green lawn blocks */}
      {LAWNS.map((l, i) => (
        <Rect key={i} {...l} y={Y.lawn} color={LAWN} />
      ))}

      {/* Paths: EE 305 entrance (+Z) south, then east to the parking pad; balcony (-Z) north */}
      <Rect x0={DOOR_X - pathW / 2} x1={DOOR_X + pathW / 2} z0={3.62} z1={turnZ + pathW / 2} y={Y.paving} color={PATH} />
      <Rect x0={DOOR_X + pathW / 2} x1={pad.x - half} z0={turnZ - pathW / 2} z1={turnZ + pathW / 2} y={Y.paving} color={PATH} />
      <Rect x0={DOOR_X - pathW / 2} x1={DOOR_X + pathW / 2} z0={-6.1} z1={-0.1} y={Y.paving} color={PATH} />
      {/* Driveway apron: pad → main N–S road */}
      <Rect x0={pad.x + half} x1={ROADS.mainNS.x0} z0={pad.z - half} z1={pad.z + half} y={Y.road} color={ASPHALT} />

      {/* Roads + Red Road strip, foliage, bollards, traffic cones, landmarks */}
      <CampusRoad />
      <CampusFoliage />
      <Bollards />
      <TrafficCones />
      <COSMarket />
      <Skywalk />

      {/* Golf-cart parking pad */}
      <group
        position={[pad.x, Y.road, pad.z]}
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
        <mesh rotation={flat}>
          <planeGeometry args={[pad.size, pad.size]} />
          <meshStandardMaterial color={PAD} roughness={0.9} />
        </mesh>
        {/* Painted border — glows softly while the cart is parked on the pad */}
        {[
          [0, half - line / 2, pad.size, line],
          [0, -half + line / 2, pad.size, line],
          [half - line / 2, 0, line, pad.size],
          [-half + line / 2, 0, line, pad.size],
        ].map(([x, z, w, d], i) => (
          <mesh key={i} rotation={flat} position={[x, 0.003, z]}>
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
        onIntersectionEnter={(e) => isCart(e) && setParkedOnPad(true)}
        onIntersectionExit={(e) => isCart(e) && setParkedOnPad(false)}
      />
    </group>
  )
}
