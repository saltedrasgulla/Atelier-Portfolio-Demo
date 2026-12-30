/* Outdoor basketball court (2026-12-29, Vibhu plays; from his photo of the campus court + a 3D
   model screenshot), at the north end of the main road where he drew it on the campus map.
   - Acrylic court in the sun-washed TIET palette (2026-12-31, Vibhu's photo of the real court;
     TIET_COURT_PALETTE below): teal-green playing floor, dusty-rose keys that end in the OUTER
     free-throw semicircle only (filled + outlined, no inner half), dusty-rose centre circle, chalky
     white lines (one canvas texture, a faint acrylic grain), cerulean surround. Calm sage grass
     round the fence (BASKETBALL_GRASS in campusLayout.js) instead of the bright lawn.
   - Two hoops: slate-navy padded base behind each baseline, off-white steel pole + angled arm up to
     a white backboard with the orange target square, orange rim with a white wire net (real 3.05 m
     rim height; the floor plan is ~0.8 scale).
   - Green chain-link fence (canvas mesh, translucent) on dark green posts, a gate on the road side,
     four floodlight poles. (The concrete apron from the road to the gate and the
     blue BASKETBALL COURT board on the road-side fence went 2026-12-31, Vibhu: the board faced the
     road, so the fixed follow camera only ever saw its back. The two team benches and the loose
     basketball went too.)
   Fixed colliders on the fence, poles and hoops. Layout: BASKETBALL in src/data/campusLayout.js. */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RigidBody, CuboidCollider, CylinderCollider } from '@react-three/rapier'
import { BASKETBALL as B, BASKETBALL_GRASS as GRASS, Y } from '../../data/campusLayout'

// Sun-washed TIET palette (Vibhu's brief, 2026-12-31). Tweak here.
const TIET_COURT_PALETTE = {
  outerApron: '#5792C9', // sun-washed pastel cerulean border (was violet)
  playingFloor: '#4E8E79', // muted eucalyptus / mineral teal-green court
  paintFill: '#B7656E', // dusty terracotta-rose: both keys, both outer semicircles, centre circle
  lines: '#F1F3EF', // crisp chalky off-white acrylic lines
  hoopArm: '#E9ECEF', // off-white steel pole + angled support arm
  hoopPad: '#334E7B', // muted deep slate-navy pole padding (was bright blue)
  fenceGrass: '#739362', // calm muted sage grass round the fence (was the bright lawn)
}
const P = TIET_COURT_PALETTE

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
// Angled support arm: from the pole top (y0) up to the back of the board (y1); the pole collider is unchanged
const ARM = { y0: 2.75, y1: 3.3 }
const armLen = (dz) => Math.hypot(Math.abs(dz), ARM.y1 - ARM.y0)
const armTilt = (dz) => Math.atan2(ARM.y1 - ARM.y0, Math.abs(dz))
const LIGHT_H = 9

/* ---------------- Textures ---------------- */

function courtTexture() {
  const PX = 80 // pixels per metre
  const c = document.createElement('canvas')
  c.width = CW * PX
  c.height = CL * PX
  const ctx = c.getContext('2d')
  const m = (v) => v * PX
  ctx.fillStyle = P.playingFloor
  ctx.fillRect(0, 0, c.width, c.height)
  // acrylic grain
  for (let i = 0; i < 26000; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)'
    ctx.fillRect(Math.random() * c.width, Math.random() * c.height, 2, 2)
  }
  const midX = CW / 2
  const keyW = 4.9 * S
  const keyL = 5.8 * S
  const ftR = 1.8 * S
  const hoopY = 1.575 * S
  const threeR = 6.75 * S
  const threeSide = 0.9 * S
  // Outer free-throw semicircle (the half away from the baseline), canvas angles: end 0's baseline
  // is at the top (y 0), so its outer half is 0 → π (downwards); end 1's is π → 2π
  const outerArc = (end) => (end === 0 ? [0, Math.PI] : [Math.PI, Math.PI * 2])
  // painted keys, each ending in its filled outer semicircle (like the TIET court), + centre circle
  ctx.fillStyle = P.paintFill
  for (const end of [0, 1]) {
    const y0 = end === 0 ? 0 : CL - keyL
    ctx.fillRect(m(midX - keyW / 2), m(y0), m(keyW), m(keyL))
    const [a0, a1] = outerArc(end)
    ctx.beginPath()
    ctx.arc(m(midX), m(end === 0 ? keyL : CL - keyL), m(ftR), a0, a1)
    ctx.closePath()
    ctx.fill()
  }
  ctx.beginPath()
  ctx.arc(m(midX), m(CL / 2), m(ftR), 0, Math.PI * 2)
  ctx.fill()
  // white lines
  ctx.strokeStyle = P.lines
  const LINE_PX = 4.8 // 6 → 4.8 (×0.8, Vibhu 2026-12-31)
  ctx.lineWidth = LINE_PX
  const lw = LINE_PX / PX / 2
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
    const [a0, a1] = outerArc(end) // only the outer half of the free-throw circle
    ctx.beginPath()
    ctx.arc(m(midX), m(ft), m(ftR), a0, a1)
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

