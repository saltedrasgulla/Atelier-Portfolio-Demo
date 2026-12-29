/* Badminton hall (2026-12-29, Vibhu plays; from a 3D model screenshot of the shed + a photo of the
   real court inside), north end of the campus where he drew it on the map.
   - Shed: white walls with a row of framed windows, light grey gable roof with a blue ridge cap,
     blue entrance canopy on two posts, blue BADMINTON HALL board, shrubs along the front, a lamp
     post by the concrete path that runs south to the Upper East Road.
   - Inside: blue floor, green court mat with a real-size court (13.4 × 6.1 m) in white lines, net
     on two posts; teal back wall with photo boards and a trophy shelf (like the photo).
   - The cart drives in through the door. Whenever the shed hides the cart from the follow camera
     (or the cart is inside), the walls, roof and canopy fade see-through (as the library does;
     shell materials are always `transparent` so fading never swaps shader programs).
   Fixed colliders on the walls, canopy posts, lamp and net. Layout: BADMINTON in campusLayout.js. */

import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { RigidBody, CuboidCollider, CylinderCollider } from '@react-three/rapier'
import { BADMINTON as H, Y } from '../../data/campusLayout'
import { useWorldStore, cartTelemetry } from '../../store/useWorldStore'

const FONT = '/fonts/YanoneKaffeesatz-Bold.ttf'
const T = 0.25 // wall thickness
const CX = (H.x0 + H.x1) / 2
const CZ = (H.z0 + H.z1) / 2
const HALF_D = (H.z1 - H.z0) / 2
const SLOPE = Math.atan((H.ridgeH - H.wallH) / HALF_D)
const OVER = { eave: 0.5, gable: 0.4 }
const DOOR = { x0: H.door.x - H.door.w / 2, x1: H.door.x + H.door.w / 2, h: H.door.h }
const COURT = { l: 13.4, w: 6.1 } // along x, along z
const MAT = { l: 15.4, w: 8.1 } // green mat round it
const NET = { top: 1.55, h: 0.76 }
const CANOPY = { x0: H.door.x - 2.5, x1: H.door.x + 2.5, z1: H.z1 + 1.5, y: 3.45 }
const PATH = { x0: H.door.x - H.path.w / 2, x1: H.door.x + H.path.w / 2, z0: H.z1 - T - 0.05, z1: H.path.z1 }
const LAMP = { x: PATH.x1 + 0.9, z: H.z1 + 2.3, h: 3.2 }
// [x0, x1, y0, y1, z0, z1]
const WALLS = [
  [H.x0, H.x1, 0, H.wallH, H.z0, H.z0 + T], // north
  [H.x0, DOOR.x0, 0, H.wallH, H.z1 - T, H.z1], // south, west of the door
  [DOOR.x1, H.x1, 0, H.wallH, H.z1 - T, H.z1], // south, east of the door
  [DOOR.x0, DOOR.x1, DOOR.h, H.wallH, H.z1 - T, H.z1], // lintel
  [H.x0, H.x0 + T, 0, H.wallH, H.z0 + T, H.z1 - T], // west
  [H.x1 - T, H.x1, 0, H.wallH, H.z0 + T, H.z1 - T], // east
]
// Windows: [x or z along the wall, which wall]
const WIN = { w: 1.6, h: 1.0, y: 4.4 }
const WINDOWS = [
  ...[33.7, 42.4, 45.2, 48.0].map((x) => ({ x, z: H.z1 + 0.03, ry: 0 })), // clear of the door + name board
  ...[35, 38.2, 41.5, 44.8, 48].map((x) => ({ x, z: H.z0 - 0.03, ry: Math.PI })),
  ...[CZ - 2.4, CZ + 2.4].flatMap((z) => [
    { x: H.x0 - 0.03, z, ry: -Math.PI / 2 },
    { x: H.x1 + 0.03, z, ry: Math.PI / 2 },
  ]),
]
// Shrubs along the front, either side of the canopy
const SHRUB_X = [
  ...Array.from({ length: 10 }, (_, i) => H.x0 + 0.8 + i * 1.3).filter((x) => x < CANOPY.x0 - 0.3),
  ...Array.from({ length: 10 }, (_, i) => CANOPY.x1 + 0.7 + i * 1.3).filter((x) => x < H.x1 - 0.5),
]
const SHRUBS = SHRUB_X.map((x, i) => [x, H.z1 + 0.55, 0.3 + (i % 3) * 0.06])

