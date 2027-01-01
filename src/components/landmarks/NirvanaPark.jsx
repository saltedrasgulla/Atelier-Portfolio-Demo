/* Nirvana Park on the bottom-right lawn (Vibhu's brief, map sketch, lake outline and picture, 2027-01-01):
   a C-shaped lake you can drive through, and a green hill inside its bay with a pathway cut through it
   between two concrete walls, running down into the water at its east end.
   - Shape, heights and geometry: nirvanaKit.js (GardenWorld cuts its ground and ground collider open
     with the same rectangle). Water shader: nirvanaWater.js.
   - Solid: the terrain (heightfield), the hill + path (triangles), the walls, the tree trunks. The
     stones, bushes and brick edging aren't, so nothing can trap the cart.
   - In the water (`cartTelemetry.wet`, set by GolfCart): collar + rings, a splash going in, light wading
     sounds. All of it through refs and uniforms: no React renders while driving. */

import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { RigidBody, ConvexHullCollider, CylinderCollider, HeightfieldCollider, TrimeshCollider, interactionGroups } from '@react-three/rapier'
import * as THREE from 'three'
import { useWorldStore, cartTelemetry } from '../../store/useWorldStore'
import { playSplash, playWade } from '../../utils/sfx'
import { canvasTexture, paintedMaterial, useBuilt } from '../race/raceKit'
import { buildDetails, buildHill, buildPath, buildTerrain, buildWater, colliderMesh, TREES, WALL_COLLIDERS, WALL_GROUP, NIRVANA_PARK_CONFIG } from './nirvanaKit'
import { makeWaterMaterial, RIPPLES } from './nirvanaWater'

export { NIRVANA_PARK_CONFIG }

const RING_EVERY = 1.5 // m driven per ring…
const RING_MIN_GAP = 0.13 // …at most one per this many seconds (24 rings have to last)
const NO_CAST = { noCast: true }
const RING_IDLE = 1.1 // s between the faint rings of a standing cart

// Vertex colours with a faint glow of their own (`aGlow`: 0 on the lawn, so it matches the lawn around)
function groundMaterial(map = null) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, map })
  m.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float aGlow;\nvarying float vGlow;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow;')
  }
  m.customProgramCacheKey = () => `nirvana-ground-${map ? 'map' : 'flat'}`
  return m
}

// Running-bond pavers, drawn in greys that multiply the path's colour; one tile = 1.6 × 1.6 m
const PAVER_TILE = 1.6
function paverTexture() {
  const t = canvasTexture(256, 256, (g, w) => {
    g.fillStyle = '#d9d4d0'
    g.fillRect(0, 0, w, w)
    const bw = w / 4
    const bh = w / 8
    for (let r = 0; r < 8; r++) {
      for (let c = -1; c < 4; c++) {
        const k = 238 + ((r * 7 + ((c + 4) % 4) * 5) % 4) * 5
        g.fillStyle = `rgb(${k},${k},${k})`
        g.fillRect(c * bw + (r % 2) * (bw / 2) + 1.5, r * bh + 1.5, bw - 3, bh - 3)
        if (r % 2 && c === -1) g.fillRect(3 * bw + bw / 2 + 1.5, r * bh + 1.5, bw / 2 - 1.5, bh - 3)
      }
    }
  })
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.repeat.set(1 / PAVER_TILE, 1 / PAVER_TILE)
  return t
}

function build() {
  const terrain = buildTerrain()
  const hill = buildHill()
  const path = buildPath()
  const pavers = paverTexture()
  return {
    terrain,
    hill,
    path,
    hillCollider: colliderMesh(hill),
    pathCollider: colliderMesh(path),
    water: buildWater(),
    details: buildDetails(),
    pavers,
    waterMaterial: makeWaterMaterial(terrain),
    groundMaterial: groundMaterial(),
    pathMaterial: groundMaterial(pavers),
    detailMaterial: paintedMaterial({ glow: 0.38, roughness: 0.95, flatShading: true }),
  }
}

export default function NirvanaPark() {
  const park = useBuilt(build)
  const water = useRef()
  const sim = useRef({ next: 0, x: 0, z: 0, since: 0, wasWet: false, wade: 0 })

  useFrame((_, delta) => {
    const mesh = water.current
    if (!mesh || useWorldStore.getState().worldMode === 'IN_ROOM') return
    const u = mesh.material.uniforms
    const dt = Math.min(delta, 0.1)
    const s = sim.current
    const { position: p, speed, yaw, wet } = cartTelemetry
    const now = u.uTime.value + dt
    u.uTime.value = now
    u.uCartPos.value.set(p.x, p.z, yaw)
    u.uCartInWater.value = THREE.MathUtils.damp(u.uCartInWater.value, wet, 10, dt)
    u.uCartSpeed.value = THREE.MathUtils.damp(u.uCartSpeed.value, Math.min(1, speed / 7), 5, dt)

    const ring = (strength) => {
      u.uRipples.value[s.next].set(p.x, p.z, now, strength)
      s.next = (s.next + 1) % RIPPLES
      s.x = p.x
      s.z = p.z
      s.since = 0
    }
    const isWet = wet > (s.wasWet ? 0.04 : 0.12)
    if (isWet && !s.wasWet) {
      ring(1)
      if (speed > 1) playSplash(Math.min(1, speed / 9))
    }
    s.wasWet = isWet
    if (!isWet) return
    s.since += dt
    const moved = Math.hypot(p.x - s.x, p.z - s.z)
    if (moved > RING_EVERY && s.since > RING_MIN_GAP) ring(0.45 + 0.55 * Math.min(1, speed / 7))
    else if (s.since > RING_IDLE) ring(0.35)
    s.wade -= dt
    if (speed > 0.8 && s.wade <= 0) {
      s.wade = 0.34 + Math.random() * 0.2
      playWade(Math.min(1, speed / 7))
    }
  })

  return (
    <group name="nirvanaPark">
      {/* (the ground itself only takes shadows: CampusAtmosphere) */}
      <mesh geometry={park.terrain.geometry} material={park.groundMaterial} userData={NO_CAST} />
      <mesh geometry={park.hill} material={park.groundMaterial} userData={NO_CAST} />
      <mesh geometry={park.path} material={park.pathMaterial} userData={NO_CAST} />
      <mesh geometry={park.details} material={park.detailMaterial} />
      {/* Before the other see-through things (the cart's windshield is above it) */}
      <mesh ref={water} geometry={park.water} material={park.waterMaterial} renderOrder={-1} />

      <RigidBody type="fixed" colliders={false}>
        <HeightfieldCollider args={park.terrain.heightfield.args} position={park.terrain.heightfield.position} friction={0.6} />
        <TrimeshCollider args={park.hillCollider} friction={0.6} />
        <TrimeshCollider args={park.pathCollider} friction={0.6} />
        {WALL_COLLIDERS.map((args, i) => (
          <ConvexHullCollider key={i} args={args} friction={0} collisionGroups={interactionGroups(WALL_GROUP)} />
        ))}
        {TREES.map(([x, z, s], i) => (
          <CylinderCollider key={i} args={[1.1 * s, 0.18 * s]} position={[x, 1.1 * s, z]} />
        ))}
      </RigidBody>
    </group>
  )
}
