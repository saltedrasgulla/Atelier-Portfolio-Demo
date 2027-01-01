/* Beside the start: the LEADERBOARD (maroon frame, glowing title, live canvas screen) on the field's edge, facing the lanes,
   and the feather flags across the track. (The winners' stage: RacePodium.jsx.) */

import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { asLamp } from '../../utils/campusSkyShader'
import { useFrame } from '@react-three/fiber'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { useRaceStore } from '../../store/useRaceStore'
import { MONOLITH, FEATHER_FLAGS } from '../../data/raceLayout'
import { useBuilt, at, box, paint, merge, paintedMaterial, canvasTexture, castShadows, shadowDecal, redraw } from './raceKit'
import { drawBoard } from './raceCanvas'

/* ---------------- Leaderboard (local: front = +z, origin on the ground; drawn MONOLITH.scale ×) ---------------- */
const FRAME = { w: 4.3, h: 4.5, d: 0.75 }
const FACE = FRAME.d / 2 // front of the frame
const RECESS = 0.14 // the title panel and the screen sit this far behind it
const TITLE_HOLE = { w: 3.94, h: 0.8, y: 3.94 }
const SCREEN_HOLE = { w: 3.94, h: 3.2, y: 1.82 }
const LIP = 0.12 // raised edge round the screen
const SCREEN = { w: SCREEN_HOLE.w - 2 * LIP, h: SCREEN_HOLE.h - 2 * LIP }
const SCREEN_PX = [1184, Math.round((1184 * SCREEN.h) / SCREEN.w)]
const GLOW_PAD = 60 // px
const TITLE = { w: 3.66, h: 0.66, layers: 5, step: 0.022 }
const COLOURS = { front: '#75384A', edge: '#B0765F', panel: '#2A1A22', lip: '#8A4A55' }

// Dusty maroon in front, lighter brown on the edges that catch the sun
function slab(size, pos, front = COLOURS.front, edge = COLOURS.edge) {
  const g = box(size, pos, edge)
  const c = new THREE.Color(front)
  const n = g.attributes.normal
  for (let i = 0; i < n.count; i++) if (Math.abs(n.getZ(i)) > 0.5) g.attributes.color.setXYZ(i, c.r, c.g, c.b)
  return g
}

// Four bars round a w × h hole
const ring = ({ w, h, y }, t, d, z, ...colours) => [
  ...[-1, 1].map((s) => slab([t, h, d], [s * (w / 2 - t / 2), y, z], ...colours)),
  ...[-1, 1].map((s) => slab([w - 2 * t, t, d], [0, y + s * (h / 2 - t / 2), z], ...colours)),
]

function boardParts() {
  const { w, h, d } = FRAME
  const side = (w - TITLE_HOLE.w) / 2
  const z = FACE - RECESS / 2
  const bar = (y0, y1) => slab([TITLE_HOLE.w, y1 - y0, RECESS], [0, (y0 + y1) / 2, z])
  const screenTop = SCREEN_HOLE.y + SCREEN_HOLE.h / 2
  return [
    slab([w, h, d - RECESS], [0, h / 2, -RECESS / 2]),
    ...[-1, 1].map((s) => slab([side, h, RECESS], [s * (w / 2 - side / 2), h / 2, z])),
    bar(0, SCREEN_HOLE.y - SCREEN_HOLE.h / 2),
    bar(screenTop, TITLE_HOLE.y - TITLE_HOLE.h / 2),
    bar(TITLE_HOLE.y + TITLE_HOLE.h / 2, h),
    box([TITLE_HOLE.w, TITLE_HOLE.h, 0.02], [0, TITLE_HOLE.y, FACE - RECESS + 0.01], COLOURS.panel),
    ...ring(SCREEN_HOLE, LIP, RECESS + 0.07, FACE - RECESS / 2 + 0.035, COLOURS.lip),
  ]
}

// pad = px of empty border on every side, for the glow
const TITLE_PX = [1136, 205]
const drawTitle = (colour, blur = 0) => (g, W, H) => {
  g.clearRect(0, 0, W, H)
  g.save()
  g.font = "700 190px 'Dosis', system-ui, sans-serif"
  g.letterSpacing = '6px'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.lineJoin = 'round'
  g.fillStyle = g.strokeStyle = colour
  g.lineWidth = 7 // a little fatter than Dosis Bold
  if (blur) {
    g.shadowColor = colour
    g.shadowBlur = blur
  }
  g.translate(W / 2, H / 2 + 8)
  g.scale((TITLE_PX[0] - 30) / g.measureText('LEADERBOARD').width, 1)
  g.strokeText('LEADERBOARD', 3, 0)
  g.fillText('LEADERBOARD', 3, 0)
  g.restore()
}
const titleFace = drawTitle('#FCE9A2')
const titleHalo = drawTitle('#FF8A2A', 40)

