/* Places marked on the campus map (CampusMap.jsx) — one list, positions taken from
   campusLayout.js (never copied numbers). World metres, x / z (see campusLayout.js axes).
   - position: where the marker sits on the map
   - spawn: where fast travel puts the cart — clear ground beside the place, outside every
     building and trigger zone (parking-pad sensor, kiosk sensors)
   - yaw: cart heading on arrival (forward = (sin yaw, cos yaw)); defaults to facing `position`
   - cluster: places that sit too close to tap apart on a small map fold into that cluster's
     marker, which opens a list (CampusMap decides from the real on-screen spacing) */

import {
  COS,
  COS_KIOSKS,
  PARKING_PAD_POS,
  RED_STRIP,
  ROADS,
  SKYWALK,
  cosBayAngle,
  cosPolar,
} from './campusLayout'

// Hostel pod (the room) footprint centre — RoomExteriorShell / GardenWorld POD
const POD_CENTRE = { x: (-0.075 + 2.825) / 2, z: (-0.1 + 3.63) / 2 }
const midX = (r) => (r.x0 + r.x1) / 2
const midZ = (r) => (r.z0 + r.z1) / 2
const COS_MID = (COS.a0 + COS.a1) / 2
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
    id: 'skywalk',
    name: 'Thapar Skywalk',
    position: { x: SKYWALK.x0 + SKYWALK.rampL + SKYWALK.topL / 2, z: SKYWALK.zc }, // middle of the plateau
    // main N–S road on the Skywalk's line, facing the ramp foot
    spawn: { x: midX(ROADS.mainNS), z: SKYWALK.zc },
    face: { x: SKYWALK.x0, z: SKYWALK.zc },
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
