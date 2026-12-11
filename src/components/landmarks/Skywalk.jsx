/* Thapar "Skywalk" — drivable blockout (replaces the three placeholder blocks + the old glass
   bridge, Vibhu 2026-12-11): a ramp up, an elevated flat deck, a ramp down, along Z on the
   far -X side of the campus (where the blocks stood, x -26.7 → -17.1). Low rails on both
   edges keep the golf cart on top. Everything solid (fixed convex-hull / cuboid colliders in
   the exterior physics world). Real campus details in Phase 3. */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js'
import { RigidBody, CuboidCollider, ConvexHullCollider } from '@react-three/rapier'

const X0 = -26.7
const X1 = -17.1
const BASE = -0.02 // ground plane
const H = 3.0 // deck top
const DECK = { z0: -3.3, z1: 4.35 } // the middle block's span (joined to its neighbours)
const RAMP_L = 10 // run of each ramp → ~17° (the cart's arcade physics climbs it easily)
const RAIL = { h: 0.9, t: 0.25 }

const COLOR = '#d5d6d4'
const RAIL_COLOR = '#a9aaa6'

const v = (x, y, z) => new THREE.Vector3(x, y, z)

// A ramp wedge from the deck edge zTop (height H) down to the ground at zFoot
const rampPoints = (zTop, zFoot) => [
  v(X0, BASE, zTop), v(X1, BASE, zTop), v(X0, H, zTop), v(X1, H, zTop),
  v(X0, BASE, zFoot), v(X1, BASE, zFoot),
]
// A rail that follows a ramp: a sloped bar on its surface, between x a and b
const rampRailPoints = (a, b, zTop, zFoot) => [
  v(a, H, zTop), v(b, H, zTop), v(a, H + RAIL.h, zTop), v(b, H + RAIL.h, zTop),
  v(a, BASE, zFoot), v(b, BASE, zFoot), v(a, BASE + RAIL.h, zFoot), v(b, BASE + RAIL.h, zFoot),
]

export default function Skywalk() {
  const parts = useMemo(() => {
    const up = { top: DECK.z1, foot: DECK.z1 + RAMP_L }
    const down = { top: DECK.z0, foot: DECK.z0 - RAMP_L }
    const ramps = [up, down].map((r) => rampPoints(r.top, r.foot))
    const rails = [up, down].flatMap((r) => [
      rampRailPoints(X0, X0 + RAIL.t, r.top, r.foot),
      rampRailPoints(X1 - RAIL.t, X1, r.top, r.foot),
    ])
    const hull = (pts) => ({
      geometry: new ConvexGeometry(pts),
      vertices: new Float32Array(pts.flatMap((p) => [p.x, p.y, p.z])),
    })
    return { ramps: ramps.map(hull), rails: rails.map(hull) }
  }, [])
  const mats = useMemo(
    () => ({
      body: new THREE.MeshStandardMaterial({ color: COLOR, roughness: 0.9, flatShading: true }),
      rail: new THREE.MeshStandardMaterial({ color: RAIL_COLOR, roughness: 0.8, flatShading: true }),
    }),
    []
  )
  useEffect(
    () => () => {
      ;[...parts.ramps, ...parts.rails].forEach((p) => p.geometry.dispose())
      Object.values(mats).forEach((m) => m.dispose())
    },
    [parts, mats]
  )

  const deckLen = DECK.z1 - DECK.z0
  const deckZ = (DECK.z0 + DECK.z1) / 2
  const deckX = (X0 + X1) / 2

  return (
    <group>
      {/* ---- Visuals ---- */}
      <mesh position={[deckX, (BASE + H) / 2, deckZ]} material={mats.body}>
        <boxGeometry args={[X1 - X0, H - BASE, deckLen]} />
      </mesh>
      {parts.ramps.map((r, i) => (
        <mesh key={i} geometry={r.geometry} material={mats.body} />
      ))}
      {[X0 + RAIL.t / 2, X1 - RAIL.t / 2].map((x) => (
        <mesh key={x} position={[x, H + RAIL.h / 2, deckZ]} material={mats.rail}>
          <boxGeometry args={[RAIL.t, RAIL.h, deckLen]} />
        </mesh>
      ))}
      {parts.rails.map((r, i) => (
        <mesh key={i} geometry={r.geometry} material={mats.rail} />
      ))}

      {/* ---- Fixed colliders ---- */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[(X1 - X0) / 2, (H - BASE) / 2, deckLen / 2]} position={[deckX, (BASE + H) / 2, deckZ]} />
        {[X0 + RAIL.t / 2, X1 - RAIL.t / 2].map((x) => (
          <CuboidCollider key={x} args={[RAIL.t / 2, RAIL.h / 2, deckLen / 2]} position={[x, H + RAIL.h / 2, deckZ]} />
        ))}
        {[...parts.ramps, ...parts.rails].map((p, i) => (
          <ConvexHullCollider key={i} args={[p.vertices]} />
        ))}
      </RigidBody>
    </group>
  )
}
