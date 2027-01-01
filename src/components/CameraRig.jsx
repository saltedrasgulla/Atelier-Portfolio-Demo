import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useElectricalStore } from '../store/useElectricalStore'
import { MONITOR_SCREEN_ANCHOR, MONITOR_SCREEN_SIZE } from './monitorConfig'
import { useWorldStore, cartTelemetry } from '../store/useWorldStore'
import { MIRROR_ANCHOR, MIRROR_FOCUS_DIST, MIRROR_FILL_W, MIRROR_OUTER_W } from './mirrorConfig'
import { almirahViewPose } from './furnitureConfig'
import { useRaceStore } from '../store/useRaceStore'
import { MONOLITH } from '../data/raceLayout'

const FOCUS_FILL = 0.8 // screen fills ~80% of the limiting viewport dimension
const FOCUS_SPEED = 4
const RETURN_SPEED = 4
const RETURN_EPS = 0.005

// World transitions (room ↔ outside diorama, MULTIVERSE_PLAN.md Phase 1)
const INTERIOR_FOV = 56
const OUTSIDE_FOV = 32 // telephoto, Bruno-style diorama look
// Outside: Bruno-style follow camera on the golf cart (Phase 2). Diagonal diorama offset
// [13, 13, 13] from the look-at, i.e. this direction × the follow distance (wheel: 10 → 28)
const FOLLOW_DIR = new THREE.Vector3(1, 1, 1).normalize()
const FOLLOW_DIST = { initial: Math.hypot(13, 13, 13), min: 10, max: 28, wheel: 0.012 }
const LOOK_AHEAD = 0.35 // s of velocity added to the look-at
const LOOK_HEIGHT = 0.8 // look at the cart's middle, not its wheels
const FOLLOW_LAMBDA = 4.5 // damp rate for camera position + look-at
const SPEED_ZOOM = { max: 0.18, atSpeed: 14 } // offset × 1.0 → 1.18 as the cart speeds up
// Race countdown: pull back and look up the track, so the three start lights are in view
const COUNTDOWN_VIEW = { ahead: 3, up: 1.5, zoom: 0.2, rate: 3 }
// New row climbing the leaderboard: look at the board from in front, over the winners' stage
const BOARD_VIEW = { y: 3.9, dir: new THREE.Vector3(1, 0.42, 0.2).normalize(), dist: 20, minWidth: 9.6, rate: 3.2 }
const WORLD_RATE = 5 // damp rate: settles in ~1.1–1.3 s at 60 fps
const WORLD_EPS = 0.03
const MAX_STEP = 1 / 30 // a slow frame (e.g. the garden's shaders compiling) can't skip the glide
// Fallback interior pose if we somehow never saved one (matches App.jsx defaults)
const DEFAULT_INTERIOR = { pos: new THREE.Vector3(2.75, 1.68, 1.86), target: new THREE.Vector3(0, 1.12, 1.73) }

// Scratch vectors (reused every frame, no allocations)
const center = new THREE.Vector3()
const normal = new THREE.Vector3()
const focusPos = new THREE.Vector3()
const worldPos = new THREE.Vector3()
const worldTarget = new THREE.Vector3()

// Where the outside camera wants to look: the cart (+ velocity look-ahead) — no allocations
function cartLookAt(out, lookAhead) {
  out.copy(cartTelemetry.position)
  out.x += cartTelemetry.velocity.x * lookAhead
  out.z += cartTelemetry.velocity.z * lookAhead
  out.y += LOOK_HEIGHT
  return out
}

