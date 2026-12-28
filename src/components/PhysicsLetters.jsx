/*
  "saltedrasgulla" physics letters on top of the overhead cupboard (Bruno Simon style).

  - 14 chunky Yanone Kaffeesatz Bold letters (TTFLoader → Font → TextGeometry), each its own Rapier
    dynamic body. They sleep on the cupboard until disturbed.
  - Hover = small nudge high on the letter (wobble; repeated nudges can tip it).
    Click = strong push into the room + a little lift → tips, dominoes, tumbles to desk/floor.
  - R = letters glide back onto the cupboard (kinematic for RESET_S, then dynamic again).
  Mounted inside <Physics> in App.jsx, together with <RoomColliders />.

  World coords (CLAUDE.md): desk wall is x = 0, the room is +x. Cupboard top: y = 1.85,
  x 0 → 0.30, z 1.16 → 2.06. Seen from the room, "left" is +z, so the word starts at
  z ≈ 2.04 and runs toward -z. Letters face +x (rotation y = π/2).
*/

import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useLoader } from '@react-three/fiber'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import * as THREE from 'three'
import { TTFLoader } from 'three/examples/jsm/loaders/TTFLoader.js'
import { Font } from 'three/examples/jsm/loaders/FontLoader.js'
import { TextGeometry } from 'three/examples/jsm/geometries/TextGeometry.js'
import { useElectricalStore } from '../store/useElectricalStore'
import { ALMIRAH, BED } from './furnitureConfig'
import { useWorldStore } from '../store/useWorldStore'
import { useAchievementStore } from '../store/useAchievementStore'

const WORD = 'SALTEDRASGULLA'

// Overhead cupboard (from DeskWall.jsx: deskHeight 0.75 + middleSpanH 0.76 + cupboardGap 0.04
// + cupboardH 0.30 = 1.85 top; depth 0.30 from the wall; spans the desk, z 1.16 → 2.06)
const SHELF = { top: 1.85, bottom: 1.55, x0: 0, x1: 0.3, z0: 1.16, z1: 2.06 }
const MARGIN = 0.02
// Font size: the size that made the word span ~65 % of the cupboard (with the old 0.12 em
// spacing), x SIZE_SCALE. Capped so the word never runs past the cupboard's far end.
const SPAN = (SHELF.z1 - SHELF.z0) * 0.65 - MARGIN
const FIT_GAP_EM = 0.12
const SIZE_SCALE = 1.3
const LETTER_X = 0.24 // front half of the 0.30 m-deep top: a tipped letter goes over the edge
const DEPTH = 0.055 // thick enough to see the side walls from the main camera
const BEVEL = { bevelEnabled: true, bevelThickness: 0.004, bevelSize: 0.003, bevelSegments: 3 }
const GAP_EM = 0.012 // letters within a word nearly touch (~1.5 mm: physics boxes mustn't overlap)
const WORD_BREAK = 6 // extra half-space before index 6: SALTED | RASGULLA
const BREAK_EM = 0.4 // a real word space between SALTED and RASGULLA
// Kerning (em) for pairs whose bounding boxes leave a visible hole, e.g. L's empty top-right
// + T's empty bottom-left. The two letters' colliders are trimmed on the facing sides so
// they still don't overlap (see buildLetters).
const KERN = { LT: -0.1 }
const kernAfter = (i) => KERN[WORD[i] + WORD[i + 1]] ?? 0
const gapAfter = (i) => GAP_EM + (i === WORD_BREAK - 1 ? BREAK_EM : 0) + kernAfter(i)
const COLLIDER_CLEARANCE = 0.0015 // m between kerned letters' trimmed colliders

// TextGeometry groups: 0 = front/back faces, 1 = extruded sides + bevel (a shade darker).
// Black front/back, ivory-white thickness
const FACE_COLOR = '#111111'
const SIDE_COLOR = '#f4efe4'
const OPACITY = 0.6 // translucent
// Impulses (N·s) on 0.4 kg letters
const NUDGE = 0.035 // hover wobble (tipping needs ~0.09 at the top)
const PUSH = 0.24 // click knock-over (enough to tumble off the front edge)
const LIFT = 0.04
const RESET_S = 0.8
const ROT = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, Math.PI / 2, 0))
// Rapier RigidBodyType values
const DYNAMIC = 0
const KINEMATIC_POSITION = 2

