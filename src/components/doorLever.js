import * as THREE from 'three'
import { playLatchClick } from '../utils/sfx'

/* Door handle lever (2026-12-30), shared by the EE 305 door and the balcony door so both handles
   move the same: press → latch click → the leaf swings → spring return, a small tease while the
   pointer is on the handle, and a jiggle when the locked door rattles. Angles in rad, positive =
   free tip down (both faces). Times in s from the click. */
export const LEVER = {
  press: 0.61, // ~35°
  pressDur: 0.14, // Beat 1: crisp ease-out down
  swingLead: 0.12, // Beat 2: the leaf starts swinging this long after the click
  releaseAt: 0.24, // Beat 3: spring back from here
  springZW: 16.7, // ζω (1/s): settles in ~0.24 s
  springWd: 18.25, // damped ω (rad/s): ζ ≈ 0.67 → ~2° overshoot past horizontal
  springEnd: 0.6, // residual < 0.1° by here
  hover: 0.07, // ~4° tease while the pointer is on the handle
  hoverSpeed: 14,
}
// Handle click patch (both doors, Vibhu 2026-12-30): a shut door opens only from the handle area —
// an invisible patch on each face from `reach` m on the hinge side of the handle (the lever is
// ~10 cm long) out to the leaf's free edge, y0 → y1 off the floor. Open, a click anywhere on the
// leaf closes it.
export const HANDLE_HIT = { reach: 0.15, y0: 0.88, y1: 1.14 }

// Locked jiggle: 0° → 12° → 3° → 14° → 0° over 280 ms
const JIGGLE_KEYS = [
  [0, 0],
  [0.06, 0.21],
  [0.12, 0.052],
  [0.19, 0.244],
  [0.28, 0],
]

function leverPressAngle(t) {
  if (t < 0 || t > LEVER.springEnd) return 0
  if (t < LEVER.pressDur) return LEVER.press * (1 - (1 - t / LEVER.pressDur) ** 3)
  if (t < LEVER.releaseAt) return LEVER.press
  const u = t - LEVER.releaseAt
  const { springZW: zw, springWd: wd } = LEVER
  return LEVER.press * Math.exp(-zw * u) * (Math.cos(wd * u) + (zw / wd) * Math.sin(wd * u))
}

function leverJiggleAngle(t) {
  if (t < 0 || t >= JIGGLE_KEYS[JIGGLE_KEYS.length - 1][0]) return 0
  for (let i = 1; i < JIGGLE_KEYS.length; i++) {
    const [t1, a1] = JIGGLE_KEYS[i]
    if (t <= t1) {
      const [t0, a0] = JIGGLE_KEYS[i - 1]
      const k = (t - t0) / (t1 - t0)
      return a0 + (a1 - a0) * k * k * (3 - 2 * k)
    }
  }
  return 0
}

// Per-door lever state, kept in a ref: useRef(newLeverState()). Set `hovering` from the handle's
// pointer events.
export const newLeverState = () => ({ time: 0, wasOpen: false, pressAt: -Infinity, clicked: true, hovering: false, hover: 0, angle: 0, swingOpen: false })

// One frame (call from useFrame): presses the lever when the door starts opening (latch click at
// the bottom of the press), springs it back, teases on hover, jiggles on a locked rattle. Leaves
// the lever angle in lv.angle, and in lv.swingOpen whether the leaf may swing open yet.
export function stepLever(lv, open, rattleAt, delta) {
  lv.time += delta
  if (open && !lv.wasOpen) {
    lv.pressAt = lv.time // opening: press the levers first
    lv.clicked = false
  }
  lv.wasOpen = open
  const sincePress = lv.time - lv.pressAt
  if (!lv.clicked && sincePress >= LEVER.pressDur) {
    lv.clicked = true
    playLatchClick() // latch releases at the bottom of the press
  }
  const press = leverPressAngle(sincePress)
  const jiggle = leverJiggleAngle((performance.now() - rattleAt) / 1000) // locked gate
  const busy = press !== 0 || jiggle !== 0
  lv.hover = THREE.MathUtils.damp(lv.hover, lv.hovering && !busy ? LEVER.hover : 0, LEVER.hoverSpeed, delta)
  lv.angle = press + jiggle + lv.hover
  lv.swingOpen = open && sincePress >= LEVER.swingLead // the leaf waits for the latch
}