/*
  Drives the camera for the monitor / wall-mirror focus features:
  - MONITOR_FOCUS: glide square-on to the screen; OrbitControls disabled
  - MIRROR_FOCUS: glide to MIRROR_FOCUS_DIST straight out from the mirror glass, looking
    dead-centre at it (backs off on narrow screens so the frame still fits the width)
  - ALMIRAH_FOCUS: glide to the fixed close-up in front of the almirah (ALMIRAH_VIEW)
  - ROOM + isTransitioningBack: glide back to the exact saved view, then hand
    control back to OrbitControls
  The screen pose is read from the world each frame, so any monitor
  rotation/tilt in Monitor.jsx / DeskWall.jsx is respected automatically.
  (The old hover "lean" toward the screen was removed — it shook the whole frame.)
*/
export default function CameraRig() {
  const { gl } = useThree()
  const anchors = useRef({}) // focus anchors by name, looked up once
  // Outside follow distance (mouse wheel) + the damped speed zoom factor
  const follow = useRef({ dist: FOLLOW_DIST.initial, zoom: 1, grid: 0 })

  // Mouse wheel zooms the follow camera while outside (inside, OrbitControls own the wheel)
  useEffect(() => {
    const el = gl.domElement.parentElement ?? gl.domElement
    const onWheel = (e) => {
      if (useWorldStore.getState().worldMode !== 'OUTSIDE_ROOM') return
      const f = follow.current
      f.dist = THREE.MathUtils.clamp(f.dist + e.deltaY * FOLLOW_DIST.wheel, FOLLOW_DIST.min, FOLLOW_DIST.max)
    }
    el.addEventListener('wheel', onWheel, { passive: true })
    return () => el.removeEventListener('wheel', onWheel)
  }, [gl])

  const prevMode = useRef('ROOM')
  const saved = useRef({ pos: new THREE.Vector3(), target: new THREE.Vector3(), valid: false })
  // Interior view saved when stepping outside, so ENTER ROOM lands exactly where you left
  const interior = useRef({ pos: new THREE.Vector3(), target: new THREE.Vector3(), valid: false })

  useFrame(({ camera, controls, scene }, delta) => {
    if (!controls) return

    // ---------- World modes (outside / transitions) take over the camera entirely ----------
    const world = useWorldStore.getState()
    if (world.worldMode !== 'IN_ROOM') {
      const inn = interior.current
      if (world.worldMode === 'TRANSITIONING') {
        const goingOut = world.transitionTo === 'OUTSIDE_ROOM'
        if (goingOut && !inn.valid) {
          inn.pos.copy(camera.position)
          inn.target.copy(controls.target)
          inn.valid = true
          document.body.style.cursor = 'auto'
        }
        if (goingOut) {
          // Glide straight to the follow pose on the parked cart
          follow.current.zoom = 1
          cartLookAt(worldTarget, 0)
          worldPos.copy(FOLLOW_DIR).multiplyScalar(follow.current.dist).add(worldTarget)
        } else {
          // (from wherever the cart / camera is now — lerps, never snaps)
          worldTarget.copy(inn.valid ? inn.target : DEFAULT_INTERIOR.target)
          worldPos.copy(inn.valid ? inn.pos : DEFAULT_INTERIOR.pos)
        }
        const fov = goingOut ? OUTSIDE_FOV : INTERIOR_FOV

        const dt = Math.min(delta, MAX_STEP)
        const t = 1 - Math.exp(-WORLD_RATE * dt)
        camera.position.lerp(worldPos, t)
        controls.target.lerp(worldTarget, t)
        camera.fov = THREE.MathUtils.damp(camera.fov, fov, WORLD_RATE, dt)
        camera.updateProjectionMatrix()
        camera.lookAt(controls.target)

        if (
          camera.position.distanceTo(worldPos) < WORLD_EPS &&
          controls.target.distanceTo(worldTarget) < WORLD_EPS &&
          Math.abs(camera.fov - fov) < 0.05
        ) {
          camera.position.copy(worldPos)
          controls.target.copy(worldTarget)
          camera.fov = fov
          camera.updateProjectionMatrix()
          camera.lookAt(controls.target)
          if (!goingOut) inn.valid = false
          world.finishWorldTransition()
        }
      } else {
        // OUTSIDE_ROOM: follow the golf cart. Look-at = cart + velocity look-ahead; camera on
        // the diagonal offset, pulled back a little as speed rises; both damped (frame-rate
        // independent). Telemetry is a plain object written by GolfCart — no React state.
        const dt = Math.min(delta, MAX_STEP)
        const f = follow.current
        const speed01 = THREE.MathUtils.clamp(cartTelemetry.speed / SPEED_ZOOM.atSpeed, 0, 1)
        f.zoom = THREE.MathUtils.damp(f.zoom, 1 + SPEED_ZOOM.max * speed01, 2, dt)
        cartLookAt(worldTarget, LOOK_AHEAD)
        f.grid = THREE.MathUtils.damp(f.grid, useRaceStore.getState().raceState === 'COUNTDOWN' ? 1 : 0, COUNTDOWN_VIEW.rate, dt)
        worldTarget.y += COUNTDOWN_VIEW.up * f.grid
        worldTarget.z -= COUNTDOWN_VIEW.ahead * f.grid
        worldPos.copy(FOLLOW_DIR).multiplyScalar(f.dist * f.zoom * (1 + COUNTDOWN_VIEW.zoom * f.grid)).add(worldTarget)
        if (cartTelemetry.snapCamera) {
          // Fast travel (campus map): jump straight to the follow pose — no flight across campus
          cartTelemetry.snapCamera = false
          f.zoom = 1
          worldPos.copy(FOLLOW_DIR).multiplyScalar(f.dist).add(worldTarget)
          controls.target.copy(worldTarget)
          camera.position.copy(worldPos)
          camera.lookAt(controls.target)
          return
        }
        const boardShow = useRaceStore.getState().isBoardShow
        if (boardShow) {
          // (further back on narrow screens, so its whole width fits)
          const fit = BOARD_VIEW.minWidth / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2) * camera.aspect)
          worldTarget.set(MONOLITH.x, BOARD_VIEW.y, MONOLITH.z)
          worldPos.copy(BOARD_VIEW.dir).multiplyScalar(Math.max(BOARD_VIEW.dist, fit)).add(worldTarget)
        }
        const t = 1 - Math.exp(-(boardShow ? BOARD_VIEW.rate : FOLLOW_LAMBDA) * dt)
        controls.target.lerp(worldTarget, t)
        camera.position.lerp(worldPos, t)
        camera.lookAt(controls.target)
      }
      return
    }
    const { cameraMode, isTransitioningBack, finishCameraTransition } = useElectricalStore.getState()
    const s = saved.current
    const focusing = cameraMode === 'MONITOR_FOCUS' || cameraMode === 'MIRROR_FOCUS' || cameraMode === 'ALMIRAH_FOCUS'

    // Entering focus: snapshot the view we came from.
    // If we're re-focusing mid-return, keep the original snapshot.
    if (focusing && prevMode.current !== cameraMode) {
      if (!s.valid) {
        s.pos.copy(camera.position)
        s.target.copy(controls.target)
        s.valid = true
      }
      document.body.style.cursor = 'auto'
    }
    prevMode.current = cameraMode

    if (cameraMode === 'ALMIRAH_FOCUS') {
      almirahViewPose(camera, focusPos, center)
      const t = 1 - Math.exp(-FOCUS_SPEED * delta)
      camera.position.lerp(focusPos, t)
      controls.target.lerp(center, t)
      camera.lookAt(controls.target)
      return
    }

    if (focusing) {
      const isMirror = cameraMode === 'MIRROR_FOCUS'
      const name = isMirror ? MIRROR_ANCHOR : MONITOR_SCREEN_ANCHOR
      if (!anchors.current[name]) anchors.current[name] = scene.getObjectByName(name)
      const a = anchors.current[name]
      if (!a) return
      a.getWorldPosition(center)
      normal.set(0, 0, 1).transformDirection(a.matrixWorld)

      const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)
      let dist
      if (isMirror) {
        // Fixed stand-off (frame fills ~75% of the height at FOV 56), further on narrow screens
        dist = Math.max(MIRROR_FOCUS_DIST, MIRROR_OUTER_W / MIRROR_FILL_W / (2 * tanHalf * camera.aspect))
      } else {
        // Distance at which the screen fills FOCUS_FILL of the viewport (height or width, whichever limits)
        const { width, height } = MONITOR_SCREEN_SIZE
        const dH = height / FOCUS_FILL / (2 * tanHalf)
        const dW = width / FOCUS_FILL / (2 * tanHalf * camera.aspect)
        dist = Math.max(dH, dW)
      }
      focusPos.copy(normal).multiplyScalar(dist).add(center)

      const t = 1 - Math.exp(-FOCUS_SPEED * delta)
      camera.position.lerp(focusPos, t)
      controls.target.lerp(center, t)
      camera.lookAt(controls.target)
      return
    }

    if (isTransitioningBack) {
      const t = 1 - Math.exp(-RETURN_SPEED * delta)
      camera.position.lerp(s.pos, t)
      controls.target.lerp(s.target, t)
      camera.lookAt(controls.target)

      if (
        camera.position.distanceTo(s.pos) < RETURN_EPS &&
        controls.target.distanceTo(s.target) < RETURN_EPS
      ) {
        camera.position.copy(s.pos)
        controls.target.copy(s.target)
        controls.update() // hand the exact pose back to the room OrbitControls
        s.valid = false
        finishCameraTransition()
      }
    }
  })

  return null
}