const isTypingTarget = (el) =>
  el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)
const interactive = () => {
  const st = useElectricalStore.getState()
  // Inside only: outside, R resets the golf cart instead
  return st.cameraMode === 'ROOM' && !st.isTransitioningBack && useWorldStore.getState().worldMode === 'IN_ROOM'
}

function buildLetters(font) {
  const glyph = (ch, size, extra) => {
    const g = new TextGeometry(ch, { font, size, depth: DEPTH, curveSegments: 6, ...extra })
    g.computeBoundingBox()
    return g
  }
  // Pass 1 at size 1 to measure; pass 2 at the size that fits SPAN
  const widths = [...WORD].map((ch) => {
    const g = glyph(ch, 1)
    const w = g.boundingBox.max.x - g.boundingBox.min.x
    g.dispose()
    return w
  })
  const sumW = widths.reduce((a, b) => a + b, 0)
  const fitSize = SPAN / (sumW + FIT_GAP_EM * (WORD.length - 1) + BREAK_EM)
  const gapsEm = widths.slice(0, -1).reduce((a, _, i) => a + gapAfter(i), 0)
  const maxSize = (SHELF.z1 - SHELF.z0 - 2 * MARGIN) / (sumW + gapsEm)
  const size = Math.min(fitSize * SIZE_SCALE, maxSize)
  let z = SHELF.z1 - MARGIN
  return [...WORD].map((ch, i) => {
    const geometry = glyph(ch, size, BEVEL)
    geometry.center()
    geometry.computeBoundingBox()
    const bb = geometry.boundingBox
    const width = bb.max.x - bb.min.x
    const height = bb.max.y - bb.min.y
    const pos = new THREE.Vector3(LETTER_X, SHELF.top + height / 2 + 0.002, z - width / 2)
    z -= width + gapAfter(i) * size
    // Collider trim where a kerned neighbour overlaps this letter's box (local +x = reading
    // direction): each side gives up half of the overlap + clearance
    const trimFor = (j) => (j >= 0 && j < WORD.length - 1 && kernAfter(j) < 0 ? Math.max(0, COLLIDER_CLEARANCE - gapAfter(j) * size) / 2 : 0)
    const trimL = trimFor(i - 1)
    const trimR = trimFor(i)
    const half = [(width - trimL - trimR) / 2, height / 2, (bb.max.z - bb.min.z) / 2]
    const colliderOffset = [(trimL - trimR) / 2, 0, 0]
    return { key: `${ch}${i}`, geometry, width, height, half, colliderOffset, start: pos }
  })
}

