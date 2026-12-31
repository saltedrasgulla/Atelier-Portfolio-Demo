/* Almirah (wardrobe) in the corner of the wall opposite the desk and the Entrance Wall, back
   against the Entrance Wall, doors facing the bed's foot.
   Vibhu's sketch: 90 wide × 60 deep × 211 tall, 20 mm doors, round pulls 1 m below the top.
   Three parts: the carcass (wood back board, hanging rod, a drawer module at mid-height) and two
   hinged doors with the photo's irregular vertical grooves. Click a door to swing it open / shut.
   A skeleton (AlmirahSkeleton.jsx) sits on the drawer and notices you when a door opens. */

import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { useElectricalStore } from '../store/useElectricalStore'
import { useWorldStore } from '../store/useWorldStore'
import { HOVER_HINTS } from '../data/dialogues'
import { ALMIRAH, BED, almirahViewPose } from './furnitureConfig'
import { makeWoodTexture } from './woodTexture'
import { useAchievementStore } from '../store/useAchievementStore'
import AlmirahSkeleton from './AlmirahSkeleton'

// Drawer unit palette (Vibhu's brief, 2026-12-30)
const ALMIRAH_DRAWER_STYLE = {
  housingBoxColor: '#6c7178', // clean matte medium grey for the entire outer drawer box (echoes the grey desk pinboard)
  topCoveringColor: '#d4d8dd', // subtle whitish-grey matte covering surface right under the skeleton
  drawerFrontColor: '#e4e6ea', // crisp off-white drawer face (black pull cutout kept)
}
// Hanging rod (Vibhu's brief, 2026-12-30): seated in a round flanged socket screwed to each side
// board. Grey lustrous brushed stainless (Vibhu's photo of a brushed steel tube; was a whiter satin
// steel: #d4dae2 / #bcc3cc, metalness 0.62, roughness 0.24, clearcoat 0.18)
const HANGING_ROD_STYLE = {
  steelColor: '#b4b9c0', // grey steel
  bracketColor: '#a3a8b0', // a touch deeper for the two wall sockets
  metalness: 0.95, // real metal: its look comes from what it reflects
  roughness: 0.26, // lustrous, not mirror chrome
  anisotropy: 0.5, // brushed grain: the sheen spreads into a soft band
  clearcoat: 0, // brushed steel has no lacquer
  clearcoatRoughness: 0.28,
  // The room has no environment map, and metal with nothing to reflect renders dark gunmetal: the
  // rod + sockets get their own small soft studio reflection (three's RoomEnvironment)
  envIntensity: 1.0,
  radius: 0.012, // m (as before)
  flangeR: 0.03, // socket plate against the side board
  flangeT: 0.004,
  cupR: 0.018, // collar round the rod end
  cupL: 0.016,
}
// Closet light (Vibhu's brief, 2026-12-30): a focused cool-white gallery spot from the front-top of
// the carcass (behind the door header, where an LED strip would sit), aimed at the skeleton so its
// shadow falls on the drawer top and the back wood wall stays darker. Fades in while a door is
// open; with both shut it sits at intensity 0 and its shadow map stops rendering.
const CLOSET_LIGHT = {
  // Crisp cool-white gallery LED (contrasts warm beige wood & sharpens grey bone crevices).
  // Try '#d6e6ff' for slightly moodier/cooler moonlight, or '#f2f5fa' for neutral daylight.
  color: '#e2ecff',
  maxIntensity: 2.2, // tuned for spotLight with decay={2} so skull forehead NEVER clips to pure white
  angle: 0.48, // tight cone focused on the skeleton — keeps the back beige wood wall darker
  penumbra: 0.68, // soft natural pool edge (no harsh flashlight circle on the back panel)
  distance: 1.75,
  decay: 2,
  // Mine — the brief was cut off after the values above
  fadeSpeed: 4, // fade in / out with the doors (as before)
  shadowMapSize: 1024, // ~1 mm per texel across the skeleton: thin ribs still cast
  shadowBias: -0.0004,
  shadowNormalBias: 0.004, // m — small, or thin bones' shadows come away from them
}

