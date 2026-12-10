import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useWorldStore } from '../store/useWorldStore'
import { useElectricalStore } from '../store/useElectricalStore'
import { ALMIRAH, BED } from './furnitureConfig'

/* In-room camera: you're a person standing in the room.
   - Drag to turn your head: left / right freely, up / down only ±6° around the starting tilt
     (never the ceiling or just the floor). Scroll to zoom (FOV).
   - WASD / arrow keys walk at the starting eye height (locked), fenced inside the walls and kept out of the desk,
     so the outside of the room can never be seen (only through open doors / windows).
   Active only while IN_ROOM and not in monitor focus / its return glide. OrbitControls stay
   mounted but disabled inside (they drive the outside diorama view). controls.target is kept
   1 m in front of the eyes so CameraRig's monitor-focus snapshot / LEAVE ROOM glide work as before. */

const LOOK_SPEED = 0.0032 // rad per dragged pixel
const PITCH_RANGE = 0.105 // ~6° up / down around the starting tilt (Vibhu: never the roof / just the floor)
const WALK_SPEED = 1.3 // m/s
const FOV_MIN = 30
const FOV_MAX = 60
const FOV_STEP = 0.02 // per wheel deltaY unit
// Walkable floor area for the eyes (room is x 0 → 2.67, z 0 → 3.40; the desk + cupboard run
// along the Desk Wall up to x ≈ 0.6, so stay ≥ 0.75 from it)
const BOUNDS = { x0: 0.75, x1: 2.47, z0: 0.35, z1: 3.12 }
// Furniture you can't walk into (footprint + body clearance). If a pose starts inside one
// (the default camera stands over the bed's footprint), you can still walk out of it.
const CLEAR = 0.25
const OBSTACLES = [BED, ALMIRAH].map((o) => ({ x0: o.x0 - CLEAR, x1: o.x1 + CLEAR, z0: o.z0 - CLEAR, z1: o.z1 + CLEAR }))
const inObstacle = (x, z) => OBSTACLES.some((o) => x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1)

const WALK_KEYS = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'])

const dir = new THREE.Vector3()

const isTyping = (el) => !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)

