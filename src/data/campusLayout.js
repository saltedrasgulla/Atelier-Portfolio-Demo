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

// 280 × 209 m ground; invisible perimeter walls 1 m inside its edge. East edge moved from x 65 to
// 90 (2026-12-28) for the Skywalk's east ramp, then to 145 (2026-12-29) for the Skywalk's
// north-east arm + east ramp + room to turn; every road / lawn / strip that ends at the edge
// follows GROUND.x1. North edge moved from z -75 to -98 (2026-12-29) for the basketball court and
// badminton hall Vibhu drew past it. East edge 145 → 180 (2026-12-31): the Skywalk grew 1.3× east
// (2027-01-01: west edge -55 → -87, south edge 45 → 68, for the big bottom-left lawn Vibhu drew on the map;
// then -87 → -100 and 68 → 96 for the running track at 1.3×, 96 → 111 for its longer straights)
export const GROUND = { x0: -100, x1: 180, z0: -98, z1: 111 }

// Thapar Skywalk + plaza (landmarks/Skywalk.jsx). Outline since 2026-12-31 = the real Main Block
// as seen from the top on Google Maps (Vibhu's screenshot), turned 7.3° so its south side runs
// along our walkway (in real life it runs along the road the same way), then scaled 1.3×
// (SKYWALK_SCALE) about the west tip / south edge, so it grew north + east (Vibhu's arrows).
// A near-rectangular plaza; a west arm from its south-west part tapering to a narrow tip in the
// west (straight south edge, slanted north edge); a north-east arm from its east face tapering to
// a tip in the east (north edge slants down from the plaza's north-east corner, south edge rises
// a little). Each arm, from its tip: a short ramp up, a flat landing, a long ramp up to the plaza
// (Vibhu marked the ramps in orange); both ramps of an arm share one slope, so the landing sits at
// h × short / (short + long). Red-sandstone paving; solid clad walls from the ground, rising 1 m
// above the paving as parapets. Base numbers below are metres at 1.0×, measured off the
// screenshot (1.0× = the old 115 m tip to tip), relative to SKYWALK_AT.
//   h = plaza deck height: 1.5 storeys of 3.6 m (Vibhu, 2026-12-31: the plaza is a deck on pillars
//   with an open seating area under it; was 3 m) · landingL = pale stone landing past
//   each tip · westArm / plaza / eastArm = outer footprints (walls included) · ramps = [short ramp
//   ends, long ramp starts] along X (each arm's short ramp is at its tip).
// Shorter, steeper ramps (Vibhu, 2026-12-31, on the map): both tips cut back (the old short ramp at
// each tip is gone; the slanted edges stay on their old lines, so tip widths come from those lines)
// and each landing moved up to where he marked it, so an arm is now ramp · landing · ramp of about
// equal ramps (landing at half height, ~11° instead of ~8°). Old base numbers: west tip 0, ramps
// [11.8, 20.0]; east tip 115, ramps [92.8, 99.9].
// (Was: west ramp + flat arm, 41 × 35 m plaza, north-east arm + east ramp, 2026-12-29; one straight
// ramp-plateau-ramp, 2026-12-28.)
const SKYWALK_SCALE = 1.3
// 2027-01-01 (Vibhu's edited map): Skywalk, library, walkway, soil bed and Red Road all 13 m north.
const EAST_SHIFT = -13
const SKYWALK_AT = { x: 18, z: -18.95 + EAST_SHIFT } // the old west tip / south edge: the 1.3× anchor (the tip itself is now 15 m east of it)
const swX = (dx) => SKYWALK_AT.x + dx * SKYWALK_SCALE
const swZ = (dz) => SKYWALK_AT.z + dz * SKYWALK_SCALE
export const SKYWALK = {
  h: 5.4,
  scale: SKYWALK_SCALE,
  landingL: 2.5 * SKYWALK_SCALE,
  westArm: { x0: swX(11.5), x1: swX(37.2), northTipZ: swZ(-5.01), z0: swZ(-9.5), z1: swZ(0), ramps: [swX(22.0), swX(26.6)] },
  plaza: { x0: swX(37.2), x1: swX(77.5), z0: swZ(-40.8), z1: swZ(0) },
  eastArm: {
    x0: swX(77.5),
    x1: swX(105.6),
    z0: swZ(-40.8), // north edge at the plaza (= the plaza's north face)
    northTipZ: swZ(-33.83),
    z1: swZ(-26.6), // south edge at the plaza
    southTipZ: swZ(-27.35),
    ramps: [swX(89.2), swX(95.2)], // plaza-side ramp ends, tip-side ramp starts
  },
}
// Nava Nalanda Central Library (landmarks/NavaNalandaLibrary.jsx), rough massing 2026-12-29 until
// Vibhu's photos: pentagon footprint [x, z] (counter-clockwise) in the plaza's south-east corner,
// from his drawing; its south and east walls are flush with the plaza's outer faces. Same footprint
// since the Skywalk grew (Vibhu: keep the building as it is): offsets from the plaza's south-east
// corner. Four storeys of 3.6 m (Vibhu, 2026-12-31; roof was 12 m).
const LIB_OFFSETS = [
  [-26, 0],
  [-26, -5.75],
  [-6, -12.25],
  [0, -9.75],
  [0, 0],
]
export const LIBRARY = {
  footprint: LIB_OFFSETS.map(([dx, dz]) => [SKYWALK.plaza.x1 + dx, SKYWALK.plaza.z1 + dz]),
  storeys: 4,
  storeyH: 3.6,
  roofY: 4 * 3.6,
}

