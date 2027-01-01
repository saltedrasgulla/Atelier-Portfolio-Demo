/* Pop-up guardrails round both edges of the track (the inner one keeps you off the football field) and
   the pastel orange / cream curbs on the two bends. Free roam: the curbs are hidden, the rails sit under
   the lawn with no colliders. From the countdown until the race is over they stand up and slide the cart along. */

import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { useRaceStore } from '../../store/useRaceStore'
import { playRailRise } from '../../utils/sfx'
import { CX, CZ, HALF_S, R_IN, R_OUT, CURB_IN, CURB_OUT, CURB_OFFSET, FENCE_IN, FENCE_OUT, GANTRY_Z } from '../../data/raceLayout'
import { useBuilt, pushQuad, quads, toGeometry, paintedMaterial } from './raceKit'

const TRACK_GUARDRAIL_CONFIG = {
  // Highway barrier: a W-beam floating over an open gap
  railBottomY: 0.48,
  railTopY: 0.94,
  railDepth: 0.16,
  sheet: 0.035, // thickness of the steel
  curbOffsetMeters: CURB_OFFSET, // curb edge → rail front; set in raceLayout.js (the driving model needs it too)

  // Posts behind the beam, away from the track
  postSpacingMeters: 2.35,
  postWidth: 0.11,
  postDepth: 0.13,
  postTopY: 0.8, // (at 0.88 the tops showed over the beam from the follow camera)

  // Satin slate steel
  railColor: '#565E72',
  postColor: '#3E4454',
  railRoughness: 0.44,
  railMetalness: 0.28,
  glow: 0.55, // the campus light is dim: without it the steel turns black

  curveSegmentsPerBend: 48,
  straightSegments: 24,
  profileSegments: 20, // over the beam's height
}
const C = TRACK_GUARDRAIL_CONFIG
const SIDES = [[FENCE_IN, 1], [FENCE_OUT, -1]] // radius of the front face, which way it looks (+1 = away from the field)

const DOWN = -1.1
const RISE = 9 // damp rate: up in ~0.45 s
const WALL = { h: 1.2, half: 0.2, segs: 24 } // colliders, per bend

// Points along the oval at radius r, with the direction pointing away from the field: [x, z, nx, nz]
function loop(r) {
  const pts = []
  for (const [s, a0] of [[-1, 0], [1, Math.PI]]) {
    for (let i = 0; i <= C.curveSegmentsPerBend; i++) {
      const a = a0 - (Math.PI * i) / C.curveSegmentsPerBend
      pts.push([CX + r * Math.cos(a), CZ + s * HALF_S + r * Math.sin(a), Math.cos(a), Math.sin(a)])
    }
    // the straight after this bend, on to the next one
    for (let i = 1; i < C.straightSegments; i++) pts.push([CX + s * r, CZ + s * HALF_S * (1 - (2 * i) / C.straightSegments), s, 0])
  }
  return pts
}

/* W-beam cross-section as strips of [u, y, normal u, normal y, shade]; u = 0 at the ridges' front, < 0
   behind. Two rounded ridges, a deep groove between them; the back follows the front. */
function beamStrips() {
  const { railBottomY: y0, railTopY: y1, sheet } = C
  const swing = C.railDepth - sheet
  const at = (t) => -swing * (1 - Math.sin(2 * Math.PI * t) ** 2) ** 1.5
  const front = []
  for (let i = 0; i <= C.profileSegments; i++) {
    const t = i / C.profileSegments
    const slope = (at(Math.min(1, t + 0.01)) - at(Math.max(0, t - 0.01))) / ((Math.min(1, t + 0.01) - Math.max(0, t - 0.01)) * (y1 - y0))
    const len = Math.hypot(1, slope)
    const open = 1 + at(t) / swing // 1 on a ridge, 0 down in the groove
    front.push([at(t), y0 + t * (y1 - y0), 1 / len, -slope / len, 0.55 + 0.45 * open])
  }
  const back = front.map(([u, y, nu, ny]) => [u - sheet, y, -nu, -ny, 0.85])
  const lip = ([u, y], ny) => [[u, y, 0, ny, 1], [u - sheet, y, 0, ny, 1]]
  return [front, back, lip(front[0], -1), lip(front.at(-1), 1)]
}

