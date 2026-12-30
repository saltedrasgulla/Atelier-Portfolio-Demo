/* Bed + almirah along the wall opposite the desk (x = 2.67), from Vibhu's sketches + room photo:
   looking from the desk, the bed runs along that wall from the window end, and the almirah
   stands in the corner with the Entrance Wall (z = 3.40), its back against the Entrance Wall
   and its doors facing the window / bed foot (turned 2026-12-23; was back to the bed wall).
   All footprints are world coords (m); furniture sits 5 mm off the walls (no z-fighting).
   Shared by Almirah.jsx, Bed.jsx and RoomLookControls (walk fence). */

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

// Almirah close-up (ALMIRAH_FOCUS — Almirah.jsx starts it, CameraRig.jsx flies it): straight on from
// the front, a little above the skeleton's head, looking down at it. Backs off on narrow screens so
// the almirah still fits `fitW` (m) of the screen width.
export const ALMIRAH_VIEW = {
  target: [(ALMIRAH.x0 + ALMIRAH.x1) / 2, 1.1, 3.05], // a bit below the skeleton, mid-depth of the almirah
  dir: [0, 0.22, -1], // from the target towards the camera (out of the doors, slightly up)
  dist: 1.85, // m (was 1.25 — Vibhu: zoom out, show more of the almirah)
  fitW: 1.0, // m
}

// Writes the close-up camera position + look-at for this camera's fov / aspect into outPos / outTarget
export function almirahViewPose(camera, outPos, outTarget) {
  const V = ALMIRAH_VIEW
  outTarget.set(...V.target)
  const tanHalf = Math.tan((camera.fov * Math.PI) / 360)
  const dist = Math.max(V.dist, V.fitW / (2 * tanHalf * camera.aspect))
  outPos.set(...V.dir).normalize().multiplyScalar(dist).add(outTarget)
  return outPos
}
