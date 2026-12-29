/* Thapar campus golf cart (MULTIVERSE_PLAN.md Phase 2) — drivable outside the room.

   Split so the look can later be swapped for a .glb:
   - Physics: one dynamic Rapier body (box collider, frictionless — the driving model below
     owns all grip), only yaw rotation enabled so it can never tip over.
   - Visuals: <CartBody> (low-poly, flat-shaded) inside a chassis group that rolls / pitches,
     wheels that steer + spin, and pooled dust puffs in world space.

   Arcade driving (every frame, frame-rate independent):
   forward speed from throttle / brake / coast, lateral (sideways) velocity damped away for
   grip (less while drifting), yaw rate from speed-sensitive steering (inverted in reverse).
   Keys only work in OUTSIDE_ROOM and never while a modal / input has focus:
   W/↑ drive · S/↓ brake + reverse · A/D ←/→ steer · Space handbrake drift · Shift boost ·
   R back to the parking pad.
   Live position / velocity go to `cartTelemetry` (a plain object, no React re-renders) for
   CameraRig's follow camera. */

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RigidBody, CuboidCollider, BallCollider, useRapier, useBeforePhysicsStep } from '@react-three/rapier'
import * as THREE from 'three'
import { useWorldStore, cartTelemetry, CART_SPAWN } from '../store/useWorldStore'
import { useElectricalStore } from '../store/useElectricalStore'

const T = {
  accel: 6.5, // m/s² forward
  boostAccel: 10,
  maxSpeed: 9, // m/s (~32 km/h — it's a golf cart)
  boostMax: 14,
  reverseAccel: 4.5,
  reverseMax: 4,
  brake: 15,
  coast: 2.2, // rolling resistance with no pedal
  handbrake: 7,
  steerRate: 2.0, // yaw rad/s at full lock once moving
  steerFullAt: 3, // m/s where steering reaches full authority
  grip: 14, // lateral velocity damping rate (1/s)
  driftGrip: 2.2, // …while holding Space
}

const WHEEL_R = 0.27
const WHEEL_X = 0.6
const WHEEL_Z = 0.82
const MAX_STEER_ANGLE = 0.45 // visual front-wheel angle (rad)
// Colliders: a ball under the middle touches the ground (bottom = body origin), so the cart
// rides up ramps on its centre; the box (sides / walls) is raised clear of a 17° slope
// (half-length 1.28 × tan 17° ≈ 0.39 < 0.45)
const BALL_R = 0.45
const BOX = { half: [0.66, 0.2, 1.28], y: 0.65 }

const DRIVE_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'ShiftLeft', 'ShiftRight',
])
const isTyping = () => {
  const el = document.activeElement
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
}

// Scratch objects (no per-frame allocations)
const q = new THREE.Quaternion()
const fwd = new THREE.Vector3()
const vel = new THREE.Vector3()
const lat = new THREE.Vector3()
const tmp = new THREE.Vector3()
const side = new THREE.Vector3()
const nrm = new THREE.Vector3()
const dir = new THREE.Vector3()
const out = new THREE.Vector3()
const RAY_UP = 0.6 // ground probe starts this far above the body origin…
const RAY_LEN = 1.6 // …and looks this far down
const GROUND_SNAP = 0.15 // surface within this below the origin = grounded
const STICK = 0.5 // m/s pushed into the surface while grounded (stays glued over small bumps)
const UP = new THREE.Vector3(0, 1, 0)
const spawnQuat = new THREE.Quaternion()
const moveToward = (v, target, maxStep) => (Math.abs(target - v) <= maxStep ? target : v + Math.sign(target - v) * maxStep)

/* ---------------- Dust puffs: one InstancedMesh pool ---------------- */
const DUST_COUNT = 36
const DUST_LIFE = 0.7
const dustM = new THREE.Matrix4()
const dustS = new THREE.Vector3()
const dustQ = new THREE.Quaternion()