const { w, d, h, doorT, plinthH } = ALMIRAH
// Built in a local frame — back board at x = 0, door fronts at x = -d (doors face local -X),
// width centred on z = 0 — then turned -90° about Y so the doors face world -Z (towards the
// bed's foot) and the back sits against the Entrance Wall (see <Almirah> below)
const x0 = -d
const x1 = 0
const z0 = -w / 2
const z1 = w / 2
const PLACE = { position: [(ALMIRAH.x0 + ALMIRAH.x1) / 2, 0, ALMIRAH.z1], rotation: [0, -Math.PI / 2, 0] }
const BOARD = 0.018 // carcass board thickness
const XB = x0 + doorT // carcass front (doors sit in front of it)
const ZMID = (z0 + z1) / 2

const EDGE_GAP = 0.002 // door to carcass edge
const MID_GAP = 0.003 // between the two doors
const DOOR_Y0 = plinthH + 0.003
const DOOR_H = h - 0.003 - DOOR_Y0
const DOOR_W = (w - 2 * EDGE_GAP - MID_GAP) / 2
const HANDLE_Y = h - 1.0 - DOOR_Y0 // door-local; 1 m below the top (sketch)
// The doors swing towards the bed's foot: open 88°, or less if the bed is ever moved closer
// (keeps 1.5 cm between the door edge and the bed). Bed foot is ~79 cm away now → full 88°.
const BED_GAP = ALMIRAH.z0 - BED.z1
const OPEN_ANGLE = Math.min(THREE.MathUtils.degToRad(88), Math.asin(THREE.MathUtils.clamp((BED_GAP - 0.015) / DOOR_W, 0, 1)))
const DOOR_SPEED = 3.5

// Groove positions across each door, fraction from its left edge as seen from the room (photo)
const GROOVES = {
  left: [0.14, 0.35, 0.56, 0.68, 0.8],
  right: [0.2, 0.32, 0.44, 0.65, 0.86],
}

const GROOVE_COLOR = '#a69079'
const METAL = '#c4c6c9'

// Drawer module (2026-12-30, Vibhu's photo: flat off-white front with a finger-pull scoop cut into
// the top edge): a shelf under it, the drawer, a shelf on top (the skeleton's seat). Front flush
// with the shelves, just behind the closed doors. Click the drawer to slide it out / in: it waits
// for both doors to be fully open (opens them if needed), and closing a door pushes it in first.
const DRAWER = {
  bottom: 0.64, // top face of the shelf under the drawer (was 0.88 — Vibhu: lower)
  height: 0.24, // between the two shelves
  inset: 0.004, // front face this far behind the carcass front
  gap: 0.002, // round the drawer front
  notchW: 0.26, // finger-pull scoop: width, depth, rounding of its ends
  notchD: 0.026,
  notchR: 0.014,
  // fixed strips on both carcass sides: the doors open 88° (not 90°), so their edges lean ~1–3 cm
  // into the opening — the narrower drawer slides past them
  spacer: 0.024,
  slide: 0.32, // how far it pulls out
  speed: 6, // damping rate of the slide
  boxDepth: 0.5, // drawer box behind the front
  boxW: 0.8,
  boxH: 0.17,
  boxT: 0.012,
}
const DRAWER_FX = XB + DRAWER.inset
const DRAWER_FRONT_W = w - 2 * BOARD - 2 * DRAWER.spacer - 2 * DRAWER.gap
const DRAWER_FRONT_H = DRAWER.height - 2 * DRAWER.gap
const DRAWER_SEAT = DRAWER.bottom + DRAWER.height + BOARD // top of the upper shelf
const ROD_Y = 1.92 // hanging rod (was 1.70; raised to clear the skeleton's head)
// Skeleton (public/models/skeleton_shaded.glb): 0.58 m tall, depth z −0.117 (back of the pelvis) → 0.42
// (toes), facing +Z. Sits side-on (Vibhu, 2026-12-30): back to the right-hand side board as seen
// from the room (local +Z = world -X), knees up, facing the bed-wall side and turned SKELETON_TURN
// towards the doors so a bit of its front shows too. Mirrored, so its waving arm (the GLB's right
// one) is the one nearest the room
const SKELETON_TURN = THREE.MathUtils.degToRad(30)
const SKELETON_YAW = Math.PI + SKELETON_TURN
// Measured: back 1 cm off the side board, ~4 cm off the back board, toes 34 cm short of the far
// side; the waving hand stays inside the side board and pokes ≤ 3 cm past the carcass front
const SKELETON_X = -0.2
const SKELETON_Z = 0.3

