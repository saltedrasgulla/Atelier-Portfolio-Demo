/* Giant "SALTED RASGULLA" letters on the campus, Bruno Simon style (moved out of the room
   2026-12-29: they used to stand on the overhead cupboard as PhysicsLetters.jsx).
   - One tightly kerned line (Yanone Kaffeesatz Bold, TTFLoader → TextGeometry; spacing from each
     glyph's measured box) on the open grass west of the hostel, parallel to the main road and
     facing it. Warm-white faces + sandstone sides (TextGeometry groups 0 / 1); they cast real
     shadows from the campus sun (CampusShadows). Layout: TITLE_LETTERS in campusLayout.js.
   - Each letter is an ultralight dynamic Rapier body (0.08 kg; the cart is only ~1.7 kg in Rapier
     terms), put to sleep after spawn and after every reset, so nothing wobbles until touched.
   - A cart hit adds a speed-scaled launch on top of the contact: slow nudges get a tip-over spin
     (they fall and domino), faster hits a lift + push along the cart's motion + a sideways
     scatter + a tumble, so letters cartwheel away. (Contacts alone bulldozed them: the cart's
     flat nose meets a letter near its centre of mass and just shoves it ahead.)
   - The cart touching a letter completes "Gravity check" (shelf_letters). Click = a shove.
     R (cart reset) and going back inside stand them all back up, asleep (cartResetSeq).
   Lives inside the exterior <Physics> (GardenWorld), paused while you're in the room. */

import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import * as THREE from 'three'
import { TTFLoader } from 'three/examples/jsm/loaders/TTFLoader.js'
import { Font } from 'three/examples/jsm/loaders/FontLoader.js'
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js'
import { TITLE_LETTERS, Y } from '../data/campusLayout'
import { useWorldStore, cartTelemetry } from '../store/useWorldStore'
import { useAchievementStore } from '../store/useAchievementStore'
import { sayOnHit } from '../utils/sayOnHit'
import { cartCovers } from '../utils/cartCovers'

const FONT_URL = '/fonts/YanoneKaffeesatz-Bold.ttf'
const SCALE = TITLE_LETTERS.scale
const BEVEL = { bevelEnabled: true, bevelThickness: 0.02 * SCALE, bevelSize: 0.015 * SCALE, bevelSegments: 2 }
// The ground collider's top is the road surface (Y.road); the grass is drawn 2.4 cm lower. Each
// collider stops this much short of its letter's bottom, so a standing letter meets the grass.
const SINK = Y.road - Y.ground
const SPAWN_LIFT = 0.005 // spawn 5 mm up: no initial overlap with the ground
const BODY = { mass: 0.08, linearDamping: 0.04, angularDamping: 0.04, restitution: 0.42, friction: 0.35 }
const COLLIDER_CLEARANCE = 0.005 // m between kerned neighbours' trimmed colliders
// Sleep only after the world has stepped a few frames: @react-three/rapier doesn't sync a sleeping
// body's mesh, so sleeping it in the same frame as a reset would leave the mesh where it fell
const SLEEP_AFTER_FRAMES = 3
// Cart-hit launch, as fractions of the cart's speed (m/s → Δv on the letter): below nudgeBelow only
// a tip-over spin; above it a push along the cart's motion, a sideways scatter (away from the
// cart's centre line), a lift starting past upFrom, and a tumble (spin across the motion) + twist.
const LAUNCH = { nudgeBelow: 2, nudgeSpin: 0.09, forward: 0.3, side: 0.2, up: 0.55, upFrom: 1.5, spin: 0.06, twist: 0.01, cooldown: 120 }
// Same mass but bigger: a letter's inertia grows with its size squared, so the spins do too
const SPIN = SCALE * SCALE
const PUSH = BODY.mass * 5 // click shove (N·s) → ~5 m/s
const LIFT = BODY.mass * 1.2
const FACE = { color: '#faf7f2', roughness: 0.45, metalness: 0, emissive: '#fff6e6', emissiveIntensity: 0.07 }
const SIDE = { color: '#d6c7b4', roughness: 0.72, metalness: 0 }
const UP = new THREE.Vector3(0, 1, 0)
const YAW_Q = new THREE.Quaternion().setFromAxisAngle(UP, TITLE_LETTERS.yaw)
const ZERO = { x: 0, y: 0, z: 0 }