function makeDust() {
  const mesh = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshStandardMaterial({ color: '#e8dcc6', roughness: 1, flatShading: true, transparent: true, opacity: 0.5, depthWrite: false }),
    DUST_COUNT
  )
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
  mesh.frustumCulled = false // instances live anywhere in the world
  dustM.makeScale(0, 0, 0)
  for (let i = 0; i < DUST_COUNT; i++) mesh.setMatrixAt(i, dustM)
  return mesh
}
// Simulation state for the pool (kept in a ref — mutated every frame)
const makeDustSim = () => ({
  puffs: Array.from({ length: DUST_COUNT }, () => ({ t: DUST_LIFE, pos: new THREE.Vector3(), vel: new THREE.Vector3(), size: 0.3 })),
  next: 0,
  timer: 0,
  active: false,
})

/* ---------------- Low-poly cart body (swap for a .glb later) ---------------- */
function Box({ args, position, rotation, material }) {
  return (
    <mesh position={position} rotation={rotation} material={material}>
      <boxGeometry args={args} />
    </mesh>
  )
}

function CartBody({ m, tailRef }) {
  return (
    <group>
      {/* Chassis floor + white tub */}
      <Box args={[1.2, 0.14, 2.35]} position={[0, 0.38, 0]} material={m.dark} />
      <Box args={[1.32, 0.26, 2.45]} position={[0, 0.6, 0.05]} material={m.white} />
      {/* Front cowl, sloping down to the nose */}
      <Box args={[1.26, 0.34, 0.5]} position={[0, 0.86, 1.0]} rotation={[0.28, 0, 0]} material={m.white} />
      {/* Bumpers */}
      <Box args={[1.36, 0.12, 0.12]} position={[0, 0.44, 1.31]} material={m.dark} />
      <Box args={[1.36, 0.12, 0.12]} position={[0, 0.44, -1.22]} material={m.dark} />
      {/* Warm headlights + red taillights (brighten when braking / reversing) */}
      {[-1, 1].map((s) => (
        <group key={s}>
          <Box args={[0.2, 0.09, 0.03]} position={[s * 0.4, 0.82, 1.245]} rotation={[0.28, 0, 0]} material={m.head} />
          {/* both lamps share m.tail; the ref on one is the handle for the brake glow */}
          <mesh ref={s === 1 ? tailRef : undefined} position={[s * 0.5, 0.62, -1.185]} material={m.tail}>
            <boxGeometry args={[0.16, 0.1, 0.03]} />
          </mesh>
        </group>
      ))}
      {/* Dashboard + steering wheel (right-hand drive, India) */}
      <Box args={[1.15, 0.14, 0.22]} position={[0, 1.0, 0.78]} material={m.dark} />
      <mesh position={[-0.3, 1.08, 0.63]} rotation={[-0.6, 0, 0]} material={m.dark}>
        <cylinderGeometry args={[0.018, 0.018, 0.3, 8]} />
      </mesh>
      <mesh position={[-0.3, 1.2, 0.55]} rotation={[-0.6, 0, 0]} material={m.dark}>
        <torusGeometry args={[0.15, 0.022, 6, 16]} />
      </mesh>
      {/* Bench seats: front faces forward, rear faces backward, back to back */}
      <Box args={[1.1, 0.12, 0.5]} position={[0, 0.79, 0.25]} material={m.seat} />
      <Box args={[1.1, 0.12, 0.45]} position={[0, 0.79, -0.62]} material={m.seat} />
      <Box args={[1.22, 0.56, 0.14]} position={[0, 1.0, -0.14]} material={m.white} />
      <Box args={[1.08, 0.42, 0.07]} position={[0, 1.04, -0.04]} rotation={[-0.08, 0, 0]} material={m.seat} />
      <Box args={[1.08, 0.42, 0.07]} position={[0, 1.04, -0.245]} rotation={[0.08, 0, 0]} material={m.seat} />
      {/* Windshield: tilted frame + tinted glass */}
      {[-1, 1].map((s) => (
        <Box key={s} args={[0.05, 1.0, 0.05]} position={[s * 0.62, 1.31, 0.9]} rotation={[-0.12, 0, 0]} material={m.white} />
      ))}
      <mesh position={[0, 1.33, 0.9]} rotation={[-0.12, 0, 0]} material={m.glass}>
        <planeGeometry args={[1.18, 0.86]} />
      </mesh>
      {/* Rear roof pillars */}
      {[-1, 1].map((s) => (
        <Box key={s} args={[0.05, 1.08, 0.05]} position={[s * 0.62, 1.27, -1.0]} material={m.white} />
      ))}
      {/* Roof canopy (slightly crowned) */}
      <Box args={[1.38, 0.06, 2.3]} position={[0, 1.82, -0.06]} material={m.white} />
      <Box args={[1.2, 0.03, 2.15]} position={[0, 1.86, -0.06]} material={m.white} />
    </group>
  )
}

