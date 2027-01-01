/* Badminton hall (2026-12-29, Vibhu plays; from a 3D model screenshot of the shed + a photo of the
   real court inside), north end of the campus where he drew it on the map.
   Repainted 2026-12-31 from Vibhu's photo of the real TIET hall in a matte pastel palette that sits
   with the basketball court next door (TIET_BADMINTON_PALETTE below; his brief was cut off after
   the palette, the rest is read off the photo):
   - Shed: off-white walls with a row of framed windows, soft grey gable roof with a slate-indigo
     ridge cap, slate-indigo entrance canopy on two posts + BADMINTON HALL board. (The shrubs along
     the front, the lamp post and the path south were removed 2026-12-31, Vibhu.)
   - Inside: concrete-grey floor, periwinkle apron round a mint court mat with a real-size court
     (13.4 × 6.1 m) in chalky lines (one canvas texture, one plane: no z-fighting), net on slate-indigo
     posts with weighted bases. Long walls (N + S, parallel to the sidelines) warm off-white with
     dark windows and a periwinkle double door; short end walls (W + E, behind the baselines, up into
     the gables) pastel green. The photo boards and trophy shelf are gone.
   - Interior colours are thin inward-facing skins in front of the walls, so from outside only the
     far walls' skins can ever face the camera. They fade with the shell, except while the cart is
     inside the hall: then they stay solid, so the far walls read as green / white.
   - The cart drives in through the door. Whenever the shed hides the cart from the follow camera
     (or the cart is inside), the walls, roof and canopy fade see-through (as the library does;
     shell materials are always `transparent` so fading never swaps shader programs).
   Fixed colliders on the walls, canopy posts, net and net-post bases. Layout: BADMINTON in
   campusLayout.js. */

import { Suspense, useEffect, useMemo, useRef } from 'react'
import * as THREE from 'three'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { BADMINTON as H, Y } from '../../data/campusLayout'
import { useWorldStore, cartTelemetry } from '../../store/useWorldStore'

// Matte pastel palette from Vibhu's photo of the real hall (2026-12-31 brief)
const TIET_BADMINTON_PALETTE = {
  longWallWhite: '#EFECE6',     // warm matte off-white (long interior walls parallel to sidelines)
  shortWallGreen: '#6DA88B',    // soft pastel mint-sage green (short end walls behind baselines)
  outerWalkway: '#A7ACAF',      // matte warm concrete-grey indoor floor surrounding the court mat
  matBorder: '#6677B5',         // pastel periwinkle-indigo court apron (replaces harsh royal blue)
  courtMat: '#68A98E',          // pastel mint-eucalyptus indoor PVC court surface
  courtLines: '#F2F4F0',        // crisp chalky off-white badminton lines
  interiorDoor: '#5D80B6',      // muted periwinkle-blue recessed double door on the long white wall
  postBase: '#4E6196',          // muted slate-indigo net posts & weighted floor bases
  exteriorPlaster: '#E6E4DE',   // clean warm off-white exterior walls
  exteriorAccent: '#5E72B0',    // pastel slate-indigo entrance canopy & signboard (replaces neon blue)
  exteriorRoof: '#A7ACB2',      // soft matte architectural grey roof
  windowFrame: '#D9D6CE',       // subtle off-white window frames
  windowGlass: '#363E4A',       // muted slate-charcoal glazing (softer than harsh jet black)
}
const P = TIET_BADMINTON_PALETTE

const FONT = '/fonts/YanoneKaffeesatz-Bold.ttf'
const T = 0.25 // wall thickness
const CX = (H.x0 + H.x1) / 2
const CZ = (H.z0 + H.z1) / 2
const HALF_D = (H.z1 - H.z0) / 2
const SLOPE = Math.atan((H.ridgeH - H.wallH) / HALF_D)
const OVER = { eave: 0.5, gable: 0.4 }
const DOOR = { x0: H.door.x - H.door.w / 2, x1: H.door.x + H.door.w / 2, h: H.door.h }
const COURT = { l: 13.4, w: 6.1 } // along x, along z
const MAT = { l: COURT.l + 1.0, w: COURT.w + 1.0 } // mint mat: 0.5 m past the lines
const APRON = { l: MAT.l + 1.2, w: MAT.w + 1.2 } // periwinkle apron round it (fits the 9.5 m inside)
const BASE = { x: 0.34, y: 0.2, z: 0.42, out: 0.08 } // weighted net-post bases (pushed outward)
const NET = { top: 1.55, h: 0.76 }
const CANOPY = { x0: H.door.x - 2.5, x1: H.door.x + 2.5, z1: H.z1 + 1.5, y: 3.45 }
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
// Interior skins: this far in front of the walls' inner faces
const SKIN_OFF = 0.012
const IN = { x0: H.x0 + T + SKIN_OFF, x1: H.x1 - T - SKIN_OFF, z0: H.z0 + T + SKIN_OFF, z1: H.z1 - T - SKIN_OFF }
// Periwinkle double door on the long north wall, near the east corner (like the photo)
const INNER_DOOR = { x: H.x1 - T - 2.6, w: 2.0, h: 2.5 }
// Interior windows: the long walls' windows, seen from inside
const INNER_WINDOWS = [
  ...[35, 38.2, 41.5, 44.8, 48].map((x) => ({ x, z: IN.z0 + 0.004, ry: 0 })),
  ...[33.7, 42.4, 45.2, 48.0].map((x) => ({ x, z: IN.z1 - 0.004, ry: Math.PI })),
]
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

