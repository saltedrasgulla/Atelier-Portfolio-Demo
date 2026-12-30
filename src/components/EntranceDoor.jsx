/* Entrance wall + door ("EE 305") — the wall opposite the Window Wall.

   Real-world build (from Vibhu's photos + AutoCAD):
   - Wall is 200 mm thick; its room face is at z = wallZ (3.40), corridor face at 3.60.
   - Door opening sits exactly opposite the balcony door (leaf 720 x 1850, frame 800 wide,
     frame top 1918 mm). The 40 mm leaf + its pressed-steel frame are set 60 mm back from
     the room face. The wall on the handle side and above the door stands proud of it; the
     narrow strip between the door and the Desk Wall is recessed to the frame (photo 3).
   - Corridor side: clean 2-tier stepped casing (2026-12-30: one seamless wide outer casing +
     a recessed inner step, both single inverted-U extrusions) + black "EE 305" number plate.
   - Room side: thin green frame, 3 hinges, dark-wood "No Muggles" sign hanging on metal chains.

   Everything is built in "local" coords where the room face of the wall is z = 0 and the
   room is +z (same convention as WindowPanel), then mirrored onto the far wall with
   scale z = -1 (three.js flips the face winding for mirrored objects).
   Click the leaf to swing it open into the room; click again to close. */

import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { useElectricalStore } from '../store/useElectricalStore'
import { HOVER_HINTS } from '../data/dialogues'
import { useWorldStore } from '../store/useWorldStore'
import DoorPortal from './DoorPortal'
import DoorHandle from './DoorHandle'
import { useDoorRattle, rattleOffset, blockIfLocked } from './useDoorRattle'
import { playLatchClick } from '../utils/sfx'

// Opening (same x as the balcony door)
const OPEN_X0 = 0.137
const OPEN_X1 = 0.857
const OPEN_H = 1.85
const OPEN_W = OPEN_X1 - OPEN_X0 // 0.72
const OPEN_CX = (OPEN_X0 + OPEN_X1) / 2

// Frame: 40 mm members, outer edge 0.097 → 0.897, top at 1918 mm (AutoCAD)
const FRAME_W = 0.04
const FX0 = OPEN_X0 - FRAME_W
const FX1 = OPEN_X1 + FRAME_W
const FRAME_TOP = 1.918

// Leaf: 40 mm thick, 3 mm side/top gap, 10 mm floor gap, room face 5 mm behind the frame face
const GAP = 0.003
const DOOR_T = 0.04
const DOOR_X0 = OPEN_X0 + GAP // hinge edge
const DOOR_W = OPEN_W - GAP * 2
const DOOR_Y0 = 0.01
const DOOR_H = OPEN_H - GAP - DOOR_Y0
const LEAF_INSET = 0.005

const HANDLE_X = 0.8 // handle side; hinges on the Desk-Wall side (same as the balcony door)

// Corridor-side 2-tier stepped border (2026-12-30, Vibhu's reference of a bold stepped door casing;
// replaced 6 separate rounded architrave strips + 3 frame blocks that read as gapped rectangles):
//   Tier 2 — inner step: 26 mm wide face round the opening, 14 mm proud of the corridor wall,
//            continuing as the jamb lining through the wall to the room-side pocket.
//   Tier 1 — outer casing: 65 mm wide, 28 mm proud, legs down to the floor. Both tiers: 5 mm rounded bevel.
// Each is ONE inverted-U ExtrudeGeometry (no corner seams). The room side sits in its 60 mm pocket
// (wall proud on the handle side + above), so it has no wall face for a casing: there the lining's
// room face is the frame, as before.
const TIER2_W = 0.026
const TIER2_D = 0.014
const TIER1_W = 0.065 // 95 mm first, trimmed to Vibhu's marked outline (2026-12-30)
const TIER1_D = 0.028
const FRAME_BEVEL = 0.005 // rounded 5-segment bevel on both tiers (was a 3 mm chamfer on Tier 1 only)
const FRAME_BEVEL_SEGMENTS = 5
const TIER2_TUCK = 0.01 // Tier 2 runs this far back into the jamb lining, so its back bevel hides there
const SEAM_COLOR = '#1b1e14' // dark backing in the leaf's reveal gap

const DOOR_OPEN_ANGLE = THREE.MathUtils.degToRad(88)
const DOOR_SPEED = 3.5

