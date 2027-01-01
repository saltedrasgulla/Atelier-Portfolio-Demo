/* Pop-up guardrails round both edges of the track (the inner one keeps you off the football field) and
   the pastel orange / cream curbs on the two bends. Free roam: the curbs are hidden, the rails sit under
   the lawn with no colliders. From the countdown until the race is over they stand up and slide the cart along. */

import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { useRaceStore } from '../../store/useRaceStore'
import { playRailRise } from '../../utils/sfx'
import { CX, CZ, HALF_S, R_IN, R_OUT, RAIL_IN, RAIL_OUT } from '../../data/raceLayout'
import { RUNNING_TRACK_CONFIG as T } from '../landmarks/RunningTrack'
import { useBuilt, pushQuad, quads, toGeometry, paintedMaterial } from './raceKit'

const DOWN = -1.1
const RISE = 9 // damp rate: up in ~0.45 s
const POST_GAP = 2.2
const RAIL_COLOR = '#34394A'
// W-beam cross-section: [toward the track, height], the front from the bottom up
const W_BEAM = [[0, 0.41], [0.08, 0.45], [0.08, 0.53], [0.015, 0.58], [0.08, 0.63], [0.08, 0.71], [0, 0.75]]
const BACK = -0.035
const WALL = { h: 1.2, half: 0.2, segs: 24 } // colliders, per bend

// Points along the oval at radius r, with the direction pointing away from the field: [x, z, nx, nz]
const BEND = 48
function loop(r) {
  const pts = []
  for (const [cz, a0] of [[CZ - HALF_S, 0], [CZ + HALF_S, Math.PI]]) {
    for (let i = 0; i <= BEND; i++) {
      const a = a0 - (Math.PI * i) / BEND
      pts.push([CX + r * Math.cos(a), cz + r * Math.sin(a), Math.cos(a), Math.sin(a)])
    }
  }
  return pts
}

// side: which way the front faces along the normal (+1 = away from the field)
function railGeometry(r, side) {
  const pts = loop(r)
  const profile = [...W_BEAM, [BACK, 0.75], [BACK, 0.41]]
  const out = quads()
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i]
    const q = pts[(i + 1) % pts.length]
    for (let k = 0; k < profile.length; k++) {
      const [u0, y0] = profile[k]
      const [u1, y1] = profile[(k + 1) % profile.length]
      const v = (pt, u, y) => [pt[0] + pt[2] * u * side, y, pt[1] + pt[3] * u * side]
      const nu = (y1 - y0) * side // outward for a front drawn bottom → top
      pushQuad(out, v(p, u0, y0), v(q, u0, y0), v(q, u1, y1), v(p, u1, y1), [p[2] * nu, u0 - u1, p[3] * nu])
    }
  }
  return toGeometry(out)
}

// Posts every POST_GAP metres along both loops, as instance matrices
function postMatrices() {
  const list = []
  for (const [r, side] of [[RAIL_IN, 1], [RAIL_OUT, -1]]) {
    const pts = loop(r)
    const total = 2 * Math.PI * r + 4 * HALF_S
    const n = Math.round(total / POST_GAP)
    let i = 0
    let from = 0
    for (let k = 0; k < n; k++) {
      const want = (k * total) / n
      for (;;) {
        const a = pts[i % pts.length]
        const b = pts[(i + 1) % pts.length]
        const len = Math.hypot(b[0] - a[0], b[1] - a[1])
        if (from + len >= want || i > 2 * pts.length) {
          const t = Math.min(1, (want - from) / len)
          const nx = a[2] + (b[2] - a[2]) * t
          const nz = a[3] + (b[3] - a[3]) * t
          const u = -0.085 * side
          const m = new THREE.Matrix4().makeRotationY(Math.atan2(nx, nz))
          list.push(m.setPosition(a[0] + (b[0] - a[0]) * t + nx * u, 0.36, a[1] + (b[1] - a[1]) * t + nz * u))
          break
        }
        from += len
        i++
      }
    }
  }
  return list
}

// Orange / cream blocks along both bends: on the pale apron outside, on the edge of the grass inside
function curbGeometry() {
  const orange = new THREE.Color('#F08A5D')
  const cream = new THREE.Color('#FAF3E8')
  const out = quads()
  for (const [r0, r1] of [[R_IN - 0.62, R_IN - 0.07], [R_OUT + 0.07, R_OUT + T.apronWidth]]) {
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
  for (const [r, side] of [[RAIL_IN, 1], [RAIL_OUT, -1]]) {
    const rc = r - side * (WALL.half - 0.08) // the front face sits on the rail's front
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
  const metal = { roughness: 0.42, metalness: 0.45, color: RAIL_COLOR, emissive: RAIL_COLOR, emissiveIntensity: 0.8 }
  return {
    inner: railGeometry(RAIL_IN, 1),
    outer: railGeometry(RAIL_OUT, -1),
    post: new THREE.BoxGeometry(0.13, 0.72, 0.09),
    curbs: curbGeometry(),
    rail: new THREE.MeshStandardMaterial(metal),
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
        <instancedMesh ref={posts} args={[p.post, p.rail, POSTS.length]} />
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
