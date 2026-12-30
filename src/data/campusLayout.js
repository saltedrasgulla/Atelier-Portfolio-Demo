/* Thapar campus layout (MULTIVERSE_PLAN.md) — every exterior piece reads its coordinates from
   here, so new props (shop sensor pads, trees, lamps…) can plug into exact spots.
   World metres, from Vibhu's top-down map "multiverse (tiet)": -Z = North (top of the map),
   +Z = South, -X = West, +X = East. The hostel room never moves: x 0 → 2.67, z 0 → 3.40
   (EE 305 entrance faces +Z / South, the balcony faces -Z / North). */

// Height layers above the ground plane (top y = -0.02), 6 mm apart → no z-fighting even from
// far away (near plane 0.1). The room floor is y = 0; nothing raised overlaps the room.
export const Y = {
  ground: -0.02,
  lawn: -0.014,
  paving: -0.008, // plaza tiles, hostel paths
  curb: -0.002, // (unused since 2026-12-28: curbs are 3D now, see CampusRoad.jsx)
  road: 0.004, // asphalt, Red Road strip, parking pad
  line: 0.01, // painted lines
}

// 200 × 120 m ground; invisible perimeter walls 1 m inside its edge. East edge moved from x 65 to
// 90 (2026-12-28) for the Skywalk's east ramp, then to 145 (2026-12-29) for the Skywalk's
// north-east arm + east ramp + room to turn; every road / lawn / strip that ends at the edge
// follows GROUND.x1. North edge moved from z -75 to -98 (2026-12-29) for the basketball court and
// badminton hall Vibhu drew past it
export const GROUND = { x0: -55, x1: 145, z0: -98, z1: 45 }

// Thapar Skywalk + plaza (landmarks/Skywalk.jsx). Rebuilt 2026-12-29 from Vibhu's drawing on the
// campus map + photos of the CSED / Nava Nalanda plaza: a ramp up from the west, a flat arm into
// a big raised plaza (the "top planar structure"), a north-east arm running east and the same
// ramp back down at its end. Red-sandstone paving; solid clad walls from the ground, rising 1 m
// above the paving as parapets. (Was one straight ramp-plateau-ramp, x 22 → 74, 2026-12-28.)
//   h = plaza height · rampL = each ramp's length along X · landingL = pale stone landing past
//   each ramp foot · westArm / plaza / eastArm = outer footprints (walls included; for the arms,
//   bounding boxes). The west ramp climbs from westArm.x0 for rampL; the east ramp runs down from
//   eastArm.x1 for rampL. Both arms taper on their north side, like the real one (Vibhu marked
//   the angles on the map, 2026-12-29): the west arm's north edge runs from northFootZ at the ramp
//   foot out to z0 at the plaza; the plaza's north edge is straight to eastArm.taperX, then
//   slants south-east down to northFootZ at the east ramp's foot. South edges are straight.
export const SKYWALK = {
  h: 3,
  rampL: 14,
  landingL: 2.5,
  westArm: { x0: 18, x1: 47, z0: -31.45, northFootZ: -28.7, z1: -18.95 },
  plaza: { x0: 47, x1: 88, z0: -54, z1: -18.95 },
  eastArm: { x0: 88, x1: 119, z0: -54, taperX: 79, northFootZ: -50.2, z1: -43.2 },
}
// Nava Nalanda Central Library (landmarks/NavaNalandaLibrary.jsx), rough massing 2026-12-29 until
// Vibhu's photos: pentagon footprint [x, z] (counter-clockwise) in the plaza's south-east corner,
// from his drawing; its south and east walls are flush with the plaza's outer faces.
export const LIBRARY = {
  footprint: [
    [62, -18.95],
    [62, -24.7],
    [82, -31.2],
    [88, -28.7],
    [88, -18.95],
  ],
  roofY: 12,
}