const makeSteel = (color, envMap) => {
  const S = HANGING_ROD_STYLE
  return new THREE.MeshPhysicalMaterial({ color, metalness: S.metalness, roughness: S.roughness, anisotropy: S.anisotropy, clearcoat: S.clearcoat, clearcoatRoughness: S.clearcoatRoughness, envMap, envMapIntensity: S.envIntensity })
}

// Pre-filtered once on mount (a few ms); used only by the rod's two materials
function makeSteelEnv(gl) {
  const pmrem = new THREE.PMREMGenerator(gl)
  const room = new RoomEnvironment()
  const rt = pmrem.fromScene(room, 0.04)
  room.dispose()
  pmrem.dispose()
  return rt
}

// Rod socket, turned on a lathe about +Y (y = 0 on the side board): a thin flange with a rounded
// rim, then a collar with a soft lip that the rod end sits in
function makeRodSocket() {
  const { radius: r, flangeR: fr, flangeT: ft, cupR: cr, cupL: cl } = HANGING_ROD_STYLE
  const pts = [
    [0, 0],
    [fr, 0],
    [fr, ft * 0.5],
    [fr - 0.0015, ft],
    [cr + 0.004, ft],
    [cr, ft + 0.004],
    [cr, ft + cl - 0.002],
    [cr - 0.002, ft + cl],
    [r + 0.0005, ft + cl],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  return new THREE.LatheGeometry(pts, 48)
}

// Drawer front: across = local z, up = local y, BOARD thick, front face towards the doors (-X)
function makeDrawerFront() {
  const W = DRAWER_FRONT_W
  const H = DRAWER_FRONT_H
  const { notchW: nw, notchD: nd, notchR: r } = DRAWER
  const shape = new THREE.Shape()
  shape.moveTo(-W / 2, 0)
  shape.lineTo(W / 2, 0)
  shape.lineTo(W / 2, H)
  shape.lineTo(nw / 2 + r, H)
  shape.bezierCurveTo(nw / 2, H, nw / 2, H - nd, nw / 2 - r, H - nd)
  shape.lineTo(-nw / 2 + r, H - nd)
  shape.bezierCurveTo(-nw / 2, H - nd, -nw / 2, H, -nw / 2 - r, H)
  shape.lineTo(-W / 2, H)
  shape.closePath()
  const raw = new THREE.ExtrudeGeometry(shape, { depth: BOARD, bevelEnabled: false, curveSegments: 12 })
  raw.rotateY(-Math.PI / 2) // shape x → local z, extrusion → local -x
  const geo = toCreasedNormals(raw, Math.PI / 4)
  raw.dispose()
  return geo
}

// Box from min/max corners (world coords)
function Box({ a, b, material, ...rest }) {
  return (
    <mesh position={[(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2]} material={material} {...rest}>
      <boxGeometry args={[b[0] - a[0], b[1] - a[1], b[2] - a[2]]} />
    </mesh>
  )
}

// side -1 = left door (hinge at z0), +1 = right door (hinge at z1). Pivot = the door's front
// outer corner, so it swings out into the room (-X) without clipping the walls.
function AlmirahDoor({ side, open, onToggle, drawerPosRef, doorAnglesRef, woodMat, grooveMat, metalMat, darkMat }) {
  const hingeRef = useRef()
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)

  useFrame((_, delta) => {
    const g = hingeRef.current
    if (!g) return
    // stays open until the drawer has slid back in
    const target = open || drawerPosRef.current > 0.005 ? side * OPEN_ANGLE : 0
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, target, DOOR_SPEED, delta)
    doorAnglesRef.current[side] = Math.abs(g.rotation.y)
  })

  const dir = -side // door extends from its hinge towards +z (left) or -z (right)
  // local z of a point `f` of the way across the door, from its left edge as seen from the room
  const zAt = (f) => (side < 0 ? f * DOOR_W : -(1 - f) * DOOR_W)
  const innerZ = dir * DOOR_W // the edge at the middle of the almirah
  const pullZ = innerZ - dir * 0.04

  return (
    <group
      ref={hingeRef}
      position={[x0, DOOR_Y0, side < 0 ? z0 + EDGE_GAP : z1 - EDGE_GAP]}
      onClick={(e) => {
        e.stopPropagation()
        if (!open) useAchievementStore.getState().recordProgress('almirah')
        onToggle()
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
        setHoverHint(HOVER_HINTS.almirah)
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto'
        clearHoverHint(HOVER_HINTS.almirah)
      }}
    >
      {/* Leaf */}
      <mesh position={[doorT / 2, DOOR_H / 2, (dir * DOOR_W) / 2]} material={woodMat} castShadow receiveShadow>
        <boxGeometry args={[doorT, DOOR_H, DOOR_W]} />
      </mesh>
      {/* Vertical grooves (thin darker strips on the front face) */}
      {GROOVES[side < 0 ? 'left' : 'right'].map((f) => (
        <mesh key={f} position={[-0.0006, DOOR_H / 2, zAt(f)]} material={grooveMat}>
          <boxGeometry args={[0.0012, DOOR_H, 0.007]} />
        </mesh>
      ))}
      {/* Round recessed pull: steel ring + darker cup + a half-moon lip */}
      <group position={[-0.002, HANDLE_Y, pullZ]} rotation={[0, 0, Math.PI / 2]}>
        <mesh material={metalMat}>
          <cylinderGeometry args={[0.03, 0.03, 0.004, 32]} />
        </mesh>
        {/* (group is turned 90° about z: local +y = world -x = out of the door face) */}
        <mesh position={[0, 0.0025, 0]} material={darkMat}>
          <cylinderGeometry args={[0.022, 0.022, 0.001, 32]} />
        </mesh>
        <mesh position={[0, 0.0035, 0]} rotation={[0, side < 0 ? 0 : Math.PI, 0]} material={metalMat}>
          <cylinderGeometry args={[0.019, 0.019, 0.002, 24, 1, false, 0, Math.PI]} />
        </mesh>
      </group>
      {/* Key lock under the right door's pull */}
      {side > 0 && (
        <mesh position={[-0.002, HANDLE_Y - 0.11, innerZ - dir * 0.035]} rotation={[0, 0, Math.PI / 2]} material={metalMat}>
          <cylinderGeometry args={[0.009, 0.009, 0.004, 20]} />
        </mesh>
      )}
    </group>
  )
}