// See-through fade: the shed's box grown by `margin`, a point `lift` above the cart
const FADE = { opacity: 0.14, margin: 1.0, lift: 1.0, rate: 6 }
const BOX = {
  min: [H.x0 - OVER.gable - FADE.margin, -0.1, H.z0 - OVER.eave - FADE.margin],
  max: [H.x1 + OVER.gable + FADE.margin, H.ridgeH + FADE.margin, CANOPY.z1 + FADE.margin],
}
// Does the segment a → b pass through BOX? (slab test)
function blocksView(a, b) {
  let t0 = 0
  let t1 = 1
  const p = [a.x, a.y, a.z]
  const d = [b.x - a.x, b.y - a.y, b.z - a.z]
  for (let k = 0; k < 3; k++) {
    if (Math.abs(d[k]) < 1e-9) {
      if (p[k] < BOX.min[k] || p[k] > BOX.max[k]) return false
    } else {
      const ta = (BOX.min[k] - p[k]) / d[k]
      const tb = (BOX.max[k] - p[k]) / d[k]
      t0 = Math.max(t0, Math.min(ta, tb))
      t1 = Math.min(t1, Math.max(ta, tb))
      if (t0 > t1) return false
    }
  }
  return true
}
const cartPoint = new THREE.Vector3()

/* ---------------- Textures ---------------- */

function courtTexture() {
  const PX = 90
  const c = document.createElement('canvas')
  c.width = MAT.l * PX
  c.height = MAT.w * PX
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#2f8d70'
  ctx.fillRect(0, 0, c.width, c.height)
  for (let i = 0; i < 14000; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,30,20,0.06)'
    ctx.fillRect(Math.random() * c.width, Math.random() * c.height, 2, 2)
  }
  const ox = (MAT.l - COURT.l) / 2
  const oy = (MAT.w - COURT.w) / 2
  const m = (v) => v * PX
  ctx.strokeStyle = '#f4f4ef'
  ctx.lineWidth = 4
  const line = (x0, y0, x1, y1) => {
    ctx.beginPath()
    ctx.moveTo(m(ox + x0), m(oy + y0))
    ctx.lineTo(m(ox + x1), m(oy + y1))
    ctx.stroke()
  }
  const L = COURT.l
  const W = COURT.w
  ctx.strokeRect(m(ox), m(oy), m(L), m(W))
  line(0, 0.46, L, 0.46) // singles sidelines
  line(0, W - 0.46, L, W - 0.46)
  line(L / 2 - 1.98, 0, L / 2 - 1.98, W) // short service lines
  line(L / 2 + 1.98, 0, L / 2 + 1.98, W)
  line(0.76, 0, 0.76, W) // doubles long service lines
  line(L - 0.76, 0, L - 0.76, W)
  line(0, W / 2, L / 2 - 1.98, W / 2) // centre lines
  line(L / 2 + 1.98, W / 2, L, W / 2)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

function netTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 32
  const ctx = c.getContext('2d')
  ctx.strokeStyle = 'rgba(20, 22, 26, 0.9)'
  ctx.lineWidth = 2
  ctx.strokeRect(0, 0, 32, 32)
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(COURT.w * 16, NET.h * 16)
  return tex
}

// Photo boards on the back wall: white boards with a header strip and a collage of photos
function boardTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 160
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#f7f6f1'
  ctx.fillRect(0, 0, 256, 160)
  ctx.fillStyle = '#2b4fa8'
  ctx.fillRect(0, 0, 256, 22)
  const colours = ['#c9714f', '#5f8fb8', '#86a86a', '#d8b55a', '#9b6fa8', '#6d7f8c']
  for (let r = 0; r < 3; r++) {
    for (let k = 0; k < 4; k++) {
      ctx.fillStyle = colours[(r * 4 + k) % colours.length]
      ctx.fillRect(12 + k * 60, 32 + r * 42, 52, 34)
    }
  }
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

function gableGeometry() {
  const shape = new THREE.Shape([new THREE.Vector2(H.z0, H.wallH), new THREE.Vector2(H.z1, H.wallH), new THREE.Vector2(CZ, H.ridgeH)])
  const g = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false })
  g.rotateY(-Math.PI / 2) // shape x → world z, extrusion → world -x
  return g
}

function Box({ b: [x0, x1, y0, y1, z0, z1], material }) {
  return (
    <mesh position={[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]} material={material}>
      <boxGeometry args={[x1 - x0, y1 - y0, z1 - z0]} />
    </mesh>
  )
}

