/* Leaderboard corner beside the gantry, on the lawn between the outer guardrail and the west road,
   turned to the follow camera: the LEADERBOARD monolith (live canvas screen) with its RESET strip and
   twin-bell alarm clock, the 1 · 2 · 3 podium with the last time over it, and two feather flags. */

import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { useRaceStore } from '../../store/useRaceStore'
import { formatLap, formatUntil } from '../../utils/lapTime'
import { MONOLITH, PODIUM, FEATHER_FLAGS } from '../../data/raceLayout'
import { useBuilt, at, box, paint, merge, paintedMaterial, canvasTexture, castShadows, shadowDecal } from './raceKit'
import { drawBoard } from './raceCanvas'

const SLATE = '#B8BDC6'
const INK = '#1F2028'
const MONO = "'JetBrains Mono', monospace"

/* ---------------- Monolith (local: front = +z, origin on the ground) ---------------- */
const FRAME = { w: 3.5, h: 4.75, d: 0.75 }
const SCREEN = { w: 2.76, h: 3.68, y: 2.62 }
const SHELF = { w: 2.3, h: 0.56, d: 0.8, x: -1.1 } // sticks out to the left, so the clock clears the screen
const FACE = FRAME.d / 2 // front of the frame; the screen sits 9 cm behind it
const GLOW_PAD = 60 // px
const TITLE = { w: 3.55, h: 0.56, y: FRAME.h + 0.16, layers: 6, step: 0.03 }

function monolithParts() {
  const { w, h, d } = FRAME
  const side = (w - SCREEN.w) / 2
  const bottom = SCREEN.y - SCREEN.h / 2
  const top = h - (SCREEN.y + SCREEN.h / 2)
  return [
    box([w, h, d - 0.18], [0, h / 2, -0.09], SLATE),
    ...[-1, 1].map((s) => box([side, h, 0.18], [s * (w / 2 - side / 2), h / 2, FACE - 0.09], SLATE)),
    box([SCREEN.w, bottom, 0.18], [0, bottom / 2, FACE - 0.09], SLATE),
    box([SCREEN.w, top, 0.18], [0, h - top / 2, FACE - 0.09], SLATE),
    box([w + 0.3, 0.16, d + 0.3], [0, 0.08, 0], '#A3A8B3'),
    box([SHELF.w, SHELF.h, SHELF.d], [SHELF.x, SHELF.h / 2, FACE + SHELF.d / 2], '#A9AEBA'),
  ]
}

// Twin-bell alarm clock on the shelf's left corner
function clockParts() {
  const red = '#D8524A'
  const r = 0.36
  const disc = (radius, depth, z, color) => paint(at(new THREE.CylinderGeometry(radius, radius, depth, 20), [0, 0, z], [Math.PI / 2, 0, 0]), color)
  const parts = [disc(r, 0.3, 0, red), disc(r * 1.05, 0.05, 0.14, '#B93F3A'), disc(r * 0.84, 0.04, 0.165, '#F6EFE2')]
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    parts.push(box([0.018, i % 3 ? 0.03 : 0.055, 0.01], [Math.sin(a) * r * 0.7, Math.cos(a) * r * 0.7, 0.19], '#3a3540', [0, 0, -a]))
  }
  parts.push(box([0.034, 0.17, 0.014], [-0.05, 0.065, 0.195], '#2b2830', [0, 0, 0.7]))
  parts.push(box([0.026, 0.25, 0.014], [0.055, 0.1, 0.205], '#2b2830', [0, 0, -0.5]))
  for (const s of [-1, 1]) {
    parts.push(paint(at(new THREE.SphereGeometry(0.17, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2), [s * 0.23, r * 0.9, 0], [0, 0, -s * 0.55]), '#E0685C'))
    parts.push(paint(at(new THREE.SphereGeometry(0.03, 8, 6), [s * 0.32, r * 0.9 + 0.15, 0]), '#3a3540'))
    parts.push(box([0.07, 0.2, 0.09], [s * 0.22, -r * 0.95, 0], '#3a3540', [0, 0, s * 0.45]))
  }
  parts.push(box([0.03, 0.14, 0.03], [0, r + 0.08, 0], '#3a3540'), box([0.09, 0.07, 0.07], [0, r + 0.16, 0], '#3a3540'))
  parts.forEach((g) => at(g, [SHELF.x - SHELF.w / 2 + 0.46, SHELF.h + r * 1.2, FACE + SHELF.d / 2 - 0.02], [0, 0.12, 0]))
  return parts
}