// Handle lever (2026-12-30): press → latch click → door swings → spring return. Angles in rad,
// positive = free tip down (both faces). Times in s from the click.
const LEVER = {
  press: 0.61, // ~35°
  pressDur: 0.14, // Beat 1: crisp ease-out down
  swingLead: 0.12, // Beat 2: the leaf starts swinging this long after the click
  releaseAt: 0.24, // Beat 3: spring back from here
  springZW: 16.7, // ζω (1/s): settles in ~0.24 s
  springWd: 18.25, // damped ω (rad/s): ζ ≈ 0.67 → ~2° overshoot past horizontal
  springEnd: 0.6, // residual < 0.1° by here
  hover: 0.07, // ~4° tease while the pointer is on the handle
  hoverSpeed: 14,
}
// Locked jiggle: 0° → 12° → 3° → 14° → 0° over 280 ms
const JIGGLE_KEYS = [
  [0, 0],
  [0.06, 0.21],
  [0.12, 0.052],
  [0.19, 0.244],
  [0.28, 0],
]

function leverPressAngle(t) {
  if (t < 0 || t > LEVER.springEnd) return 0
  if (t < LEVER.pressDur) return LEVER.press * (1 - (1 - t / LEVER.pressDur) ** 3)
  if (t < LEVER.releaseAt) return LEVER.press
  const u = t - LEVER.releaseAt
  const { springZW: zw, springWd: wd } = LEVER
  return LEVER.press * Math.exp(-zw * u) * (Math.cos(wd * u) + (zw / wd) * Math.sin(wd * u))
}

function leverJiggleAngle(t) {
  if (t < 0 || t >= JIGGLE_KEYS[JIGGLE_KEYS.length - 1][0]) return 0
  for (let i = 1; i < JIGGLE_KEYS.length; i++) {
    const [t1, a1] = JIGGLE_KEYS[i]
    if (t <= t1) {
      const [t0, a0] = JIGGLE_KEYS[i - 1]
      const k = (t - t0) / (t1 - t0)
      return a0 + (a1 - a0) * k * k * (3 - 2 * k)
    }
  }
  return 0
}

const DOOR_GREEN = '#aebc60' // Vibhu's measured door colour
const FRAME_GREEN = '#a6b45c' // ~4.5 % deeper than the leaf: same paint, subtle separation (#9ba755 at ~11 % was too far)

// Inverted-U outline (shape space = local x, y): outer rect minus the opening, open at the floor.
// Square 90° corners in the outline; the rounding comes from the extrusion bevel only.
function uShape(ox0, ox1, oTop, ix0, ix1, iTop, y0) {
  const sh = new THREE.Shape()
  sh.moveTo(ox0, y0)
  sh.lineTo(ix0, y0)
  sh.lineTo(ix0, iTop)
  sh.lineTo(ix1, iTop)
  sh.lineTo(ix1, y0)
  sh.lineTo(ox1, y0)
  sh.lineTo(ox1, oTop)
  sh.lineTo(ox0, oTop)
  sh.closePath()
  return sh
}

// Rounded-bevel extrusion with smooth shading across the bevel steps (hard 90° edges stay crisp)
function beveledExtrude(shape, depth) {
  const raw = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: FRAME_BEVEL,
    bevelSize: FRAME_BEVEL,
    bevelSegments: FRAME_BEVEL_SEGMENTS,
    curveSegments: 8,
  })
  const smooth = toCreasedNormals(raw, Math.PI / 4)
  raw.dispose()
  return smooth
}

// A box given by its min/max corners (local coords); `radius` rounds its edges
function Block({ x0, x1, y0, y1, z0, z1, color, roughness = 0.7, radius = 0, ...rest }) {
  const position = [(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]
  const size = [x1 - x0, y1 - y0, z1 - z0]
  const material = <meshStandardMaterial color={color} roughness={roughness} />
  if (radius > 0) {
    return (
      <RoundedBox args={size} radius={radius} smoothness={3} position={position} {...rest}>
        {material}
      </RoundedBox>
    )
  }
  return (
    <mesh position={position} {...rest}>
      <boxGeometry args={size} />
      {material}
    </mesh>
  )
}

function makeNumberPlateTexture(text) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 180
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#111111'
  ctx.fillRect(0, 0, canvas.width, canvas.height)
  ctx.fillStyle = '#ffffff'
  ctx.font = 'bold 112px Arial, Helvetica, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 6)
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  return tex
}