export default function RoomLookControls({ blocked }) {
  const { gl, camera } = useThree()
  const s = useRef({ yaw: 0, pitch: 0, active: false, dragging: false, lastX: 0, lastY: 0, downX: 0, downY: 0, swallowClick: false, keys: new Set(), fov: null, basePitch: null, eyeY: null })
  const blockedRef = useRef(blocked)
  useEffect(() => {
    blockedRef.current = blocked
  }, [blocked])

  // Free to look / walk right now?
  const lookActive = () => {
    const w = useWorldStore.getState()
    const r = useElectricalStore.getState()
    return w.worldMode === 'IN_ROOM' && r.cameraMode === 'ROOM' && !r.isTransitioningBack
  }
  const inputBlocked = () => {
    const r = useElectricalStore.getState()
    return blockedRef.current || r.isBookOpen || r.isDiaryOpen
  }

  // Drag to look, wheel to zoom (on the canvas)
  useEffect(() => {
    // Listen on the canvas' wrapper (where R3F listens too): the monitor's <Html occlude="blending">
    // turns pointer events off on the <canvas> itself
    const el = gl.domElement.parentElement ?? gl.domElement
    const st = s.current
    const down = (e) => {
      if (!lookActive() || inputBlocked() || e.button !== 0) return
      st.dragging = true
      st.lastX = st.downX = e.clientX
      st.lastY = st.downY = e.clientY
    }
    const move = (e) => {
      if (!st.dragging) return
      const dx = e.clientX - st.lastX
      const dy = e.clientY - st.lastY
      st.lastX = e.clientX
      st.lastY = e.clientY
      // "Grab the world": drag right → the view turns left, like a touch screen
      st.yaw += dx * LOOK_SPEED
      st.pitch = THREE.MathUtils.clamp(st.pitch + dy * LOOK_SPEED, st.basePitch - PITCH_RANGE, st.basePitch + PITCH_RANGE)
    }
    // A real drag (not a click) must not click whatever the pointer ends on (door, monitor…):
    // swallow the click that follows, before R3F's canvas listener sees it
    const up = (e) => {
      if (st.dragging && Math.hypot(e.clientX - st.downX, e.clientY - st.downY) > 6) st.swallowClick = true
      st.dragging = false
    }
    const click = (e) => {
      if (!st.swallowClick) return
      st.swallowClick = false
      e.stopPropagation()
      e.preventDefault()
    }
    const wheel = (e) => {
      if (!lookActive() || inputBlocked()) return
      st.fov = THREE.MathUtils.clamp((st.fov ?? camera.fov) + e.deltaY * FOV_STEP, FOV_MIN, FOV_MAX)
    }
    el.addEventListener('pointerdown', down)
    window.addEventListener('pointermove', move)
    window.addEventListener('pointerup', up)
    el.addEventListener('wheel', wheel, { passive: true })
    window.addEventListener('click', click, true)
    return () => {
      window.removeEventListener('click', click, true)
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointermove', move)
      window.removeEventListener('pointerup', up)
      el.removeEventListener('wheel', wheel)
    }
  }, [gl, camera])

  // Walk keys
  useEffect(() => {
    const st = s.current
    const onDown = (e) => {
      if (!WALK_KEYS.has(e.code) || e.ctrlKey || e.metaKey || e.altKey || isTyping(e.target)) return
      if (!lookActive() || inputBlocked()) return
      if (e.code.startsWith('Arrow')) e.preventDefault()
      st.keys.add(e.code)
    }
    const onUp = (e) => st.keys.delete(e.code)
    const clear = () => st.keys.clear()
    window.addEventListener('keydown', onDown)
    window.addEventListener('keyup', onUp)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', onDown)
      window.removeEventListener('keyup', onUp)
      window.removeEventListener('blur', clear)
    }
  }, [])

  useFrame((state, delta) => {
    const { camera: cam, controls } = state // mutate via the frame state (lint: no hook-value mutation)
    const st = s.current
    if (!lookActive()) {
      st.active = false
      st.dragging = false
      st.keys.clear()
      return
    }
    // (Re)entering: face controls.target (the initial look-at, or wherever a glide left it)
    if (!st.active) {
      if (!controls) return // OrbitControls (makeDefault) not registered yet — its target is the initial look-at
      dir.copy(controls.target).sub(cam.position).normalize()
      st.yaw = Math.atan2(-dir.x, -dir.z)
      st.pitch = Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1))
      // The very first activation is the default view: its tilt + eye height become the locks
      if (st.basePitch == null) {
        st.basePitch = st.pitch
        st.eyeY = cam.position.y
      }
      st.pitch = THREE.MathUtils.clamp(st.pitch, st.basePitch - PITCH_RANGE, st.basePitch + PITCH_RANGE)
      st.fov = cam.fov
      st.active = true
    }

    let moved = st.dragging
    // Walk (relative to where you're facing, flat on the floor)
    if (st.keys.size && !inputBlocked()) {
      const k = st.keys
      const f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0)
      const r = (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) - (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0)
      if (f || r) {
        const len = Math.hypot(f, r)
        const step = (WALK_SPEED * Math.min(delta, 0.05)) / len
        const sin = Math.sin(st.yaw)
        const cos = Math.cos(st.yaw)
        const nx = cam.position.x + (-sin * f + cos * r) * step
        const nz = cam.position.z + (-cos * f - sin * r) * step
        // Per axis, so you slide along furniture instead of sticking to it
        const wasIn = inObstacle(cam.position.x, cam.position.z)
        if (wasIn || !inObstacle(nx, cam.position.z)) cam.position.x = nx
        if (wasIn || !inObstacle(cam.position.x, nz)) cam.position.z = nz
        moved = true
      }
    }
    // Never outside the walls (also catches poses handed back by other camera moves)
    cam.position.x = THREE.MathUtils.clamp(cam.position.x, BOUNDS.x0, BOUNDS.x1)
    cam.position.z = THREE.MathUtils.clamp(cam.position.z, BOUNDS.z0, BOUNDS.z1)
    cam.position.y = st.eyeY

    cam.rotation.set(st.pitch, st.yaw, 0, 'YXZ')
    if (st.fov != null && Math.abs(cam.fov - st.fov) > 0.01) {
      cam.fov = THREE.MathUtils.damp(cam.fov, st.fov, 10, delta)
      cam.updateProjectionMatrix()
      moved = true
    }

    // Keep the (disabled) OrbitControls' target 1 m ahead of the eyes for CameraRig
    if (controls) {
      cam.getWorldDirection(dir)
      controls.target.copy(cam.position).add(dir)
    }
    if (moved) state.performance.regress() // AdaptiveDpr: lower res while moving
  })

  return null
}