// The north-west block (COS Market + the Open Air Theatre behind it + the main E–W road below them)
// moved together 8.2 m north, COS + theatre also 5.6 m west (Vibhu's edited map, 2027-01-01), for a
// bigger green patch north of the hostel. The E–W road ends at the main road now: its east stub to
// the bollards is gone (they stand on the grass).
export const NW_SHIFT = { x: -5.6, z: -8.2 }
const EW = { z0: -15.25 + NW_SHIFT.z, z1: -8.75 + NW_SHIFT.z }

// Dark asphalt roads (rectangles; intersections simply overlap)
export const ROADS = {
  mainNS: { x0: 6.5, x1: 13.5, z0: GROUND.z0, z1: GROUND.z1 }, // main vertical, east of the hostel
  mainEW: { x0: GROUND.x0, x1: 6.5, ...EW }, // main horizontal, north of the hostel (T-junction with the main vertical)
  westNS: { x0: -12.5, x1: -7.5, z0: EW.z1, z1: GROUND.z1 }, // secondary vertical, west of the hostel plot
  cosSpur: { x0: -8.0 + NW_SHIFT.x, x1: -3.5 + NW_SHIFT.x, z0: -21.6 + NW_SHIFT.z, z1: EW.z0 }, // the tiled walkway from the main E–W road north into the COS plaza (asphalt until 2026-12-31)
  // (the Upper East Road, main road → under the Skywalk's deck, was removed 2027-01-01: Vibhu's edited map)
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
// left before the Skywalk's south wall). 2026-12-31 (Vibhu, on a screenshot): all three moved
// south together by RED_STRIP_SHIFT, so the grass in front of the Skywalk / library grew from
// ~1.25 m to the old bed + walkway width (6.6 m); the bottom-right lawn moved with them.
// 2027-01-01: 13 m north with the Skywalk, so the Red Road now lines up with the main E–W road.
const RED_STRIP_SHIFT = 5.35 + EAST_SHIFT
const shiftZ = (r) => ({ ...r, z0: r.z0 + RED_STRIP_SHIFT, z1: r.z1 + RED_STRIP_SHIFT })
export const RED_STRIP = {
  x0: 18.2,
  redRoad: shiftZ({ x1: GROUND.x1, z0: -11.1, z1: -7.65 }),
  verge: shiftZ({ x1: GROUND.x1, z0: -12.8, z1: -11.1 }),
  walkway: shiftZ({ x1: GROUND.x1, z0: -17.7, z1: -12.8 }),
}
// 3 knockable bollards across the Red Road's west end, on the grass just in front of it (Vibhu,
// 2027-01-01; were 5, left in front of the walkway when the strip moved south)
export const BOLLARDS = { x: 17.6, z0: RED_STRIP.redRoad.z0, z1: RED_STRIP.redRoad.z1, count: 3 } // size + look: BOLLARD_CONFIG in Bollards.jsx

// Pastel green lawn blocks
export const LAWNS = [
  { x0: GROUND.x0, x1: -14.5, z0: EW.z1 + 2, z1: GROUND.z1 }, // bottom-left, west of the secondary road
  { x0: 15.5, x1: GROUND.x1, z0: -6.75 + RED_STRIP_SHIFT, z1: GROUND.z1 }, // bottom-right, south of the Red Road (0.9 m gap kept)
  { x0: 15.5, x1: SKYWALK.plaza.x0, z0: GROUND.z0, z1: SKYWALK.plaza.z1 - 1 }, // top-right, down to the Skywalk's west arm
  { x0: SKYWALK.plaza.x0, x1: GROUND.x1, z0: GROUND.z0, z1: -41 }, // …and east of it
]

// Hostel plot: room + paths + golf-cart pad (east of the room, beside the main road)
export const PARKING_PAD_POS = { x: 4.6, z: 6.2, size: 2.6 }
export const DOOR_X = 0.497 // both doorways' centre line

// Giant "SALTED RASGULLA" physics letters (CampusTitleLetters.jsx, moved out of the room
// 2026-12-29): one line on the open hostel-plot grass west of the hostel, parallel to the main
// N–S road and the plot's long axis, facing east (yaw π/2) so the text reads toward −Z (north) =
// up-right on screen from the starting follow camera. 1.3× since 2027-01-01 (Vibhu), slid along its own
// line away from the hostel: z 4.3 → 14.5 (was 3.1 → 10.9), so its end is further from the building too.
const TITLE_SCALE = 1.3
export const TITLE_LETTERS = {
  text: 'SALTED RASGULLA',
  scale: TITLE_SCALE, // everything below is at 1× (1 m letters) times this; so are the bevel and the hit spin
  height: 1.0 * TITLE_SCALE, // cap height incl. bevel (m)
  depth: 0.24 * TITLE_SCALE, // extrusion; + 2 bevels = 0.28 m thick at 1×
  gap: 0.1 * TITLE_SCALE, // between neighbouring letters' boxes
  wordGap: 0.5 * TITLE_SCALE, // between SALTED and RASGULLA
  kern: { LT: -0.18 * TITLE_SCALE }, // pairs whose boxes leave a visible hole (L's empty top-right + T's bottom-left)
  yaw: Math.PI / 2,
  centre: { x: -3.0, z: 9.4 },
}

// COS Market (landmarks/COSMarket.jsx): a red-brick arcade on a ring around a centre to the
// North-West, its curved face looking South / South-East over a tiled plaza
export const COS = {
  centre: { x: -16 + NW_SHIFT.x, z: -58 + NW_SHIFT.z },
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
