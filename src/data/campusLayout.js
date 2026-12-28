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

// 145 × 120 m ground; invisible perimeter walls 1 m inside its edge. East edge moved from x 65 to
// 90 (2026-12-28) to fit the Skywalk's east ramp + room to turn; every road / lawn / strip that
// ends at the edge follows GROUND.x1
export const GROUND = { x0: -55, x1: 90, z0: -75, z1: 45 }

// Dark asphalt roads (rectangles; intersections simply overlap)
export const ROADS = {
  mainNS: { x0: 6.5, x1: 13.5, z0: GROUND.z0, z1: GROUND.z1 }, // main vertical, east of the hostel
  mainEW: { x0: GROUND.x0, x1: 17.0, z0: -15.25, z1: -8.75 }, // main horizontal, north of the hostel (east stub ends at the bollards)
  westNS: { x0: -12.5, x1: -7.5, z0: -8.75, z1: GROUND.z1 }, // secondary vertical, west of the hostel plot
  cosSpur: { x0: -8.0, x1: -3.5, z0: -21.6, z1: -15.25 }, // dead-end stub north into the COS plaza
  upperEast: { x0: 13.5, x1: GROUND.x1, z0: -39, z1: -33 }, // east off the main road, north of the Skywalk
}
export const CURB_W = 0.25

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

// COS Market (landmarks/COSMarket.jsx): a red-brick arcade on a ring around a centre to the
// North-West, its curved face looking South / South-East over a tiled plaza
export const COS = {
  centre: { x: -16, z: -58 },
  r: 32, // shop-front line — a long, gentle curve that bends north at its east end
  a0: (58 * Math.PI) / 180, // east end (angle from +X toward +Z)
  a1: (125 * Math.PI) / 180, // west end
  plazaR: 38.5, // tiled plaza reaches this radius
}

// Thapar Skywalk (landmarks/Skywalk.jsx, 2026-12-28 from Vibhu's photo + map box): one wide red
// sandstone ramp rising east from x0 to a flat plateau, then the same ramp back down to the east
// (added the same day), parapet walls along both sides, open at both ends. Between the Red Road
// walkway and the Upper East Road.
//   x0 = west ramp foot · rampL / topL = each ramp's / the plateau's length along X · w = outer
//   width (walls incl.) · zc = centre line · h = plateau height · landingL = pale stone landing
//   beyond each foot. East foot = x0 + 2·rampL + topL (74), east landing to 76.5
export const SKYWALK = { x0: 22, rampL: 14, topL: 24, zc: -25.2, w: 12.5, h: 3, landingL: 2.5 }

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
