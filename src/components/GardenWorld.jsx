import { useEffect, useMemo } from 'react'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { useWorldStore, PARKING_PAD } from '../store/useWorldStore'
import { Y, GROUND, LAWNS, DOOR_X } from '../data/campusLayout'
import CampusRoad from './CampusRoad'
import CampusFoliage from './CampusFoliage'
import Bollards from './Bollards'
import CampusTitleLetters from './CampusTitleLetters'
import CampusShadows from './CampusShadows'
import CampusAtmosphere from './CampusAtmosphere'
import CampusWind from './CampusWind'
import { ENABLE_CAMPUS_WIND } from '../data/windConfig'
import { ENABLE_CAMPUS_ATMOSPHERE } from '../data/dayCycleConfig'
import { LAMP_DEFINES } from '../utils/campusSkyShader'
import COSMarket from './landmarks/COSMarket'
import OpenAirTheatre from './landmarks/OpenAirTheatre'
import Skywalk from './landmarks/Skywalk'
import NavaNalandaLibrary from './landmarks/NavaNalandaLibrary'
import { BUILDING_SCALE, scaleAboutPivot } from './buildingScale'
import BasketballCourt from './landmarks/BasketballCourt'
import BadmintonHall from './landmarks/BadmintonHall'
import RunningTrack from './landmarks/RunningTrack'
import NirvanaPark from './landmarks/NirvanaPark'
import { PARK_RECT, aroundHole, rectWithHole } from './landmarks/nirvanaKit'
import RaceCircuit from './race/RaceCircuit'

/* The Thapar campus around the room (MULTIVERSE_PLAN.md; coordinates in
   src/data/campusLayout.js, from Vibhu's top-down map): a 280 × 209 m light-green ground,
   pastel green lawn blocks, the tarmac road grid with curbs + markings and the Red Road strip
   (CampusRoad, which also draws the pad's driveway apron), three
   knockable bollards, the giant SALTED RASGULLA letters (CampusTitleLetters) with the campus
   sun's shadows around them (CampusShadows), COS Market (NW) and the Skywalk plaza with the Nava
   Nalanda library (NE), the running track + football field (SW), Nirvana Park's lake + hill (SE). The hostel room sits in its plot
   south of the main E–W road; a path runs from the EE 305 entrance to the golf-cart parking
   pad beside the main N–S road. Always rendered; lives inside the exterior <Physics> (App.jsx),
   which is paused while you're in the room.
   - Fixed colliders: ground, the hostel pod, invisible perimeter walls (landmarks carry theirs).
   - Parking-pad sensor: the cart resting on the pad sets isParkedOnPad → the pad's border
     lights up and the big ENTER ROOM prompt shows (WorldControls). Clicking the pad while
     outside also goes back in. */

const GRASS = '#a8e06c'
const LAWN = '#acf59a' // pastel green (looks darker in the campus light)
const PATH = '#e4cf9f'
const PAD = '#4b505a'
const PAD_LINE = '#f4efe4'

const GW = GROUND.x1 - GROUND.x0
const GD = GROUND.z1 - GROUND.z0
const GC = { x: (GROUND.x0 + GROUND.x1) / 2, z: (GROUND.z0 + GROUND.z1) / 2 }
// Hostel pod outer footprint (RoomExteriorShell skins + plinths, Entrance-Wall architrave), at the
// building's outside scale (buildingScale.js: 1.3× about the footprint's centre since 2026-12-31)
const POD_1X = { x0: -0.075, x1: 2.825, z0: -0.1, z1: 3.63, h: 3.3 }
const POD = {
  x0: scaleAboutPivot(POD_1X.x0, 'x'),
  x1: scaleAboutPivot(POD_1X.x1, 'x'),
  z0: scaleAboutPivot(POD_1X.z0, 'z'),
  z1: scaleAboutPivot(POD_1X.z1, 'z'),
  h: POD_1X.h * BUILDING_SCALE,
}
// Both doorways' centre line and the paths' ends against the (scaled) building
const PATH_X = scaleAboutPivot(DOOR_X, 'x')
const ENTRANCE_PATH_Z = scaleAboutPivot(3.62, 'z')
const BALCONY_PATH_Z = scaleAboutPivot(-0.1, 'z')
// The campus shadow catcher leaves the hostel's footprint (+2 cm) alone
const SHADOW_HOLE = { x0: POD.x0 - 0.02, x1: POD.x1 + 0.02, z0: POD.z0 - 0.02, z1: POD.z1 + 0.02 }
const WALL_INSET = 1 // perimeter walls this far inside the ground's edge
const WALL_H = 3