// Sage patch alpha: opaque inside, smooth fade to 0 over GRASS.feather m at the north, east and
// south edges; the west edge stays hard (it meets the road curb). White, so the colour is the material's.
function grassFadeTexture() {
  const W = GRASS.x1 - GRASS.x0
  const H = GRASS.z1 - GRASS.z0
  const PX = 8 // texels per metre
  const c = document.createElement('canvas')
  c.width = Math.ceil(W * PX)
  c.height = Math.ceil(H * PX)
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(c.width, c.height)
  const f = GRASS.feather
  for (let j = 0; j < c.height; j++) {
    const z = ((j + 0.5) / c.height) * H // metres from the north edge
    for (let i = 0; i < c.width; i++) {
      const x = ((i + 0.5) / c.width) * W // metres from the west edge
      const d = Math.min(W - x, z, H - z) // distance to the nearest feathered edge
      const t = Math.min(1, Math.max(0, d / f))
      const k = (j * c.width + i) * 4
      img.data[k] = img.data[k + 1] = img.data[k + 2] = 255
      img.data[k + 3] = Math.round(255 * t * t * (3 - 2 * t))
    }
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(c)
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

/* ---------------- Pieces ---------------- */

function Hoop({ baseZ, dir, mats }) {
  const poleZ = baseZ - dir * HOOP.poleBack
  const boardZ = baseZ + dir * HOOP.board
  const rimZ = boardZ + dir * (0.15 + HOOP.rimR)
  return (
    <group>
      {/* off-white steel pole up to ARM.y0 inside a slate-navy base pad */}
      <mesh position={[CX, ARM.y0 / 2, poleZ]} material={mats.arm}>
        <boxGeometry args={[0.18, ARM.y0, 0.18]} />
      </mesh>
      <mesh position={[CX, 0.9, poleZ]} material={mats.pad}>
        <boxGeometry args={[0.5, 1.8, 0.42]} />
      </mesh>
      {/* angled off-white arm rising from the pole top to the back of the board */}
      <mesh position={[CX, (ARM.y0 + ARM.y1) / 2, (poleZ + boardZ) / 2]} rotation={[-dir * armTilt(boardZ - poleZ), 0, 0]} material={mats.arm}>
        <boxGeometry args={[0.12, 0.12, armLen(boardZ - poleZ)]} />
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

export default function BasketballCourt() {
  const tex = useMemo(
    () => ({
      court: courtTexture(),
      surround: grainTexture([(B.x1 - B.x0) / 3, (B.z1 - B.z0) / 3]),
      chain: chainLinkTexture(),
      grassFade: grassFadeTexture(),
    }),
    []
  )
  const mats = useMemo(() => {
    const std = (props) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...props })
    return {
      court: std({ map: tex.court, roughness: 0.75 }),
      surround: std({ map: tex.surround, color: P.outerApron, roughness: 0.8 }),
      grass: std({ color: P.fenceGrass, alphaMap: tex.grassFade, transparent: true, depthWrite: false, roughness: 1 }),
      pad: std({ color: P.hoopPad, roughness: 0.6 }),
      arm: std({ color: P.hoopArm, metalness: 0.25, roughness: 0.4 }),
      steel: std({ color: '#9ea4aa', metalness: 0.5, roughness: 0.45 }),
      board: std({ color: '#f6f6f3', roughness: 0.4 }),
      target: std({ color: '#e0532c', roughness: 0.5, side: THREE.DoubleSide }),
      rim: std({ color: '#e8642a', metalness: 0.3, roughness: 0.4 }),
      net: new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.85 }),
      post: std({ color: '#1f5c30', roughness: 0.6, metalness: 0.2 }),
      lampBody: std({ color: '#2b2d31', roughness: 0.5 }),
      lamp: new THREE.MeshStandardMaterial({ color: '#fffbe8', emissive: '#fff6d8', emissiveIntensity: 1.4 }),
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
      {/* ---- Surfaces: sage grass round the fence (between the lawn and the paving), cerulean
          surround, court ---- */}
      <mesh
        material={mats.grass}
        rotation={[-Math.PI / 2, 0, 0]}
        position={[(GRASS.x0 + GRASS.x1) / 2, (Y.lawn + Y.paving) / 2, (GRASS.z0 + GRASS.z1) / 2]}
      >
        <planeGeometry args={[GRASS.x1 - GRASS.x0, GRASS.z1 - GRASS.z0]} />
      </mesh>
      <mesh material={mats.surround} rotation={[-Math.PI / 2, 0, 0]} position={[CX, Y.paving, CZ]}>
        <planeGeometry args={[B.x1 - B.x0, B.z1 - B.z0]} />
      </mesh>
      <mesh material={mats.court} rotation={[-Math.PI / 2, 0, 0]} position={[CX, Y.road, CZ]}>
        <planeGeometry args={[CW, CL]} />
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

      {/* ---- Floodlights ---- */}
      {LIGHTS.map(([x, z], i) => (
        <Floodlight key={i} x={x} z={z} mats={mats} />
      ))}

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
