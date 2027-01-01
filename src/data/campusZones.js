/* Campus areas Leo / Mr. Koal comment on (CampusDialogues.jsx). `id` = the key of the lines in
   dialogues.js. Checked top to bottom, the first match wins. Positions follow the campus layout; every
   map marker's landing spot (mapPlaces.js) except the hostel's must fall in its own zone. */

import { BADMINTON, BASKETBALL, COS, LIBRARY, OAT, RED_STRIP, ROADS, SKYWALK } from './campusLayout'
import { inPark } from '../components/landmarks/nirvanaKit'
import { CX, CZ, HALF_S, RAIL_OUT } from './raceLayout'

const NEAR_TRACK = 8 // m outside the outer guardrail

// Inside a footprint grown by `by` m (one number, or its own per side)
const inRect = ({ x0, x1, z0, z1 }, by = 0) => {
  const g = typeof by === 'number' ? { w: by, e: by, n: by, s: by } : { w: 0, e: 0, n: 0, s: 0, ...by }
  return (x, z) => x > x0 - g.w && x < x1 + g.e && z > z0 - g.n && z < z1 + g.s
}
// Ring sector round the COS / theatre centre, angles from +X toward +Z
const inArc = (r0, r1, a0, a1) => (x, z) => {
  const r = Math.hypot(x - COS.centre.x, z - COS.centre.z)
  const a = Math.atan2(z - COS.centre.z, x - COS.centre.x)
  return r > r0 && r < r1 && a > a0 && a < a1
}
const xs = LIBRARY.footprint.map(([x]) => x)
const zs = LIBRARY.footprint.map(([, z]) => z)
const libraryBox = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) }
const nearTheatreStage = (x, z) => Math.hypot(x - COS.centre.x, z - COS.centre.z) < OAT.rIn + 2
const onSpur = inRect(ROADS.cosSpur)
const arcade = inArc(COS.r - 2, COS.plazaR + 2, COS.a0, COS.a1)
const seats = inArc(0, OAT.rTop, OAT.a0, OAT.a1)
const { westArm, plaza, eastArm } = SKYWALK
const westTip = { x0: westArm.x0 - SKYWALK.landingL - 3, x1: westArm.x0, z0: westArm.northTipZ, z1: westArm.z1 } // the landing at the west ramp's foot + 3 m
const skywalk = [inRect(westTip), inRect(westArm), inRect(plaza, 2), inRect(eastArm, { e: 5 })]

const ZONES = [
  { id: 'track', has: (x, z) => Math.hypot(x - CX, z - Math.min(CZ + HALF_S, Math.max(CZ - HALF_S, z))) < RAIL_OUT + NEAR_TRACK },
  { id: 'nirvana', has: inPark },
  { id: 'redRoad', has: inRect({ x0: RED_STRIP.x0, ...RED_STRIP.redRoad }, 1) },
  { id: 'library', has: inRect(libraryBox, { w: 3, e: 6, s: 10 }) },
  { id: 'skywalk', has: (x, z) => skywalk.some((has) => has(x, z)) },
  { id: 'cos', has: (x, z) => onSpur(x, z) || arcade(x, z) },
  { id: 'theatre', has: (x, z) => nearTheatreStage(x, z) || seats(x, z) },
  { id: 'badminton', has: inRect(BADMINTON, { w: 1, e: 4, n: 4, s: 8 }) },
  { id: 'basketball', has: inRect(BASKETBALL, { w: 6, e: 1, n: 3, s: 3 }) }, // w: reaches the main road outside its gate
]
export const campusZoneAt = (x, z) => ZONES.find((zone) => zone.has(x, z))?.id ?? null
