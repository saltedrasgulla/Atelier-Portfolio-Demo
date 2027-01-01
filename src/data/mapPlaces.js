/* Places marked on the campus map (CampusMap.jsx) — one list, positions taken from
   campusLayout.js (never copied numbers). World metres, x / z (see campusLayout.js axes).
   - position: where the marker sits on the map
   - spawn: where fast travel puts the cart — clear ground beside the place, outside every
     building and trigger zone (parking-pad sensor, kiosk sensors)
   - yaw: cart heading on arrival (forward = (sin yaw, cos yaw)); defaults to facing `position`
   - cluster: places that sit too close to tap apart on a small map fold into that cluster's
     marker, which opens a list (CampusMap decides from the real on-screen spacing) */

import {
  BADMINTON,
  BASKETBALL,
  COS,
  COS_KIOSKS,
  PARKING_PAD_POS,
  LIBRARY,
  OAT,
  RED_STRIP,
  ROADS,
  SKYWALK,
  cosBayAngle,
  cosPolar,
} from './campusLayout'
import { RUNNING_TRACK_CONFIG as TRACK } from '../components/landmarks/RunningTrack'
import { HILL_CENTRE, PATH_MOUTH } from '../components/landmarks/nirvanaKit'
import { GRID } from './raceLayout'

// Hostel pod (the room) footprint centre — RoomExteriorShell / GardenWorld POD
const POD_CENTRE = { x: (-0.075 + 2.825) / 2, z: (-0.1 + 3.63) / 2 }
const midX = (r) => (r.x0 + r.x1) / 2
const midZ = (r) => (r.z0 + r.z1) / 2
const COS_MID = (COS.a0 + COS.a1) / 2
// Library footprint centre (mean of its corners)
const LIBRARY_CENTRE = {
  x: LIBRARY.footprint.reduce((s, [x]) => s + x, 0) / LIBRARY.footprint.length,
  z: LIBRARY.footprint.reduce((s, [, z]) => s + z, 0) / LIBRARY.footprint.length,
}
// Kiosk arrivals: on the plaza edge, clear of the pad sensor (half-depth) + the cart's half-length
const KIOSK_SPAWN_R = COS_KIOSKS.r + COS_KIOSKS.pad.depth / 2 + 2.25

const KIOSK_NAMES = { CONTACT: 'Contact', SPOTIFY: 'Spotify', DIARY: 'Diary', 'SHOW LOVE': 'Show Love' }

const RAW = [
  {
    id: 'hostel',
    name: 'Hostel · EE 305',
    position: POD_CENTRE,
    // main N–S road beside the driveway, facing the parking pad (the pad itself is the ENTER ROOM trigger)
    spawn: { x: midX(ROADS.mainNS), z: PARKING_PAD_POS.z },
    face: { x: PARKING_PAD_POS.x, z: PARKING_PAD_POS.z },
  },
  {
    id: 'cos',
    name: 'COS Market',
    position: cosPolar(COS.r - 3, COS_MID),
    // top of the COS spur, just outside the plaza
    spawn: { x: midX(ROADS.cosSpur), z: ROADS.cosSpur.z1 - 2.5 },
    cluster: 'cos',
  },
  ...COS_KIOSKS.list.map(({ bay, id }) => ({
    id: `kiosk-${id.toLowerCase().replace(/\s+/g, '-')}`,
    name: KIOSK_NAMES[id] ?? id,
    position: cosPolar(COS_KIOSKS.r, cosBayAngle(bay)),
    spawn: cosPolar(KIOSK_SPAWN_R, cosBayAngle(bay)),
    cluster: 'cos',
  })),
  {
    id: 'oat',
    name: 'Open Air Theatre',
    position: COS.centre, // middle of the orchestra floor
    // in the orchestra between the seats and the stage, facing the stage
    spawn: { x: COS.centre.x, z: COS.centre.z + OAT.rIn / 2 },
    face: { x: COS.centre.x, z: COS.centre.z - OAT.stage.front },
    // no cluster: ~29 m from the COS markers, ≥ 50 px apart even on a phone
  },
  {
    id: 'skywalk',
    name: 'Thapar Skywalk',
    position: { x: midX(SKYWALK.plaza), z: midZ(SKYWALK.plaza) }, // middle of the plaza (north of the library)
    // on the pale landing at the foot of the west ramp, facing up it
    spawn: { x: SKYWALK.westArm.x0 - SKYWALK.landingL / 2, z: (SKYWALK.westArm.northTipZ + SKYWALK.westArm.z1) / 2 },
    face: { x: SKYWALK.westArm.x0, z: (SKYWALK.westArm.northTipZ + SKYWALK.westArm.z1) / 2 },
    cluster: 'skywalk',
  },
  {
    id: 'library',
    name: 'Nava Nalanda Library',
    position: LIBRARY_CENTRE,
    // on the walkway south of the library, facing it
    spawn: { x: LIBRARY_CENTRE.x, z: midZ(RED_STRIP.walkway) },
    face: LIBRARY_CENTRE,
    cluster: 'skywalk',
  },
  {
    id: 'running-track',
    name: 'Running Track',
    position: { x: TRACK.center[0], z: TRACK.center[1] },
    // right in the race's start box, facing the gantry: the START RACE prompt shows straight away
    spawn: { x: GRID.x, z: GRID.z },
    yaw: GRID.yaw,
  },
  {
    id: 'nirvana',
    name: 'Nirvana Park',
    position: HILL_CENTRE,
    // on the pathway in front of the hill, facing the cut through it
    spawn: PATH_MOUTH,
    face: HILL_CENTRE,
  },
  {
    id: 'basketball',
    name: 'Basketball Court',
    position: { x: midX(BASKETBALL), z: midZ(BASKETBALL) },
    // main N–S road beside the court's gate, facing it
    spawn: { x: midX(ROADS.mainNS), z: BASKETBALL.gateZ },
    face: { x: BASKETBALL.x0, z: BASKETBALL.gateZ },
  },
  {
    id: 'badminton',
    name: 'Badminton Hall',
    position: { x: midX(BADMINTON), z: midZ(BADMINTON) },
    // on the path in front of the door, facing the hall
    spawn: { x: BADMINTON.door.x, z: BADMINTON.z1 + 7 },
    face: { x: BADMINTON.door.x, z: midZ(BADMINTON) },
  },
  {
    id: 'red-road',
    name: 'Red Road',
    position: { x: (RED_STRIP.x0 + RED_STRIP.redRoad.x1) / 2, z: midZ(RED_STRIP.redRoad) },
    // start of the Red Road just past the bollards, facing east along it
    spawn: { x: RED_STRIP.x0 + 3, z: midZ(RED_STRIP.redRoad) },
    face: { x: RED_STRIP.redRoad.x1, z: midZ(RED_STRIP.redRoad) },
  },
]

const yawToward = (from, to) => Math.atan2(to.x - from.x, to.z - from.z)

export const MAP_PLACES = RAW.map((p) => ({
  ...p,
  yaw: p.yaw ?? yawToward(p.spawn, p.face ?? p.position),
}))