export default function BadmintonHall() {
  const tex = useMemo(() => ({ court: courtTexture(), net: netTexture(), board: boardTexture() }), [])
  // Shell (fades): always transparent
  const shell = useMemo(() => {
    const m = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, transparent: true, ...extra })
    return {
      wall: m('#f3f2ed'),
      roof: m('#c8ccd1', { roughness: 0.6, metalness: 0.15 }),
      ridge: m('#2c55c9', { roughness: 0.5 }),
      frame: m('#fbfbf8'),
      glass: m('#46566a', { roughness: 0.25, metalness: 0.3 }),
      canopy: m('#2c55c9', { roughness: 0.55 }),
    }
  }, [])
  const mats = useMemo(() => {
    const std = (props) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...props })
    return {
      floor: std({ color: '#2b58b8', roughness: 0.7 }),
      court: std({ map: tex.court, roughness: 0.7 }),
      net: new THREE.MeshStandardMaterial({ map: tex.net, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
      tape: std({ color: '#f5f5f0' }),
      post: std({ color: '#2a2c30', metalness: 0.4, roughness: 0.5 }),
      teal: std({ color: '#3fa88e', roughness: 0.9 }),
      board: std({ map: tex.board, roughness: 0.7 }),
      shelf: std({ color: '#f1efe9' }),
      gold: std({ color: '#e8b83a', metalness: 0.2, roughness: 0.35, emissive: '#3a2a05' }), // low metalness: no env map to reflect
      path: std({ color: '#d3d1cb' }),
      shrub: std({ color: '#2f6b35', flatShading: true }),
      lamp: new THREE.MeshStandardMaterial({ color: '#fff7df', emissive: '#ffe8b0', emissiveIntensity: 1.2 }),
      white: std({ color: '#f4f3ee' }),
    }
  }, [tex])
  const geo = useMemo(() => ({ gable: gableGeometry() }), [])
  useEffect(
    () => () => {
      Object.values(tex).forEach((t) => t.dispose())
      Object.values(shell).forEach((m) => m.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      geo.gable.dispose()
    },
    [tex, shell, mats, geo]
  )

  const opacity = useRef(1)
  useFrame((state, dt) => {
    const outside = useWorldStore.getState().worldMode !== 'IN_ROOM'
    cartPoint.copy(cartTelemetry.position).y += FADE.lift
    const target = outside && blocksView(state.camera.position, cartPoint) ? FADE.opacity : 1
    const o = THREE.MathUtils.damp(opacity.current, target, FADE.rate, dt)
    const next = Math.abs(o - target) < 0.002 ? target : o
    if (next === opacity.current) return
    opacity.current = next
    for (const m of Object.values(shell)) {
      m.opacity = next
      m.depthWrite = next > 0.98
    }
  })

  const slopeW = (HALF_D + OVER.eave) / Math.cos(SLOPE)
  const roofL = H.x1 - H.x0 + 2 * OVER.gable
  const run = HALF_D + OVER.eave
  return (
    <group name="badmintonHall">
      {/* ---- Inside: blue floor, green mat with the court, net ---- */}
      <mesh material={mats.floor} rotation={[-Math.PI / 2, 0, 0]} position={[CX, Y.paving, CZ]}>
        <planeGeometry args={[H.x1 - H.x0 - 2 * T, H.z1 - H.z0 - 2 * T]} />
      </mesh>
      <mesh material={mats.court} rotation={[-Math.PI / 2, 0, 0]} position={[CX, Y.road, CZ]}>
        <planeGeometry args={[MAT.l, MAT.w]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[CX, NET.top / 2, CZ + s * (COURT.w / 2 + 0.05)]} material={mats.post}>
          <cylinderGeometry args={[0.03, 0.035, NET.top, 8]} />
        </mesh>
      ))}
      <mesh position={[CX, NET.top - NET.h / 2, CZ]} rotation={[0, Math.PI / 2, 0]} material={mats.net}>
        <planeGeometry args={[COURT.w, NET.h]} />
      </mesh>
      <Box b={[CX - 0.015, CX + 0.015, NET.top - 0.04, NET.top, CZ - COURT.w / 2, CZ + COURT.w / 2]} material={mats.tape} />

      {/* ---- Back wall: teal panel, photo boards, trophy shelf ---- */}
      <mesh position={[CX, 2.9, H.z0 + T + 0.01]} material={mats.teal}>
        <planeGeometry args={[H.x1 - H.x0 - 2 * T - 0.4, 5.2]} />
      </mesh>
      {[CX - 5.5, CX - 1.8, CX + 1.8, CX + 5.5].map((x) => (
        <mesh key={x} position={[x, 2.6, H.z0 + T + 0.03]} material={mats.board}>
          <boxGeometry args={[2.4, 1.5, 0.03]} />
        </mesh>
      ))}
      <Box b={[CX - 6, CX + 6, 4.05, 4.1, H.z0 + T, H.z0 + T + 0.35]} material={mats.shelf} />
      {Array.from({ length: 11 }, (_, i) => (
        <mesh key={i} position={[CX - 5.4 + i * 1.08, 4.1 + 0.16 + (i % 2) * 0.06, H.z0 + T + 0.18]} material={mats.gold}>
          <cylinderGeometry args={[0.09, 0.05, 0.32 + (i % 2) * 0.12, 10]} />
        </mesh>
      ))}

      {/* ---- Shell: walls, gables, roof + ridge cap, windows, canopy (all fade together) ---- */}
      {WALLS.map((b, i) => (
        <Box key={i} b={b} material={shell.wall} />
      ))}
      <mesh geometry={geo.gable} material={shell.wall} position={[H.x0 + T, 0, 0]} />
      <mesh geometry={geo.gable} material={shell.wall} position={[H.x1, 0, 0]} />
      {[-1, 1].map((s) => (
        <mesh
          key={s}
          position={[CX, H.ridgeH - (run / 2) * Math.tan(SLOPE) + 0.09, CZ + (s * run) / 2]}
          rotation={[s * SLOPE, 0, 0]}
          material={shell.roof}
        >
          <boxGeometry args={[roofL, 0.16, slopeW]} />
        </mesh>
      ))}
      <mesh position={[CX, H.ridgeH + 0.17, CZ]} material={shell.ridge}>
        <boxGeometry args={[roofL + 0.04, 0.12, 0.9]} />
      </mesh>
      {WINDOWS.map(({ x, z, ry }, i) => (
        <group key={i} position={[x, WIN.y, z]} rotation={[0, ry, 0]}>
          <mesh material={shell.frame}>
            <boxGeometry args={[WIN.w + 0.16, WIN.h + 0.16, 0.04]} />
          </mesh>
          <mesh position={[0, 0, 0.02]} material={shell.glass}>
            <boxGeometry args={[WIN.w, WIN.h, 0.03]} />
          </mesh>
        </group>
      ))}
      <Box b={[CANOPY.x0, CANOPY.x1, CANOPY.y, CANOPY.y + 0.2, H.z1, CANOPY.z1]} material={shell.canopy} />
      {[CANOPY.x0 + 0.2, CANOPY.x1 - 0.2].map((x) => (
        <mesh key={x} position={[x, CANOPY.y / 2, CANOPY.z1 - 0.2]} material={shell.frame}>
          <boxGeometry args={[0.14, CANOPY.y, 0.14]} />
        </mesh>
      ))}
      {/* name board above the canopy */}
      <group position={[H.door.x, 4.35, H.z1 + 0.05]}>
        <mesh material={shell.canopy}>
          <boxGeometry args={[5.2, 0.85, 0.08]} />
        </mesh>
        <Suspense fallback={null}>
          <Text font={FONT} fontSize={0.46} letterSpacing={0.12} color="#ffffff" anchorX="center" anchorY="middle" position={[0, 0, 0.05]}>
            BADMINTON HALL
          </Text>
        </Suspense>
      </group>

      {/* ---- Outside: path to the Upper East Road, shrubs, lamp post ---- */}
      <mesh material={mats.path} rotation={[-Math.PI / 2, 0, 0]} position={[H.door.x, Y.paving, (PATH.z0 + PATH.z1) / 2]}>
        <planeGeometry args={[PATH.x1 - PATH.x0, PATH.z1 - PATH.z0]} />
      </mesh>
      {SHRUBS.map(([x, z, r], i) => (
        <mesh key={i} position={[x, r * 0.8, z]} rotation={[0, i, 0]} material={mats.shrub}>
          <icosahedronGeometry args={[r, 0]} />
        </mesh>
      ))}
      <mesh position={[LAMP.x, LAMP.h / 2, LAMP.z]} material={mats.post}>
        <cylinderGeometry args={[0.05, 0.07, LAMP.h, 8]} />
      </mesh>
      <mesh position={[LAMP.x, LAMP.h + 0.15, LAMP.z]} material={mats.lamp}>
        <sphereGeometry args={[0.18, 14, 10]} />
      </mesh>

      {/* ---- Fixed colliders: walls, canopy posts, lamp, net ---- */}
      <RigidBody type="fixed" colliders={false}>
        {WALLS.map(([x0, x1, y0, y1, z0, z1], i) => (
          <CuboidCollider key={i} args={[(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]} position={[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]} />
        ))}
        {[CANOPY.x0 + 0.2, CANOPY.x1 - 0.2].map((x) => (
          <CuboidCollider key={`p${x}`} args={[0.1, CANOPY.y / 2, 0.1]} position={[x, CANOPY.y / 2, CANOPY.z1 - 0.2]} />
        ))}
        <CylinderCollider args={[LAMP.h / 2, 0.1]} position={[LAMP.x, LAMP.h / 2, LAMP.z]} />
        <CuboidCollider args={[0.06, NET.top / 2, COURT.w / 2 + 0.08]} position={[CX, NET.top / 2, CZ]} />
      </RigidBody>
    </group>
  )
}
