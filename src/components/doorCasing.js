import * as THREE from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

/* 2-tier stepped door casing (2026-12-30, Vibhu's reference of a bold stepped door casing), shared
   by the EE 305 door's corridor side (EntranceDoor.jsx) and the balcony door's outer side
   (WindowPanel.jsx), so the two are exactly the same:
     Tier 2 — inner step: 26 mm wide face round the opening, 14 mm proud of the wall, its back
              running TIER2_TUCK into the frame / lining so its rounded back edge is buried.
     Tier 1 — outer casing: 65 mm wide round Tier 2, 28 mm proud, legs down to the floor.
   Both: 5 mm rounded bevel. Each is ONE inverted-U ExtrudeGeometry (no corner seams). */
export const TIER2_W = 0.026
export const TIER2_D = 0.014
export const TIER1_W = 0.065 // 95 mm first, trimmed to Vibhu's marked outline (2026-12-30)
export const TIER1_D = 0.028
export const FRAME_BEVEL = 0.005 // rounded 5-segment bevel on both tiers (was a 3 mm chamfer on Tier 1 only)
const FRAME_BEVEL_SEGMENTS = 5
export const TIER2_TUCK = 0.01

// Inverted-U outline (shape space = local x, y): outer rect minus the opening, open at the floor.
// Square 90° corners in the outline; the rounding comes from the extrusion bevel only.
export function uShape(ox0, ox1, oTop, ix0, ix1, iTop, y0) {
  const sh = new THREE.Shape()
  sh.moveTo(ox0, y0)
  sh.lineTo(ix0, y0)
  sh.lineTo(ix0, iTop)
  sh.lineTo(ix1, iTop)
  sh.lineTo(ix1, y0)
  sh.lineTo(ox1, y0)
  sh.lineTo(ox1, oTop)
  sh.lineTo(ox0, oTop)
  sh.closePath()
  return sh
}

// Rounded-bevel extrusion with smooth shading across the bevel steps (hard 90° edges stay crisp)
function beveledExtrude(shape, depth) {
  const raw = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: FRAME_BEVEL,
    bevelSize: FRAME_BEVEL,
    bevelSegments: FRAME_BEVEL_SEGMENTS,
    curveSegments: 8,
  })
  const smooth = toCreasedNormals(raw, Math.PI / 4)
  raw.dispose()
  return smooth
}

// Both tiers round an opening (x ix0 → ix1, floor → iTop), extruded along +z. Place them with
// casingZ(): the wall face is at wallZ and "proud" is towards -z.
export function makeSteppedCasing(ix0, ix1, iTop) {
  const t2x0 = ix0 - TIER2_W
  const t2x1 = ix1 + TIER2_W
  const t2Top = iTop + TIER2_W
  const b = FRAME_BEVEL // the bevel grows the outline by b and the depth by b each end, so shapes are drawn b inside
  return {
    tier2: beveledExtrude(uShape(t2x0 + b, t2x1 - b, t2Top - b, ix0 - b, ix1 + b, iTop + b, b), TIER2_D + TIER2_TUCK - b * 2),
    tier1: beveledExtrude(
      uShape(t2x0 - TIER1_W + b, t2x1 + TIER1_W - b, t2Top + TIER1_W - b, t2x0 - b, t2x1 + b, t2Top + b, b),
      TIER1_D - b * 2
    ),
  }
}

// z positions for the two tier meshes on a wall face at wallZ (proud towards -z)
export const casingZ = (wallZ) => ({ tier2: wallZ - TIER2_D + FRAME_BEVEL, tier1: wallZ - TIER1_D + FRAME_BEVEL })
