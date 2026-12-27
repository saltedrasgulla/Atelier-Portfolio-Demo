// Wall mirror on the Entrance Wall (WallMirror.jsx), shared with CameraRig.jsx (frames it).
// The Entrance Wall's room face is z = 3.40 and the mirror faces -Z. Centred in the bare wall
// between the EE 305 door frame (outer edge x = 0.897) and the almirah's side (x = 1.765),
// a little towards the door. Shrunk to ~0.6× on 2026-12-27 to Vibhu's box on a screenshot.
// From the start camera the almirah's front corner hides most of it (only x 0.90 → ~1.13 of
// that wall shows); orbit left / walk round to see it.

// Name of the Object3D at the glass centre, facing local +Z (out into the room)
export const MIRROR_ANCHOR = 'wall-mirror-anchor'

export const MIRROR = {
  x: 1.245, // frame x 1.093 → 1.397 (was centred at 1.33)
  y: 1.42, // frame spans y 1.198 → 1.642 (was 1.48)
  wallZ: 3.4,
  // Slim 9 mm bezel (2026-12-27; was 22 mm): the outside stays 0.304 × 0.444 m, the glass grew
  glassW: 0.286,
  glassH: 0.426,
  frameW: 0.009, // face width of each frame bar
  frameD: 0.014, // frame depth off the wall (was 0.025)
  glassZ: 0.012, // glass plane, measured out from the wall (inset ~4 mm inside the frame)
}

export const MIRROR_OUTER_W = MIRROR.glassW + MIRROR.frameW * 2
export const MIRROR_OUTER_H = MIRROR.glassH + MIRROR.frameW * 2

// Camera stands this far out from the glass (at FOV 56 the frame fills ~75% of the height;
// was 0.92 for the bigger mirror);
// on narrow screens it backs off until the frame fits MIRROR_FILL_W of the width
export const MIRROR_FOCUS_DIST = 0.56
export const MIRROR_FILL_W = 0.86

// Selfie: canvas size (same portrait aspect as the glass) + the wait for webcam auto-exposure
export const SELFIE_W = 720
export const SELFIE_H = Math.round((SELFIE_W * MIRROR.glassH) / MIRROR.glassW) // 1073
export const SETTLE_MS = 950

export const MIRROR_CAPTIONS = [
  "Someone's looking nice today.",
  'Mirror check passed. Carry on.',
  'No muggles, only legends.',
  'Main character energy detected.',
  '10/10. Welcome to EE 305.',
  'Caught in 4K looking this good.',
]
export const MIRROR_FALLBACK_TEXT = ['Camera shy?', 'Still looking good though.']
export const POLAROID_STAMP = 'EE 305 · SALTED RASGULLA'