// Apron + mat + court lines on one canvas (one plane on the floor: nothing to z-fight)
function courtTexture() {
  const PX = 90
  const c = document.createElement('canvas')
  c.width = Math.round(APRON.l * PX)
  c.height = Math.round(APRON.w * PX)
  const ctx = c.getContext('2d')
  const m = (v) => v * PX
  ctx.fillStyle = P.matBorder
  ctx.fillRect(0, 0, c.width, c.height)
  const mx = (APRON.l - MAT.l) / 2
  const my = (APRON.w - MAT.w) / 2
  ctx.fillStyle = P.courtMat
  ctx.fillRect(m(mx), m(my), m(MAT.l), m(MAT.w))
  // faint matte PVC grain
  for (let i = 0; i < 16000; i++) {
    ctx.fillStyle = Math.random() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(10,25,20,0.05)'
    ctx.fillRect(Math.random() * c.width, Math.random() * c.height, 2, 2)
  }
  const ox = (APRON.l - COURT.l) / 2
  const oy = (APRON.w - COURT.w) / 2
  ctx.strokeStyle = P.courtLines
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

function gableGeometry() {
  const shape = new THREE.Shape([new THREE.Vector2(H.z0, H.wallH), new THREE.Vector2(H.z1, H.wallH), new THREE.Vector2(CZ, H.ridgeH)])
  const g = new THREE.ExtrudeGeometry(shape, { depth: T, bevelEnabled: false })
  g.rotateY(-Math.PI / 2) // shape x → world z, extrusion → world -x
  return g
}

// Inner face of an end wall's gable, from the top of the wall up under the roof (a pentagon, so
// it meets the wall skin below). facing +1 = looks +x (west wall), -1 = looks -x (east wall).
function gableSkinGeometry(facing) {
  const z0 = H.z0 + T
  const z1 = H.z1 - T
  const yEave = H.wallH + T * Math.tan(SLOPE) // the roof slope above the wall's inner face
  const pts = [
    [z0, H.wallH],
    [z1, H.wallH],
    [z1, yEave],
    [CZ, H.ridgeH],
    [z0, yEave],
  ]
  const shape = new THREE.Shape(pts.map(([z, y]) => new THREE.Vector2(facing > 0 ? -z : z, y)))
  const g = new THREE.ShapeGeometry(shape)
  g.rotateY(facing > 0 ? Math.PI / 2 : -Math.PI / 2) // shape x → world z, face → ±x
  return g
}

// Damp a set of materials' opacity toward `target` (depthWrite only when ~opaque)
function fadeMaterials(ref, materials, target, dt) {
  const o = THREE.MathUtils.damp(ref.current, target, FADE.rate, dt)
  const next = Math.abs(o - target) < 0.002 ? target : o
  if (next === ref.current) return
  ref.current = next
  for (const m of Object.values(materials)) {
    m.opacity = next
    m.depthWrite = next > 0.98
  }
}

function Box({ b: [x0, x1, y0, y1, z0, z1], material }) {
  return (
    <mesh position={[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]} material={material}>
      <boxGeometry args={[x1 - x0, y1 - y0, z1 - z0]} />
    </mesh>
  )
}

export default function BadmintonHall() {
  const tex = useMemo(() => ({ court: courtTexture(), net: netTexture() }), [])
  // Shell (fades): always transparent
  const shell = useMemo(() => {
    const m = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, transparent: true, ...extra })
    return {
      wall: m(P.exteriorPlaster),
      roof: m(P.exteriorRoof, { roughness: 0.75, metalness: 0.1 }),
      ridge: m(P.exteriorAccent, { roughness: 0.7 }),
      frame: m(P.windowFrame),
      glass: m(P.windowGlass, { roughness: 0.35, metalness: 0.2 }),
      canopy: m(P.exteriorAccent, { roughness: 0.7 }),
    }
  }, [])
  // Interior skins (fade with the shell, but stay solid while the cart is inside): always transparent.
  // Unlit, like an evenly floodlit hall (the campus sun left the walls facing away from it nearly
  // black-green); a slight per-wall shade keeps the corners readable.
  const skin = useMemo(() => {
    const m = (color, shade = 1) =>
      new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(shade), transparent: true })
    return {
      whiteN: m(P.longWallWhite),
      whiteS: m(P.longWallWhite, 0.93),
      greenW: m(P.shortWallGreen),
      greenE: m(P.shortWallGreen, 0.9),
      door: m(P.interiorDoor),
      frame: m(P.windowFrame),
      glass: m(P.windowGlass),
    }
  }, [])
  const mats = useMemo(() => {
    const std = (props) => new THREE.MeshStandardMaterial({ roughness: 0.85, ...props })
    return {
      floor: std({ color: P.outerWalkway, roughness: 0.9 }),
      court: std({ map: tex.court, roughness: 0.8 }),
      net: new THREE.MeshStandardMaterial({ map: tex.net, transparent: true, side: THREE.DoubleSide, depthWrite: false }),
      tape: std({ color: P.courtLines }),
      post: std({ color: P.postBase, roughness: 0.6 }),
    }
  }, [tex])
  const geo = useMemo(
    () => ({ gable: gableGeometry(), gableSkinW: gableSkinGeometry(1), gableSkinE: gableSkinGeometry(-1) }),
    []
  )
  useEffect(
    () => () => {
      Object.values(tex).forEach((t) => t.dispose())
      Object.values(shell).forEach((m) => m.dispose())
      Object.values(skin).forEach((m) => m.dispose())
      Object.values(mats).forEach((m) => m.dispose())
      Object.values(geo).forEach((g) => g.dispose())
    },
    [tex, shell, skin, mats, geo]
  )

  const opacity = useRef(1)
  const skinOpacity = useRef(1)
  const hall = useRef()
  const shaded = useRef(true)
  useFrame((state, dt) => {
    const outside = useWorldStore.getState().worldMode !== 'IN_ROOM'
    cartPoint.copy(cartTelemetry.position).y += FADE.lift
    const target = outside && blocksView(state.camera.position, cartPoint) ? FADE.opacity : 1
    fadeMaterials(opacity, shell, target, dt)
    const p = cartTelemetry.position
    const cartInside = outside && p.x > H.x0 && p.x < H.x1 && p.z > H.z0 && p.z < H.z1
    fadeMaterials(skinOpacity, skin, cartInside ? 1 : target, dt)
    // With the cart inside, the see-through shell lets the sun in too (or the court lies in the dark)
    if (shaded.current === cartInside) {
      shaded.current = !cartInside
      const mats = Object.values(shell)
      hall.current.traverse((o) => {
        if (o.isMesh && mats.includes(o.material)) o.castShadow = !cartInside
      })
    }
  })

  const slopeW = (HALF_D + OVER.eave) / Math.cos(SLOPE)
  const roofL = H.x1 - H.x0 + 2 * OVER.gable
  const run = HALF_D + OVER.eave
  return (
    <group ref={hall} name="badmintonHall">
      {/* ---- Inside: concrete-grey floor, periwinkle apron + mint mat + court (one plane), net ---- */}
      <mesh material={mats.floor} rotation={[-Math.PI / 2, 0, 0]} position={[CX, Y.paving, CZ]}>
        <planeGeometry args={[H.x1 - H.x0 - 2 * T, H.z1 - H.z0 - 2 * T]} />
      </mesh>
      <mesh material={mats.court} rotation={[-Math.PI / 2, 0, 0]} position={[CX, Y.road, CZ]}>
        <planeGeometry args={[APRON.l, APRON.w]} />
      </mesh>
      {[-1, 1].map((s) => (
        <group key={s}>
          <mesh position={[CX, NET.top / 2, CZ + s * (COURT.w / 2 + 0.05)]} material={mats.post}>
            <cylinderGeometry args={[0.035, 0.04, NET.top, 10]} />
          </mesh>
          <mesh position={[CX, BASE.y / 2, CZ + s * (COURT.w / 2 + 0.05 + BASE.out)]} material={mats.post}>
            <boxGeometry args={[BASE.x, BASE.y, BASE.z]} />
          </mesh>
        </group>
      ))}
      <mesh position={[CX, NET.top - NET.h / 2, CZ]} rotation={[0, Math.PI / 2, 0]} material={mats.net}>
        <planeGeometry args={[COURT.w, NET.h]} />
      </mesh>
      <Box b={[CX - 0.015, CX + 0.015, NET.top - 0.04, NET.top, CZ - COURT.w / 2, CZ + COURT.w / 2]} material={mats.tape} />

      {/* ---- Interior skins: off-white long walls (N + S) with windows + a double door, pastel
          green end walls (W + E) up into the gables. Each faces into the hall. ---- */}
      <mesh position={[CX, H.wallH / 2, IN.z0]} material={skin.whiteN}>
        <planeGeometry args={[H.x1 - H.x0 - 2 * T, H.wallH]} />
      </mesh>
      {[
        [H.x0 + T, DOOR.x0, 0, H.wallH],
        [DOOR.x1, H.x1 - T, 0, H.wallH],
        [DOOR.x0, DOOR.x1, DOOR.h, H.wallH],
      ].map(([x0, x1, y0, y1], i) => (
        <mesh key={i} position={[(x0 + x1) / 2, (y0 + y1) / 2, IN.z1]} rotation={[0, Math.PI, 0]} material={skin.whiteS}>
          <planeGeometry args={[x1 - x0, y1 - y0]} />
        </mesh>
      ))}
      <mesh position={[IN.x0, H.wallH / 2, CZ]} rotation={[0, Math.PI / 2, 0]} material={skin.greenW}>
        <planeGeometry args={[H.z1 - H.z0 - 2 * T, H.wallH]} />
      </mesh>
      <mesh position={[IN.x1, H.wallH / 2, CZ]} rotation={[0, -Math.PI / 2, 0]} material={skin.greenE}>
        <planeGeometry args={[H.z1 - H.z0 - 2 * T, H.wallH]} />
      </mesh>
      <mesh geometry={geo.gableSkinW} position={[IN.x0, 0, 0]} material={skin.greenW} />
      <mesh geometry={geo.gableSkinE} position={[IN.x1, 0, 0]} material={skin.greenE} />
      {INNER_WINDOWS.map(({ x, z, ry }, i) => (
        <group key={i} position={[x, WIN.y, z]} rotation={[0, ry, 0]}>
          <mesh material={skin.frame}>
            <planeGeometry args={[WIN.w + 0.16, WIN.h + 0.16]} />
          </mesh>
          <mesh position={[0, 0, 0.004]} material={skin.glass}>
            <planeGeometry args={[WIN.w, WIN.h]} />
          </mesh>
        </group>
      ))}
      <group position={[INNER_DOOR.x, 0, IN.z0 + 0.004]}>
        <mesh position={[0, (INNER_DOOR.h + 0.1) / 2, 0]} material={skin.frame}>
          <planeGeometry args={[INNER_DOOR.w + 0.2, INNER_DOOR.h + 0.1]} />
        </mesh>
        {[-1, 1].map((s) => (
          <group key={s}>
            <mesh position={[(s * INNER_DOOR.w) / 4, INNER_DOOR.h / 2, 0.004]} material={skin.door}>
              <planeGeometry args={[INNER_DOOR.w / 2 - 0.03, INNER_DOOR.h]} />
            </mesh>
            <mesh position={[s * 0.09, 1.05, 0.008]} material={skin.glass}>
              <planeGeometry args={[0.03, 0.28]} />
            </mesh>
          </group>
        ))}
      </group>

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
          <Text font={FONT} fontSize={0.46} letterSpacing={0.12} color={P.courtLines} anchorX="center" anchorY="middle" position={[0, 0, 0.05]}>
            BADMINTON HALL
          </Text>
        </Suspense>
      </group>


      {/* ---- Fixed colliders: walls, canopy posts, net, net-post bases ---- */}
      <RigidBody type="fixed" colliders={false}>
        {WALLS.map(([x0, x1, y0, y1, z0, z1], i) => (
          <CuboidCollider key={i} args={[(x1 - x0) / 2, (y1 - y0) / 2, (z1 - z0) / 2]} position={[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]} />
        ))}
        {[CANOPY.x0 + 0.2, CANOPY.x1 - 0.2].map((x) => (
          <CuboidCollider key={`p${x}`} args={[0.1, CANOPY.y / 2, 0.1]} position={[x, CANOPY.y / 2, CANOPY.z1 - 0.2]} />
        ))}
        <CuboidCollider args={[0.06, NET.top / 2, COURT.w / 2 + 0.08]} position={[CX, NET.top / 2, CZ]} />
        {[-1, 1].map((s) => (
          <CuboidCollider
            key={`b${s}`}
            args={[BASE.x / 2, BASE.y / 2, BASE.z / 2]}
            position={[CX, BASE.y / 2, CZ + s * (COURT.w / 2 + 0.05 + BASE.out)]}
          />
        ))}
      </RigidBody>
    </group>
  )
}
