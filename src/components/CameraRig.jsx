import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useElectricalStore } from '../store/useElectricalStore'
import { MONITOR_SCREEN_ANCHOR, MONITOR_SCREEN_SIZE } from './monitorConfig'
import { useWorldStore, OUTSIDE_DEFAULT_TARGET } from '../store/useWorldStore'

const FOCUS_FILL = 0.8 // screen fills ~80% of the limiting viewport dimension
const FOCUS_SPEED = 4
const RETURN_SPEED = 4
const RETURN_EPS = 0.005

// World transitions (room ↔ outside diorama, MULTIVERSE_PLAN.md Phase 1)
const INTERIOR_FOV = 50
const OUTSIDE_FOV = 32 // telephoto, Bruno-style diorama look
// Outside camera sits at this offset from outsideCameraTarget (≈ [14, 14, 14] for the default target)
const OUTSIDE_OFFSET = new THREE.Vector3(14, 14, 14).sub(new THREE.Vector3(...OUTSIDE_DEFAULT_TARGET))
const WORLD_RATE = 5 // damp rate: settles in ~1.1–1.3 s at 60 fps
const WORLD_EPS = 0.03
const MAX_STEP = 1 / 30 // a slow frame (e.g. the garden's shaders compiling) can't skip the glide
const FOLLOW_RATE = 5 // outside: how fast the view follows a moving target (Phase 2: the car)
// Fallback interior pose if we somehow never saved one (matches App.jsx defaults)
const DEFAULT_INTERIOR = { pos: new THREE.Vector3(2.45, 1.62, 1.86), target: new THREE.Vector3(0, 1.12, 1.73) }

// Scratch vectors (reused every frame, no allocations)
const center = new THREE.Vector3()
const normal = new THREE.Vector3()
const focusPos = new THREE.Vector3()
const worldPos = new THREE.Vector3()
const worldTarget = new THREE.Vector3()
const step = new THREE.Vector3()

/*
  Drives the camera for the monitor focus feature:
  - MONITOR_FOCUS: glide square-on to the screen; OrbitControls disabled
  - ROOM + isTransitioningBack: glide back to the exact saved view, then hand
    control back to OrbitControls
  The screen pose is read from the world each frame, so any monitor
  rotation/tilt in Monitor.jsx / DeskWall.jsx is respected automatically.
  (The old hover "lean" toward the screen was removed — it shook the whole frame.)
*/
export default function CameraRig() {
  const anchor = useRef(null)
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
          worldTarget.fromArray(world.outsideCameraTarget)
          worldPos.copy(worldTarget).add(OUTSIDE_OFFSET)
        } else {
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
        // OUTSIDE_ROOM: OrbitControls drive; if the target moves (Phase 2 car), carry the
        // camera along with it, damped, so the framing follows without fighting the user
        worldTarget.fromArray(world.outsideCameraTarget)
        if (controls.target.distanceToSquared(worldTarget) > 1e-6) {
          step.copy(worldTarget).sub(controls.target).multiplyScalar(1 - Math.exp(-FOLLOW_RATE * delta))
          controls.target.add(step)
          camera.position.add(step)
        }
      }
      return
    }
    if (!anchor.current) anchor.current = scene.getObjectByName(MONITOR_SCREEN_ANCHOR)
    const a = anchor.current
    if (!a) return

    const { cameraMode, isTransitioningBack, finishCameraTransition } = useElectricalStore.getState()
    const s = saved.current

    a.getWorldPosition(center)
    normal.set(0, 0, 1).transformDirection(a.matrixWorld)

    // Entering focus: snapshot the view we came from.
    // If we're re-focusing mid-return, keep the original snapshot.
    if (cameraMode === 'MONITOR_FOCUS' && prevMode.current !== 'MONITOR_FOCUS') {
      if (!s.valid) {
        s.pos.copy(camera.position)
        s.target.copy(controls.target)
        s.valid = true
      }
      document.body.style.cursor = 'auto'
    }
    prevMode.current = cameraMode

    if (cameraMode === 'MONITOR_FOCUS') {
      // Distance at which the screen fills FOCUS_FILL of the viewport (height or width, whichever limits)
      const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2)
      const { width, height } = MONITOR_SCREEN_SIZE
      const dH = height / FOCUS_FILL / (2 * tanHalf)
      const dW = width / FOCUS_FILL / (2 * tanHalf * camera.aspect)
      focusPos.copy(normal).multiplyScalar(Math.max(dH, dW)).add(center)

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
        // (no controls.update(): inside, RoomLookControls own the camera, and OrbitControls carry
        //  the outside limits — minDistance 8 — which would fling the camera out of the room)
        s.valid = false
        finishCameraTransition()
      }
    }
  })

  return null
}