function railGeometry(r, side) {
  const pts = loop(r)
  const steel = new THREE.Color(C.railColor)
  const position = []
  const normal = []
  const color = []
  const index = []
  for (const strip of beamStrips()) {
    const first = position.length / 3
    const m = strip.length
    for (const [x, z, nx, nz] of pts) {
      for (const [u, y, nu, ny, shade] of strip) {
        position.push(x + nx * u * side, y, z + nz * u * side)
        normal.push(nx * nu * side, ny, nz * nu * side)
        // Sunlit tops, dark undersides and groove
        const k = shade * (0.85 + 0.95 * Math.max(0, ny) - 0.4 * Math.max(0, -ny))
        color.push(steel.r * k, steel.g * k, steel.b * k)
      }
    }
    // Turn the strip's faces the way its normals point (checked on the first one)
    const v = (i) => new THREE.Vector3().fromArray(position, (first + i) * 3)
    const face = v(1).sub(v(0)).cross(v(m).sub(v(0)))
    const flip = face.dot(new THREE.Vector3().fromArray(normal, first * 3).add(new THREE.Vector3().fromArray(normal, (first + 1) * 3))) < 0
    for (let i = 0; i < pts.length; i++) {
      for (let k = 0; k < m - 1; k++) {
        const a = first + i * m + k
        const b = first + ((i + 1) % pts.length) * m + k
        index.push(...(flip ? [a, b, a + 1, a + 1, b, b + 1] : [a, a + 1, b, a + 1, b + 1, b]))
      }
    }
  }
  return toGeometry({ position, normal, color }).setIndex(index)
}

// Posts at even steps along both loops, as instance matrices; the gantry's towers stand midway between two
function postMatrices() {
  const list = []
  for (const [r, side] of SIDES) {
    const pts = loop(r)
    const ends = [] // length run at the end of each segment
    pts.reduce((sum, a, i) => {
      const b = pts[(i + 1) % pts.length]
      return (ends[i] = sum + Math.hypot(b[0] - a[0], b[1] - a[1]))
    }, 0)
    const total = ends.at(-1)
    const n = Math.round(total / C.postSpacingMeters)
    const gantry = total - (GANTRY_Z - (CZ - HALF_S)) // the loop ends down the east straight
    const u = -(C.railDepth + C.postDepth / 2) * side
    for (let k = 0; k < n; k++) {
      const want = (gantry + ((k + 0.5) * total) / n) % total
      const i = ends.findIndex((e) => e >= want)
      const from = i ? ends[i - 1] : 0
      const t = (want - from) / (ends[i] - from)
      const [x, z, nx, nz] = pts[i].map((v, c) => v + (pts[(i + 1) % pts.length][c] - v) * t)
      list.push(new THREE.Matrix4().makeRotationY(Math.atan2(nx, nz)).setPosition(x + nx * u, C.postTopY / 2, z + nz * u))
    }
  }
  return list
}

// Orange / cream blocks along both bends: on the pale apron outside, on the edge of the grass inside
function curbGeometry() {
  const orange = new THREE.Color('#F08A5D')
  const cream = new THREE.Color('#FAF3E8')
  const out = quads()
  for (const [r0, r1] of [[CURB_IN, R_IN - 0.07], [R_OUT + 0.07, CURB_OUT]]) {
    const blocks = Math.round((Math.PI * r1) / 1.9 / 2) * 2 + 1
    const steps = 3
    for (const [cz, a0] of [[CZ - HALF_S, 0], [CZ + HALF_S, Math.PI]]) {
      for (let i = 0; i < blocks * steps; i++) {
        const a = a0 - (Math.PI * i) / (blocks * steps)
        const b = a0 - (Math.PI * (i + 1)) / (blocks * steps)
        const v = (r, t) => [CX + r * Math.cos(t), 0.011, cz + r * Math.sin(t)]
        pushQuad(out, v(r0, a), v(r1, a), v(r1, b), v(r0, b), [0, 1, 0], Math.floor(i / steps) % 2 ? cream : orange)
      }
    }
  }
  return toGeometry(out)
}

