/* Time-trial circuit on the running track (Vibhu's brief + Bruno Simon screenshots, 2027-01-01).
   Every position comes from RUNNING_TRACK_CONFIG, so the race follows the track if it moves or grows.
   One lap = anticlockwise seen from above: east straight north (-Z) → north bend (CP 1) → west
   straight south (+Z): barrels, CP 2, tyre chicane → south bend (CP 3) → finish under the gantry.
   `r` = distance from the oval's spine, as in RunningTrack.jsx (x = ±r on the straights). */

import { RUNNING_TRACK_CONFIG as T } from '../components/landmarks/RunningTrack'

export const [CX, CZ] = T.center
export const HALF_S = T.straightLength / 2
export const R_IN = T.infieldHalfWidth // inner edge of lane 1
export const R_OUT = T.trackOuterRadius // outer edge of the last lane
export const R_MID = (R_IN + R_OUT) / 2
export const LANES_W = R_OUT - R_IN

// The track's edges: everything beside it (gantry, leaderboard, stage, chicane) is placed from these
export const RAIL_IN = R_IN - 0.85
export const RAIL_OUT = R_OUT + T.apronWidth + 0.25
// The pop-up guardrails' front faces, a little clear of the curbs (RaceGuardrails.jsx)
export const CURB_IN = R_IN - 0.62 // the curbs' far edges: on the grass inside lane 1,
export const CURB_OUT = R_OUT + T.apronWidth // on the pale apron outside
export const CURB_OFFSET = 0.24 // (+ the rail's 0.36 depth just fits in front of the gantry's towers)
export const FENCE_IN = CURB_IN - CURB_OFFSET
export const FENCE_OUT = CURB_OUT + CURB_OFFSET

// Start / finish on the east straight
export const START_X = CX + R_MID
export const START_Z = CZ - 2 // the checkered line
export const GRID = { x: START_X, z: START_Z + 2.7, yaw: Math.PI, w: 2.3, l: 3.5 } // the [ ] box, facing north
export const GANTRY_Z = START_Z - 1.7

// Barrels: a zigzag through the north-east bend, the first one after the start (Vibhu's circle on the
// map; they stood on the west straight, right before the chicane). Degrees round the bend from its start
export const BARRELS = [20, 28, 36, 44, 52, 60, 68].map((deg, i) => {
  const a = (deg * Math.PI) / 180
  const r = R_MID + (i % 2 ? 1.5 : -1.5)
  return { x: CX + r * Math.cos(a), z: CZ - HALF_S - r * Math.sin(a) }
})

// West straight, driven south: everything measured from its north end
export const WEST_X = CX - R_MID
const WEST_N = CZ - HALF_S

// Ordered gates; the curtain spans `w` across the lanes (yaw turns its width off the X axis)
export const CHECKPOINTS = [
  { x: CX, z: CZ - HALF_S - R_MID, yaw: Math.PI / 2 }, // CP 1, north bend
  { x: WEST_X, z: WEST_N + 21.5, yaw: 0 }, // CP 2, before the chicane
  { x: CX, z: CZ + HALF_S + R_MID, yaw: Math.PI / 2 }, // CP 3, south bend
  { x: START_X, z: START_Z - 0.95, yaw: 0 }, // FINISH
]
export const FINISH_INDEX = CHECKPOINTS.length - 1

// Chicane: tyres face north (the cart comes from there), concrete behind. `tip` = the wall's free end.
// 3.5 m is left between the tip and the opposite guardrail.
const GAP = 3.5
export const TYRE = { major: 0.44, minor: 0.26, flat: 0.8, pitch: 1.42, stacks: 5, high: 3 }
export const WALLS = [
  { z: WEST_N + 28.5, edge: CX - (R_OUT + 0.5), tip: CX - (RAIL_IN + GAP) }, // from the outer (west) edge
  { z: WEST_N + 36.3, edge: CX - (R_IN - 0.5), tip: CX - (RAIL_OUT - GAP) }, // from the inner (east) edge
]

// Leaderboard: on the edge of the football field just inside the inner guardrail, flat along the track by
// the start box, facing the lanes (Vibhu, like Bruno's; was on the road side)
export const MONOLITH = { x: CX + RAIL_IN - 1.4, z: START_Z + 7.9, yaw: Math.PI / 2, scale: 1.68 }

// The strip of lawn between the outer guardrail and the west road
const SIDE_X = CX + RAIL_OUT + 2.75
// Winners' stage (hidden until a top-three lap, RacePodium.jsx): each step holds the whole cart. Faces
// the road (+X) so it fits the strip. Steps in its own space: x along the stage, seen from the front.
export const PODIUM = {
  x: CX + RAIL_OUT + 2.05,
  z: START_Z + 10.8,
  yaw: Math.PI / 2,
  w: 2.3, // one step
  d: 3.4,
  steps: [
    { rank: 1, x: 0, h: 1.3 },
    { rank: 2, x: -2.3, h: 0.9 },
    { rank: 3, x: 2.3, h: 0.55 },
  ],
}
// Where the cart is dropped for a place: middle of its step, facing the front
export const podiumSpot = (rank) => {
  const s = PODIUM.steps.find((p) => p.rank === rank)
  return { x: PODIUM.x + s.x * Math.cos(PODIUM.yaw), z: PODIUM.z - s.x * Math.sin(PODIUM.yaw), yaw: PODIUM.yaw, y: s.h }
}
export const FEATHER_FLAGS = [
  { x: SIDE_X - 0.5, z: START_Z - 5.2, yaw: 0.72, text: 'TIET', color: '#C9474C' },
  { x: SIDE_X, z: START_Z + 11.6, yaw: 0.72, text: 'EE 305  ·  SALTED RASGULLA', color: '#4B5FA8', hidden: true },
]

// Is the cart on the lanes (between the two guardrails, standing or not)? R there = lap from the start
export const isOnTrack = (x, z) => {
  const r = Math.hypot(x - CX, z - Math.min(CZ + HALF_S, Math.max(CZ - HALF_S, z)))
  return r > RAIL_IN && r < RAIL_OUT
}

/* Yaw rate (rad/s) that turns a cart nosing into a guardrail to run along it. The driving model sets
   the heading itself, so without this a steep hit just pins the cart against the rail.
   dir = heading (unit, x / z); 0 when it isn't touching or isn't pointing into a rail. */
const ASSIST = { rate: 5, reach: 0.02, front: 1.28, side: 0.7 }
export function railAssist(px, pz, dx, dz) {
  const cz = Math.min(CZ + HALF_S, Math.max(CZ - HALF_S, pz))
  const r = Math.hypot(px - CX, pz - cz) || 1
  const nx = (px - CX) / r
  const nz = (pz - cz) / r
  const out = dx * nx + dz * nz // > 0: towards the outer rail
  const into = Math.abs(out)
  const gap = out > 0 ? FENCE_OUT - r : r - FENCE_IN
  if (into < 0.03 || gap > ASSIST.front * into + ASSIST.side * Math.sqrt(1 - Math.min(1, into * into)) + ASSIST.reach) return 0
  // Along the rail: the racing direction, unless the cart is clearly going the other way
  const back = dx * nz - dz * nx < -0.3 ? -1 : 1
  const tx = nz * back
  const tz = -nx * back
  return Math.sign(tx * dz - tz * dx) * ASSIST.rate * into
}