// pad = px of empty border on every side, for the glow
const TITLE_PX = [1136, 180]
function titleTexture(colour, blur = 0, pad = 0) {
  return canvasTexture(TITLE_PX[0] + 2 * pad, TITLE_PX[1] + 2 * pad, (g, W, H) => {
    g.font = "800 158px 'Nunito', system-ui, sans-serif"
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillStyle = colour
    if (blur) {
      g.shadowColor = colour
      g.shadowBlur = blur
    }
    g.save()
    const fit = (TITLE_PX[0] - 24) / g.measureText('LEADERBOARD').width
    g.translate(W / 2, H / 2 + 8)
    g.scale(fit, 1)
    g.fillText('LEADERBOARD', 0, 0)
    g.restore()
  })
}

function drawReset(g, W, H, until) {
  g.fillStyle = INK
  g.fillRect(0, 0, W, H)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillStyle = '#FFC436'
  g.font = "800 74px 'Nunito', system-ui, sans-serif"
  g.fillText('RESET', W / 2, H * 0.34)
  g.fillStyle = '#FFFFFF'
  g.font = `700 44px ${MONO}`
  g.fillText(until, W / 2, H * 0.76)
}

/* ---------------- Podium ---------------- */
const STEPS = [
  { x: 0, h: 0.85, n: '1' },
  { x: -1.25, h: 0.58, n: '2' },
  { x: 1.25, h: 0.4, n: '3' },
]
const STEP = { w: 1.25, d: 1.25 }
const BAR = { w: 2.9, h: 0.56, y: 2.05, z: -0.8 }

function podiumParts() {
  return [
    ...STEPS.map((s) => box([STEP.w - 0.015, s.h, STEP.d], [s.x, s.h / 2, 0], s.n === '1' ? '#C4C8D0' : SLATE)),
    ...[-1, 1].map((s) => box([0.1, BAR.y, 0.1], [s * (BAR.w / 2 - 0.25), BAR.y / 2, BAR.z - 0.02], '#5b5f6b')),
    box([BAR.w + 0.14, BAR.h + 0.14, 0.14], [0, BAR.y, BAR.z], '#8E847E'),
  ]
}
const numberTexture = (n) =>
  canvasTexture(128, 128, (g) => {
    g.fillStyle = '#4a4d59'
    g.font = "800 104px 'Nunito', system-ui, sans-serif"
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(n, 64, 70)
  })
function drawTime(g, W, H, text) {
  g.fillStyle = INK
  g.fillRect(0, 0, W, H)
  g.fillStyle = '#FFFFFF'
  g.font = `800 92px ${MONO}`
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, W / 2, H / 2 + 6)
}

/* ---------------- Feather flags ---------------- */
const FLAG = { w: 0.92, y0: 0.7, y1: 4.5 }
function featherGeometry() {
  const { w, y0, y1 } = FLAG
  const s = new THREE.Shape()
  s.moveTo(0, y0)
  s.lineTo(w * 0.86, y0 + 0.14)
  s.lineTo(w, y1 - 1)
  s.quadraticCurveTo(w * 0.98, y1 - 0.08, 0.06, y1)
  s.lineTo(0, y1)
  const g = new THREE.ShapeGeometry(s, 10)
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) / w
    const v = (p.getY(i) - y0) / (y1 - y0)
    g.attributes.uv.setXY(i, u, v)
    p.setZ(i, Math.sin(u * 2.4) * 0.09 * (0.6 + v)) // a little wind
  }
  g.computeVertexNormals()
  return g
}
const featherTexture = ({ text, color }) =>
  canvasTexture(256, 1056, (g, W, H) => {
    g.fillStyle = color
    g.fillRect(0, 0, W, H)
    g.fillStyle = '#F6F1E6'
    g.fillRect(0, H - 46, W, 12)
    g.translate(W / 2 - 6, H / 2 + 40)
    g.rotate(-Math.PI / 2)
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    const size = text.length > 8 ? 74 : 150
    g.font = `700 ${size}px 'Khand', 'Nunito', sans-serif`
    g.fillText(text, 0, 6)
  })