const flat = [-Math.PI / 2, 0, 0]
function Rect({ x0, x1, z0, z1, y, color }) {
  return (
    <mesh rotation={flat} position={[(x0 + x1) / 2, y, (z0 + z1) / 2]}>
      <planeGeometry args={[x1 - x0, z1 - z0]} />
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  )
}

// Ground or lawn cut open where Nirvana Park's terrain goes
function CutRect({ rect, y, color, ...props }) {
  const geometry = useMemo(() => rectWithHole(rect, PARK_RECT, y), [rect, y])
  useEffect(() => () => geometry.dispose(), [geometry])
  return (
    <mesh geometry={geometry} {...props}>
      <meshStandardMaterial color={color} roughness={1} />
    </mesh>
  )
}
const PARK_LAWN = LAWNS[1]
const SLABS = aroundHole(GROUND, PARK_RECT)

function ExteriorColliders() {
  const hx = GW / 2
  const hz = GD / 2
  return (
    <RigidBody type="fixed" colliders={false}>
      {/* Ground: thick slab whose top is the road surface (the cart's wheels sit on the asphalt;
          grass / lawns a few mm lower don't show the difference), in four pieces round Nirvana Park,
          which has its own terrain */}
      {SLABS.map(({ x0, x1, z0, z1 }, i) => (
        <CuboidCollider key={i} args={[(x1 - x0) / 2, 0.5, (z1 - z0) / 2]} position={[(x0 + x1) / 2, Y.road - 0.5, (z0 + z1) / 2]} />
      ))}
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
  const pathW = 0.9 * BUILDING_SCALE // as wide as the (scaled) doorways need
  const turnZ = pad.z // the entrance path turns east toward the pad here
  const isCart = (e) => e.other.rigidBodyObject?.name === 'golfCart' // (not a knocked bollard)

  return (
    <group>
      {/* Ground (2 cm below the room floor: no z-fighting) */}
      <CutRect rect={GROUND} y={Y.ground} color={GRASS} receiveShadow />
      <ExteriorColliders />

      {/* Pastel green lawn blocks */}
      {LAWNS.map((l, i) =>
        l === PARK_LAWN ? <CutRect key={i} rect={l} y={Y.lawn} color={LAWN} /> : <Rect key={i} {...l} y={Y.lawn} color={LAWN} />
      )}

      {/* Paths: EE 305 entrance (+Z) south, then east to the parking pad; balcony (-Z) north */}
      <Rect x0={PATH_X - pathW / 2} x1={PATH_X + pathW / 2} z0={ENTRANCE_PATH_Z} z1={turnZ + pathW / 2} y={Y.paving} color={PATH} />
      <Rect x0={PATH_X + pathW / 2} x1={pad.x - half} z0={turnZ - pathW / 2} z1={turnZ + pathW / 2} y={Y.paving} color={PATH} />
      <Rect x0={PATH_X - pathW / 2} x1={PATH_X + pathW / 2} z0={-6.1} z1={BALCONY_PATH_Z} y={Y.paving} color={PATH} />
      {/* (the driveway apron pad → main N–S road is tarmac, drawn by CampusRoad since 2026-12-28) */}

      {/* Roads + Red Road strip, foliage, bollards, title letters, landmarks (traffic cones
          removed 2026-12-28) */}
      <CampusRoad />
      <CampusFoliage />
      <Bollards />
      <CampusTitleLetters />
      {/* Sky, day cycle, fog, sun + shadows (kill-switch off: the old shadow-only sun + catcher round the plot) */}
      {ENABLE_CAMPUS_ATMOSPHERE ? <CampusAtmosphere /> : <CampusShadows hole={SHADOW_HOLE} />}
      {/* Wind: breeze lines + leaves */}
      {ENABLE_CAMPUS_WIND && <CampusWind />}
      <COSMarket />
      <OpenAirTheatre />
      <Skywalk />
      <NavaNalandaLibrary />
      <BasketballCourt />
      <BadmintonHall />
      <RunningTrack />
      <RaceCircuit />
      <NirvanaPark />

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
            <meshStandardMaterial defines={LAMP_DEFINES} color={PAD_LINE} emissive="#ffe7a8" emissiveIntensity={parked ? 0.7 : 0} roughness={0.9} />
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
