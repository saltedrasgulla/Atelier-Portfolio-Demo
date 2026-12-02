import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useElectricalStore } from '../store/useElectricalStore'

/* ------------------------------------------------------------------
   Warm fairy string lights draped across the front of the overhead
   cupboard (right switchboard rocker toggles them: isFairyLightsOn).

   Mounted inside DeskWall's desk-local group, so coordinates are
   desk-local: cupboard front face at x = frontX, spans z = ±halfWidth,
   y = bottomY → bottomY + height. +Z = the viewer's left.
   ------------------------------------------------------------------ */

const WIRE_R = 0.002
const WIRE_OUT = 0.008 // wire sits this far in front of the wood
const BULB_COUNT = 26
const SOCKET_R = 0.0025
const SOCKET_H = 0.009
const BULB_R = 0.0028
const BULB_LEN = 0.005 // capsule's straight part (total ≈ 0.0106)
const HALO_SIZE = 0.055
const FADE_RATE = 20 // ~0.15 s to settle when toggled

const WIRE_COLOR = '#141414'
const SOCKET_COLOR = '#181818'
const LIGHT_COLOR = '#ffbe73'
// Physical units: small numbers already light the cupboard; 0.45–0.7 washed it out
const LIGHT_INTENSITY = [0.09, 0.09, 0.07]