// Soft spot from the almirah's ceiling onto the skeleton; always mounted (intensity 0 when shut, so
// no shader recompiles), fades in while a door is open
function ClosetLight({ on, position, targetPosition }) {
  const lightRef = useRef()
  const target = useMemo(() => new THREE.Object3D(), [])
  useFrame((_, delta) => {
    const l = lightRef.current
    if (!l) return
    const C = CLOSET_LIGHT
    l.intensity = THREE.MathUtils.damp(l.intensity, on ? C.maxIntensity : 0, C.fadeSpeed, Math.min(delta, 0.05))
    if (!on && l.intensity < 0.002) l.intensity = 0
    // Stays in the scene at 0 when off: taking it out would recompile every lit material each time
    // the doors open. Its shadow pass only runs while it's lit (and once at the start, so the
    // shader never samples a missing shadow map).
    l.shadow.autoUpdate = l.intensity > 0 || !l.shadow.map
  })
  const C = CLOSET_LIGHT
  return (
    <>
      <primitive object={target} position={targetPosition} />
      <spotLight
        ref={lightRef}
        position={position}
        target={target}
        color={C.color}
        intensity={0}
        angle={C.angle}
        penumbra={C.penumbra}
        decay={C.decay}
        distance={C.distance}
        castShadow
        shadow-mapSize={[C.shadowMapSize, C.shadowMapSize]}
        shadow-bias={C.shadowBias}
        shadow-normalBias={C.shadowNormalBias}
        shadow-camera-near={0.05}
      />
    </>
  )
}