// Invisible static colliders for the room (floor, walls, ceiling, desk, cupboard)
export function RoomColliders() {
  const box = (x0, x1, y0, y1, z0, z1) => ({
    args: [(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2],
    position: [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2],
  })
  const parts = [
    box(-0.5, 3.2, -0.2, 0, -0.5, 3.9), // floor
    box(-0.2, 0, 0, 2.9, 0, 3.4), // desk wall
    box(2.67, 2.87, 0, 2.9, 0, 3.4), // wall opposite the desk
    box(0, 2.67, 0, 2.9, -0.2, 0), // window wall
    box(0, 2.67, 0, 2.9, 3.4, 3.6), // entrance wall
    box(0, 2.67, 2.9, 3.1, 0, 3.4), // ceiling
    box(0, 0.6, 0.715, 0.75, 1.16, 2.06), // desk top
    box(SHELF.x0, SHELF.x1, SHELF.bottom, SHELF.top, SHELF.z0, SHELF.z1), // overhead cupboard
    box(0, 0.15, 1.41, 1.51, 1.16, 2.06), // light box under the cupboard
    box(BED.x0, BED.x1, 0, BED.baseTop + BED.mattressT, BED.z0, BED.z1), // bed + mattress
    box(ALMIRAH.x0, ALMIRAH.x1, 0, ALMIRAH.h, ALMIRAH.z0, ALMIRAH.z1), // almirah (doors shut)
  ]
  return (
    <RigidBody type="fixed" colliders={false}>
      {parts.map((p, i) => (
        <CuboidCollider key={i} args={p.args} position={p.position} />
      ))}
    </RigidBody>
  )
}

// Impulse into the room, applied high on the letter so it rotates (wobbles / tips).
// Small random sideways part so knocks don't all look identical.
function hit(rb, height, strength, lift, hitHigh) {
  if (!rb) return
  const c = rb.translation()
  // Mostly into the room, partly toward the next letter (-z = reading direction) for dominoes
  const side = -strength * (0.35 + Math.random() * 0.3)
  const y = c.y + height * (hitHigh ? 0.4 : 0.35)
  rb.applyImpulseAtPoint({ x: strength, y: lift, z: side }, { x: c.x, y, z: c.z }, true)
}

const tmpQ = new THREE.Quaternion()
const tmpV = new THREE.Vector3()

export default function PhysicsLetters() {
  const ttf = useLoader(TTFLoader, '/fonts/YanoneKaffeesatz-Bold.ttf')
  const letters = useMemo(() => buildLetters(new Font(ttf)), [ttf])
  useEffect(() => () => letters.forEach((l) => l.geometry.dispose()), [letters])

  const bodies = useRef([])
  const reset = useRef(null) // { t, from: [{ p, q }] }

  // R = glide every letter back onto the cupboard
  useEffect(() => {
    const onKey = (e) => {
      if (e.code !== 'KeyR' || e.repeat || isTypingTarget(e.target) || !interactive()) return
      const st = useElectricalStore.getState()
      if (st.isBookOpen || st.isDiaryOpen) return
      const from = bodies.current.map((rb) => {
        rb.setBodyType(KINEMATIC_POSITION, true)
        const p = rb.translation()
        const q = rb.rotation()
        return { p: new THREE.Vector3(p.x, p.y, p.z), q: new THREE.Quaternion(q.x, q.y, q.z, q.w) }
      })
      reset.current = { t: 0, from }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useFrame((_, delta) => {
    const r = reset.current
    if (!r) return
    r.t = Math.min(1, r.t + delta / RESET_S)
    const k = 1 - (1 - r.t) ** 3
    bodies.current.forEach((rb, i) => {
      rb.setNextKinematicTranslation(tmpV.lerpVectors(r.from[i].p, letters[i].start, k))
      rb.setNextKinematicRotation(tmpQ.slerpQuaternions(r.from[i].q, ROT, k))
    })
    if (r.t >= 1) {
      bodies.current.forEach((rb, i) => {
        // Snap exactly home (the last kinematic target may not have been stepped yet)
        rb.setTranslation(letters[i].start, false)
        rb.setRotation(ROT, false)
        rb.setBodyType(DYNAMIC, true)
        rb.setLinvel({ x: 0, y: 0, z: 0 }, false)
        rb.setAngvel({ x: 0, y: 0, z: 0 }, true)
        // No rb.sleep() here: sleeping bodies don't sync their mesh, it would freeze mid-glide
      })
      reset.current = null
    }
  })

  return letters.map((l, i) => (
    <RigidBody
      key={l.key}
      ref={(rb) => {
        bodies.current[i] = rb
      }}
      colliders={false}
      position={l.start.toArray()}
      rotation={[0, Math.PI / 2, 0]}
      linearDamping={0.15}
      angularDamping={0.2}
      ccd
      canSleep
    >
      {/* Explicit collider: RigidBody's own `mass` prop is ignored by @react-three/rapier,
          and auto colliders default to density 1 (≈ 0.1 g here → impulses explode) */}
      <CuboidCollider args={l.half} position={l.colliderOffset} mass={0.4} restitution={0.25} friction={0.6} />
      <mesh
        geometry={l.geometry}
        castShadow
        receiveShadow
        onPointerOver={(e) => {
          if (!interactive()) return
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
          if (!reset.current) hit(bodies.current[i], l.height, NUDGE, 0, true)
          useAchievementStore.getState().recordProgress('shelf_letters')
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto'
        }}
        onClick={(e) => {
          if (!interactive()) return
          e.stopPropagation()
          if (!reset.current) hit(bodies.current[i], l.height, PUSH, LIFT, false)
          useAchievementStore.getState().recordProgress('shelf_letters')
        }}
      >
        <meshStandardMaterial attach="material-0" color={FACE_COLOR} roughness={0.7} transparent opacity={OPACITY} />
        <meshStandardMaterial attach="material-1" color={SIDE_COLOR} roughness={0.7} transparent opacity={OPACITY} />
      </mesh>
    </RigidBody>
  ))
}