/* ---------------- Feather flags ---------------- */
const FLAGS = FEATHER_FLAGS.filter((f) => !f.hidden)
const FLAG = { w: 0.92, y0: 0.7, y1: 4.5, hem: 0.14 } // hem = how far the bottom edge climbs
function featherGeometry() {
  const { w, y0, y1 } = FLAG
  const s = new THREE.Shape()
  s.moveTo(0, y0)
  s.lineTo(w * 0.86, y0 + FLAG.hem)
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
const drawFeather = ({ text, color }) => (g, W, H) => {
  g.fillStyle = color
  g.fillRect(0, 0, W, H)
  g.fillStyle = '#F6F1E6'
  // Stripe parallel to the slanted bottom edge
  const rise = ((FLAG.hem / (FLAG.y1 - FLAG.y0)) * H) / 0.86
  g.beginPath()
  g.moveTo(0, H - 34)
  g.lineTo(W, H - 34 - rise)
  g.lineTo(W, H - 46 - rise)
  g.lineTo(0, H - 46)
  g.fill()
  g.save()
  g.translate(W / 2 - 6, H / 2 + 40)
  g.rotate(-Math.PI / 2)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `700 ${text.length > 8 ? 74 : 150}px 'Dosis', sans-serif`
  g.fillText(text, 0, 6)
  g.restore()
}
const flagParts = () => [
  box([0.8, 0.14, 0.8], [0, 0.07, 0], '#3f424d'),
  paint(at(new THREE.CylinderGeometry(0.03, 0.04, 4.45, 8), [0, 2.32, 0]), '#4d505c'),
]

/* ---------------- Assembly ---------------- */
const pose = ({ x, z, yaw, scale = 1 }) => new THREE.Matrix4().makeRotationY(yaw).scale(new THREE.Vector3(scale, scale, scale)).setPosition(x, 0, z)

function build() {
  const mono = boardParts()
  const flag = flagParts()
  const feather = featherGeometry()
  const shadow = shadowDecal(
    [
      ...castShadows(mono, pose(MONOLITH)),
      ...FLAGS.flatMap((f) => castShadows([...flag, feather], pose(f))),
    ],
    48
  )
  const screen = (w, h) => canvasTexture(w, h, (g) => g.fillRect(0, 0, w, h))
  const board = screen(...SCREEN_PX)
  const title = canvasTexture(...TITLE_PX, titleFace)
  const titleGlow = canvasTexture(TITLE_PX[0] + 2 * GLOW_PAD, TITLE_PX[1] + 2 * GLOW_PAD, titleHalo)
  const cloth = FLAGS.map((f) => canvasTexture(256, 1056, drawFeather(f)))
  const basic = (map, rest) => asLamp(new THREE.MeshBasicMaterial({ map, toneMapped: false, ...rest })) // lit boards: same at night
  return {
    shadow,
    tex: { board, title, titleGlow, cloth },
    geo: {
      mono: merge(mono),
      flag: merge(flag),
      feather,
      screen: new THREE.PlaneGeometry(SCREEN.w, SCREEN.h),
      title: new THREE.PlaneGeometry(TITLE.w, TITLE.h),
      titleGlow: new THREE.PlaneGeometry(TITLE.w * (1 + (2 * GLOW_PAD) / TITLE_PX[0]), TITLE.h * (1 + (2 * GLOW_PAD) / TITLE_PX[1])),
    },
    mat: {
      paint: paintedMaterial({ glow: 0.28, roughness: 0.85 }),
      board: basic(board),
      // (blended, not cut out with alphaTest: that left jagged edges)
      title: basic(title, { transparent: true, depthWrite: false }),
      titleSide: basic(title, { transparent: true, depthWrite: false, color: '#d9822e' }),
      titleGlow: basic(titleGlow, { transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }),
      cloth: cloth.map((map) => new THREE.MeshStandardMaterial({ map, emissive: '#ffffff', emissiveMap: map, emissiveIntensity: 0.35, roughness: 0.9, side: THREE.DoubleSide })),
    },
  }
}

/* A new time on the board: once the camera is there (`wait`), the row comes in at the bottom, rests,
   climbs a place per `step` (never longer than `most`) and stays a moment. Seconds. */
const CLIMB = { wait: 1.2, enter: 0.35, rest: 0.45, step: 0.42, most: 2.6, stay: 1.5 }
const smooth = (x) => x * x * (3 - 2 * x)
const clamp01 = (x) => Math.min(1, Math.max(0, x))
function climbAt(t, from, to) {
  const places = from - to
  const step = Math.min(CLIMB.step, CLIMB.most / Math.max(1, places))
  const up = Math.min(places, Math.max(0, (t - CLIMB.wait - CLIMB.enter - CLIMB.rest) / step))
  return {
    enter: smooth(clamp01((t - CLIMB.wait) / CLIMB.enter)),
    pos: from - (Math.floor(up) + smooth(up % 1)), // a little stop at every place
    done: t > CLIMB.wait + CLIMB.enter + CLIMB.rest + places * step + CLIMB.stay,
  }
}

export default function RaceTrackside() {
  const p = useBuilt(build)
  const board = useRef()
  const rows = useRaceStore((s) => s.leaderboard)
  const highlight = useRaceStore((s) => s.submittedId)
  const resetAt = useRaceStore((s) => s.resetTimestamp)
  const climbing = useRaceStore((s) => s.isBoardShow)
  const climbT = useRef(0)

  const title = useRef()
  const halo = useRef()
  const cloth = useRef([])
  const [fontsIn, setFontsIn] = useState(false)

  useEffect(() => {
    let on = true
    Promise.all(["700 60px 'Dosis'", "400 60px 'Khand'", "700 60px 'Khand'"].map((f) => document.fonts.load(f)))
      .catch(() => {})
      .then(() => on && setFontsIn(true))
    return () => {
      on = false
    }
  }, [])
  useEffect(() => {
    redraw(title.current, titleFace)
    redraw(halo.current, titleHalo)
    FLAGS.forEach((f, i) => redraw(cloth.current[i], drawFeather(f)))
  }, [p, fontsIn])
  useEffect(() => {
    climbT.current = 0
    if (!climbing) redraw(board.current, (g, w, h) => drawBoard(g, w, h, rows, highlight))
  }, [p, rows, highlight, fontsIn, climbing])
  useFrame((_, delta) => {
    if (!climbing) return
    climbT.current += Math.min(delta, 1 / 20)
    const climb = climbAt(climbT.current, rows.length - 1, rows.findIndex((r) => r.id === highlight))
    redraw(board.current, (g, w, h) => drawBoard(g, w, h, rows, highlight, climb))
    if (climb.done) useRaceStore.getState().endBoardShow()
  })
  // A new week empties the board (raceLeaderboardService)
  useEffect(() => {
    const id = setInterval(() => resetAt && Date.now() > resetAt && useRaceStore.getState().loadLeaderboard(), 60000)
    return () => clearInterval(id)
  }, [resetAt])

  return (
    <group name="raceTrackside">
      <mesh geometry={p.shadow.geometry} material={p.shadow.material} renderOrder={1} />

      <RigidBody type="fixed" colliders={false} position={[MONOLITH.x, 0, MONOLITH.z]} rotation={[0, MONOLITH.yaw, 0]}>
        <CuboidCollider args={[FRAME.w / 2, FRAME.h / 2, FRAME.d / 2 + 0.07].map((v) => v * MONOLITH.scale)} position={[0, (FRAME.h / 2) * MONOLITH.scale, 0]} friction={0.1} />
        <group scale={MONOLITH.scale}>
          <mesh geometry={p.geo.mono} material={p.mat.paint} />
          <mesh ref={board} geometry={p.geo.screen} material={p.mat.board} position={[0, SCREEN_HOLE.y, FACE - RECESS + 0.02]} />
          {/* Raised letters: stacked cut-outs, the front one bright */}
          {Array.from({ length: TITLE.layers }, (_, i) => (
            <mesh
              key={i}
              ref={i ? undefined : title}
              geometry={p.geo.title}
              material={i === TITLE.layers - 1 ? p.mat.title : p.mat.titleSide}
              position={[0, TITLE_HOLE.y, FACE - RECESS + 0.045 + i * TITLE.step]}
              renderOrder={3 + i}
            />
          ))}
          <mesh ref={halo} geometry={p.geo.titleGlow} material={p.mat.titleGlow} position={[0, TITLE_HOLE.y, FACE - RECESS + 0.03]} renderOrder={2} />
        </group>
      </RigidBody>

      {FLAGS.map((f, i) => (
        <RigidBody key={f.text} type="fixed" colliders={false} position={[f.x, 0, f.z]} rotation={[0, f.yaw, 0]}>
          <CuboidCollider args={[0.4, 0.8, 0.4]} position={[0, 0.8, 0]} friction={0.1} />
          <mesh geometry={p.geo.flag} material={p.mat.paint} />
          <mesh ref={(m) => void (cloth.current[i] = m)} geometry={p.geo.feather} material={p.mat.cloth[i]} />
        </RigidBody>
      ))}
    </group>
  )
}