// Dark asphalt roads (rectangles; intersections simply overlap)
export const ROADS = {
  mainNS: { x0: 6.5, x1: 13.5, z0: GROUND.z0, z1: GROUND.z1 }, // main vertical, east of the hostel
  mainEW: { x0: GROUND.x0, x1: 17.0, z0: -15.25, z1: -8.75 }, // main horizontal, north of the hostel (east stub ends at the bollards)
  westNS: { x0: -12.5, x1: -7.5, z0: -8.75, z1: GROUND.z1 }, // secondary vertical, west of the hostel plot
  cosSpur: { x0: -8.0, x1: -3.5, z0: -21.6, z1: -15.25 }, // dead-end stub north into the COS plaza
  upperEast: { x0: 13.5, x1: SKYWALK.plaza.x0, z0: -39, z1: -33 }, // east off the main road; dead-ends at the Skywalk plaza's west face (2026-12-29)
}
export const CURB_W = 0.25

// Sports courts at the north end of the main road, where Vibhu drew boxes on the campus map
// (2026-12-29; landmarks/BasketballCourt.jsx, landmarks/BadmintonHall.jsx). Footprints are the outer
// edges (fence / walls). Basketball: a full court layout at ~0.8 scale (12 × 22 m vs FIBA 15 × 28)
// — his box leaves 15 m between the road and the hall; long axis N–S, gate on the road side.
// Badminton: an 18 × 10 m hall (his box is almost exactly that) around one real-size court
// (13.4 × 6.1 m), long axis E–W, door facing south (its path down to the Upper East Road went 2026-12-31).
export const BASKETBALL = { x0: 15.5, x1: 30.5, z0: -92.3, z1: -66.9, court: { w: 12, l: 22 }, gateZ: -79.6, gateW: 4 }
export const BADMINTON = {
  x0: 32.5,
  x1: 50.5,
  z0: -79,
  z1: -69,
  wallH: 6,
  ridgeH: 8.5,
  door: { x: 37.6, w: 3.4, h: 3.2 }, // west half: the net runs N–S through the middle
}
// Calm sage grass round the basketball court (2026-12-31): from the main road's curb to just short
// of the badminton hall, 3 m past the fence north + south; the N / E / S edges fade into the lawn
// over `feather` m. Colour: TIET_COURT_PALETTE.fenceGrass in BasketballCourt.jsx.
export const BASKETBALL_GRASS = {
  x0: ROADS.mainNS.x1 + CURB_W,
  x1: BADMINTON.x0 - 0.2,
  z0: BASKETBALL.z0 - 3,
  z1: BASKETBALL.z1 + 3,
  feather: 2,
}

// East arm past the bollards: Red Road (south) · soil planter bed (the "verge") · cream walkway
// (north), all three to the east edge (bed + walkway extended from x 41, Vibhu 2026-12-28).
// The bed is 1.7 m, about half the Red Road's 3.45 m (was 0.6 m): the Red Road moved 1.1 m south
// to make room, the walkway stayed put (Vibhu 2026-12-28). Then the walkway doubled to 4.9 m by
// moving only its north edge into the grass below the Skywalk (z -15.25 → -17.7; ~1.2 m of grass
// left before the Skywalk's south wall)
export const RED_STRIP = {
  x0: 18.2,
  redRoad: { x1: GROUND.x1, z0: -11.1, z1: -7.65 },
  verge: { x1: GROUND.x1, z0: -12.8, z1: -11.1 },
  walkway: { x1: GROUND.x1, z0: -17.7, z1: -12.8 },
}
// 5 knockable bollards between the asphalt and the Red Road
export const BOLLARDS = { x: 17.6, z0: -15.25, z1: -8.75, count: 5, r: 0.13, h: 0.85 }

// Deep-green lawn blocks
export const LAWNS = [
  { x0: GROUND.x0, x1: -14.5, z0: -6.75, z1: GROUND.z1 }, // bottom-left, west of the secondary road
  { x0: 15.5, x1: GROUND.x1, z0: -6.75, z1: GROUND.z1 }, // bottom-right, south of the Red Road
  { x0: 15.5, x1: GROUND.x1, z0: GROUND.z0, z1: -41 }, // top-right, north of the Upper East Road
]