// Deterministic jitter so the sockets don't reshuffle on every reload
function seeded(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// Points along a sagging span from a → b (parabolic dip at the middle)
function sagSpan(a, b, sag, steps = 6) {
  const pts = []
  for (let i = 1; i <= steps; i++) {
    const t = i / steps
    const p = new THREE.Vector3().lerpVectors(a, b, t)
    p.y -= sag * 4 * t * (1 - t)
    pts.push(p)
  }
  return pts
}

function buildPath({ frontX, bottomY, height, halfWidth, ply }) {
  const x = frontX + WIRE_OUT
  const topY = bottomY + height - ply / 2 // middle of the top lip
  const lowY = bottomY + ply / 2 // middle of the bottom lip
  const zL = halfWidth - ply / 2 // left side panel (viewer's left, +Z)
  const zR = -zL

  const V = (y, z, dx = 0) => new THREE.Vector3(x + dx, y, z)

  // Start part-way down the left side, climb to the top-left corner
  const main = [V(bottomY + height * 0.45, zL + 0.004, 0.002), V(bottomY + height * 0.72, zL, 0.003), V(topY, zL - 0.01)]
  // Top front edge: dip in front of each cubby, hooked up at the divider
  main.push(...sagSpan(V(topY, zL - 0.01), V(topY, 0), 0.026))
  main.push(...sagSpan(V(topY, 0), V(topY, zR + 0.01), 0.03))
  // Down the right side with a slight outward bow
  main.push(V(bottomY + height * 0.62, zR, 0.006), V(bottomY + height * 0.25, zR + 0.002, 0.004), V(lowY, zR + 0.012))
  // Bottom front edge: hangs a little below the lip in two sags
  main.push(...sagSpan(V(lowY, zR + 0.012), V(lowY - 0.004, 0.02), 0.026))
  main.push(...sagSpan(V(lowY - 0.004, 0.02), V(lowY, zL - 0.012), 0.022))

  // Slack tail: round the left side panel and back toward the wall
  const end = main[main.length - 1]
  const tail = [
    end.clone(),
    new THREE.Vector3(frontX + 0.004, lowY - 0.022, halfWidth + 0.004),
    new THREE.Vector3(frontX - 0.05, lowY - 0.03, halfWidth + 0.005),
    new THREE.Vector3(frontX - 0.13, lowY - 0.022, halfWidth + 0.004),
  ]

  return {
    main: new THREE.CatmullRomCurve3(main, false, 'centripetal'),
    tail: new THREE.CatmullRomCurve3(tail, false, 'centripetal'),
  }
}

// Soft warm radial glow for the bulb halos
function makeHaloTexture() {
  const size = 128
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, 'rgba(255, 248, 230, 1)')
  g.addColorStop(0.18, 'rgba(255, 214, 150, 0.75)')
  g.addColorStop(0.45, 'rgba(255, 158, 61, 0.22)')
  g.addColorStop(1, 'rgba(255, 158, 61, 0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

const BULB_ON = new THREE.Color('#fff7e0')
const BULB_OFF = new THREE.Color('#4a4640')
const UP = new THREE.Vector3(0, 1, 0)

export default function FairyLights({ frontX, bottomY, height, halfWidth, ply }) {
  const on = useElectricalStore((s) => s.isFairyLightsOn)
  const level = useRef(on ? 1 : 0)
  const socketsRef = useRef()
  const bulbsRef = useRef()
  const haloRef = useRef()
  const lightRefs = useRef([])

  const data = useMemo(() => {
    const { main, tail } = buildPath({ frontX, bottomY, height, halfWidth, ply })
    const rand = seeded(305)

    const wireMat = new THREE.MeshStandardMaterial({ color: WIRE_COLOR, roughness: 0.85 })
    const socketMat = new THREE.MeshStandardMaterial({ color: SOCKET_COLOR, roughness: 0.8 })
    const bulbMat = new THREE.MeshStandardMaterial({
      color: BULB_ON.clone(),
      emissive: new THREE.Color('#ffbe6b'),
      emissiveIntensity: 3.5,
      roughness: 0.2,
      transparent: true,
      opacity: 1,
      toneMapped: false,
    })
    const haloTex = makeHaloTexture()
    const haloMat = new THREE.PointsMaterial({
      size: HALO_SIZE,
      map: haloTex,
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    })

    const geos = {
      wire: new THREE.TubeGeometry(main, 140, WIRE_R, 6, false),
      tail: new THREE.TubeGeometry(tail, 24, WIRE_R, 6, false),
      socket: new THREE.CylinderGeometry(SOCKET_R * 0.85, SOCKET_R, SOCKET_H, 8),
      bulb: new THREE.CapsuleGeometry(BULB_R, BULB_LEN, 4, 8),
    }

    // Bulbs evenly along the wire, each socket pointing out/down at its own angle
    const socketMats = []
    const bulbMats = []
    const haloPos = new Float32Array(BULB_COUNT * 3)
    const m = new THREE.Matrix4()
    const q = new THREE.Quaternion()
    const one = new THREE.Vector3(1, 1, 1)
    for (let i = 0; i < BULB_COUNT; i++) {
      const t = (i + 0.5) / BULB_COUNT
      const p = main.getPointAt(t)
      const dir = new THREE.Vector3(
        0.55 + rand() * 0.45, // out toward the room
        -(0.35 + rand() * 0.75), // drooping down
        (rand() - 0.5) * 1.1 // swinging left / right
      ).normalize()
      q.setFromUnitVectors(UP, dir)

      const socketPos = p.clone().addScaledVector(dir, SOCKET_H / 2)
      socketMats.push(m.compose(socketPos, q, one).clone())
      const bulbPos = p.clone().addScaledVector(dir, SOCKET_H + BULB_R + BULB_LEN / 2 - 0.001)
      bulbMats.push(m.compose(bulbPos, q, one).clone())
      bulbPos.toArray(haloPos, i * 3)
    }
    const haloGeo = new THREE.BufferGeometry()
    haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPos, 3))
    haloGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(BULB_COUNT * 3).fill(1), 3))
    geos.halo = haloGeo

    // Per-bulb shimmer phases / speeds
    const phase = Array.from({ length: BULB_COUNT }, () => [rand() * Math.PI * 2, 0.6 + rand() * 0.9])

    const x = frontX + 0.09
    const lights = [
      [x, bottomY + height * 0.6, halfWidth / 2], // left cubby
      [x, bottomY + height * 0.6, -halfWidth / 2], // right cubby (the books)
      [x, bottomY - 0.04, 0], // under the bottom edge
    ]

    return {
      mats: { wireMat, socketMat, bulbMat, haloMat },
      geos,
      socketMats,
      bulbMats,
      phase,
      lights,
      haloTex,
    }
  }, [frontX, bottomY, height, halfWidth, ply])

  // Instance transforms
  useEffect(() => {
    data.socketMats.forEach((mm, i) => socketsRef.current.setMatrixAt(i, mm))
    data.bulbMats.forEach((mm, i) => bulbsRef.current.setMatrixAt(i, mm))
    socketsRef.current.instanceMatrix.needsUpdate = true
    bulbsRef.current.instanceMatrix.needsUpdate = true
  }, [data])

  useEffect(
    () => () => {
      Object.values(data.mats).forEach((mt) => mt.dispose())
      Object.values(data.geos).forEach((g) => g.dispose())
      data.haloTex.dispose()
    },
    [data]
  )

  const phases = data.phase
  useFrame((state, delta) => {
    const target = useElectricalStore.getState().isFairyLightsOn ? 1 : 0
    const prev = level.current
    const k = THREE.MathUtils.damp(prev, target, FADE_RATE, delta)
    level.current = Math.abs(k - target) < 0.002 ? target : k
    const L = level.current

    // Mutate through the scene refs (lint: memoised `data` must stay untouched after render)
    const bulbs = bulbsRef.current
    const halo = haloRef.current
    if (!bulbs || !halo) return
    if (L !== prev || L > 0) {
      const bulbMat = bulbs.material
      bulbMat.color.copy(BULB_OFF).lerp(BULB_ON, L)
      bulbMat.emissiveIntensity = 3.5 * L
      bulbMat.opacity = 0.65 + 0.35 * L
      halo.material.opacity = L
      halo.visible = L > 0

      lightRefs.current.forEach((l, i) => {
        if (l) l.intensity = LIGHT_INTENSITY[i] * L
      })
    }

    // Gentle per-bulb breathing (additive halos: colour = brightness)
    if (L > 0) {
      const col = halo.geometry.attributes.color
      const t = state.clock.elapsedTime
      for (let i = 0; i < BULB_COUNT; i++) {
        const [ph, sp] = phases[i]
        const b = 0.82 + 0.12 * Math.sin(t * sp + ph) + 0.06 * Math.sin(t * sp * 2.7 + ph * 1.3)
        col.setXYZ(i, b, b, b)
      }
      col.needsUpdate = true
    }
  })

  const { mats, geos } = data
  return (
    <group>
      <mesh geometry={geos.wire} material={mats.wireMat} />
      <mesh geometry={geos.tail} material={mats.wireMat} />
      <instancedMesh ref={socketsRef} args={[geos.socket, mats.socketMat, BULB_COUNT]} />
      <instancedMesh ref={bulbsRef} args={[geos.bulb, mats.bulbMat, BULB_COUNT]} />
      <points ref={haloRef} geometry={geos.halo} material={mats.haloMat} frustumCulled={false} />

      {/* A few warm lights stand in for all the bulbs (always mounted: toggling the light
          count would recompile every shader) */}
      {data.lights.map((pos, i) => (
        <pointLight
          key={i}
          ref={(el) => (lightRefs.current[i] = el)}
          position={pos}
          color={LIGHT_COLOR}
          intensity={0}
          distance={1.6}
          decay={2}
        />
      ))}
    </group>
  )
}