const isCart = (e) => e.other.rigidBodyObject?.name === 'golfCart'
const isOutside = () => useWorldStore.getState().worldMode === 'OUTSIDE_ROOM'
const kernAfter = (a, b) => (b ? (TITLE_LETTERS.kern[a + b] ?? 0) : 0)

function buildLetters(font) {
  const { text, height, depth, gap, wordGap, yaw, centre } = TITLE_LETTERS
  // Font size so a cap letter's box (outline + bevel on both sides) is `height` tall
  const probe = new TextGeometry('L', { font, size: 1, depth: 0.1, curveSegments: 2 })
  probe.computeBoundingBox()
  const capEm = probe.boundingBox.max.y - probe.boundingBox.min.y
  probe.dispose()
  const size = (height - 2 * BEVEL.bevelSize) / capEm

  // One geometry per character (A, L and S repeat), centred on its bounding box
  const glyphs = new Map()
  const glyph = (ch) => {
    if (!glyphs.has(ch)) {
      const geometry = new TextGeometry(ch, { font, size, depth, curveSegments: 6, ...BEVEL })
      geometry.center()
      geometry.computeBoundingBox()
      const s = new THREE.Vector3()
      geometry.boundingBox.getSize(s)
      glyphs.set(ch, { geometry, w: s.x, h: s.y, d: s.z })
    }
    return glyphs.get(ch)
  }

  // Lay the line out along the reading direction: measured box widths, `gap` between letters
  // (+ kerning), `wordGap` between words. Kerned pairs overlap their boxes, so their colliders
  // give up half the overlap (+ clearance) each on the facing sides.
  const placed = []
  let along = 0
  text.split(' ').forEach((word, wi) => {
    if (wi > 0) along += wordGap
    ;[...word].forEach((ch, i) => {
      const g = glyph(ch)
      const kernIn = i > 0 ? kernAfter(word[i - 1], ch) : 0
      if (i > 0) along += gap + kernIn
      const kernOut = kernAfter(ch, word[i + 1])
      const trim = (k) => (k < 0 ? Math.max(0, COLLIDER_CLEARANCE - (gap + k)) / 2 : 0)
      placed.push({ key: `${wi}-${i}-${ch}`, g, c: along + g.w / 2, trimL: trim(kernIn), trimR: trim(kernOut) })
      along += g.w
    })
  })

  // Reading direction = the letters' local +X after the yaw; the line is centred on `centre`
  const dir = { x: Math.cos(yaw), z: -Math.sin(yaw) }
  const letters = placed.map(({ key, g, c, trimL, trimR }) => {
    const off = c - along / 2
    return {
      key,
      geometry: g.geometry,
      half: [(g.w - trimL - trimR) / 2, (g.h - SINK) / 2, g.d / 2],
      colliderOffset: [(trimL - trimR) / 2, SINK / 2, 0],
      start: { x: centre.x + dir.x * off, y: Y.road + g.h / 2 - SINK + SPAWN_LIFT, z: centre.z + dir.z * off },
    }
  })
  return { letters, geometries: [...glyphs.values()].map((l) => l.geometry) }
}

// Extra launch + tumble when the cart hits a letter (on top of Rapier's own contact response)
function launch(rb) {
  const m = BODY.mass
  const v = cartTelemetry.velocity
  const speed = Math.hypot(v.x, v.z)
  // Direction of the hit: the cart's motion (its nose when it's barely moving)
  const fx = speed > 0.3 ? v.x / speed : Math.sin(cartTelemetry.yaw)
  const fz = speed > 0.3 ? v.z / speed : Math.cos(cartTelemetry.yaw)
  // Spin axis across the motion (up × forward): the letter's top goes forward → it tips away
  const ax = fz
  const az = -fx
  if (speed < LAUNCH.nudgeBelow) {
    const t = m * Math.max(speed, 1) * LAUNCH.nudgeSpin * SPIN
    rb.applyTorqueImpulse({ x: ax * t, y: 0, z: az * t }, true)
    return
  }
  // Scatter to whichever side of the cart's path the letter is on (dead ahead → a random side)
  const p = rb.translation()
  const cross = fx * (p.z - cartTelemetry.position.z) - fz * (p.x - cartTelemetry.position.x)
  const side = Math.abs(cross) > 0.05 ? Math.sign(cross) : Math.random() < 0.5 ? -1 : 1
  const sx = -fz * side
  const sz = fx * side
  const r = 0.75 + Math.random() * 0.5 // no two hits alike
  const up = Math.max(0, speed * LAUNCH.up - LAUNCH.upFrom)
  rb.applyImpulse(
    {
      x: m * speed * (fx * LAUNCH.forward + sx * LAUNCH.side * r),
      y: m * up * r,
      z: m * speed * (fz * LAUNCH.forward + sz * LAUNCH.side * r),
    },
    true
  )
  const t = m * speed * LAUNCH.spin * SPIN * r
  rb.applyTorqueImpulse({ x: ax * t, y: m * speed * LAUNCH.twist * SPIN * (Math.random() * 2 - 1), z: az * t }, true)
}

