/* Bed + almirah along the wall opposite the desk (x = 2.67), from Vibhu's sketches + room photo:
   looking from the desk, the bed runs along that wall from the window end, and the almirah
   stands in the corner with the Entrance Wall (z = 3.40), its back against the Entrance Wall
   and its doors facing the window / bed foot (turned 2026-12-23; was back to the bed wall).
   All footprints are world coords (m); furniture sits 5 mm off the walls (no z-fighting).
   Shared by Almirah.jsx, Bed.jsx, RoomLookControls (walk fence) and RoomColliders. */

const WALL_X = 2.67 - 0.005 // wall opposite the desk
const WALL_Z = 3.4 - 0.005 // Entrance Wall room face

// Almirah: 90 wide × 60 deep × 211 tall (incl. 20 mm doors + plinth).
// Footprint: 90 along the bed wall (x), 60 out from the Entrance Wall (z); doors face -Z.
export const ALMIRAH = {
  w: 0.9,
  d: 0.6,
  h: 2.11,
  doorT: 0.02,
  plinthH: 0.08,
  x0: WALL_X - 0.9,
  x1: WALL_X,
  z0: WALL_Z - 0.6, // door fronts (face -Z, towards the bed's foot)
  z1: WALL_Z, // back against the Entrance Wall
}

const WINDOW_WALL_Z = 0.005 // Window Wall room face (z = 0) + 5 mm
// Bed pushed into the window-wall corner (2026-12-23) so the almirah doors have room to open fully
const BED_HEAD_Z = WINDOW_WALL_Z

// Bed: 200 × 90 base box on a plinth 3 cm smaller on every side, mattress on top
export const BED = {
  length: 2.0,
  width: 0.9,
  plinthH: 0.06,
  plinthInset: 0.03,
  baseTop: 0.4,
  mattressT: 0.13,
  x0: WALL_X - 0.9,
  x1: WALL_X,
  z0: BED_HEAD_Z, // head against the Window Wall
  z1: BED_HEAD_Z + 2.0, // foot ~79 cm short of the almirah's doors
}