// The sliding drawer (front + box). Built in place; the group slides along -X (towards the doors).
function AlmirahDrawer({ open, onToggle, front, posRef, doorAnglesRef, mats }) {
  const slideRef = useRef()
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)

  useFrame((_, delta) => {
    const g = slideRef.current
    if (!g) return
    const angles = doorAnglesRef.current
    const doorsClear = Math.min(angles[-1], angles[1]) > OPEN_ANGLE - 0.02 // within ~1°: their edges lean less into the opening
    const target = open && doorsClear ? DRAWER.slide : 0
    posRef.current = THREE.MathUtils.damp(posRef.current, target, DRAWER.speed, Math.min(delta, 0.05))
    g.position.x = -posRef.current
  })

  const bx0 = DRAWER_FX + BOARD // box starts behind the front
  const bx1 = bx0 + DRAWER.boxDepth
  const by0 = DRAWER.bottom + 0.012 // clears the shelf (runners)
  const by1 = by0 + DRAWER.boxH
  const bz = DRAWER.boxW / 2
  const t = DRAWER.boxT
  const scoopBottom = DRAWER.bottom + DRAWER.gap + DRAWER_FRONT_H - DRAWER.notchD
  return (
    <group
      ref={slideRef}
      onClick={(e) => {
        e.stopPropagation()
        onToggle()
      }}
      onPointerOver={(e) => {
        e.stopPropagation()
        document.body.style.cursor = 'pointer'
        setHoverHint(HOVER_HINTS.drawer)
      }}
      onPointerOut={() => {
        document.body.style.cursor = 'auto'
        clearHoverHint(HOVER_HINTS.drawer)
      }}
    >
      <mesh geometry={front} position={[DRAWER_FX + BOARD, DRAWER.bottom + DRAWER.gap, ZMID]} material={mats.drawer} castShadow receiveShadow />
      {/* dark strip behind the finger-pull scoop */}
      <Box a={[bx0 + 0.006, scoopBottom - 0.015, ZMID - DRAWER.notchW / 2 - 0.02]} b={[bx0 + 0.009, DRAWER.bottom + DRAWER.height - DRAWER.gap, ZMID + DRAWER.notchW / 2 + 0.02]} material={mats.recess} />
      {/* box: bottom, sides, back */}
      <Box a={[bx0, by0, ZMID - bz]} b={[bx1, by0 + 0.008, ZMID + bz]} material={mats.drawer} receiveShadow />
      <Box a={[bx0, by0, ZMID - bz]} b={[bx1, by1, ZMID - bz + t]} material={mats.drawer} receiveShadow />
      <Box a={[bx0, by0, ZMID + bz - t]} b={[bx1, by1, ZMID + bz]} material={mats.drawer} receiveShadow />
      <Box a={[bx1 - t, by0, ZMID - bz + t]} b={[bx1, by1, ZMID + bz - t]} material={mats.drawer} receiveShadow />
    </group>
  )
}

// Close-up camera (ALMIRAH_FOCUS, Vibhu 2026-12-30): clicking a door of the shut almirah flies the
// camera to the front of it first, and only then do both doors open; closing both doors (once
// they've nearly swung shut) or clicking anything that isn't the almirah flies it back.
const FOCUS_ARRIVED = 0.05 // m from the close-up pose: close enough, open the doors
const FOCUS_SHUT_ANGLE = 0.25 // rad: both doors nearly shut → back to the room view
const SKELETON_LINES_DELAY_MS = 1000 // a click that opens the shut almirah → the skeleton banter this much later
const focusRay = new THREE.Raycaster()
const focusNdc = new THREE.Vector2()
const focusPos = new THREE.Vector3()
const focusTarget = new THREE.Vector3()

