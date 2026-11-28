import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useElectricalStore } from '../store/useElectricalStore'
import { MONITOR_SCREEN_ANCHOR, MONITOR_SCREEN_SIZE } from './monitorConfig'

const FOCUS_FILL = 0.8 // screen fills ~80% of the limiting viewport dimension
const HOVER_LEAN = 0.15 // hover moves the camera 15% of the way toward the screen
const FOCUS_SPEED = 4
const RETURN_SPEED = 4
const HOVER_SPEED = 5
const RETURN_EPS = 0.005

// Scratch vectors (reused every frame, no allocations)
const center = new THREE.Vector3()
const normal = new THREE.Vector3()
const focusPos = new THREE.Vector3()
const base = new THREE.Vector3()
const offset = new THREE.Vector3()

/*
  Drives the camera for the monitor focus feature:
  - MONITOR_HOVER: gentle lean toward the screen (cancelled by manual orbiting)
  - MONITOR_FOCUS: glide square-on to the screen; OrbitControls disabled
  - ROOM + isTransitioningBack: glide back to the exact saved view, then hand
    control back to OrbitControls
  The screen pose is read from the world each frame, so any monitor
  rotation/tilt in Monitor.jsx / DeskWall.jsx is respected automatically.
*/
export default function CameraRig() {
  // Only used to subscribe to OrbitControls events; per-frame work uses useFrame's state
  const controls = useThree((s) => s.controls)

  const anchor = useRef(null)
  const prevMode = useRef('ROOM')
  const saved = useRef({ pos: new THREE.Vector3(), target: new THREE.Vector3(), valid: false })
  const lean = useRef({ value: 0, applied: new THREE.Vector3(), cancelled: false })

  // Manual orbiting cancels the hover lean immediately (camera stays where it is)
  useEffect(() => {
    if (!controls) return
    const onStart = () => {
      const l = lean.current
      l.cancelled = true
      l.value = 0
      l.applied.set(0, 0, 0)
    }
    controls.addEventListener('start', onStart)
    return () => controls.removeEventListener('start', onStart)
  }, [controls])

  useFrame(({ camera, controls, scene }, delta) => {
    if (!controls) return
    if (!anchor.current) anchor.current = scene.getObjectByName(MONITOR_SCREEN_ANCHOR)
    const a = anchor.current
    if (!a) return

    const { cameraMode, isTransitioningBack, finishCameraTransition } = useElectricalStore.getState()
    const l = lean.current
    const s = saved.current

    a.getWorldPosition(center)
    normal.set(0, 0, 1).transformDirection(a.matrixWorld)

    // Entering focus: snapshot the view we came from (minus any hover lean).
    // If we're re-focusing mid-return, keep the original snapshot.
    if (cameraMode === 'MONITOR_FOCUS' && prevMode.current !== 'MONITOR_FOCUS') {
      if (!s.valid) {
        s.pos.copy(camera.position).sub(l.applied)
        s.target.copy(controls.target)
        s.valid = true
      }
      l.value = 0
      l.applied.set(0, 0, 0)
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
        controls.update()
        s.valid = false
        finishCameraTransition()
      }
      return
    }

    // ROOM / MONITOR_HOVER: additive lean that composes with normal orbiting
    if (cameraMode === 'ROOM') l.cancelled = false // re-arm once the pointer leaves
    const wantLean = cameraMode === 'MONITOR_HOVER' && !l.cancelled ? 1 : 0
    if (wantLean === 0 && l.value === 0) return

    l.value = THREE.MathUtils.damp(l.value, wantLean, HOVER_SPEED, delta)
    if (Math.abs(l.value - wantLean) < 1e-3) l.value = wantLean

    base.copy(camera.position).sub(l.applied)
    offset.copy(center).sub(base).multiplyScalar(HOVER_LEAN * l.value)
    camera.position.copy(base).add(offset)
    l.applied.copy(offset)
    camera.lookAt(controls.target)
  })

  return null
}
