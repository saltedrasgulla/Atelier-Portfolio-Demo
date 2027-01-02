/* The basketball court's chain-link fence (2027-01-02, Vibhu's brief): the dark green frame (posts, top
   and bottom rails) never moves; each bay's net is a panel of its own.
   - Normal bump: the net holds, flexes and rattles in its frame, its neighbours shiver along.
   - Hit hard (boost): that net pops out as a dynamic body, tumbles off ahead of the cart and leaves a gap
     you can drive through. Nets go back in with a cart reset: R, or going back to the room.
   - Costs nothing while whole: one fixed collider per bay, no dynamic bodies. All the numbers:
     COURT_FENCE_NET_CONFIG at the top of BasketballCourt.jsx.

   The hit is seen one physics step ahead (the cart's outline clipped against the fence line): Rapier stops
   the cart inside the step that first touches, so a net that only let go after the contact would have
   taken the cart's speed with it. The posts stay solid, and with 2.5 m bays a 1.4 m wide cart would meet
   one head-on in four hits out of ten, so a cart about to break through is slid sideways a little towards
   the free part of the bay (`postAssist`). */

import { memo, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { RigidBody, CuboidCollider, CylinderCollider, interactionGroups, useBeforePhysicsStep, useRapier } from '@react-three/rapier'
import { BASKETBALL as B } from '../../data/campusLayout'
import { useWorldStore, cartTelemetry } from '../../store/useWorldStore'
import { CART_GROUP } from '../../utils/cartCovers'
import { playNetBreak, playNetLand, playNetRattle } from '../../utils/sfx'

const FENCE_H = 3
const POST_STEP = 2.5
const POST_R = 0.05
const RAIL = 0.06
const NET = { y0: 0.05, y1: FENCE_H - 0.02, diamonds: 4 } // (diamonds per metre)
const NET_H = NET.y1 - NET.y0
const NET_Y = (NET.y0 + NET.y1) / 2
const WALL_HALF = 0.06 // a whole net's collider, half its thickness
const CART = { hw: 0.7, hl: 1.28 } // GolfCart's chassis hull
const AHEAD = 1.3 // how many physics steps ahead a hit is seen
const RETRIGGER = 0.25 // s before the same net rattles again
const NO_CART = interactionGroups([...Array(16).keys()], [...Array(16).keys()].filter((g) => g !== CART_GROUP))
const EVERYTHING = interactionGroups([...Array(16).keys()])

/* ---------------- Layout: runs (gate gap on the west side) → bays ---------------- */

const GATE = { z0: B.gateZ - B.gateW / 2, z1: B.gateZ + B.gateW / 2 }
// From (ax, az) along (tx, tz); (nx, nz) = across the fence, a net's own +z
const RUNS = [
  [B.x0, B.z0, B.x1, B.z0],
  [B.x1, B.z0, B.x1, B.z1],
  [B.x1, B.z1, B.x0, B.z1],
  [B.x0, B.z1, B.x0, GATE.z1],
  [B.x0, GATE.z0, B.x0, B.z0],
].map(([ax, az, bx, bz]) => {
  const len = Math.hypot(bx - ax, bz - az)
  const bays = Math.max(1, Math.round(len / POST_STEP))
  const tx = (bx - ax) / len
  const tz = (bz - az) / len
  return { ax, az, tx, tz, nx: -tz, nz: tx, len, bays, bay: len / bays, yaw: -Math.atan2(tz, tx), first: 0 }
})
RUNS.forEach((r, i) => (r.first = i ? RUNS[i - 1].first + RUNS[i - 1].bays : 0))
const at = (r, along) => [r.ax + r.tx * along, r.az + r.tz * along]
const PANELS = RUNS.flatMap((run) =>
  Array.from({ length: run.bays }, (_, k) => {
    const [x, z] = at(run, (k + 0.5) * run.bay)
    return { run, k, x, z }
  })
)
const POSTS = RUNS.flatMap((r) => Array.from({ length: r.bays + 1 }, (_, i) => at(r, i * r.bay)))
const COURT_MARGIN = 9 // m round the court where the cart is watched

/* ---------------- Net: texture + geometry ---------------- */

// One whole net: translucent green with diamond wires and its edge wire; mipmaps blend it to a tint from far away
function netTexture() {
  const D = 64 // px per diamond
  const across = POST_STEP * NET.diamonds
  const c = document.createElement('canvas')
  c.width = across * D
  c.height = Math.round(NET_H * NET.diamonds * D)
  const ctx = c.getContext('2d')
  ctx.fillStyle = 'rgba(46, 140, 82, 0.2)'
  ctx.fillRect(0, 0, c.width, c.height)
  ctx.strokeStyle = 'rgba(24, 92, 50, 0.95)'
  ctx.lineWidth = 3
  ctx.beginPath()
  for (let x = -c.height - D / 2; x < c.width + D; x += D) {
    ctx.moveTo(x, 0)
    ctx.lineTo(x + c.height, c.height)
    ctx.moveTo(x + c.height, 0)
    ctx.lineTo(x, c.height)
  }
  ctx.stroke()
  ctx.lineWidth = 12
  ctx.strokeRect(0, 0, c.width, c.height)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

// A flat sheet with two morphs, 1 m deep each: the whole net bulging, and a ripple with two halves opposed
function netGeometry(width) {
  const g = new THREE.PlaneGeometry(width, NET_H, 10, 10)
  const p = g.attributes.position
  const shape = (f) => {
    const a = new Float32Array(p.count * 3)
    for (let i = 0; i < p.count; i++) a[i * 3 + 2] = f(p.getX(i) / width + 0.5, p.getY(i) / NET_H + 0.5)
    return new THREE.BufferAttribute(a, 3)
  }
  const { sin, PI } = Math
  g.morphAttributes.position = [shape((u, v) => sin(PI * u) * sin(PI * v)), shape((u, v) => sin(2 * PI * u) * sin(3 * PI * v))]
  g.morphTargetsRelative = true
  return g
}

/* ---------------- Where the cart's outline meets a fence line ---------------- */

const corner = [0, 1, 2, 3].map(() => ({ d: 0, t: 0 }))
const hit = { min: 0, max: 0 }
// Outline at (d = across, t = along) with its heading (fd, ft): the stretch of fence it covers, or false
function coverage(d, t, fd, ft, band) {
  for (let i = 0; i < 4; i++) {
    const l = i < 2 ? CART.hl : -CART.hl
    const w = i === 0 || i === 3 ? CART.hw : -CART.hw
    corner[i].d = d + fd * l - ft * w
    corner[i].t = t + ft * l + fd * w
  }
  hit.min = Infinity
  hit.max = -Infinity
  const add = (v) => {
    hit.min = Math.min(hit.min, v)
    hit.max = Math.max(hit.max, v)
  }
  for (let i = 0; i < 4; i++) {
    const a = corner[i]
    const b = corner[(i + 1) % 4]
    if (Math.abs(a.d) <= band) add(a.t)
    for (let s = -1; s <= 1; s += 2) {
      const e = s * band
      if ((a.d - e) * (b.d - e) < 0) add(a.t + ((b.t - a.t) * (e - a.d)) / (b.d - a.d))
    }
  }
  return hit.max > hit.min
}

/* ---------------- A net that has come loose ---------------- */

const LooseNet = memo(function LooseNet({ geometry, material, width, launch, cfg }) {
  const collider = useRef()
  const age = useRef(0)
  const landed = useRef(0)
  // Clear of the cart while it flies (the cart is hardly heavier than a net); from then on it can be shoved about
  useFrame((_, delta) => {
    if (age.current === null) return
    age.current += delta
    const c = collider.current
    if (age.current < 0.9 || !c) return
    const p = c.translation()
    if (Math.hypot(p.x - cartTelemetry.position.x, p.z - cartTelemetry.position.z) < 3.2) return
    c.setCollisionGroups(EVERYTHING)
    age.current = null
  })
  const onHit = () => {
    const now = performance.now()
    if (now - landed.current < 260 || age.current === null) return
    landed.current = now
    playNetLand(1 - Math.min(0.7, age.current * 0.5))
  }
  return (
    <RigidBody
      type="dynamic"
      colliders={false}
      position={launch.position}
      rotation={[0, launch.yaw, 0]}
      linearVelocity={launch.velocity}
      angularVelocity={launch.spin}
      linearDamping={0.3}
      angularDamping={0.7}
      ccd
      name="courtNet"
      onCollisionEnter={onHit}
    >
      <CuboidCollider
        ref={collider}
        args={[width / 2 - 0.05, NET_H / 2 - 0.02, cfg.panelThickness / 2]}
        mass={cfg.panelMass}
        friction={0.7}
        restitution={0.18}
        collisionGroups={NO_CART}
      />
      <mesh args={[geometry, material]} />
    </RigidBody>
  )
})

/* ---------------- Fence ---------------- */

const spread = (k) => 1 + (Math.random() - 0.5) * k // no two hits alike

export default function CourtFence({ net: cfg, frameMaterial }) {
  const { rigidBodyStates } = useRapier()
  const [loose, setLoose] = useState({}) // panel index → how it was launched (React only hears about breaks + resets)
  const meshes = useRef([])
  const colliders = useRef([])
  const posts = useRef()
  const cart = useRef(null)
  // Per net: broken, rattle clock (s, null = still), its strength (m, signed), time since the last one
  const state = useRef(PANELS.map(() => ({ broken: false, t: null, amp: 0, rest: RETRIGGER })))

  const { geometries, material } = useMemo(() => {
    const geometries = new Map(RUNS.map((r) => [r.bay, null]))
    for (const bay of geometries.keys()) geometries.set(bay, netGeometry(bay - 0.06))
    const material = new THREE.MeshStandardMaterial({ map: netTexture(), transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.9 })
    material.forceSinglePass = true // (flat: no need to draw back and front apart)
    return { geometries, material }
  }, [])
  useEffect(
    () => () => {
      geometries.forEach((g) => g.dispose())
      material.map.dispose()
      material.dispose()
    },
    [geometries, material]
  )
  useEffect(() => {
    const m = new THREE.Matrix4()
    POSTS.forEach(([x, z], i) => posts.current.setMatrixAt(i, m.makeTranslation(x, FENCE_H / 2, z)))
    posts.current.instanceMatrix.needsUpdate = true
    posts.current.computeBoundingSphere()
  }, [])

  // Every cart reset puts the nets back: going back to the room, and R like the letters and bollards
  const resetSeq = useWorldStore((s) => s.cartResetSeq)
  const mending = useRef(false)
  useEffect(() => {
    const onR = useWorldStore.getState().cartResetInPlace
    mending.current = onR ? cfg.resetNetsOnR : cfg.resetNetsOnRoomReturn
  }, [resetSeq, cfg])

  const rattle = (i, amp) => {
    const s = state.current[i]
    if (!s || s.broken) return
    s.t = 0
    s.amp = amp
  }
  // The nets either side of it, in the same run
  const neighbours = (i, amp) => {
    const { run, k } = PANELS[i]
    if (k > 0) rattle(i - 1, amp)
    if (k < run.bays - 1) rattle(i + 1, amp)
  }

  const bump = (i, speed, dir) => {
    const s = state.current[i]
    if (s.rest < RETRIGGER) return
    s.rest = 0
    const strength = THREE.MathUtils.clamp(speed / 8, 0.3, 1)
    const amp = cfg.rattleMaxBulge * strength * dir
    rattle(i, amp)
    neighbours(i, amp * cfg.neighborRattleFactor)
    playNetRattle(strength)
  }

  const breakOut = (i, rb, v, vn, vt, dir) => {
    const { run, x, z } = PANELS[i]
    state.current[i].broken = true
    colliders.current[i]?.setEnabled(false) // now, not with React's next render
    rb.setLinvel({ x: v.x * cfg.cartPassThroughDamp, y: v.y, z: v.z * cfg.cartPassThroughDamp }, true)
    // Straight out of its frame, with some of the cart's sideways motion
    const out = vn * dir * cfg.launchForwardBoost
    const along = vt * 0.35
    const spin = cfg.launchSpinStrength * dir * spread(0.5) // top edge goes first
    const roll = (Math.random() - 0.5) * 0.35 * cfg.launchSpinStrength
    const launch = {
      position: [x, NET_Y, z],
      yaw: run.yaw,
      velocity: [run.nx * out + run.tx * along, cfg.launchUpwardImpulse * spread(0.3), run.nz * out + run.tz * along],
      // up × out = the axis that tips it over forwards
      spin: [run.nz * spin + run.nx * roll, (Math.random() - 0.5) * 1.2, -run.nx * spin + run.nz * roll],
    }
    setLoose((all) => ({ ...all, [i]: launch }))
    neighbours(i, cfg.rattleMaxBulge * cfg.neighborRattleFactor * 2 * dir)
    playNetBreak(THREE.MathUtils.clamp(vn / 12, 0.5, 1))
  }

  useBeforePhysicsStep((world) => {
    const p = cartTelemetry.position
    if (p.x < B.x0 - COURT_MARGIN || p.x > B.x1 + COURT_MARGIN || p.z < B.z0 - COURT_MARGIN || p.z > B.z1 + COURT_MARGIN) return
    if (!cart.current?.isValid()) {
      cart.current = null
      rigidBodyStates.forEach((s) => {
        if (s.object.name === 'golfCart') cart.current = s.rigidBody
      })
      if (!cart.current) return
    }
    const rb = cart.current
    const pos = rb.translation()
    const v = rb.linvel()
    if (Math.hypot(v.x, v.z) < 0.5) return
    const dt = world.timestep
    const fx = Math.sin(cartTelemetry.yaw)
    const fz = Math.cos(cartTelemetry.yaw)
    const breakSpeed = cartTelemetry.isBoosting ? cfg.boostBreakMinSpeed : cfg.normalBreakMinSpeed

    for (const run of RUNS) {
      const rx = pos.x - run.ax
      const rz = pos.z - run.az
      const d = rx * run.nx + rz * run.nz // across the fence, along it
      const t = rx * run.tx + rz * run.tz
      const vd = v.x * run.nx + v.z * run.nz
      const vt = v.x * run.tx + v.z * run.tz
      const dir = Math.sign(vd)
      const vn = Math.abs(vd)
      if (vn < 0.3 || d * vd > 0) continue // not coming at it
      const fd = fx * run.nx + fz * run.nz
      const ft = fx * run.tx + fz * run.tz

      // About to break through: slide off the posts' line
      const gap = Math.abs(d) - Math.abs(fd) * CART.hl - Math.abs(ft) * CART.hw
      const time = gap / vn
      if (time > 0 && time < cfg.postAssist.time) {
        const aim = t + (vt * Math.abs(d)) / vn
        const k = Math.floor(aim / run.bay)
        if (k >= 0 && k < run.bays && vn >= (state.current[run.first + k].broken ? cfg.minImpactNormalSpeed : breakSpeed)) {
          const room = Math.max(0, run.bay / 2 - POST_R - 0.08 - CART.hw / Math.max(0.5, Math.abs(fd)))
          const middle = (k + 0.5) * run.bay
          const off = THREE.MathUtils.clamp(aim, middle - room, middle + room) - aim
          if (off !== 0) {
            const step = Math.sign(off) * Math.min(Math.abs(off), (Math.abs(off) / Math.max(time, dt)) * dt * 1.25, cfg.postAssist.speed * dt)
            pos.x += run.tx * step
            pos.z += run.tz * step
            rb.setTranslation(pos, true)
          }
        }
      }

      if (vn < cfg.minImpactNormalSpeed) continue
      if (!coverage(d + vd * dt * AHEAD, t + vt * dt * AHEAD, fd, ft, WALL_HALF + 0.02)) continue
      // The net it mostly hits is the one that can go; any other it touches only rattles
      let best = -1
      let most = 0.1
      for (let k = Math.max(0, Math.floor(hit.min / run.bay)); k < run.bays && k * run.bay < hit.max; k++) {
        const overlap = Math.min(hit.max, (k + 1) * run.bay) - Math.max(hit.min, k * run.bay)
        const i = run.first + k
        if (overlap <= 0.1 || state.current[i].broken) continue
        if (overlap > most) {
          if (best >= 0) bump(best, vn, dir)
          most = overlap
          best = i
        } else bump(i, vn, dir)
      }
      if (best < 0) continue
      if (vn >= breakSpeed) {
        breakOut(best, rb, v, vn, vt, dir)
        return
      }
      bump(best, vn, dir)
    }
  })

  useFrame((_, delta) => {
    const all = state.current
    if (mending.current) {
      // A bay the cart is standing in waits until it has driven off
      const p = cartTelemetry.position
      const fixed = []
      let waiting = false
      all.forEach((s, i) => {
        if (!s.broken) return
        const { x, z, run } = PANELS[i]
        const dx = p.x - x
        const dz = p.z - z
        if (Math.abs(dx * run.nx + dz * run.nz) < 1.6 && Math.abs(dx * run.tx + dz * run.tz) < run.bay / 2 + 1.6) return void (waiting = true)
        s.broken = false
        s.t = null
        colliders.current[i]?.setEnabled(true)
        fixed.push(i)
      })
      if (fixed.length) setLoose((old) => Object.fromEntries(Object.entries(old).filter(([i]) => !fixed.includes(Number(i)))))
      mending.current = waiting
    }
    for (let i = 0; i < all.length; i++) {
      const s = all[i]
      s.rest += delta
      if (s.t === null) continue
      s.t += delta
      const morph = meshes.current[i]?.morphTargetInfluences
      if (!morph) continue
      const k = s.t / cfg.rattleDuration
      if (k >= 1) {
        s.t = null
        morph[0] = morph[1] = 0
        continue
      }
      const fade = s.amp * (1 - k) * Math.exp(-2.2 * k)
      const w = s.t * cfg.rattleFrequency
      morph[0] = fade * (0.35 * (1 - k) + Math.sin(w)) // pushed out, then ringing either way
      morph[1] = fade * 0.3 * Math.sin(w * 1.73)
    }
  })

  return (
    <group name="courtFence">
      {/* ---- Frame: posts, top + bottom rails. Never moves ---- */}
      <instancedMesh ref={posts} args={[undefined, undefined, POSTS.length]} material={frameMaterial}>
        <cylinderGeometry args={[POST_R, POST_R, FENCE_H, 8]} />
      </instancedMesh>
      {RUNS.map((r, i) => {
        const [x, z] = at(r, r.len / 2)
        return [FENCE_H, NET.y0].map((y) => (
          <mesh key={`${i}-${y}`} position={[x, y, z]} rotation={[0, r.yaw, 0]} material={frameMaterial}>
            <boxGeometry args={[r.len, RAIL, RAIL]} />
          </mesh>
        ))
      })}

      {/* ---- Nets ---- */}
      {PANELS.map(({ run, x, z }, i) =>
        loose[i] ? (
          <LooseNet key={`loose${i}`} geometry={geometries.get(run.bay)} material={material} width={run.bay - 0.06} launch={loose[i]} cfg={cfg} />
        ) : (
          <mesh
            key={i}
            ref={(m) => {
              meshes.current[i] = m
            }}
            args={[geometries.get(run.bay), material]} // (in the constructor: that's where three sets the morphs up)
            position={[x, NET_Y, z]}
            rotation={[0, run.yaw, 0]}
          />
        )
      )}

      <RigidBody type="fixed" colliders={false}>
        {PANELS.map(({ run, x, z }, i) => (
          <CuboidCollider
            key={i}
            ref={(c) => {
              colliders.current[i] = c
            }}
            args={[run.bay / 2, FENCE_H / 2, WALL_HALF]}
            position={[x, FENCE_H / 2, z]}
            rotation={[0, run.yaw, 0]}
          />
        ))}
        {POSTS.map(([x, z], i) => (
          <CylinderCollider key={`p${i}`} args={[FENCE_H / 2, POST_R]} position={[x, FENCE_H / 2, z]} />
        ))}
      </RigidBody>
    </group>
  )
}
