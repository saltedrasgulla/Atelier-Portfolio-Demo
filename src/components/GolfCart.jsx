/* Thapar campus golf cart (MULTIVERSE_PLAN.md Phase 2) — drivable outside the room.

   Split so the look can later be swapped for a .glb:
   - Physics: one dynamic Rapier body (chamfered chassis hull, frictionless — the driving model
     below owns all grip) standing on four independent wheels: each tyre is cast down on its own
     and pushes its corner up through a stiff spring + damper (SPRING), so the cart pitches, rolls
     and bumps tyre by tyre over steps (since 2027-01-01; before: a ball under the middle).
   - Visuals: <CartBody> (low-poly, flat-shaded) inside a chassis group that rolls / pitches,
     wheels that steer, spin + ride up / down on their springs, and pooled dust puffs in world space.

   Arcade driving (every frame, frame-rate independent):
   forward speed from throttle / brake / coast, lateral (sideways) velocity damped away for
   grip (less while drifting), yaw rate from speed-sensitive steering (inverted in reverse).
   Automatic gearbox (GEARS): pull per gear, a short cut at each shift, first gear only on steep
   slopes (stairs), where it also holds the cart back.
   Keys only work in OUTSIDE_ROOM and never while a modal / input has focus:
   W/↑ drive · S/↓ brake + reverse · A/D ←/→ steer · Space handbrake drift · Shift boost ·
   R back to the parking pad (on the running track or during a race: lap from the start).
   Live position / velocity go to `cartTelemetry` (a plain object, no React re-renders) for
   CameraRig's follow camera. */

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RigidBody, ConvexHullCollider, useRapier, useBeforePhysicsStep, interactionGroups } from '@react-three/rapier'
import * as THREE from 'three'
import { asLamp } from '../utils/campusSkyShader'
import LightPool from './LightPool'
import { useWorldStore, cartTelemetry, CART_SPAWN } from '../store/useWorldStore'
import { useElectricalStore } from '../store/useElectricalStore'
import { useRaceStore, raceCart } from '../store/useRaceStore'
import { CART_GROUP } from '../utils/cartCovers'
import { railAssist, isOnTrack } from '../data/raceLayout'
import { NIRVANA_PARK_CONFIG as PARK, WALL_GROUP, inPark, parkGroundY } from './landmarks/nirvanaKit'

const RESPAWN_LIFT = 0.35 // m: R drops the cart from just above, clear of a slope under it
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

// Springs, one per wheel. Everything per unit of cart mass (the body weighs ~1.7 kg in Rapier).
const SPRING = {
  k: 110, // stiffness (1/s²): 4 × 110 = 440 → the body bounces at ~3.3 Hz, sags 4 cm
  bump: 3.2, // damping while the wheel is pushed up (1/s)…
  rebound: 4.2, // …and while it drops back
  up: 0.3, // wheel travel above its rest place…
  stop: 0.13, // …with the bump stop from here on
  stopK: 420,
  droop: 0.16, // travel below it
  dropSpeed: 2.6, // m/s a hanging tyre falls at: off a step it drops, then lands
  maxVel: 3.5, // spring speed the damper sees at most (sharp edges)
  pitchR2: 0.5, // radius of gyration² (m²): pitch, roll
  rollR2: 0.32,
}
const TYRE_HALF_W = 0.07 // cast width, a little inside the chassis hull so walls never count as ground
const TYRE_GROUPS = interactionGroups([...Array(16).keys()], [...Array(16).keys()].filter((g) => g !== WALL_GROUP)) // all but Nirvana Park's path walls and the theatre's walls + railings
const GRAVITY = 18 // the exterior world's (App.jsx), applied by the driving model: the body's own gravityScale is 0
const MAX_TILT = { pitch: 0.75, roll: 0.45 } // rad; pushed back beyond these (the cart never tips over)
const CART_MASS = 1.73
const SCRAPE = { speed: 7.5, slow: 30 } // along a race guardrail: down to this speed (m/s), this fast (m/s²)
// Nirvana Park's lake, at full depth: share of the top speed and the pull left, extra slowing (m/s²), sideways grip
const WATER = { speed: 0.62, pull: 0.85, drag: 7, grip: 7 }
// Nose against a wall on an uphill slope: the speed the wall takes away would come out as lift and the cart
// reared up it. From this slope (sin), when a step loses more than half its speed: push level for `time` s
const STALL = { slope: 0.08, time: 0.2 }
const REBOUND = { time: 0.34, grip: 0.8 } // off the race's rubber tyres: no pedals, sliding freely this long

