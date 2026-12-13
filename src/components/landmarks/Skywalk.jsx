/* Thapar "Skywalk" (campus map, North-East quadrant between the cream walkway and the Upper
   East Road): a coral-red segmented bridge — tapered west wing (ramp up) → raised central span
   → tapered east wing (ramp down), running along X. Still drivable like the 2026-12-11 version
   Vibhu asked for ("a starting and closing ramp the car can climb"): ramps ~16°, rails on
   every edge. The central span is open underneath on four piers (2.2 m+ clearance — the cart
   drives under it too), with a gently arched underside. Dark trim lines at the segment joints.
   Fixed colliders: ramps + rails (convex hulls), deck slab, deck rails, piers.
   Layout: src/data/campusLayout.js (SKYWALK). */

import { Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js'
import { Text } from '@react-three/drei'
import { RigidBody, CuboidCollider, ConvexHullCollider } from '@react-three/rapier'
import { SKYWALK, Y } from '../../data/campusLayout'

const FONT = '/fonts/YanoneKaffeesatz-Bold.ttf'
const { x0: XW, rampL, deckL, zc: ZC, topW, footW, h: H } = SKYWALK
const XA = XW + rampL // west ramp top / deck start
const XB = XA + deckL // deck end / east ramp top
const XE = XB + rampL // east ramp foot
const BASE = Y.ground
const DECK_T = 0.3 // driving slab
const BEAM = { end: 0.6, mid: 0.35 } // arched side beam depth at the piers / mid-span
const RAIL = { h: 0.9, t: 0.25 }
const PIER = 0.6
const TRIM = 0.14

const CORAL = '#e0535e'
const CORAL_DARK = '#c13f4b'
const TRIM_COLOR = '#3a2a2e'

const v = (x, y, z) => new THREE.Vector3(x, y, z)

// Tapered ramp wedge: full width at the deck edge (height H), narrower foot on the ground
function rampPoints(xTop, xFoot) {
  const t = topW / 2
  const f = footW / 2
  return [
    v(xTop, BASE, ZC - t), v(xTop, BASE, ZC + t), v(xTop, H, ZC - t), v(xTop, H, ZC + t),
    v(xFoot, BASE, ZC - f), v(xFoot, BASE, ZC + f),
  ]
}
// Rail following a tapered ramp edge (side = -1 north, +1 south)
function rampRailPoints(xTop, xFoot, side) {
  const zt = ZC + side * (topW / 2)
  const zf = ZC + side * (footW / 2)
  const i = -side * RAIL.t // inward
  return [
    v(xTop, H, zt), v(xTop, H, zt + i), v(xTop, H + RAIL.h, zt), v(xTop, H + RAIL.h, zt + i),
    v(xFoot, BASE, zf), v(xFoot, BASE, zf + i), v(xFoot, BASE + RAIL.h, zf), v(xFoot, BASE + RAIL.h, zf + i),
  ]
}

// Side beam under the span: flat top at H, gently arched underside, extruded across the width
function beamGeometry() {
  const s = new THREE.Shape()
  s.moveTo(XA, H)
  s.lineTo(XB, H)
  s.lineTo(XB, H - BEAM.end)
  // quadratic apex = ¼·end + ½·ctrl + ¼·end → ctrl depth for a BEAM.mid apex
  s.quadraticCurveTo((XA + XB) / 2, H - (2 * BEAM.mid - BEAM.end), XA, H - BEAM.end)
  s.lineTo(XA, H)
  const g = new THREE.ExtrudeGeometry(s, { depth: topW, bevelEnabled: false, curveSegments: 16 })
  g.translate(0, 0, ZC - topW / 2)
  return g
}

export default function Skywalk() {
  const parts = useMemo(() => {
    const ramps = [rampPoints(XA, XW), rampPoints(XB, XE)]
    const rails = [
      rampRailPoints(XA, XW, -1), rampRailPoints(XA, XW, 1),
      rampRailPoints(XB, XE, -1), rampRailPoints(XB, XE, 1),
    ]
    const hull = (pts) => ({
      geometry: new ConvexGeometry(pts),
      vertices: new Float32Array(pts.flatMap((p) => [p.x, p.y, p.z])),
    })
    return { ramps: ramps.map(hull), rails: rails.map(hull), beam: beamGeometry() }
  }, [])
  const mats = useMemo(
    () => ({
      body: new THREE.MeshStandardMaterial({ color: CORAL, roughness: 0.8, flatShading: true }),
      rail: new THREE.MeshStandardMaterial({ color: CORAL_DARK, roughness: 0.8, flatShading: true }),
      trim: new THREE.MeshStandardMaterial({ color: TRIM_COLOR, roughness: 0.7 }),
    }),
    []
  )
  useEffect(
    () => () => {
      ;[...parts.ramps, ...parts.rails].forEach((p) => p.geometry.dispose())
      parts.beam.dispose()
      Object.values(mats).forEach((m) => m.dispose())
    },
    [parts, mats]
  )

  const deckX = (XA + XB) / 2
  const railZ = [ZC - topW / 2 + RAIL.t / 2, ZC + topW / 2 - RAIL.t / 2]
  const pierX = [XA + 0.6, XB - 0.6]
  const pierZ = [ZC - topW / 2 + 0.6, ZC + topW / 2 - 0.6]
  const pierH = H - BEAM.end + 0.05

  return (
    <group>
      {/* ---- Visuals ---- */}
      <mesh geometry={parts.beam} material={mats.body} />
      {parts.ramps.map((r, i) => (
        <mesh key={i} geometry={r.geometry} material={mats.body} />
      ))}
      {railZ.map((z) => (
        <mesh key={z} position={[deckX, H + RAIL.h / 2, z]} material={mats.rail}>
          <boxGeometry args={[deckL, RAIL.h, RAIL.t]} />
        </mesh>
      ))}
      {parts.rails.map((r, i) => (
        <mesh key={i} geometry={r.geometry} material={mats.rail} />
      ))}
      {pierX.flatMap((x) =>
        pierZ.map((z) => (
          <mesh key={`${x}${z}`} position={[x, pierH / 2 + BASE, z]} material={mats.rail}>
            <boxGeometry args={[PIER, pierH, PIER]} />
          </mesh>
        ))
      )}
      {/* Dark trim: segment joints across the deck, caps along the deck rails */}
      {[XA, XB].map((x) => (
        <mesh key={x} position={[x, H + 0.006, ZC]} rotation={[-Math.PI / 2, 0, 0]} material={mats.trim}>
          <planeGeometry args={[TRIM, topW]} />
        </mesh>
      ))}
      {railZ.map((z) => (
        <mesh key={z} position={[deckX, H + RAIL.h + 0.01, z]} material={mats.trim}>
          <boxGeometry args={[deckL, 0.02, RAIL.t + 0.02]} />
        </mesh>
      ))}
      {[XA, XB].flatMap((x) =>
        [-1, 1].map((s) => (
          <mesh key={`${x}${s}`} position={[x, H - BEAM.end / 2, ZC + s * (topW / 2 + 0.006)]} material={mats.trim}>
            <boxGeometry args={[TRIM, BEAM.end, 0.01]} />
          </mesh>
        ))
      )}
      {/* SKYWALK on the south rail's outer face */}
      <Suspense fallback={null}>
        <Text
          font={FONT}
          fontSize={0.62}
          letterSpacing={0.25}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          position={[deckX, H + RAIL.h / 2, ZC + topW / 2 + 0.01]}
        >
          SKYWALK
        </Text>
      </Suspense>

      {/* ---- Fixed colliders ---- */}
      <RigidBody type="fixed" colliders={false}>
        <CuboidCollider args={[deckL / 2, DECK_T / 2, topW / 2]} position={[deckX, H - DECK_T / 2, ZC]} />
        {railZ.map((z) => (
          <CuboidCollider key={z} args={[deckL / 2, RAIL.h / 2, RAIL.t / 2]} position={[deckX, H + RAIL.h / 2, z]} />
        ))}
        {pierX.flatMap((x) =>
          pierZ.map((z) => <CuboidCollider key={`${x}${z}`} args={[PIER / 2, pierH / 2, PIER / 2]} position={[x, pierH / 2 + BASE, z]} />)
        )}
        {[...parts.ramps, ...parts.rails].map((p, i) => (
          <ConvexHullCollider key={i} args={[p.vertices]} />
        ))}
      </RigidBody>
    </group>
  )
}