// Collider boxes: one per straight, WALL.segs per bend, a little longer than their gap
function wallBoxes() {
  const boxes = []
  for (const [r, side] of SIDES) {
    const rc = r - side * WALL.half // the front face sits on the rail's front
    for (const s of [-1, 1]) boxes.push({ args: [WALL.half, WALL.h / 2, HALF_S], position: [CX + s * rc, WALL.h / 2, CZ], yaw: 0 })
    const half = (rc * Math.tan(Math.PI / WALL.segs / 2)) * 1.03
    for (const [cz, dir] of [[CZ - HALF_S, -1], [CZ + HALF_S, 1]]) {
      for (let i = 0; i < WALL.segs; i++) {
        const a = (Math.PI * (i + 0.5)) / WALL.segs
        boxes.push({ args: [WALL.half, WALL.h / 2, half], position: [CX + rc * Math.cos(a), WALL.h / 2, cz + dir * rc * Math.sin(a)], yaw: -dir * a })
      }
    }
  }
  return boxes
}
const BOXES = wallBoxes()

function build() {
  const metal = { roughness: C.railRoughness, metalness: C.railMetalness }
  return {
    inner: railGeometry(FENCE_IN, 1),
    outer: railGeometry(FENCE_OUT, -1),
    post: new THREE.BoxGeometry(C.postWidth, C.postTopY, C.postDepth),
    curbs: curbGeometry(),
    rail: paintedMaterial({ glow: C.glow, ...metal }),
    steel: new THREE.MeshStandardMaterial({ ...metal, color: C.postColor, emissive: C.postColor, emissiveIntensity: C.glow }),
    paint: paintedMaterial({ glow: 0.4, roughness: 0.95 }),
  }
}
const POSTS = postMatrices()

export default function RaceGuardrails() {
  const p = useBuilt(build)
  const up = useRaceStore((s) => s.raceState !== 'IDLE')
  const group = useRef()
  const posts = useRef()

  useEffect(() => {
    POSTS.forEach((m, i) => posts.current.setMatrixAt(i, m))
    posts.current.instanceMatrix.needsUpdate = true
    posts.current.computeBoundingSphere()
  }, [])
  useEffect(() => {
    if (up) playRailRise()
  }, [up])

  useFrame((_, delta) => {
    const g = group.current
    if (!up && !g.visible) return
    g.visible = true
    g.position.y = THREE.MathUtils.damp(g.position.y, up ? 0 : DOWN, RISE, Math.min(delta, 1 / 30))
    if (!up && g.position.y < DOWN + 0.02) g.visible = false
  })

  return (
    <>
      <mesh geometry={p.curbs} material={p.paint} visible={up} />
      <group ref={group} position={[0, DOWN, 0]} visible={false} name="raceGuardrails">
        <mesh geometry={p.inner} material={p.rail} />
        <mesh geometry={p.outer} material={p.rail} />
        <instancedMesh ref={posts} args={[p.post, p.steel, POSTS.length]} />
      </group>
      {up && (
        <RigidBody type="fixed" colliders={false}>
          {BOXES.map((b, i) => (
            <CuboidCollider key={i} args={b.args} position={b.position} rotation={[0, b.yaw, 0]} friction={0.04} restitution={0.25} />
          ))}
        </RigidBody>
      )}
    </>
  )
}
