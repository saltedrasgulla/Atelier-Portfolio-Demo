/* Outdoor basketball court (2026-12-29, Vibhu plays; from his photo of the campus court + a 3D
   model screenshot), at the north end of the main road where he drew it on the campus map.
   - Acrylic court: blue playing area with red keys + red centre circle and crisp white lines
     (one canvas texture, a faint speckle for the acrylic grain), violet surround.
   - Two hoops: blue padded poles behind the baselines, white backboards with the orange target
     square, orange rims with white wire nets (real 3.05 m rim height; the floor plan is ~0.8 scale).
   - Green chain-link fence (canvas mesh, translucent) on dark green posts, a gate on the road side
     with a concrete apron, four floodlight poles, two team benches, a blue BASKETBALL COURT board.
   - One loose basketball (dynamic Rapier ball): nudge it with the cart.
   Fixed colliders on the fence, poles and hoops. Layout: BASKETBALL in src/data/campusLayout.js. */

import { Suspense, useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Text } from '@react-three/drei'
import { RigidBody, BallCollider, CuboidCollider, CylinderCollider } from '@react-three/rapier'
import { BASKETBALL as B, CURB_W, ROADS, Y } from '../../data/campusLayout'

const FONT = '/fonts/YanoneKaffeesatz-Bold.ttf'
const CX = (B.x0 + B.x1) / 2
const CZ = (B.z0 + B.z1) / 2
const { w: CW, l: CL } = B.court
const S = CW / 15 // floor-plan scale vs FIBA (court markings scale with it)
const FENCE_H = 3
const POST_STEP = 2.5
const GATE = { z0: B.gateZ - B.gateW / 2, z1: B.gateZ + B.gateW / 2 }
const RIM_Y = 3.05
// Hoop: pole base this far behind the baseline, board face this far in front of it (FIBA 1.2 × S)
const HOOP = { poleBack: 1.15, board: 1.2 * S, rimR: 0.23 }
const LIGHT_H = 9

/* ---------------- Textures ---------------- */

function courtTexture() {
  const PX = 80 // pixels per metre
  const c = document.createElement('canvas')
  c.width = CW * PX
  c.height = CL * PX
  const ctx = c.getContext('2d')
  const m = (v) => v * PX
  ctx.fillStyle = '#3f8fcc'
  ctx.fillRect(0, 0, c.width, c.height)
  // acrylic grain
  for (let i = 0; i < 26000; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,40,0.06)'
    ctx.fillRect(Math.random() * c.width, Math.random() * c.height, 2, 2)
  }
  const midX = CW / 2
  const keyW = 4.9 * S
  const keyL = 5.8 * S
  const ftR = 1.8 * S
  const hoopY = 1.575 * S
  const threeR = 6.75 * S
  const threeSide = 0.9 * S
  // red keys + centre circle
  ctx.fillStyle = '#d0483c'
  for (const end of [0, 1]) {
    const y0 = end === 0 ? 0 : CL - keyL
    ctx.fillRect(m(midX - keyW / 2), m(y0), m(keyW), m(keyL))
  }
  ctx.beginPath()
  ctx.arc(m(midX), m(CL / 2), m(ftR), 0, Math.PI * 2)
  ctx.fill()
  // white lines
  ctx.strokeStyle = '#f7f7f2'
  ctx.lineWidth = 6
  const lw = 6 / PX / 2
  ctx.strokeRect(m(lw), m(lw), m(CW - 2 * lw), m(CL - 2 * lw))
  ctx.beginPath()
  ctx.moveTo(0, m(CL / 2))
  ctx.lineTo(c.width, m(CL / 2))
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(m(midX), m(CL / 2), m(ftR), 0, Math.PI * 2)
  ctx.stroke()
  const dy = Math.sqrt(threeR ** 2 - (midX - threeSide) ** 2) // where the arc meets the straight parts
  for (const end of [0, 1]) {
    const dir = end === 0 ? 1 : -1 // into the court
    const base = end === 0 ? 0 : CL
    const ft = base + dir * keyL
    ctx.strokeRect(m(midX - keyW / 2), m(Math.min(base, ft)), m(keyW), m(keyL))
    ctx.beginPath()
    ctx.arc(m(midX), m(ft), m(ftR), 0, Math.PI * 2)
    ctx.stroke()
    const hy = base + dir * hoopY
    ctx.beginPath()
    ctx.moveTo(m(threeSide), m(base))
    ctx.lineTo(m(threeSide), m(hy + dir * dy))
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(m(CW - threeSide), m(base))
    ctx.lineTo(m(CW - threeSide), m(hy + dir * dy))
    ctx.stroke()
    // arc from the right straight part round through the court to the left one
    const k = midX - threeSide
    ctx.beginPath()
    ctx.arc(m(midX), m(hy), m(threeR), Math.atan2(dir * dy, k), Math.atan2(dir * dy, -k), dir < 0)
    ctx.stroke()
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

// Faint light speckle, multiplied into a flat colour (surround, concrete)
function grainTexture(repeat) {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#f2f2f2'
  ctx.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 1400; i++) {
    const v = 215 + Math.floor(Math.random() * 40)
    ctx.fillStyle = `rgb(${v},${v},${v})`
    ctx.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5)
  }
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeat[0], repeat[1])
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// Chain-link: translucent green with diamond wires; mipmaps blend it to a tint from far away
function chainLinkTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const ctx = c.getContext('2d')
  ctx.fillStyle = 'rgba(46, 140, 82, 0.2)'
  ctx.fillRect(0, 0, 64, 64)
  ctx.strokeStyle = 'rgba(24, 92, 50, 0.95)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.moveTo(0, 32)
  ctx.lineTo(32, 0)
  ctx.lineTo(64, 32)
  ctx.lineTo(32, 64)
  ctx.closePath()
  ctx.stroke()
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  return tex
}

function ballTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 128
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#d9692a'
  ctx.fillRect(0, 0, 256, 128)
  ctx.strokeStyle = '#2a1a12'
  ctx.lineWidth = 4
  for (const x of [0, 64, 128, 192, 256]) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, 128)
    ctx.stroke()
  }
  ctx.beginPath()
  ctx.moveTo(0, 64)
  ctx.lineTo(256, 64)
  ctx.stroke()
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

/* ---------------- Fence runs (gate gap on the west side) ---------------- */

// [ax, az, bx, bz]
const FENCE_RUNS = [
  [B.x0, B.z0, B.x1, B.z0],
  [B.x1, B.z0, B.x1, B.z1],
  [B.x1, B.z1, B.x0, B.z1],
  [B.x0, B.z1, B.x0, GATE.z1],
  [B.x0, GATE.z0, B.x0, B.z0],
]
const runLen = ([ax, az, bx, bz]) => Math.hypot(bx - ax, bz - az)
const FENCE_POSTS = FENCE_RUNS.flatMap((r) => {
  const n = Math.max(1, Math.round(runLen(r) / POST_STEP))
  return Array.from({ length: n + 1 }, (_, i) => [r[0] + ((r[2] - r[0]) * i) / n, r[1] + ((r[3] - r[1]) * i) / n])
})
const LIGHTS = [
  [B.x0 + 0.7, B.z0 + 0.7],
  [B.x1 - 0.7, B.z0 + 0.7],
  [B.x0 + 0.7, B.z1 - 0.7],
  [B.x1 - 0.7, B.z1 - 0.7],
]
// Hoops: [baseline z, direction into the court]
const HOOPS = [
  [CZ - CL / 2, 1],
  [CZ + CL / 2, -1],
]
const BENCHES = [CZ - 4, CZ + 4]
const APRON = { x0: ROADS.mainNS.x1 + CURB_W, x1: B.x0 + 0.5, z0: GATE.z0, z1: GATE.z1 }

/* ---------------- Pieces ---------------- */

function Hoop({ baseZ, dir, mats }) {
  const poleZ = baseZ - dir * HOOP.poleBack
  const boardZ = baseZ + dir * HOOP.board
  const rimZ = boardZ + dir * (0.15 + HOOP.rimR)
  return (
    <group>
      {/* padded pole + base pad */}
      <mesh position={[CX, 1.75, poleZ]} material={mats.blue}>
        <boxGeometry args={[0.24, 3.5, 0.24]} />
      </mesh>
      <mesh position={[CX, 0.9, poleZ]} material={mats.blue}>
        <boxGeometry args={[0.5, 1.8, 0.42]} />
      </mesh>
      {/* arm to the board */}
      <mesh position={[CX, 3.35, (poleZ + boardZ) / 2]} material={mats.steel}>
        <boxGeometry args={[0.12, 0.12, Math.abs(boardZ - poleZ)]} />
      </mesh>
      {/* backboard + target square */}
      <mesh position={[CX, 3.4, boardZ - dir * 0.03]} material={mats.board}>
        <boxGeometry args={[1.6, 1.0, 0.05]} />
      </mesh>
      <mesh position={[CX, 3.3, boardZ + dir * 0.002]} rotation={[0, dir > 0 ? 0 : Math.PI, 0]} material={mats.target}>
        <planeGeometry args={[0.55, 0.42]} />
      </mesh>
      <mesh position={[CX, 3.3, boardZ + dir * 0.004]} rotation={[0, dir > 0 ? 0 : Math.PI, 0]} material={mats.board}>
        <planeGeometry args={[0.47, 0.34]} />
      </mesh>
      {/* rim + net */}
      <mesh position={[CX, RIM_Y, rimZ]} rotation={[Math.PI / 2, 0, 0]} material={mats.rim}>
        <torusGeometry args={[HOOP.rimR, 0.018, 8, 24]} />
      </mesh>
      <mesh position={[CX, RIM_Y - 0.21, rimZ]} material={mats.net}>
        <cylinderGeometry args={[HOOP.rimR, 0.15, 0.42, 12, 3, true]} />
      </mesh>
    </group>
  )
}

