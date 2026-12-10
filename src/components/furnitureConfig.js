/* Bed + almirah along the wall opposite the desk (x = 2.67), from Vibhu's sketches + room photo:
   looking from the desk, the bed runs along that wall from the window end, and the almirah
   stands in the corner with the Entrance Wall (z = 3.40), touching the bed's foot.
   All footprints are world coords (m); furniture sits 5 mm off the walls (no z-fighting).
   Shared by Almirah.jsx, Bed.jsx, RoomLookControls (walk fence) and RoomColliders. */

const WALL_X = 2.67 - 0.005 // wall opposite the desk
const WALL_Z = 3.4 - 0.005 // Entrance Wall room face

// Almirah: 90 wide × 60 deep × 211 tall (incl. 20 mm doors + plinth)
export const ALMIRAH = {
  w: 0.9,
  d: 0.6,
  h: 2.11,
  doorT: 0.02,
  plinthH: 0.08,
  x0: WALL_X - 0.6, // door fronts (faces -X, into the room)
  x1: WALL_X,
  z0: WALL_Z - 0.9,
  z1: WALL_Z,
}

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
  z1: ALMIRAH.z0 - 0.003, // foot against the almirah's side
  z0: ALMIRAH.z0 - 0.003 - 2.0,
}