const flagParts = () => [
  box([0.8, 0.14, 0.8], [0, 0.07, 0], '#3f424d'),
  paint(at(new THREE.CylinderGeometry(0.03, 0.04, 4.45, 8), [0, 2.32, 0]), '#4d505c'),
]

/* ---------------- Assembly ---------------- */
const pose = ({ x, z, yaw }) => new THREE.Matrix4().makeRotationY(yaw).setPosition(x, 0, z)

function build() {
  const mono = [...monolithParts(), ...clockParts()]
  const podium = podiumParts()
  const flag = flagParts()
  const feather = featherGeometry()
  const shadow = shadowDecal(
    [
      ...castShadows(mono, pose(MONOLITH)),
      ...castShadows(podium, pose(PODIUM)),
      ...FEATHER_FLAGS.flatMap((f) => castShadows([...flag, feather], pose(f))),
    ],
    48
  )
  const screen = (w, h) => canvasTexture(w, h, (g) => g.fillRect(0, 0, w, h))
  const board = screen(768, 1024)
  const reset = screen(460, 180)
  const time = screen(640, 124)
  const title = titleTexture('#FFD23F')
  const titleGlow = titleTexture('#FFB020', 34, GLOW_PAD)
  const numbers = STEPS.map((s) => numberTexture(s.n))
  const cloth = FEATHER_FLAGS.map(featherTexture)
  const basic = (map, rest) => new THREE.MeshBasicMaterial({ map, toneMapped: false, ...rest })
  return {
    shadow,
    tex: { board, reset, time, title, titleGlow, numbers, cloth },
    geo: {
      mono: merge(mono),
      podium: merge(podium),
      flag: merge(flag),
      feather,
      screen: new THREE.PlaneGeometry(SCREEN.w, SCREEN.h),
      title: new THREE.PlaneGeometry(TITLE.w, TITLE.h),
      titleGlow: new THREE.PlaneGeometry(TITLE.w * (1 + (2 * GLOW_PAD) / TITLE_PX[0]), TITLE.h * (1 + (2 * GLOW_PAD) / TITLE_PX[1])),
      reset: new THREE.PlaneGeometry(1.24, 0.486),
      number: new THREE.PlaneGeometry(0.4, 0.4),
      time: new THREE.PlaneGeometry(BAR.w, BAR.h),
    },
    mat: {
      paint: paintedMaterial({ glow: 0.28, roughness: 0.85 }),
      board: basic(board),
      reset: basic(reset),
      time: basic(time),
      title: basic(title, { alphaTest: 0.5 }),
      titleSide: basic(title, { alphaTest: 0.5, color: '#c98a1e' }),
      titleGlow: basic(titleGlow, { transparent: true, opacity: 0.5, depthWrite: false }),
      numbers: numbers.map((map) => basic(map, { transparent: true, depthWrite: false })),
      cloth: cloth.map((map) => new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.35, roughness: 0.9, side: THREE.DoubleSide })),
    },
  }
}

// Redraw a screen's canvas
function redraw(mesh, draw) {
  const map = mesh?.material.map
  if (!map) return
  draw(map.image.getContext('2d'), map.image.width, map.image.height)
  map.needsUpdate = true
}