// Automatic gearbox: up to `max` m/s in each gear, `pull` × the accel above, `drag` × the coast
const GEARS = [
  { max: 3, pull: 1.35, drag: 1.7 },
  { max: 6, pull: 1.1, drag: 1.2 },
  { max: 9.5, pull: 0.85, drag: 1 },
  { max: Infinity, pull: 0.75, drag: 0.8 },
]
const SHIFT = { time: 0.14, down: 0.72 } // pull cut while shifting; back down below this share of the lower gear's max
const LOW = { slope: 0.27, speed: 2.3, hold: 9 } // steeper than this (sin): first gear, held to `speed` m/s

// Chassis hull [half width, y, half length]: short at the bottom so its ends clear stair noses
const HULL = new Float32Array(
  [[0.7, 0.42, 0.75], [0.7, 0.66, 1.28], [0.7, 0.88, 1.28]].flatMap(([x, y, z]) => [x, y, z, -x, y, z, x, y, -z, -x, y, -z])
)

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
const up = new THREE.Vector3()
const dir = new THREE.Vector3()
const out = new THREE.Vector3()
const spin = new THREE.Vector3()
const point = new THREE.Vector3()
const castQ = new THREE.Quaternion()
const AXLE = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2) // Rapier cylinders stand on Y; wheels turn on X
const WHEELS = [[WHEEL_X, WHEEL_Z], [-WHEEL_X, WHEEL_Z], [WHEEL_X, -WHEEL_Z], [-WHEEL_X, -WHEEL_Z]]
const resetSprings = (s) => {
  s.comp.fill(0)
  s.down.fill(true)
  s.fs = 0
  s.steer = 0
  s.gear = 0
  s.shift = 0
  s.slope = 0
  s.rebound = 0
  s.stall = 0
  s.push = 0
  s.pitchRate = 0
}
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
  const tyre = useRef(null) // the cast shape
  const wheels = [useRef(), useRef(), useRef(), useRef()] // ride height
  const { rapier } = useRapier()
  const steerL = useRef()
  const steerR = useRef()
  const spins = [useRef(), useRef(), useRef(), useRef()]
  const tailRef = useRef()
  const keys = useRef(new Set())
  // Shared between the physics step (writes) and the visual frame (reads)
  const st = useRef({
    steer: 0, spin: 0, roll: 0, pitch: 0,
    fs: 0, yawRate: 0, braking: false, accelerating: false, hb: false, boost: false, latSpeed: 0,
    comp: [0, 0, 0, 0], down: [true, true, true, true], ride: [0, 0, 0, 0], // springs: compression (m, + = pushed up), tyre on the ground, drawn height
    gear: 0, shift: 0, slope: 0, landed: 0, rebound: 0,
    stall: 0, push: 0, pitchRate: 0, // against a wall uphill; last step's speed along the ground + pitch rate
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
      head: asLamp(new THREE.MeshStandardMaterial({ color: '#fff1d6', emissive: '#ffcf8a', emissiveIntensity: 1.6, roughness: 0.3 })),
      tail: asLamp(new THREE.MeshStandardMaterial({ color: '#b3161b', emissive: '#ff2a2a', emissiveIntensity: 0.5, roughness: 0.4 })),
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
  // while typing, and the first time out only once the driving controls card is closed
  const canDrive = () => {
    const world = useWorldStore.getState()
    if (world.worldMode !== 'OUTSIDE_ROOM' || world.isMapOpen || !world.hasSeenCampusControls || blockedRef.current || isTyping()) return false
    const r = useElectricalStore.getState()
    return !r.isBookOpen && !r.isDiaryOpen
  }
  useEffect(() => {
    const down = (e) => {
      if (!canDrive() || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.code === 'KeyR') {
        if (e.repeat) return
        const race = useRaceStore.getState()
        const p = cartTelemetry.position
        if (race.raceState !== 'IDLE' || race.podiumRank !== null || isOnTrack(p.x, p.z)) race.restartRace()
        else useWorldStore.getState().resetCart()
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

  // Respawn: R = upright and at rest right where it is; going back inside = back on the pad
  const resetSeq = useWorldStore((s) => s.cartResetSeq)
  useEffect(() => {
    const rb = body.current
    if (!rb) return
    const at = rb.translation()
    const inPlace = useWorldStore.getState().cartResetInPlace && at.y > parkGroundY(at.x, at.z) - 1 // (below the ground: the pad)
    const [x, y, z] = inPlace ? [at.x, at.y + RESPAWN_LIFT, at.z] : CART_SPAWN.position
    const yaw = inPlace ? cartTelemetry.yaw : CART_SPAWN.yaw
    rb.setTranslation({ x, y, z }, true)
    rb.setRotation(spawnQuat.setFromAxisAngle(UP, yaw), true) // read at reset time
    rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
    rb.setAngvel({ x: 0, y: 0, z: 0 }, true)
    keys.current.clear()
    resetSprings(st.current)
    cartTelemetry.position.set(x, y, z)
    cartTelemetry.velocity.set(0, 0, 0)
    cartTelemetry.speed = 0
    cartTelemetry.wet = 0
    if (!inPlace) useWorldStore.getState().setParkedOnPad(true)
  }, [resetSeq])

  // Fast travel from the campus map: move the body itself to the place's arrival point (clear
  // ground, outside every trigger), facing the place, at rest; the camera snaps behind it
  const travelSeq = useWorldStore((s) => s.cartTravelSeq)
  useEffect(() => {
    const rb = body.current
    const target = useWorldStore.getState().cartTravelTarget
    if (!rb || !travelSeq || !target) return
    const y = CART_SPAWN.position[1] + (target.y ?? 0) // (y: dropped onto the race's winners' stage)
    rb.setTranslation({ x: target.x, y, z: target.z }, true)
    rb.setRotation(spawnQuat.setFromAxisAngle(UP, target.yaw), true)
    rb.setLinvel({ x: 0, y: 0, z: 0 }, true)
    rb.setAngvel({ x: 0, y: 0, z: 0 }, true)
    keys.current.clear()
    resetSprings(st.current)
    cartTelemetry.position.set(target.x, y, target.z)
    cartTelemetry.velocity.set(0, 0, 0)
    cartTelemetry.speed = 0
    cartTelemetry.wet = 0
    cartTelemetry.yaw = target.yaw
    cartTelemetry.snapCamera = target.snap !== false
    // Arrivals are never on the pad or a kiosk pad (the sensors' exit events follow anyway)
    const world = useWorldStore.getState()
    world.setParkedOnPad(false)
    world.setActiveCampusZone(null)
  }, [travelSeq])

  /* ---- Driving model: runs inside Rapier's fixed physics step (frame-rate independent) ----
     Each tyre is cast down from the top of its travel; its spring pushes the body up at that
     corner (heave + pitch + roll). Along the body's own forward / side axes the arcade model owns
     the speed and gravity only acts along its up axis, so ramps don't drag the cart back. All four tyres in the
     air: horizontal control + gravity. */
  useBeforePhysicsStep((w) => {
    const rb = body.current
    if (!rb) return
    const store = useWorldStore.getState()
    if (store.worldMode === 'IN_ROOM') return // (the world is paused anyway)
    const dt = w.timestep
    const s = st.current
    if (!canDrive()) keys.current.clear()
    // Race countdown: pedals + steering dead (keys held through it work from green on)
    const locked = raceCart.locked
    s.rebound = Math.max(0, s.rebound - dt)
    const pressed = (...codes) => !locked && codes.some((c) => keys.current.has(c))
    const fwdKey = s.rebound === 0 && pressed('KeyW', 'ArrowUp')
    const backKey = s.rebound === 0 && pressed('KeyS', 'ArrowDown')
    const left = pressed('KeyA', 'ArrowLeft')
    const right = pressed('KeyD', 'ArrowRight')
    const hb = pressed('Space')
    const boost = pressed('ShiftLeft', 'ShiftRight')
    if (fwdKey || backKey) store.markDriven()

    const lv = rb.linvel()
    // Hit the race's rubber tyres: leave them at the given speed along their normal
    if (raceCart.bounce) {
      const b = raceCart.bounce
      raceCart.bounce = null
      const add = b.speed - (lv.x * b.x + lv.z * b.z)
      lv.x += b.x * add
      lv.z += b.z * add
      s.rebound = REBOUND.time
    }
    const av = rb.angvel()
    const r = rb.rotation()
    const p = rb.translation()
    q.set(r.x, r.y, r.z, r.w)
    dir.set(0, 0, 1).applyQuaternion(q) // the body's own axes: forward, left, up
    side.set(1, 0, 0).applyQuaternion(q)
    up.set(0, 1, 0).applyQuaternion(q)
    fwd.set(dir.x, 0, dir.z).normalize() // heading

    s.stall = Math.max(0, s.stall - dt)
    if (dir.y > STALL.slope && s.push > 0.05 && lv.x * fwd.x + lv.z * fwd.z < s.push * 0.5) {
      s.stall = STALL.time
      lv.y = Math.min(lv.y, 0)
    }

    // Springs: fixed geometry only — not the cart, not sensor boxes, not loose bollards
    if (!tyre.current) tyre.current = new rapier.Cylinder(TYRE_HALF_W, WHEEL_R)
    const flags = rapier.QueryFilterFlags.EXCLUDE_SENSORS | rapier.QueryFilterFlags.EXCLUDE_DYNAMIC
    castQ.copy(q).multiply(AXLE)
    const down = { x: -up.x, y: -up.y, z: -up.z }
    let lift = 0
    let pitchAcc = 0
    let rollAcc = 0
    let touching = 0
    for (let i = 0; i < 4; i++) {
      const [x, z] = WHEELS[i]
      point.set(x, WHEEL_R + SPRING.up, z).applyQuaternion(q)
      point.set(p.x + point.x, p.y + point.y, p.z + point.z)
      const hit = w.castShape(point, castQ, down, tyre.current, 0, SPRING.up + SPRING.droop, true, flags, TYRE_GROUPS, undefined, rb)
      const toi = hit ? (hit.time_of_impact ?? hit.toi) : null
      const was = s.comp[i]
      // (toi 0 = the tyre started inside something: keep the last height)
      const ground = toi === null ? -SPRING.droop : toi <= 0 ? was : SPRING.up - toi
      const hang = was - SPRING.dropSpeed * dt
      const c = Math.max(ground, hang)
      const onGround = toi !== null && ground >= hang
      s.comp[i] = c
      if (onGround && !s.down[i]) s.landed = 0.12
      s.down[i] = onGround
      if (!onGround) continue
      touching++
      const cv = THREE.MathUtils.clamp((c - was) / dt, -SPRING.maxVel, SPRING.maxVel)
      const f = Math.max(0, GRAVITY / 4 + SPRING.k * c + SPRING.stopK * Math.max(0, c - SPRING.stop) + (cv > 0 ? SPRING.bump : SPRING.rebound) * cv)
      lift += f
      pitchAcc -= (z * f) / SPRING.pitchR2
      rollAcc += (x * f) / SPRING.rollR2
    }
    const grounded = touching > 0
    s.slope = THREE.MathUtils.damp(s.slope, grounded ? dir.y : 0, 8, dt)
    const steep = Math.abs(s.slope) > LOW.slope && !inPark(p.x, p.z) // (its banks and hill are smooth, no stairs)
    // Only the lake lies below the ground: how deep the wheels are in it
    const wet = THREE.MathUtils.clamp((PARK.waterSurfaceY - p.y) / PARK.waterDepth, 0, 1)
    const ease01 = (v) => 1 + (v - 1) * wet

    // Motion split into forward / sideways (/ up) in the driving plane
    vel.set(lv.x, lv.y, lv.z)
    let rise = 0
    if (grounded) {
      rise = vel.dot(up)
      vel.addScaledVector(up, -rise)
      rise += (lift - GRAVITY * up.y) * dt
    } else {
      dir.copy(fwd)
      vel.y = 0
    }
    let fs = vel.dot(dir) // forward speed (negative = reversing)
    lat.copy(vel).addScaledVector(dir, -fs) // sideways slide

    // Longitudinal: throttle / brake / reverse / coast.
    // Braking against the motion may cross zero within the step and start pulling the other way.
    // (It used to clamp at exactly 0: whenever something pushed the cart back a little every
    // step — gravity on an uphill ramp, or any slope / ramp edge / loose prop it rests against —
    // the next step's speed came back slightly negative, so W braked to 0 forever and the cart
    // never moved: "forward doesn't work, back up first". Same trap for S facing downhill.)
    // Gearbox: one gear at a time, no pull during the shift; steep = first gear
    const top = steep ? 0 : GEARS.length - 1
    s.shift = Math.max(0, s.shift - dt)
    const speedNow = Math.abs(fs)
    if (s.gear > top) s.gear = top
    else if (s.shift === 0) {
      if (s.gear < top && speedNow > GEARS[s.gear].max) {
        s.gear++
        s.shift = SHIFT.time
      } else if (s.gear > 0 && speedNow < GEARS[s.gear - 1].max * SHIFT.down) s.gear--
    }
    const gear = GEARS[s.gear]
    const pull = s.shift > 0 ? 0 : gear.pull * ease01(WATER.pull)
    let braking = false
    if (fwdKey && !backKey) {
      const max = (boost ? T.boostMax : T.maxSpeed) * ease01(WATER.speed)
      const acc = (boost ? T.boostAccel : T.accel) * pull
      if (fs < 0) {
        fs += T.brake * dt
        if (fs > 0) fs = Math.min(fs, acc * dt)
        braking = fs < 0
      } else fs = fs < max ? Math.min(max, fs + acc * dt) : moveToward(fs, max, (T.coast + WATER.drag * wet) * dt)
    } else if (backKey && !fwdKey) {
      if (fs > 0) {
        fs -= T.brake * dt
        if (fs < 0) fs = Math.max(fs, -T.reverseAccel * dt)
        braking = fs > 0
      } else fs = Math.max(-T.reverseMax, fs - T.reverseAccel * dt)
    } else fs = moveToward(fs, 0, (T.coast * gear.drag + 2 * wet) * dt)
    if (steep && Math.abs(fs) > LOW.speed) fs = moveToward(fs, Math.sign(fs) * LOW.speed, LOW.hold * dt) // engine braking
    if (hb) {
      fs = moveToward(fs, 0, T.handbrake * dt)
      braking = braking || Math.abs(fs) > 0.5
    }
    // Campus map open: no input (keys cleared above) and the cart brakes to a stop
    if (store.isMapOpen) {
      fs = moveToward(fs, 0, T.brake * dt)
      braking = Math.abs(fs) > 0.05
    }

    // Lateral grip: kill the sideways slide (less while drifting, hardly any off the tyres)
    lat.multiplyScalar(Math.exp(-(s.rebound > 0 ? REBOUND.grip : hb ? T.driftGrip : THREE.MathUtils.lerp(T.grip, WATER.grip, wet)) * dt))
    if (locked) {
      fs = 0
      lat.set(0, 0, 0)
    }

    // Speed-sensitive steering, inverted in reverse
    const steerIn = (left ? 1 : 0) - (right ? 1 : 0) // +yaw = turn left (local +X is the cart's left)
    s.steer = THREE.MathUtils.damp(s.steer, steerIn, 10, dt)
    const speedAbs = Math.abs(fs)
    const authority = THREE.MathUtils.clamp(speedAbs / T.steerFullAt, 0, 1) * (1 - 0.35 * THREE.MathUtils.clamp(speedAbs / T.boostMax, 0, 1))
    let yawRate = s.steer * T.steerRate * authority * Math.sign(fs) * (hb ? 1.45 : 1)
    // Racing: nose against a guardrail → swing along it, but scraping costs speed (no riding the rail on boost)
    const assist = fwdKey && useRaceStore.getState().raceState === 'RACING' ? railAssist(p.x, p.z, fwd.x, fwd.z) : 0
    if (assist !== 0) {
      yawRate += assist
      if (fs > SCRAPE.speed) fs = moveToward(fs, SCRAPE.speed, SCRAPE.slow * dt)
    }

    out.copy(s.stall > 0 ? fwd : dir).multiplyScalar(fs).add(lat)
    if (grounded) out.addScaledVector(up, rise)
    else out.y = lv.y - GRAVITY * dt // airborne: gravity owns the vertical
    rb.setLinvel(out, true)
    s.push = out.x * fwd.x + out.z * fwd.z

    // Pitch / roll from the springs (their own dampers settle them), pushed back past MAX_TILT and
    // eased level in the air; yaw from the steering, about the body's own up
    dir.set(0, 0, 1).applyQuaternion(q)
    spin.set(av.x, av.y, av.z)
    const pitch = -Math.asin(THREE.MathUtils.clamp(dir.y, -1, 1)) // + = nose down
    const roll = Math.asin(THREE.MathUtils.clamp(side.y, -1, 1)) // + = left side up
    const over = (v, max) => Math.sign(v) * Math.max(0, Math.abs(v) - max)
    const level = grounded ? 0 : 14
    const ease = Math.exp(-(grounded ? 1.5 : 3) * dt)
    const pitchNow = s.stall > 0 ? Math.max(spin.dot(side), s.pitchRate) : spin.dot(side) // (the wall can't tip the nose up)
    const pitchRate = (pitchNow + (pitchAcc - level * pitch - 160 * over(pitch, MAX_TILT.pitch)) * dt) * ease
    const rollRate = (spin.dot(dir) + (rollAcc - level * roll - 160 * over(roll, MAX_TILT.roll)) * dt) * ease
    s.pitchRate = THREE.MathUtils.clamp(pitchRate, -5, 5)
    spin.copy(side).multiplyScalar(s.pitchRate)
    spin.addScaledVector(dir, THREE.MathUtils.clamp(rollRate, -5, 5)).addScaledVector(up, yawRate)
    rb.setAngvel(spin, true)

    // Hand-off to the visuals + the follow camera (plain objects, no React state)
    s.fs = fs
    s.yawRate = yawRate
    s.braking = braking
    s.accelerating = fwdKey && !braking && fs > 0 && fs < (boost ? T.boostMax : T.maxSpeed) - 0.3
    s.hb = hb
    s.boost = boost
    s.latSpeed = lat.length()
    cartTelemetry.gear = fs < -0.2 ? 'R' : speedAbs < 0.2 && !fwdKey ? 'N' : String(s.gear + 1)
    cartTelemetry.position.set(p.x, p.y, p.z)
    cartTelemetry.velocity.copy(out)
    cartTelemetry.speed = speedAbs
    cartTelemetry.isBoosting = boost
    cartTelemetry.wet = wet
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

    // Wheels ride up / down on their springs
    wheels.forEach((ref, i) => {
      s.ride[i] = THREE.MathUtils.damp(s.ride[i], s.comp[i], 45, dt)
      if (ref.current) ref.current.position.y = WHEEL_R + s.ride[i]
    })

    // Secondary motion
    const targetRoll = THREE.MathUtils.clamp(yawRate * speedAbs * 0.012, -0.08, 0.08) // lean out of the turn
    const targetPitch = braking ? 0.045 : s.shift > 0 ? 0.02 : accelerating ? (boost ? -0.05 : -0.03) : 0 // squat / dive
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
    const kicking = (accelerating && speedAbs < 6) || drifting || (boost && accelerating) || s.landed > 0
    s.landed = Math.max(0, s.landed - dt)
    if (!dustSim.current) dustSim.current = makeDustSim()
    const dust = dustSim.current
    const dustInst = dustMesh.current
    dust.timer -= dt
    if (kicking && dust.timer <= 0 && cartTelemetry.wet < 0.05) {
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
        gravityScale={0}
        linearDamping={0.1}
        angularDamping={0}
        canSleep={false}
        name="golfCart"
      >
        {/* Frictionless (Min combine rule = 1): the driving model above owns all the grip */}
        <ConvexHullCollider args={[HULL]} collisionGroups={interactionGroups(CART_GROUP)} mass={CART_MASS} friction={0} frictionCombineRule={1} restitution={0} />

        {/* ---- Visuals (chassis = extra roll / pitch from driving) ---- */}
        <group ref={chassis}>
          <CartBody m={m} tailRef={tailRef} />
        </group>
        {/* headlights on the ground ahead, at night */}
        <LightPool position={[0, 0.035, 4]} size={[6, 9]} strength={0.6} color="#ffd795" />
        {WHEELS.map(([x, z], i) => (
          <group key={i} position={[x, WHEEL_R, z]} ref={wheels[i]}>
            <group ref={i === 0 ? steerL : i === 1 ? steerR : undefined}>
              <Wheel m={m} spinRef={spins[i]} />
            </group>
          </group>
        ))}
      </RigidBody>
      <primitive ref={dustMesh} object={dustObj} name="cartDust" />
    </>
  )
}