export default function Almirah() {
  // Both doors' open state lives here so the skeleton inside can react to either
  const [doors, setDoors] = useState({ [-1]: false, [1]: false })
  const [drawerOpen, setDrawerOpen] = useState(false)
  const drawerPosRef = useRef(0) // how far the drawer is out (m), written by the drawer each frame
  const doorAnglesRef = useRef({ [-1]: 0, [1]: 0 }) // |hinge angle| of each door, written by the doors
  const rootRef = useRef()
  const focus = useRef({ pending: false }) // camera flying in; the doors open when it's there
  const linesTimer = useRef(0)
  useEffect(() => () => clearTimeout(linesTimer.current), [])
  const doorsRef = useRef(doors)
  useEffect(() => {
    doorsRef.current = doors
  }, [doors])
  const { gl, camera, scene } = useThree()

  useFrame((state) => {
    const room = useElectricalStore.getState()
    const focused = room.cameraMode === 'ALMIRAH_FOCUS'
    const f = focus.current
    if (f.pending) {
      if (!focused) {
        f.pending = false
        return
      }
      // the camera has (nearly) arrived → now both doors open
      almirahViewPose(state.camera, focusPos, focusTarget)
      if (state.camera.position.distanceTo(focusPos) < FOCUS_ARRIVED) {
        f.pending = false
        // the ref too, now: React may not re-render before the next frame's "both shut?" check
        doorsRef.current = { [-1]: true, [1]: true }
        setDoors(doorsRef.current)
      }
      return
    }
    if (!focused) return
    if (useWorldStore.getState().worldMode !== 'IN_ROOM') {
      setDoors({ [-1]: false, [1]: false })
      setDrawerOpen(false)
      room.exitAlmirahFocus()
      return
    }
    // both doors closed and (nearly) swung shut → back to the room view
    const d = doorsRef.current
    const a = doorAnglesRef.current
    if (!d[-1] && !d[1] && Math.max(a[-1], a[1]) < FOCUS_SHUT_ANGLE) room.exitAlmirahFocus()
  })

  // Close-up: a click whose first hit isn't the almirah does nothing else — it closes the almirah
  // and flies back. Capture phase on window, so R3F (and whatever was clicked) never sees it.
  useEffect(() => {
    const el = gl.domElement.parentElement ?? gl.domElement
    const onClick = (e) => {
      if (useElectricalStore.getState().cameraMode !== 'ALMIRAH_FOCUS' || !el.contains(e.target)) return
      const rect = gl.domElement.getBoundingClientRect()
      focusNdc.set(((e.clientX - rect.left) / rect.width) * 2 - 1, -((e.clientY - rect.top) / rect.height) * 2 + 1)
      focusRay.setFromCamera(focusNdc, camera)
      const meshes = []
      scene.traverseVisible((o) => {
        if (o.isMesh && o.material?.visible !== false) meshes.push(o)
      })
      let o = focusRay.intersectObjects(meshes, false)[0]?.object
      while (o && o !== rootRef.current) o = o.parent
      if (o) return // on the almirah: its own handlers take it (a door ignores clicks while flying in)
      e.stopPropagation()
      focus.current.pending = false
      setDoors({ [-1]: false, [1]: false })
      setDrawerOpen(false)
      useElectricalStore.getState().exitAlmirahFocus()
    }
    window.addEventListener('click', onClick, true)
    return () => window.removeEventListener('click', onClick, true)
  }, [gl, camera, scene])
  const doorTex = useMemo(() => makeWoodTexture({ vertical: true, seed: 11 }), [])
  const bodyTex = useMemo(() => makeWoodTexture({ vertical: true, seed: 29 }), [])
  const steelEnv = useMemo(() => makeSteelEnv(gl), [gl])
  const mats = useMemo(
    () => ({
      // Slight self-glow: this wall faces away from the main light (same trick as the door sign)
      door: new THREE.MeshStandardMaterial({ map: doorTex, emissiveMap: doorTex, emissive: '#ffffff', emissiveIntensity: 0.2, roughness: 0.62 }),
      body: new THREE.MeshStandardMaterial({ map: bodyTex, emissiveMap: bodyTex, emissive: '#ffffff', emissiveIntensity: 0.12, roughness: 0.65 }),
      groove: new THREE.MeshStandardMaterial({ color: GROOVE_COLOR, emissive: GROOVE_COLOR, emissiveIntensity: 0.15, roughness: 0.8 }),
      // no metalness: there is no env map, metal renders near-black
      metal: new THREE.MeshStandardMaterial({ color: METAL, roughness: 0.35 }),
      dark: new THREE.MeshStandardMaterial({ color: '#8f9195', roughness: 0.45 }),
      drawer: new THREE.MeshStandardMaterial({ color: ALMIRAH_DRAWER_STYLE.drawerFrontColor, emissive: ALMIRAH_DRAWER_STYLE.drawerFrontColor, emissiveIntensity: 0.3, roughness: 0.8 }),
      // matte grey housing (shelves + side rails) with a whitish-grey top covering under the skeleton
      housing: new THREE.MeshStandardMaterial({ color: ALMIRAH_DRAWER_STYLE.housingBoxColor, emissive: ALMIRAH_DRAWER_STYLE.housingBoxColor, emissiveIntensity: 0.25, roughness: 0.92 }),
      cover: new THREE.MeshStandardMaterial({ color: ALMIRAH_DRAWER_STYLE.topCoveringColor, emissive: ALMIRAH_DRAWER_STYLE.topCoveringColor, emissiveIntensity: 0.12, roughness: 0.9 }),
      recess: new THREE.MeshStandardMaterial({ color: '#3e3b38', roughness: 0.9 }),
      rod: makeSteel(HANGING_ROD_STYLE.steelColor, steelEnv.texture),
      rodSocket: makeSteel(HANGING_ROD_STYLE.bracketColor, steelEnv.texture),
    }),
    [doorTex, bodyTex, steelEnv]
  )
  const drawerFront = useMemo(() => makeDrawerFront(), [])
  const rodSocket = useMemo(() => makeRodSocket(), [])
  useEffect(
    () => () => {
      doorTex.dispose()
      bodyTex.dispose()
      drawerFront.dispose()
      rodSocket.dispose()
      steelEnv.dispose()
      Object.values(mats).forEach((m) => m.dispose())
    },
    [doorTex, bodyTex, drawerFront, rodSocket, steelEnv, mats]
  )

  const inZ0 = z0 + BOARD
  const inZ1 = z1 - BOARD
  return (
    <group ref={rootRef} {...PLACE}>
      {/* ---------- Carcass ---------- */}
      <Box a={[XB, 0, z0]} b={[x1, h, inZ0]} material={mats.body} castShadow receiveShadow />
      <Box a={[XB, 0, inZ1]} b={[x1, h, z1]} material={mats.body} castShadow receiveShadow />
      <Box a={[XB, h - BOARD, inZ0]} b={[x1, h, inZ1]} material={mats.body} castShadow receiveShadow />
      <Box a={[XB, plinthH, inZ0]} b={[x1 - BOARD, plinthH + BOARD, inZ1]} material={mats.body} receiveShadow />
      {/* Back board (wood, same as the sides — Vibhu didn't want the plain wall look inside) */}
      <Box a={[x1 - BOARD, plinthH, inZ0]} b={[x1, h - BOARD, inZ1]} material={mats.body} receiveShadow />
      {/* Plinth board under the doors */}
      <Box a={[XB, 0, inZ0]} b={[XB + BOARD, plinthH, inZ1]} material={mats.body} receiveShadow />
      {/* Inside: hanging rod (the top shelf was removed — Vibhu) */}
      <mesh position={[(XB + x1) / 2, ROD_Y, ZMID]} rotation={[Math.PI / 2, 0, 0]} material={mats.rod}>
        <cylinderGeometry args={[HANGING_ROD_STYLE.radius, HANGING_ROD_STYLE.radius, inZ1 - inZ0, 32, 1, true]} />
      </mesh>
      {/* its two sockets, flange flat on each side board, the rod end inside the collar */}
      {[
        [inZ0, Math.PI / 2],
        [inZ1, -Math.PI / 2],
      ].map(([z, rx]) => (
        <mesh key={z} geometry={rodSocket} material={mats.rodSocket} position={[(XB + x1) / 2, ROD_Y, z]} rotation={[rx, 0, 0]} />
      ))}

      {/* Drawer module: shelf under, side spacers, the sliding drawer, shelf on top */}
      <Box a={[DRAWER_FX, DRAWER.bottom - BOARD, inZ0]} b={[x1 - BOARD, DRAWER.bottom, inZ1]} material={mats.housing} castShadow receiveShadow />
      {/* top shelf: box faces +x −x +y −y +z −z → the top face (+y) is the covering */}
      <Box
        a={[DRAWER_FX, DRAWER_SEAT - BOARD, inZ0]}
        b={[x1 - BOARD, DRAWER_SEAT, inZ1]}
        material={[mats.housing, mats.housing, mats.cover, mats.housing, mats.housing, mats.housing]}
        castShadow
        receiveShadow
      />
      {[inZ0, inZ1 - DRAWER.spacer].map((za) => (
        <Box key={za} a={[DRAWER_FX, DRAWER.bottom, za]} b={[x1 - BOARD, DRAWER.bottom + DRAWER.height, za + DRAWER.spacer]} material={mats.housing} receiveShadow />
      ))}
      <AlmirahDrawer
        open={drawerOpen}
        onToggle={() => {
          if (!drawerOpen) setDoors({ [-1]: true, [1]: true }) // it only clears both doors fully open
          setDrawerOpen((o) => !o)
        }}
        front={drawerFront}
        posRef={drawerPosRef}
        doorAnglesRef={doorAnglesRef}
        mats={mats}
      />

      {/* Closet light: front-top of the carcass, aimed at the middle of the skeleton */}
      <ClosetLight
        on={doors[-1] || doors[1]}
        position={[XB + 0.05, h - BOARD - 0.05, SKELETON_Z]}
        targetPosition={[SKELETON_X - 0.06, DRAWER_SEAT + 0.28, SKELETON_Z - 0.08]}
      />

      {/* Skeleton flush on the drawer's top covering, side-on against the right-hand board */}
      <AlmirahSkeleton
        doorsOpen={doors[-1] || doors[1]}
        doorAnglesRef={doorAnglesRef}
        fullOpenAngle={OPEN_ANGLE}
        position={[SKELETON_X, DRAWER_SEAT, SKELETON_Z]}
        rotation={[0, SKELETON_YAW, 0]}
        scale={[-1, 1, 1]}
      />

      {/* ---------- Doors ---------- */}
      {[-1, 1].map((side) => (
        <AlmirahDoor
          key={side}
          side={side}
          open={doors[side]}
          onToggle={() => {
            if (focus.current.pending) return // flying in: the doors open on arrival
            if (!doors[-1] && !doors[1]) {
              // Opening the shut almirah: Mr. Koal + Leo's skeleton lines 1 s after the click
              // (Vibhu, 2026-12-31; before, they only played when you clicked the skeleton itself)
              clearTimeout(linesTimer.current)
              linesTimer.current = setTimeout(() => useElectricalStore.getState().triggerDialogue('skeleton'), SKELETON_LINES_DELAY_MS)
              // Shut almirah: the camera flies to the close-up first, then both doors open (useFrame)
              useElectricalStore.getState().enterAlmirahFocus()
              if (useElectricalStore.getState().cameraMode === 'ALMIRAH_FOCUS') {
                focus.current.pending = true
                return
              }
            }
            if (doors[side]) setDrawerOpen(false) // closing a door pushes the drawer in first
            setDoors((d) => ({ ...d, [side]: !d[side] }))
          }}
          drawerPosRef={drawerPosRef}
          doorAnglesRef={doorAnglesRef}
          woodMat={mats.door}
          grooveMat={mats.groove}
          metalMat={mats.metal}
          darkMat={mats.dark}
        />
      ))}
    </group>
  )
}