function Floodlight({ x, z, mats }) {
  const ang = Math.atan2(CX - x, CZ - z) // head faces the court centre
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, LIGHT_H / 2, 0]} material={mats.steel}>
        <cylinderGeometry args={[0.07, 0.11, LIGHT_H, 10]} />
      </mesh>
      <group position={[0, LIGHT_H, 0]} rotation={[0, ang, 0]}>
        <mesh material={mats.steel}>
          <boxGeometry args={[1.3, 0.08, 0.08]} />
        </mesh>
        {[-0.42, 0.42].map((dx) => (
          <group key={dx} position={[dx, 0.05, 0.12]} rotation={[0.5, 0, 0]}>
            <mesh material={mats.lampBody}>
              <boxGeometry args={[0.46, 0.34, 0.12]} />
            </mesh>
            <mesh position={[0, 0, 0.065]} material={mats.lamp}>
              <planeGeometry args={[0.38, 0.26]} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  )
}

function Bench({ z, mats }) {
  const x = B.x1 - 0.75
  return (
    <group position={[x, 0, z]}>
      <mesh position={[0, 0.45, 0]} material={mats.bench}>
        <boxGeometry args={[0.42, 0.06, 2.2]} />
      </mesh>
      <mesh position={[0.19, 0.72, 0]} material={mats.bench}>
        <boxGeometry args={[0.05, 0.36, 2.2]} />
      </mesh>
      {[-0.9, 0.9].map((dz) => (
        <mesh key={dz} position={[0, 0.22, dz]} material={mats.steel}>
          <boxGeometry args={[0.38, 0.44, 0.05]} />
        </mesh>
      ))}
    </group>
  )
}

export default function BasketballCourt() {
  const tex = useMemo(
    () => ({
      court: courtTexture(),
      surround: grainTexture([(B.x1 - B.x0) / 3, (B.z1 - B.z0) / 3]),
      concrete: grainTexture([2, 1]),
      chain: chainLinkTexture(),
      ball: ballTexture(),
    }),
    []
  )
  const mats = useMemo(() => {
    const std = (props) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...props })
    return {
      court: std({ map: tex.court, roughness: 0.75 }),
      surround: std({ map: tex.surround, color: '#6c70d6', roughness: 0.8 }),
      apron: std({ map: tex.concrete, color: '#d3d1cb' }),
      blue: std({ color: '#2349b8', roughness: 0.6 }),
      steel: std({ color: '#9ea4aa', metalness: 0.5, roughness: 0.45 }),
      board: std({ color: '#f6f6f3', roughness: 0.4 }),
      target: std({ color: '#e0532c', roughness: 0.5, side: THREE.DoubleSide }),
      rim: std({ color: '#e8642a', metalness: 0.3, roughness: 0.4 }),
      net: new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.85 }),
      post: std({ color: '#1f5c30', roughness: 0.6, metalness: 0.2 }),
      lampBody: std({ color: '#2b2d31', roughness: 0.5 }),
      lamp: new THREE.MeshStandardMaterial({ color: '#fffbe8', emissive: '#fff6d8', emissiveIntensity: 1.4 }),
      bench: std({ color: '#2f8a4a', roughness: 0.7 }),
      sign: std({ color: '#1f45b5', roughness: 0.6 }),
      ball: std({ map: tex.ball, roughness: 0.7 }),
    }
  }, [tex])
  // one chain-link material per fence run (its own texture repeat: 4 diamonds per metre)
  const fenceMats = useMemo(
    () =>
      FENCE_RUNS.map((r) => {
        const map = tex.chain.clone()
        map.repeat.set(runLen(r) * 4, FENCE_H * 4)
        map.needsUpdate = true
        return new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.9 })
      }),
    [tex]
  )
  useEffect(
    () => () => {
      Object.values(tex).forEach((t) => t.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      fenceMats.forEach((m) => {
        m.map.dispose()
        m.dispose()
      })
    },
    [tex, mats, fenceMats]
  )

  return (
    <group name="basketballCourt">
      {/* ---- Surfaces: violet surround, court, apron from the road to the gate ---- */}
      <mesh material={mats.surround} rotation={[-Math.PI / 2, 0, 0]} position={[CX, Y.paving, CZ]}>
        <planeGeometry args={[B.x1 - B.x0, B.z1 - B.z0]} />
      </mesh>
      <mesh material={mats.court} rotation={[-Math.PI / 2, 0, 0]} position={[CX, Y.road, CZ]}>
        <planeGeometry args={[CW, CL]} />
      </mesh>
      <mesh material={mats.apron} rotation={[-Math.PI / 2, 0, 0]} position={[(APRON.x0 + APRON.x1) / 2, Y.paving, B.gateZ]}>
        <planeGeometry args={[APRON.x1 - APRON.x0, APRON.z1 - APRON.z0]} />
      </mesh>

      {/* ---- Hoops ---- */}
      {HOOPS.map(([z, dir]) => (
        <Hoop key={z} baseZ={z} dir={dir} mats={mats} />
      ))}

      {/* ---- Fence: chain-link panels, posts, top rail ---- */}
      {FENCE_RUNS.map((r, i) => {
        const len = runLen(r)
        const ang = Math.atan2(r[3] - r[1], r[2] - r[0])
        const pos = [(r[0] + r[2]) / 2, FENCE_H / 2, (r[1] + r[3]) / 2]
        return (
          <group key={i} position={pos} rotation={[0, -ang, 0]}>
            <mesh material={fenceMats[i]}>
              <planeGeometry args={[len, FENCE_H]} />
            </mesh>
            <mesh position={[0, FENCE_H / 2, 0]} material={mats.post}>
              <boxGeometry args={[len, 0.06, 0.06]} />
            </mesh>
          </group>
        )
      })}
      {FENCE_POSTS.map(([x, z], i) => (
        <mesh key={i} position={[x, FENCE_H / 2, z]} material={mats.post}>
          <cylinderGeometry args={[0.05, 0.05, FENCE_H, 8]} />
        </mesh>
      ))}

      {/* ---- Floodlights, benches, name board ---- */}
      {LIGHTS.map(([x, z], i) => (
        <Floodlight key={i} x={x} z={z} mats={mats} />
      ))}
      {BENCHES.map((z) => (
        <Bench key={z} z={z} mats={mats} />
      ))}
      <group position={[B.x0 - 0.08, 1.35, GATE.z0 - 2.4]} rotation={[0, -Math.PI / 2, 0]}>
        <mesh material={mats.sign}>
          <boxGeometry args={[3.2, 0.95, 0.06]} />
        </mesh>
        <Suspense fallback={null}>
          <Text font={FONT} fontSize={0.42} letterSpacing={0.12} color="#ffffff" anchorX="center" anchorY="middle" position={[0, 0, 0.04]}>
            BASKETBALL COURT
          </Text>
        </Suspense>
      </group>

      {/* ---- A loose ball to nudge with the cart ---- */}
      <RigidBody colliders={false} position={[CX + 1.2, 0.3, CZ + 0.8]} ccd linearDamping={0.25} angularDamping={0.4}>
        <BallCollider args={[0.12]} mass={0.6} restitution={0.75} friction={0.6} />
        <mesh material={mats.ball}>
          <sphereGeometry args={[0.12, 20, 14]} />
        </mesh>
      </RigidBody>

      {/* ---- Fixed colliders: fence runs, floodlight poles, hoop poles ---- */}
      <RigidBody type="fixed" colliders={false}>
        {FENCE_RUNS.map((r, i) => {
          const ang = Math.atan2(r[3] - r[1], r[2] - r[0])
          return (
            <CuboidCollider
              key={i}
              args={[runLen(r) / 2, FENCE_H / 2, 0.06]}
              position={[(r[0] + r[2]) / 2, FENCE_H / 2, (r[1] + r[3]) / 2]}
              rotation={[0, -ang, 0]}
            />
          )
        })}
        {LIGHTS.map(([x, z], i) => (
          <CylinderCollider key={`l${i}`} args={[LIGHT_H / 2, 0.12]} position={[x, LIGHT_H / 2, z]} />
        ))}
        {HOOPS.map(([z, dir]) => (
          <CuboidCollider key={`h${z}`} args={[0.25, 1.75, 0.21]} position={[CX, 1.75, z - dir * HOOP.poleBack]} />
        ))}
      </RigidBody>
    </group>
  )
}