function Wheel({ m, spinRef }) {
  return (
    <group ref={spinRef}>
      <mesh rotation={[0, 0, Math.PI / 2]} material={m.tire}>
        <cylinderGeometry args={[WHEEL_R, WHEEL_R, 0.2, 10]} />
      </mesh>
      <mesh rotation={[0, 0, Math.PI / 2]} material={m.hub}>
        <cylinderGeometry args={[0.12, 0.12, 0.21, 8]} />
      </mesh>
      {/* a spoke bar so the spin reads */}
      <Box args={[0.215, 0.04, 0.2]} position={[0, 0, 0]} material={m.dark} />
    </group>
  )
}

export default function GolfCart({ blocked }) {
  const body = useRef()
  const chassis = useRef()
  const tilt = useRef() // follows the ground's slope (ramps)
  const ray = useRef(null)
  const { rapier } = useRapier()
  const steerL = useRef()
  const steerR = useRef()
  const spins = [useRef(), useRef(), useRef(), useRef()]
  const tailRef = useRef()
  const keys = useRef(new Set())
  // Shared between the physics step (writes) and the visual frame (reads)
  const st = useRef({
    steer: 0, spin: 0, roll: 0, pitch: 0, slopePitch: 0, slopeRoll: 0,
    fs: 0, yawRate: 0, braking: false, accelerating: false, hb: false, boost: false, latSpeed: 0,
    grounded: true, normal: new THREE.Vector3(0, 1, 0),
  })
  const blockedRef = useRef(blocked)
  useEffect(() => {
    blockedRef.current = blocked
  }, [blocked])

  const m = useMemo(
    () => ({
      white: new THREE.MeshStandardMaterial({ color: '#f2f0ea', roughness: 0.55, flatShading: true }),
      dark: new THREE.MeshStandardMaterial({ color: '#3a3c41', roughness: 0.7, flatShading: true }),
      seat: new THREE.MeshStandardMaterial({ color: '#4a4d55', roughness: 0.85, flatShading: true }),
      tire: new THREE.MeshStandardMaterial({ color: '#232427', roughness: 0.9, flatShading: true }),
      hub: new THREE.MeshStandardMaterial({ color: '#c9cbcf', roughness: 0.4, flatShading: true }),
      glass: new THREE.MeshStandardMaterial({ color: '#9fb3c4', roughness: 0.1, transparent: true, opacity: 0.3, side: THREE.DoubleSide, depthWrite: false }),
      head: new THREE.MeshStandardMaterial({ color: '#fff1d6', emissive: '#ffcf8a', emissiveIntensity: 1.6, roughness: 0.3 }),
      tail: new THREE.MeshStandardMaterial({ color: '#b3161b', emissive: '#ff2a2a', emissiveIntensity: 0.5, roughness: 0.4 }),
    }),
    []
  )
  const dustObj = useMemo(() => makeDust(), [])
  const dustMesh = useRef()
  const dustSim = useRef(null)
  useEffect(
    () => () => {
      Object.values(m).forEach((mat) => mat.dispose())
      dustObj.geometry.dispose()
      dustObj.material.dispose()
    },
    [m, dustObj]
  )

  // Driving keys — only outside, never with a modal / book / diary / the campus map open or
  // while typing
  const canDrive = () => {
    const world = useWorldStore.getState()
    if (world.worldMode !== 'OUTSIDE_ROOM' || world.isMapOpen || blockedRef.current || isTyping()) return false
    const r = useElectricalStore.getState()
    return !r.isBookOpen && !r.isDiaryOpen
  }
  useEffect(() => {
    const down = (e) => {
      if (!canDrive() || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'KeyR') {
        if (!e.repeat) useWorldStore.getState().resetCart()
        return
      }
      if (!DRIVE_KEYS.has(e.code)) return
      e.preventDefault() // arrows / space must not scroll or "click" a focused button
      // A key still held from before the keys were cleared (e.g. W held through the map) only
      // auto-repeats — ignore it until it's pressed again
      if (e.repeat && !keys.current.has(e.code)) return
      keys.current.add(e.code)
    }
    const up = (e) => {
      keys.current.delete(e.code)
      if (e.code === 'Space' && useWorldStore.getState().worldMode === 'OUTSIDE_ROOM') e.preventDefault()
    }
    const clear = () => keys.current.clear()
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', clear)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', clear)
    }
  }, []) // canDrive only reads refs / store snapshots

  // Put the cart back on the pad (R key, or every time you go back inside)
  const resetSeq = useWorldStore((s) => s.cartResetSeq)
  useEffect(() => {
    const rb = body.current
    if (!rb) return
    const [x, y, z] = CART_SPAWN.position
    rb.setTranslation({ x, y, z }, true)
    rb.setRotation(spawnQuat.setFromAxisAngle(UP, CART_SPAWN.yaw), true) // read at reset time
    rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
    rb.setAngvel({ x: 0, y: 0, z: 0 }, true)
    keys.current.clear()
    st.current.steer = 0
    st.current.fs = 0
    cartTelemetry.position.set(x, y, z)
    cartTelemetry.velocity.set(0, 0, 0)
    cartTelemetry.speed = 0
    useWorldStore.getState().setParkedOnPad(true)
  }, [resetSeq])

  // Fast travel from the campus map: move the body itself to the place's arrival point (clear
  // ground, outside every trigger), facing the place, at rest; the camera snaps behind it
  const travelSeq = useWorldStore((s) => s.cartTravelSeq)
  useEffect(() => {
    const rb = body.current
    const target = useWorldStore.getState().cartTravelTarget
    if (!rb || !travelSeq || !target) return
    const y = CART_SPAWN.position[1]
    rb.setTranslation({ x: target.x, y, z: target.z }, true)
    rb.setRotation(spawnQuat.setFromAxisAngle(UP, target.yaw), true)
    rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
    rb.setAngvel({ x: 0, y: 0, z: 0 }, true)
    keys.current.clear()
    st.current.steer = 0
    st.current.fs = 0
    cartTelemetry.position.set(target.x, y, target.z)
    cartTelemetry.velocity.set(0, 0, 0)
    cartTelemetry.speed = 0
    cartTelemetry.yaw = target.yaw
    cartTelemetry.snapCamera = true
    // Arrivals are never on the pad or a kiosk pad (the sensors' exit events follow anyway)
    const world = useWorldStore.getState()
    world.setParkedOnPad(false)
    world.setActiveCampusZone(null)
  }, [travelSeq])

  /* ---- Driving model: runs inside Rapier's fixed physics step (frame-rate independent) ----
     Grounded (probe hits the surface just below): velocity lives in the surface's plane —
     forward speed along the slope, sideways slide damped, a small push into the surface keeps
     it glued — so ramps don't drag the cart back. Airborne: horizontal control + gravity. */
  useBeforePhysicsStep((w) => {
    const rb = body.current
    if (!rb) return
    const store = useWorldStore.getState()
    if (store.worldMode === 'IN_ROOM') return // (the world is paused anyway)
    const dt = w.timestep
    const s = st.current
    if (!canDrive()) keys.current.clear()
    const k = keys.current
    const fwdKey = k.has('KeyW') || k.has('ArrowUp')
    const backKey = k.has('KeyS') || k.has('ArrowDown')
    const left = k.has('KeyA') || k.has('ArrowLeft')
    const right = k.has('KeyD') || k.has('ArrowRight')
    const hb = k.has('Space')
    const boost = k.has('ShiftLeft') || k.has('ShiftRight')
    if (fwdKey || backKey) store.markDriven()

    const lv = rb.linvel()
    const r = rb.rotation()
    const p = rb.translation()
    q.set(r.x, r.y, r.z, r.w)
    fwd.set(0, 0, 1).applyQuaternion(q)
    fwd.y = 0
    fwd.normalize()

    // Ground probe: fixed geometry only — not the cart, not sensor boxes (the parking / kiosk pad
    // sensors are 1.2 m tall, so the probe used to start inside them and get a zero normal), not
    // loose bollards
    if (!ray.current) ray.current = new rapier.Ray({ x: 0, y: 0, z: 0 }, { x: 0, y: -1, z: 0 })
    ray.current.origin = { x: p.x, y: p.y + RAY_UP, z: p.z }
    const probeFlags = rapier.QueryFilterFlags.EXCLUDE_SENSORS | rapier.QueryFilterFlags.EXCLUDE_DYNAMIC
    const hit = w.castRayAndGetNormal(ray.current, RAY_LEN, true, probeFlags, undefined, undefined, rb)
    const toi = hit ? (hit.timeOfImpact ?? hit.toi) : Infinity
    const grounded = toi < RAY_UP + GROUND_SNAP
    if (hit) s.normal.set(hit.normal.x, hit.normal.y, hit.normal.z)
    else s.normal.set(0, 1, 0)
    s.grounded = !!hit && toi < RAY_UP + 0.6 // for the visual tilt (a bit more forgiving)

    // Motion split into forward / sideways in the driving plane
    if (grounded) {
      nrm.copy(s.normal)
      dir.copy(fwd).addScaledVector(nrm, -fwd.dot(nrm)).normalize() // forward along the slope
      vel.set(lv.x, lv.y, lv.z)
      vel.addScaledVector(nrm, -vel.dot(nrm)) // tangent part only
    } else {
      dir.copy(fwd)
      vel.set(lv.x, 0, lv.z)
    }
    let fs = vel.dot(dir) // forward speed (negative = reversing)
    lat.copy(vel).addScaledVector(dir, -fs) // sideways slide

    // Longitudinal: throttle / brake / reverse / coast.
    // Braking against the motion may cross zero within the step and start pulling the other way.
    // (It used to clamp at exactly 0: whenever something pushed the cart back a little every
    // step — gravity on an uphill ramp, or any slope / ramp edge / loose prop it rests against —
    // the next step's speed came back slightly negative, so W braked to 0 forever and the cart
    // never moved: "forward doesn't work, back up first". Same trap for S facing downhill.)
    let braking = false
    if (fwdKey && !backKey) {
      const max = boost ? T.boostMax : T.maxSpeed
      const acc = boost ? T.boostAccel : T.accel
      if (fs < 0) {
        fs += T.brake * dt
        if (fs > 0) fs = Math.min(fs, acc * dt)
        braking = fs < 0
      } else fs = fs < max ? Math.min(max, fs + acc * dt) : moveToward(fs, max, T.coast * dt)
    } else if (backKey && !fwdKey) {
      if (fs > 0) {
        fs -= T.brake * dt
        if (fs < 0) fs = Math.max(fs, -T.reverseAccel * dt)
        braking = fs > 0
      } else fs = Math.max(-T.reverseMax, fs - T.reverseAccel * dt)
    } else fs = moveToward(fs, 0, T.coast * dt)
    if (hb) {
      fs = moveToward(fs, 0, T.handbrake * dt)
      braking = braking || Math.abs(fs) > 0.5
    }
    // Campus map open: no input (keys cleared above) and the cart brakes to a stop
    if (store.isMapOpen) {
      fs = moveToward(fs, 0, T.brake * dt)
      braking = Math.abs(fs) > 0.05
    }

    // Lateral grip: kill the sideways slide (less while drifting)
    lat.multiplyScalar(Math.exp(-(hb ? T.driftGrip : T.grip) * dt))

    // Speed-sensitive steering, inverted in reverse
    const steerIn = (left ? 1 : 0) - (right ? 1 : 0) // +yaw = turn left (local +X is the cart's left)
    s.steer = THREE.MathUtils.damp(s.steer, steerIn, 10, dt)
    const speedAbs = Math.abs(fs)
    const authority = THREE.MathUtils.clamp(speedAbs / T.steerFullAt, 0, 1) * (1 - 0.35 * THREE.MathUtils.clamp(speedAbs / T.boostMax, 0, 1))
    const yawRate = s.steer * T.steerRate * authority * Math.sign(fs) * (hb ? 1.45 : 1)

    if (grounded) {
      out.copy(dir).multiplyScalar(fs).add(lat).addScaledVector(nrm, -STICK)
    } else {
      out.copy(dir).multiplyScalar(fs).add(lat)
      out.y = lv.y // airborne: gravity owns the vertical
    }
    rb.setLinvel(out, true)
    rb.setAngvel({ x: 0, y: yawRate, z: 0 }, true)

    // Hand-off to the visuals + the follow camera (plain objects, no React state)
    s.fs = fs
    s.yawRate = yawRate
    s.braking = braking
    s.accelerating = fwdKey && !braking && fs > 0 && fs < (boost ? T.boostMax : T.maxSpeed) - 0.3
    s.hb = hb
    s.boost = boost
    s.latSpeed = lat.length()
    cartTelemetry.position.set(p.x, p.y, p.z)
    cartTelemetry.velocity.copy(out)
    cartTelemetry.speed = speedAbs
    cartTelemetry.yaw = Math.atan2(fwd.x, fwd.z) // heading (forward = (sin yaw, cos yaw)), for the map
    cartTelemetry.ready = true
  })

  /* ---- Visuals (every rendered frame): slope tilt, roll / pitch, wheels, lights, dust ---- */
  useFrame((_, delta) => {
    const rb = body.current
    if (!rb) return
    if (useWorldStore.getState().worldMode === 'IN_ROOM') return
    const dt = Math.min(delta, 1 / 30)
    const s = st.current
    const r = rb.rotation()
    const p = rb.translation()
    q.set(r.x, r.y, r.z, r.w)
    fwd.set(0, 0, 1).applyQuaternion(q)
    fwd.y = 0
    fwd.normalize()
    const fs = s.fs
    const speedAbs = Math.abs(fs)
    const { braking, accelerating, hb, boost, yawRate } = s

    // Tilt with the ground (ramps): nose up when the surface rises ahead, lean with side slope
    let slopePitch = 0
    let slopeRoll = 0
    if (s.grounded) {
      const n = s.normal
      side.set(1, 0, 0).applyQuaternion(q) // the cart's left (local +X)
      slopePitch = Math.atan2(n.x * fwd.x + n.z * fwd.z, n.y)
      slopeRoll = -Math.atan2(n.x * side.x + n.z * side.z, n.y)
    }
    s.slopePitch = THREE.MathUtils.damp(s.slopePitch, slopePitch, s.grounded ? 10 : 3, dt)
    s.slopeRoll = THREE.MathUtils.damp(s.slopeRoll, slopeRoll, s.grounded ? 10 : 3, dt)
    if (tilt.current) tilt.current.rotation.set(s.slopePitch, 0, s.slopeRoll)

    // Secondary motion
    const targetRoll = THREE.MathUtils.clamp(yawRate * speedAbs * 0.012, -0.08, 0.08) // lean out of the turn
    const targetPitch = braking ? 0.045 : accelerating ? (boost ? -0.05 : -0.03) : 0 // squat / dive
    s.roll = THREE.MathUtils.damp(s.roll, targetRoll, 6, dt)
    s.pitch = THREE.MathUtils.damp(s.pitch, targetPitch, 6, dt)
    if (chassis.current) chassis.current.rotation.set(s.pitch, 0, s.roll)
    s.spin += (fs / WHEEL_R) * dt
    spins.forEach((ref) => ref.current && (ref.current.rotation.x = s.spin))
    const wheelAngle = s.steer * MAX_STEER_ANGLE
    if (steerL.current) steerL.current.rotation.y = wheelAngle
    if (steerR.current) steerR.current.rotation.y = wheelAngle
    if (tailRef.current) tailRef.current.material.emissiveIntensity = braking || fs < -0.2 ? 2.6 : 0.5

    // ---- Dust behind the rear wheels (hard acceleration / drifting) ----
    const drifting = (hb && speedAbs > 3) || s.latSpeed > 1.2
    const kicking = (accelerating && speedAbs < 6) || drifting || (boost && accelerating)
    if (!dustSim.current) dustSim.current = makeDustSim()
    const dust = dustSim.current
    const dustInst = dustMesh.current
    dust.timer -= dt
    if (kicking && dust.timer <= 0) {
      dust.timer = 0.045
      for (const sx of [-1, 1]) {
        const puff = dust.puffs[dust.next]
        dust.next = (dust.next + 1) % DUST_COUNT
        tmp.set(sx * WHEEL_X, 0.12, -WHEEL_Z - 0.15).applyQuaternion(q)
        puff.pos.set(p.x + tmp.x, p.y + tmp.y, p.z + tmp.z)
        puff.vel.copy(fwd).multiplyScalar(-0.6 - Math.random() * 0.6).add(tmp.set((Math.random() - 0.5) * 0.8, 0.5 + Math.random() * 0.4, (Math.random() - 0.5) * 0.8))
        puff.size = 0.18 + Math.random() * 0.14
        puff.t = 0
      }
      dust.active = true
    }
    if (dust.active && dustInst) {
      let any = false
      for (let i = 0; i < DUST_COUNT; i++) {
        const d = dust.puffs[i]
        if (d.t >= DUST_LIFE) continue
        d.t += dt
        any = true
        d.pos.addScaledVector(d.vel, dt)
        const life = d.t / DUST_LIFE
        const sc = life >= 1 ? 0 : d.size * (0.6 + life * 1.6) * (1 - life * life) // grow, then shrink away
        dustS.setScalar(sc)
        dustM.compose(d.pos, dustQ, dustS)
        dustInst.setMatrixAt(i, dustM)
      }
      dustInst.instanceMatrix.needsUpdate = true
      dust.active = any
    }
  })

  return (
    <>
      <RigidBody
        ref={body}
        type="dynamic"
        colliders={false}
        position={CART_SPAWN.position}
        rotation={[0, CART_SPAWN.yaw, 0]}
        enabledRotations={[false, true, false]}
        linearDamping={0.1}
        angularDamping={2}
        canSleep={false}
        name="golfCart"
      >
        {/* Frictionless (Min combine rule = 1): the driving model above owns all the grip */}
        <BallCollider args={[BALL_R]} position={[0, BALL_R, 0]} friction={0} frictionCombineRule={1} restitution={0} />
        <CuboidCollider args={BOX.half} position={[0, BOX.y, 0]} friction={0} frictionCombineRule={1} restitution={0} />

        {/* ---- Visuals (tilt = ground slope; chassis = roll / pitch from driving) ---- */}
        <group ref={tilt}>
        <group ref={chassis}>
          <CartBody m={m} tailRef={tailRef} />
        </group>
        {[
          [WHEEL_X, WHEEL_Z, steerL, 0],
          [-WHEEL_X, WHEEL_Z, steerR, 1],
          [WHEEL_X, -WHEEL_Z, null, 2],
          [-WHEEL_X, -WHEEL_Z, null, 3],
        ].map(([x, z, steerRef, i]) => (
          <group key={i} position={[x, WHEEL_R, z]} ref={steerRef ?? undefined}>
            <Wheel m={m} spinRef={spins[i]} />
          </group>
        ))}
        </group>
      </RigidBody>
      <primitive ref={dustMesh} object={dustObj} name="cartDust" />
    </>
  )
}