// Hostel plot: room + paths + golf-cart pad (east of the room, beside the main road)
export const PARKING_PAD_POS = { x: 4.6, z: 6.2, size: 2.6 }
export const DOOR_X = 0.497 // both doorways' centre line

// Giant "SALTED RASGULLA" physics letters (CampusTitleLetters.jsx, moved out of the room
// 2026-12-29): one line on the open hostel-plot grass west of the hostel, parallel to the main
// N–S road and the plot's long axis, facing east (yaw π/2) so the text reads toward −Z (north) =
// up-right on screen from the starting follow camera. Clear of the hostel (2.9 m), the paths
// (3 m) and the west road's curb (4.2 m). CampusShadows centres the campus sun on it.
export const TITLE_LETTERS = {
  text: 'SALTED RASGULLA',
  height: 1.0, // cap height incl. bevel (m)
  depth: 0.24, // extrusion; + 2 × 2 cm bevel = 0.28 m thick
  gap: 0.1, // between neighbouring letters' boxes
  wordGap: 0.5, // between SALTED and RASGULLA
  kern: { LT: -0.18 }, // pairs whose boxes leave a visible hole (L's empty top-right + T's bottom-left)
  yaw: Math.PI / 2,
  centre: { x: -3.0, z: 7.0 },
}

// COS Market (landmarks/COSMarket.jsx): a red-brick arcade on a ring around a centre to the
// North-West, its curved face looking South / South-East over a tiled plaza
export const COS = {
  centre: { x: -16, z: -58 },
  r: 32, // shop-front line — a long, gentle curve that bends north at its east end
  a0: (58 * Math.PI) / 180, // east end (angle from +X toward +Z)
  a1: (125 * Math.PI) / 180, // west end
  plazaR: 38.5, // tiled plaza reaches this radius
}


// COS Market shop bays + the four drive-up kiosk pads in front of them (COSMarket.jsx draws the
// pads + their sensors; the campus map marks them). Bay i's centre angle: cosBayAngle(i).
export const COS_BAYS = 8
export const cosBayAngle = (i) => COS.a0 + ((COS.a1 - COS.a0) / COS_BAYS) * (i + 0.5)
export const cosPolar = (r, a) => ({ x: COS.centre.x + r * Math.cos(a), z: COS.centre.z + r * Math.sin(a) })
export const COS_KIOSKS = {
  r: COS.r + 3.8, // pad centres
  pad: { depth: 1.9, width: 2.5, line: 0.08 }, // depth = radial
  list: [
    { bay: 5, id: 'CONTACT' },
    { bay: 4, id: 'SPOTIFY' },
    { bay: 3, id: 'DIARY' },
    { bay: 2, id: 'SHOW LOVE' },
  ],
}

// Open Air Theatre (landmarks/OpenAirTheatre.jsx). First pass 2026-12-29 from Vibhu's render, rebuilt
// the same day from his two screenshots of the real one: right behind COS Market and on its centre,
// so the seat fan nests into the arcade's back. From the floor (radius rIn) up: `rows` thin seat
// rows, a grey cross landing level with the top row, then `upperRows` broad rows that fill out to
// COS's back wall (rTop) and end level with COS's roof (topY = deck top). The stage sits north of
// the centre between two white side walls floorHalfW either side of the axis. Angles as COS (from
// +X toward +Z), symmetric about due south; the east end stays ~2 m clear of the main road's curb.
//   aisles = radial aisles splitting the rows into equal blocks · stage: w wide, back edge `back` m
//   north of the centre, straight sides to `front` m north, then a curved front bulging `bulge` m
export const OAT = {
  a0: (40 * Math.PI) / 180,
  a1: (140 * Math.PI) / 180,
  rIn: 8.6,
  rTop: COS.r - 6,
  topY: 4.5,
  rows: { n: 16, d: 0.72, rise: 0.24 },
  landing: 1.6,
  upperRows: 3,
  aisles: 2,
  floorHalfW: 9.5,
  stage: { w: 11.6, back: 6.5, front: 2, bulge: 2.5, h: 1.0 },
}
