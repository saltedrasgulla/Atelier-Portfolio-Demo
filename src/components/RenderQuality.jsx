/* Render quality (2026-12-27, Vibhu: "100 % while resting for all PCs, and while moving
   depending on the fps"). Mounted inside <Canvas>, renders nothing.

   - Camera still → always 100 % (the Canvas `dpr`, the screen's pixel ratio capped at 1.5×).
   - Camera moving (orbit drag / zoom, glides, driving) → 70 % only on PCs that can't hold
     SLOW_FPS at 100 %; faster PCs stay at 100 % the whole time.
   The speed test only counts frames drawn at 100 %, so the resting frames keep measuring it.
   Each reading is the median frame time over WINDOW_S, so a one-off hitch (leaving the room,
   fast travel) doesn't count; SLOW_FPS / FAST_FPS hysteresis stops flip-flopping, and there's
   no lock: it re-checks the whole visit. */

import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useWorldStore } from '../store/useWorldStore'

const LOW_SCALE = 0.7 // resolution while moving on a slow PC
const SLOW_FPS = 45 // under this at 100 % → 70 % while moving
const FAST_FPS = 55 // over this at 100 % again → 100 % while moving too
const WINDOW_S = 2 // seconds of 100 % frames per reading (and at least MIN_FRAMES of them)
const MIN_FRAMES = 5
const WARMUP_S = 3 // ignore the first seconds after START (shader compiles, first frames)
const REST_S = 0.3 // camera still this long → back to 100 %
const SKIP_FRAMES = 10 // frames ignored after a resolution switch (the resize hitches)
const MAX_DT = 1 // longer gaps (tab hidden, then back) aren't frames
const MOVE_EPS = 1e-6 // same threshold OrbitControls uses for "changed"

const logQuality = (label) => {
  if (import.meta.env.DEV) console.info(`[quality] ${label}`)
}

export default function RenderQuality({ fullDpr }) {
  const q = useRef({
    pos: new THREE.Vector3(),
    quat: new THREE.Quaternion(),
    lastMove: -Infinity,
    startedAt: null,
    slow: false,
    time: 0,
    dts: [],
    skip: 0,
  })

  useFrame((state, dt) => {
    const s = q.current
    const cam = state.camera
    const now = performance.now() / 1000

    // 1. Is the camera moving?
    const moved =
      cam.position.distanceToSquared(s.pos) > MOVE_EPS ||
      8 * (1 - Math.abs(cam.quaternion.dot(s.quat))) > MOVE_EPS
    s.pos.copy(cam.position)
    s.quat.copy(cam.quaternion)
    if (moved) s.lastMove = now
    const moving = now - s.lastMove < REST_S

    // 2. Speed test, on frames drawn at 100 % only, from a few seconds after START
    if (s.startedAt === null && useWorldStore.getState().bootStage === 'STARTED') s.startedAt = now
    const warm = s.startedAt !== null && now - s.startedAt > WARMUP_S
    if (warm && state.viewport.dpr === fullDpr) {
      if (s.skip > 0) s.skip--
      else if (dt < MAX_DT) {
        s.time += dt
        s.dts.push(dt)
        if (s.time >= WINDOW_S && s.dts.length >= MIN_FRAMES) {
          s.dts.sort((a, b) => a - b)
          const fps = Math.round(1 / s.dts[s.dts.length >> 1])
          s.time = 0
          s.dts.length = 0
          if (!s.slow && fps < SLOW_FPS) {
            s.slow = true
            logQuality(`slow PC: 70 % while moving (~${fps} fps at 100 %)`)
          } else if (s.slow && fps > FAST_FPS) {
            s.slow = false
            logQuality(`fast PC: 100 % while moving too (~${fps} fps at 100 %)`)
          }
        }
      }
    }

    // 3. Apply (checked every frame: a Canvas re-render puts its own `dpr` back)
    const want = moving && s.slow ? fullDpr * LOW_SCALE : fullDpr
    if (state.viewport.dpr !== want) {
      state.setDpr(want)
      s.skip = SKIP_FRAMES
    }
  })

  return null
}