export default function RaceTrackside() {
  const p = useBuilt(build)
  const board = useRef()
  const reset = useRef()
  const time = useRef()
  const rows = useRaceStore((s) => s.leaderboard)
  const highlight = useRaceStore((s) => s.submittedId)
  const resetAt = useRaceStore((s) => s.resetTimestamp)
  const last = useRaceStore((s) => s.lastLapTimeMs)

  useEffect(() => redraw(board.current, (g, w, h) => drawBoard(g, w, h, rows, highlight)), [p, rows, highlight])
  useEffect(() => redraw(time.current, (g, w, h) => drawTime(g, w, h, last === null ? '--:--:---' : formatLap(last))), [p, last])
  useEffect(() => {
    const draw = () => redraw(reset.current, (g, w, h) => drawReset(g, w, h, `in ${formatUntil(resetAt)}`))
    draw()
    const id = setInterval(() => {
      draw()
      if (resetAt && Date.now() > resetAt) useRaceStore.getState().loadLeaderboard() // a new week
    }, 60000)
    return () => clearInterval(id)
  }, [p, resetAt])

  return (
    <group name="raceTrackside">
      <mesh geometry={p.shadow.geometry} material={p.shadow.material} renderOrder={1} />

      <RigidBody type="fixed" colliders={false} position={[MONOLITH.x, 0, MONOLITH.z]} rotation={[0, MONOLITH.yaw, 0]}>
        <CuboidCollider args={[FRAME.w / 2 + 0.15, FRAME.h / 2, FRAME.d / 2 + 0.1]} position={[0, FRAME.h / 2, 0]} friction={0.1} />
        <CuboidCollider args={[SHELF.w / 2, 0.6, SHELF.d / 2]} position={[SHELF.x, 0.6, FACE + SHELF.d / 2]} friction={0.1} />
        <mesh geometry={p.geo.mono} material={p.mat.paint} />
        <mesh ref={board} geometry={p.geo.screen} material={p.mat.board} position={[0, SCREEN.y, FACE - 0.17]} />
        <mesh ref={reset} geometry={p.geo.reset} material={p.mat.reset} position={[SHELF.x + 0.42, SHELF.h / 2, FACE + SHELF.d + 0.006]} />
        {/* Raised letters: stacked cut-outs, the front one bright */}
        {Array.from({ length: TITLE.layers }, (_, i) => (
          <mesh
            key={i}
            geometry={p.geo.title}
            material={i === TITLE.layers - 1 ? p.mat.title : p.mat.titleSide}
            position={[0, TITLE.y, FACE - 0.02 + i * TITLE.step]}
          />
        ))}
        <mesh geometry={p.geo.titleGlow} material={p.mat.titleGlow} position={[0, TITLE.y, FACE - 0.025 + (TITLE.layers - 1) * TITLE.step]} renderOrder={2} />
      </RigidBody>

      <RigidBody type="fixed" colliders={false} position={[PODIUM.x, 0, PODIUM.z]} rotation={[0, PODIUM.yaw, 0]}>
        {STEPS.map((s, i) => (
          <group key={s.n}>
            <CuboidCollider args={[STEP.w / 2, 0.55, STEP.d / 2]} position={[s.x, 0.55, 0]} friction={0.1} />
            <mesh geometry={p.geo.number} material={p.mat.numbers[i]} position={[s.x, s.h / 2, STEP.d / 2 + 0.006]} renderOrder={2} />
          </group>
        ))}
        <CuboidCollider args={[BAR.w / 2, 1.1, 0.1]} position={[0, 1.1, BAR.z]} />
        <mesh geometry={p.geo.podium} material={p.mat.paint} />
        <mesh ref={time} geometry={p.geo.time} material={p.mat.time} position={[0, BAR.y, BAR.z + 0.076]} />
      </RigidBody>

      {FEATHER_FLAGS.map((f, i) => (
        <RigidBody key={f.text} type="fixed" colliders={false} position={[f.x, 0, f.z]} rotation={[0, f.yaw, 0]}>
          <CuboidCollider args={[0.4, 0.8, 0.4]} position={[0, 0.8, 0]} friction={0.1} />
          <mesh geometry={p.geo.flag} material={p.mat.paint} />
          <mesh geometry={p.geo.feather} material={p.mat.cloth[i]} />
        </RigidBody>
      ))}
    </group>
  )
}