// "No Muggles" door sign: dark wood board, cream hand-painted letters (Mountains of
// Christmas — closest free match to the hand lettering). Drawn once with a fallback font,
// redrawn when the web font has loaded.
const SIGN_TEXT = 'No Muggles'
const SIGN_FONT = '700 150px "Mountains of Christmas", cursive'
function makeSignTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  // Room side is mirrored (scale z = -1): flip so the text reads left-to-right
  tex.wrapS = THREE.RepeatWrapping
  tex.repeat.x = -1

  const draw = () => {
    const { width: w, height: h } = canvas
    // Dark walnut base with a slight lengthwise tone variation
    const base = ctx.createLinearGradient(0, 0, w, 0)
    base.addColorStop(0, '#3a2414')
    base.addColorStop(0.45, '#4a2f1a')
    base.addColorStop(1, '#352012')
    ctx.fillStyle = base
    ctx.fillRect(0, 0, w, h)
    // Wood grain: thin wavy horizontal streaks, darker and lighter
    let seed = 7
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
    for (let i = 0; i < 160; i++) {
      const y = rnd() * h
      ctx.strokeStyle = rnd() < 0.6 ? `rgba(20, 10, 4, ${0.2 + rnd() * 0.3})` : `rgba(120, 80, 45, ${0.12 + rnd() * 0.18})`
      ctx.lineWidth = 0.5 + rnd() * 2.5
      ctx.beginPath()
      const x0 = rnd() * w * 0.3
      ctx.moveTo(x0, y)
      ctx.bezierCurveTo(x0 + w * 0.3, y + (rnd() - 0.5) * 6, x0 + w * 0.6, y + (rnd() - 0.5) * 6, x0 + w * (0.4 + rnd() * 0.6), y)
      ctx.stroke()
    }
    // Two small knots (concentric dark rings)
    for (const [kx, ky] of [[w * 0.12, h * 0.7], [w * 0.86, h * 0.28]]) {
      for (let r = 4; r < 26; r += 5) {
        ctx.strokeStyle = `rgba(20, 10, 4, ${0.45 - r * 0.012})`
        ctx.lineWidth = 1.5
        ctx.beginPath()
        ctx.ellipse(kx, ky, r * 2.2, r * 0.7, 0, 0, Math.PI * 2)
        ctx.stroke()
      }
    }
    // Darker, worn edges
    const edge = ctx.createLinearGradient(0, 0, 0, h)
    edge.addColorStop(0, 'rgba(15, 8, 3, 0.5)')
    edge.addColorStop(0.12, 'rgba(15, 8, 3, 0)')
    edge.addColorStop(0.88, 'rgba(15, 8, 3, 0)')
    edge.addColorStop(1, 'rgba(15, 8, 3, 0.55)')
    ctx.fillStyle = edge
    ctx.fillRect(0, 0, w, h)
    // Lettering: cream paint with a soft dark edge
    ctx.font = SIGN_FONT
    // Shrink to fit the board if the text is too wide
    const fit = Math.min(1, (w * 0.9) / ctx.measureText(SIGN_TEXT).width)
    if (fit < 1) ctx.font = SIGN_FONT.replace('150px', `${Math.floor(150 * fit)}px`)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 6
    ctx.strokeStyle = 'rgba(60, 45, 20, 0.55)'
    ctx.strokeText(SIGN_TEXT, w / 2, h / 2 - 4)
    ctx.fillStyle = '#f4efe4' // ivory: no yellow, so it doesn't echo the olive door
    ctx.fillText(SIGN_TEXT, w / 2, h / 2 - 4)
    tex.needsUpdate = true
  }
  draw()
  document.fonts?.load(SIGN_FONT).then(draw).catch(() => {})
  return tex
}

// Chain of alternating links from point a to point b (local coords)
function Chain({ a, b, linkGeo, linkMat }) {
  const links = useMemo(() => {
    const start = new THREE.Vector3(...a)
    const dir = new THREE.Vector3(...b).sub(start)
    const len = dir.length()
    dir.normalize()
    // Torus lies in its XY plane: point its long (Y) axis along the chain
    const align = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir)
    const twist = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)
    const step = 0.0085
    const out = []
    for (let i = 0; i * step <= len; i++) {
      const q = align.clone()
      if (i % 2) q.multiply(twist)
      out.push({ p: start.clone().addScaledVector(dir, i * step).toArray(), q: q.toArray() })
    }
    return out
  }, [a, b])
  return links.map((l, i) => (
    <mesh key={i} position={l.p} quaternion={l.q} geometry={linkGeo} material={linkMat} scale={[1, 1.6, 1]} />
  ))
}