export default function CampusTitleLetters() {
  const ttf = useLoader(TTFLoader, FONT_URL)
  const { letters, geometries } = useMemo(() => buildLetters(new Font(ttf)), [ttf])
  // [front / back faces, extruded sides + bevel] = TextGeometry's material groups 0 / 1
  const materials = useMemo(() => [new THREE.MeshStandardMaterial(FACE), new THREE.MeshStandardMaterial(SIDE)], [])
  useEffect(() => () => geometries.forEach((g) => g.dispose()), [geometries])
  useEffect(() => () => materials.forEach((m) => m.dispose()), [materials])

  const bodies = useRef([])
  const lastLaunch = useRef([])
  const sleepIn = useRef(SLEEP_AFTER_FRAMES) // running-physics frames left before the letters sleep

  // Stand every letter back up on each cart reset (R / going back inside), then sleep them; one whose
  // place is under the cart waits until it has driven off
  const waiting = useRef([])
  const resetSeq = useWorldStore((s) => s.cartResetSeq)
  useEffect(() => {
    waiting.current = letters.map((_, i) => i)
  }, [resetSeq, letters])

  useFrame(() => {
    if (waiting.current.length) {
      const before = waiting.current.length
      waiting.current = waiting.current.filter((i) => {
        const rb = bodies.current[i]
        const { start, half } = letters[i]
        if (!rb || cartCovers(start.x, start.z, half[0])) return true
        rb.setTranslation(start, true)
        rb.setRotation(YAW_Q, true)
        rb.setLinvel(ZERO, true)
        rb.setAngvel(ZERO, true)
        return false
      })
      if (waiting.current.length < before) sleepIn.current = SLEEP_AFTER_FRAMES
    }
    if (sleepIn.current <= 0) return
    if (useWorldStore.getState().worldMode === 'IN_ROOM') return // world paused: nothing synced yet
    sleepIn.current -= 1
    if (sleepIn.current === 0) bodies.current.forEach((rb) => rb?.sleep())
  })

  return letters.map((l, i) => (
    <RigidBody
      key={l.key}
      ref={(rb) => {
        bodies.current[i] = rb
      }}
      name="titleLetter"
      colliders={false}
      position={[l.start.x, l.start.y, l.start.z]}
      rotation={[0, TITLE_LETTERS.yaw, 0]}
      linearDamping={BODY.linearDamping}
      angularDamping={BODY.angularDamping}
      ccd
      canSleep
      onCollisionEnter={(e) => {
        // Only the cart counts: the ground / other letters never fire this (nothing on load)
        if (!isCart(e)) return
        useAchievementStore.getState().recordProgress('shelf_letters')
        sayOnHit(['letters'], 45000)
        const now = performance.now()
        const rb = bodies.current[i]
        if (rb && now - (lastLaunch.current[i] ?? -Infinity) > LAUNCH.cooldown) {
          lastLaunch.current[i] = now
          launch(rb)
        }
      }}
    >
      {/* The letter's box (an explicit cuboid: RigidBody's own `mass` prop doesn't reach auto
          colliders — they'd weigh in at density 1) */}
      <CuboidCollider
        args={l.half}
        position={l.colliderOffset}
        mass={BODY.mass}
        friction={BODY.friction}
        restitution={BODY.restitution}
      />
      <mesh
        geometry={l.geometry}
        material={materials}
        castShadow
        receiveShadow
        onPointerOver={() => {
          if (isOutside()) document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto'
        }}
        onClick={(e) => {
          if (!isOutside()) return
          e.stopPropagation()
          const rb = bodies.current[i]
          if (!rb) return
          // Away from the camera, at the clicked point (high clicks tip it over)
          const d = e.ray.direction
          const k = PUSH / (Math.hypot(d.x, d.z) || 1)
          rb.applyImpulseAtPoint({ x: d.x * k, y: LIFT, z: d.z * k }, e.point, true)
        }}
      />
    </RigidBody>
  ))
}