export default function EntranceDoor({
  wallZ,
  roomWidth,
  roomHeight,
  thickness = 0.2,
  recess = 0.06,
  wallGap = 0.002,
  wallColor,
  floorColor,
}) {
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)
  // Open state lives in useWorldStore (shared with the LEAVE ROOM portal + Enter/Esc keys)
  const open = useWorldStore((s) => s.openDoors.entrance)
  const setDoorOpen = useWorldStore((s) => s.setDoorOpen)
  const hingeRef = useRef()
  const swing = useRef(0) // damped swing angle; the locked-door rattle is added on top
  const rattleAt = useDoorRattle('entrance')
  // Handle levers (both faces), driven together from refs in useFrame
  const interiorLeverRef = useRef()
  const exteriorLeverRef = useRef()
  const lever = useRef({ time: 0, wasOpen: false, pressAt: -Infinity, clicked: true, hovering: false, hover: 0 })

  const plateTex = useMemo(() => makeNumberPlateTexture('EE 305'), [])
  const signTex = useMemo(() => makeSignTexture(), [])
  const chainGeo = useMemo(() => new THREE.TorusGeometry(0.0042, 0.0011, 6, 12), [])
  const chainMat = useMemo(() => new THREE.MeshStandardMaterial({ color: '#9a9ea3', roughness: 0.35, metalness: 0.4 }), [])
  useEffect(() => () => plateTex.dispose(), [plateTex])

  // Frame: jamb lining + corridor 2-tier border, each one seamless extrusion along local +z
  const frame = useMemo(() => {
    const t2x0 = OPEN_X0 - TIER2_W
    const t2x1 = OPEN_X1 + TIER2_W
    const t2Top = OPEN_H + TIER2_W
    const b = FRAME_BEVEL // the bevel grows the outline by b and the depth by b each end, so shapes are drawn b inside
    const geo = {
      // fills the wall cut-out (frame outer outline) round the opening, corridor face → pocket
      lining: new THREE.ExtrudeGeometry(uShape(FX0, FX1, FRAME_TOP, OPEN_X0, OPEN_X1, OPEN_H, 0), {
        depth: thickness - recess,
        bevelEnabled: false,
      }),
      // front 14 mm proud as before; the back runs TIER2_TUCK into the lining so its rounded back edge is buried
      tier2: beveledExtrude(
        uShape(t2x0 + b, t2x1 - b, t2Top - b, OPEN_X0 - b, OPEN_X1 + b, OPEN_H + b, b),
        TIER2_D + TIER2_TUCK - b * 2
      ),
      tier1: beveledExtrude(
        uShape(t2x0 - TIER1_W + b, t2x1 + TIER1_W - b, t2Top + TIER1_W - b, t2x0 - b, t2x1 + b, t2Top + b, b),
        TIER1_D - b * 2
      ),
    }
    const mat = new THREE.MeshStandardMaterial({ color: FRAME_GREEN, roughness: 0.58, metalness: 0.04 })
    const seam = new THREE.MeshStandardMaterial({ color: SEAM_COLOR, roughness: 0.9 })
    return { geo, mat, seam }
  }, [thickness, recess])
  useEffect(
    () => () => {
      Object.values(frame.geo).forEach((g) => g.dispose())
      frame.mat.dispose()
      frame.seam.dispose()
    },
    [frame]
  )

  // Negative Y rotation swings toward local +z = into the room (same as the balcony door)
  useFrame((_, rawDelta) => {
    const hinge = hingeRef.current
    if (!hinge) return
    const delta = Math.min(rawDelta, 0.05)
    const lv = lever.current
    lv.time += delta
    if (open && !lv.wasOpen) {
      lv.pressAt = lv.time // opening: press the levers first
      lv.clicked = false
    }
    lv.wasOpen = open
    const sincePress = lv.time - lv.pressAt
    if (!lv.clicked && sincePress >= LEVER.pressDur) {
      lv.clicked = true
      playLatchClick() // latch releases at the bottom of the press
    }

    // The leaf waits for the latch (swingLead) before it starts swinging open
    const swingOpen = open && sincePress >= LEVER.swingLead
    swing.current = THREE.MathUtils.damp(swing.current, swingOpen ? -DOOR_OPEN_ANGLE : 0, DOOR_SPEED, delta)
    hinge.rotation.y = swing.current + rattleOffset(rattleAt.current)

    const press = leverPressAngle(sincePress)
    const jiggle = leverJiggleAngle((performance.now() - rattleAt.current) / 1000) // locked gate
    const busy = press !== 0 || jiggle !== 0
    lv.hover = THREE.MathUtils.damp(lv.hover, lv.hovering && !busy ? LEVER.hover : 0, LEVER.hoverSpeed, delta)
    const angle = press + jiggle + lv.hover
    if (interiorLeverRef.current) interiorLeverRef.current.rotation.z = angle
    if (exteriorLeverRef.current) exteriorLeverRef.current.rotation.z = angle
  })

  const T = thickness
  const R = recess
  const leafFront = -R - LEAF_INSET // leaf's room face (local z)
  const outside = -T // corridor face of the wall
  const hx = (x) => x - DOOR_X0 // x relative to the hinge

  return (
    <>
    {/* Black LEAVE ROOM portal in the doorway, behind the closed leaf (leaf back face is
        105 mm out from the room face, wall 200 mm). Outside the mirrored group so its
        text isn't mirrored; turned to face into the room (-Z). */}
    <DoorPortal door="entrance" position={[OPEN_CX, 0, wallZ + 0.15]} rotation={[0, Math.PI, 0]} width={OPEN_W} height={OPEN_H} />

    <group position={[0, 0, wallZ]} scale={[1, 1, -1]}>
      {/* ---------- Wall (200 mm solid) ---------- */}
      {/* Handle side: full height, full thickness — stands proud of the door */}
      <Block x0={FX1} x1={roomWidth} y0={0} y1={roomHeight} z0={outside} z1={0} color={wallColor} receiveShadow />
      {/* Above the door: full thickness, from the Desk Wall corner */}
      <Block x0={-wallGap} x1={FX1} y0={FRAME_TOP} y1={roomHeight} z0={outside} z1={0} color={wallColor} receiveShadow />
      {/* Narrow strip between Desk Wall and door: recessed 60 mm, flush with the frame */}
      <Block x0={-wallGap} x1={FX0} y0={0} y1={FRAME_TOP} z0={outside} z1={-R} color={wallColor} receiveShadow />
      {/* Desk Wall continues into the recess (closes the corner) */}
      <mesh position={[-wallGap, FRAME_TOP / 2, -R / 2]} rotation={[0, Math.PI / 2, 0]}>
        <planeGeometry args={[R, FRAME_TOP]} />
        <meshStandardMaterial color={wallColor} roughness={0.7} side={THREE.DoubleSide} />
      </mesh>
      {/* Floor inside the recess + through the doorway */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[FX1 / 2, 0, -R / 2]} receiveShadow>
        <planeGeometry args={[FX1, R]} />
        <meshStandardMaterial color={floorColor} roughness={0.4} side={THREE.DoubleSide} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[OPEN_CX, 0, (outside - R) / 2]} receiveShadow>
        <planeGeometry args={[OPEN_W, T - R]} />
        <meshStandardMaterial color={floorColor} roughness={0.4} side={THREE.DoubleSide} />
      </mesh>

      {/* ---------- Frame: jamb lining (its room face = the frame seen in the pocket) ---------- */}
      <mesh geometry={frame.geo.lining} material={frame.mat} position={[0, 0, outside]} castShadow receiveShadow />

      {/* ---------- Corridor side: Tier 2 inner step + Tier 1 outer casing ---------- */}
      <mesh
        geometry={frame.geo.tier2}
        material={frame.mat}
        position={[0, 0, outside - TIER2_D + FRAME_BEVEL]}
        castShadow
        receiveShadow
      />
      <mesh
        geometry={frame.geo.tier1}
        material={frame.mat}
        position={[0, 0, outside - TIER1_D + FRAME_BEVEL]}
        castShadow
        receiveShadow
      />

      {/* Dark backing deep in the leaf's 3 mm reveal (just room-side of the closed leaf), so no
          light or void shows through the crack */}
      {[
        [OPEN_X0, DOOR_X0, 0, OPEN_H],
        [DOOR_X0 + DOOR_W, OPEN_X1, 0, OPEN_H],
        [OPEN_X0, OPEN_X1, DOOR_Y0 + DOOR_H, OPEN_H],
      ].map(([sx0, sx1, sy0, sy1]) => (
        <mesh key={`${sx0}-${sy0}`} position={[(sx0 + sx1) / 2, (sy0 + sy1) / 2, -R - 0.003]} material={frame.seam}>
          <boxGeometry args={[sx1 - sx0, sy1 - sy0, 0.003]} />
        </mesh>
      ))}

      {/* ---------- Hinged leaf — click anywhere on it to open / close ---------- */}
      <group
        ref={hingeRef}
        position={[DOOR_X0, 0, leafFront]}
        onClick={(e) => {
          e.stopPropagation()
          if (!open && blockIfLocked('entrance')) return // campus gate locked: rattle + banner
          setDoorOpen('entrance', !open)
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          document.body.style.cursor = 'pointer'
          setHoverHint(HOVER_HINTS.entrance)
        }}
        onPointerOut={() => {
          document.body.style.cursor = 'auto'
          clearHoverHint(HOVER_HINTS.entrance)
        }}
      >
        {/* Sharp-cornered leaf: crisp 90° edges against the dark reveal */}
        <mesh position={[DOOR_W / 2, DOOR_Y0 + DOOR_H / 2, -DOOR_T / 2]} castShadow receiveShadow>
          <boxGeometry args={[DOOR_W, DOOR_H, DOOR_T]} />
          <meshStandardMaterial color={DOOR_GREEN} roughness={0.55} />
        </mesh>

        {/* Handle sets on both faces (DoorHandle.jsx): compact plate, short lever towards the hinge, keyhole */}
        <group
          onPointerOver={() => (lever.current.hovering = true)}
          onPointerOut={() => (lever.current.hovering = false)}
        >
          <DoorHandle x={hx(HANDLE_X)} faceZ={0} side={1} leverRef={interiorLeverRef} />
          <DoorHandle x={hx(HANDLE_X)} faceZ={-DOOR_T} side={-1} leverRef={exteriorLeverRef} />
        </group>

        {/* "EE 305" number plate (corridor side) */}
        <mesh position={[hx(OPEN_CX), 1.76, -DOOR_T - 0.002]}>
          <planeGeometry args={[0.16, 0.056]} />
          <meshStandardMaterial map={plateTex} roughness={0.4} side={THREE.DoubleSide} />
        </mesh>

        {/* Room side: "No Muggles" sign hanging from a nail on two metal chains */}
        {(() => {
          const cx = hx(OPEN_CX)
          const nail = [cx, 1.68, 0.008]
          const signY = 1.5 // centre of the board
          const W = 0.42
          const H = 0.1
          const D = 0.016
          const z = 0.012 // board centre, just off the leaf
          const eyeY = signY + H / 2 + 0.006
          return (
            <group>
              {/* Nail */}
              <mesh position={[cx, 1.68, 0.006]} rotation={[Math.PI / 2, 0, 0]}>
                <cylinderGeometry args={[0.003, 0.003, 0.014, 8]} />
                <meshStandardMaterial color="#6d6f72" roughness={0.4} metalness={0.4} />
              </mesh>
              {/* Board */}
              <mesh position={[cx, signY, z]}>
                <boxGeometry args={[W, H, D]} />
                <meshStandardMaterial color="#3a2414" emissive="#3a2414" emissiveIntensity={0.2} roughness={0.8} />
              </mesh>
              <mesh position={[cx, signY, z + D / 2 + 0.0005]}>
                <planeGeometry args={[W, H]} />
                {/* Slight self-glow: this wall is dim, keeps the paint colours true to the photo */}
                <meshStandardMaterial map={signTex} emissiveMap={signTex} emissive="#ffffff" emissiveIntensity={0.35} roughness={0.75} />
              </mesh>
              {/* Screw eyes + chains */}
              {[-1, 1].map((sx) => {
                const eye = [cx + sx * (W / 2 - 0.03), eyeY, z]
                return (
                  <group key={sx}>
                    <mesh position={eye} rotation={[0, Math.PI / 2, 0]}>
                      <torusGeometry args={[0.005, 0.0012, 6, 12]} />
                      <meshStandardMaterial color="#9a9ea3" roughness={0.35} metalness={0.4} />
                    </mesh>
                    <Chain a={nail} b={eye} linkGeo={chainGeo} linkMat={chainMat} />
                  </group>
                )
              })}
            </group>
          )
        })()}

        {/* Hinges on the hinge edge */}
        {[0.3, 0.95, 1.6].map((y) => (
          <mesh key={y} position={[-0.002, y, 0.004]}>
            <cylinderGeometry args={[0.007, 0.007, 0.09, 12]} />
            <meshStandardMaterial color="#7d8a4a" roughness={0.45} metalness={0.2} />
          </mesh>
        ))}
      </group>
    </group>
    </>
  )
}
