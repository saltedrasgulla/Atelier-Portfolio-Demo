import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useElectricalStore } from '../store/useElectricalStore'
import { HOVER_HINTS } from '../data/dialogues'

/* ------------------------------------------------------------------
   Closed A5 black hardcover notebook lying flat on the desk (Vibhu's reference, 2026-12-27;
   was a brown distressed-leather diary): matte black grained cover with rounded fore-edge
   corners, cream pages, black elastic band near the fore-edge, dark grey ribbon.
   Local frame: lies in XZ, thickness up +Y from y = 0 (desk surface).
     X: spine (-W/2) → fore-edge (+W/2)
     Z: top of the diary (-L/2) → bottom (+L/2, where the ribbon hangs out)
   The parent rotates it so the spine faces the viewer's left.
   ------------------------------------------------------------------ */

const W = 0.15
const L = 0.21
const T = 0.02
const BOARD = 0.0025
const OVERHANG = 0.003
const SPINE_R = T / 2
const SPINE_X = -W / 2 + SPINE_R // spine arc centre; boards run from here to the fore-edge
const BOARD_LEN = W / 2 - SPINE_X
const CORNER_R = 0.008 // rounded fore-edge corners

const PAGE_X0 = SPINE_X
const PAGE_X1 = W / 2 - OVERHANG
const PAGE_L = L - OVERHANG * 2
const PAGE_T = T - BOARD * 2 - 0.0006

const RIBBON_W = 0.006
const RIBBON_OUT = 0.025 // peeks out of the bottom

const HOVER_LIFT = 0.006

const BAND_W = 0.007 // elastic closure band
const BAND_T = 0.0008
const BAND_X = W / 2 - 0.02 // runs top → bottom this far in from the fore-edge

const LEATHER = '#1d1d1f'
const LEATHER_DARK = '#141416'
const GLOW = '#3a3a40' // hover highlight (emissive)
const PAPER = '#ece2cc'
const RIBBON = '#4a4446'
const BAND = '#0e0e10'

// "2026" printed on the front cover in Khand (the font of the VIBHU GUPTA heading on the
// portfolio's Home page), off-white, centred between the spine and the elastic band
const YEAR = '2026'
const YEAR_FONT = "'Khand', sans-serif"
const YEAR_INK = '#cdcbc9'
const YEAR_H = 0.042 // m, font size on the cover (1.4× the first 0.03; 1.5× was too big)
const YEAR_V = 0.24 // centre, fraction of the cover length from the top

/* ---------------------------- textures ---------------------------- */

// Matte black leatherette: faint mottling, fine grain, soft creases. Returns colour + grain canvases.
function makeLeatherCanvases(rand) {
  const size = 1024
  const color = document.createElement('canvas')
  color.width = color.height = size
  const c = color.getContext('2d')
  const bump = document.createElement('canvas')
  bump.width = bump.height = size
  const b = bump.getContext('2d')

  c.fillStyle = LEATHER
  c.fillRect(0, 0, size, size)
  b.fillStyle = '#808080'
  b.fillRect(0, 0, size, size)

  // Organic mottling: soft dark and worn-light blotches
  for (let i = 0; i < 220; i++) {
    const x = rand() * size
    const y = rand() * size
    const r = 20 + rand() * 90
    const dark = rand() < 0.62
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, dark ? 'rgba(0,0,0,0.25)' : 'rgba(255,255,255,0.035)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }

  // Fine pebbled grain (colour + bump)
  const img = c.getImageData(0, 0, size, size)
  const bimg = b.getImageData(0, 0, size, size)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() - 0.5) * 9
    img.data[i] += n
    img.data[i + 1] += n
    img.data[i + 2] += n
    const v = 128 + (rand() - 0.5) * 70
    bimg.data[i] = bimg.data[i + 1] = bimg.data[i + 2] = v
  }
  c.putImageData(img, 0, 0)
  b.putImageData(bimg, 0, 0)

  // Worn scuffs / creases
  for (let i = 0; i < 70; i++) {
    const x = rand() * size
    const y = rand() * size
    const len = 15 + rand() * 60
    const a = rand() * Math.PI
    c.strokeStyle = rand() < 0.5 ? 'rgba(255,255,255,0.03)' : 'rgba(0,0,0,0.2)'
    c.lineWidth = 1 + rand() * 2
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (rand() - 0.5) * 10, y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len)
    c.stroke()
  }

  // Slightly darker, worn edges
  const edge = c.createRadialGradient(size / 2, size / 2, size * 0.35, size / 2, size / 2, size * 0.75)
  edge.addColorStop(0, 'rgba(0,0,0,0)')
  edge.addColorStop(1, 'rgba(0,0,0,0.2)')
  c.fillStyle = edge
  c.fillRect(0, 0, size, size)

  return { color, bump }
}

// Stacked page lines for the exposed paper edges
function makePageEdgeTexture(rand, alongU) {
  const lines = 256
  const canvas = document.createElement('canvas')
  canvas.width = alongU ? lines : 4
  canvas.height = alongU ? 4 : lines
  const ctx = canvas.getContext('2d')
  const light = new THREE.Color(PAPER)
  const dark = new THREE.Color('#c9b890')
  const col = new THREE.Color()
  for (let i = 0; i < lines; i++) {
    col.copy(light).lerp(dark, rand() * 0.55)
    ctx.fillStyle = `#${col.getHexString()}`
    if (alongU) ctx.fillRect(i, 0, 1, canvas.height)
    else ctx.fillRect(0, i, canvas.width, 1)
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

// Deterministic randomness (also keeps Math.random out of render for the purity lint)
function seeded(seed) {
  let s = seed >>> 0
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0
    return s / 4294967296
  }
}

// Half-annulus spine (bulging toward -X), extruded along Z over the diary's length
function spineGeometry() {
  const shape = new THREE.Shape()
  shape.absarc(0, 0, SPINE_R, Math.PI / 2, (Math.PI * 3) / 2, false)
  shape.lineTo(0, -(SPINE_R - BOARD))
  shape.absarc(0, 0, SPINE_R - BOARD, (Math.PI * 3) / 2, Math.PI / 2, true)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: L, bevelEnabled: false, curveSegments: 20 })
  geo.translate(SPINE_X, SPINE_R, -L / 2)
  return geo
}

// Cover board: BOARD_LEN × BOARD × L, rounded at the two fore-edge corners. Local x 0 → BOARD_LEN
// (spine → fore-edge), y 0 → BOARD (up), z -L/2 → L/2. Cap UVs remapped to 0..1 so the cover
// canvas fills the board. Groups: 0 caps, 1 sides.
function boardGeometry() {
  const r = CORNER_R
  const x1 = BOARD_LEN
  const y0 = -L / 2
  const y1 = L / 2
  const shape = new THREE.Shape()
  shape.moveTo(0, y0)
  shape.lineTo(x1 - r, y0)
  shape.quadraticCurveTo(x1, y0, x1, y0 + r)
  shape.lineTo(x1, y1 - r)
  shape.quadraticCurveTo(x1, y1, x1 - r, y1)
  shape.lineTo(0, y1)
  shape.closePath()
  const geo = new THREE.ExtrudeGeometry(shape, { depth: BOARD, bevelEnabled: false, curveSegments: 8 })
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / BOARD_LEN, (uv.getY(i) - y0) / L)
  geo.rotateX(-Math.PI / 2) // shape y → world -z, extrusion → world +y
  return geo
}

function buildDiary() {
  const rand = seeded(2024)
  const front = makeLeatherCanvases(rand)
  const back = makeLeatherCanvases(rand)

  const tex = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas)
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  const frontMap = tex(front.color, true)

  // Year on the front cover, drawn over a copy of the plain leather (redrawn once Khand loads)
  const frontBase = document.createElement('canvas')
  frontBase.width = front.color.width
  frontBase.height = front.color.height
  frontBase.getContext('2d').drawImage(front.color, 0, 0)
  const drawYear = () => {
    const c = front.color.getContext('2d')
    const size = front.color.width // square canvas stretched over BOARD_LEN × L
    c.drawImage(frontBase, 0, 0)
    const u = ((SPINE_X + BAND_X) / 2 - SPINE_X) / BOARD_LEN // centre between spine and band
    c.save()
    c.translate(u * size, YEAR_V * size)
    c.scale(L / BOARD_LEN, 1) // undo the horizontal squash of the stretched canvas
    c.fillStyle = YEAR_INK
    c.font = `400 ${Math.round((YEAR_H / L) * size)}px ${YEAR_FONT}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(YEAR, 0, 0)
    c.restore()
    frontMap.needsUpdate = true
  }
  drawYear()
  const frontBump = tex(front.bump, false)
  const backMap = tex(back.color, true)
  const backBump = tex(back.bump, false)
  // Spine/edges: leather grain repeated in meter-scale UVs
  const spineMap = tex(back.color, true)
  spineMap.wrapS = spineMap.wrapT = THREE.RepeatWrapping
  spineMap.repeat.set(5, 5)

  const leather = (map, bumpMap) =>
    new THREE.MeshStandardMaterial({
      color: '#ffffff', // the map already carries the black
      map,
      bumpMap,
      bumpScale: 0.35,
      roughnessMap: bumpMap,
      roughness: 0.7,
      metalness: 0.02,
      emissive: new THREE.Color(GLOW),
      emissiveIntensity: 0,
    })
  const edgeLeather = new THREE.MeshStandardMaterial({ color: LEATHER_DARK, roughness: 0.75, emissive: new THREE.Color(GLOW), emissiveIntensity: 0 })

  const mats = {
    front: leather(frontMap, frontBump),
    back: leather(backMap, backBump),
    spine: new THREE.MeshStandardMaterial({ color: '#ffffff', map: spineMap, roughness: 0.7, emissive: new THREE.Color(GLOW), emissiveIntensity: 0 }),
    edge: edgeLeather,
    paperTop: new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.9 }),
    paperSide: new THREE.MeshStandardMaterial({ map: makePageEdgeTexture(rand, false), roughness: 0.9 }),
    paperEnd: new THREE.MeshStandardMaterial({ map: makePageEdgeTexture(rand, false), roughness: 0.9 }),
    ribbon: new THREE.MeshStandardMaterial({ color: RIBBON, roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide }),
    band: new THREE.MeshStandardMaterial({ color: BAND, roughness: 0.6, emissive: new THREE.Color(GLOW), emissiveIntensity: 0 }),
  }
  // Cover-board groups: caps (grained cover), sides (edge)
  const frontFaces = [mats.front, mats.edge]
  const backFaces = [mats.back, mats.edge]
  // Page block faces: fore-edge (+x), spine side (-x, hidden), top, bottom, bottom end (+z), top end (-z)
  const paperFaces = [mats.paperSide, mats.paperSide, mats.paperTop, mats.paperTop, mats.paperEnd, mats.paperEnd]

  // Ribbon: from between the pages at the bottom end, draping down onto the desk
  const from = new THREE.Vector3(0.018, T / 2, PAGE_L / 2 - 0.004)
  const to = new THREE.Vector3(0.026, 0.0006, L / 2 + RIBBON_OUT - 0.003)
  const dir = to.clone().sub(from)
  const len = dir.length()
  const ribbonQuat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir.normalize())
  const ribbonPos = from.clone().add(to).multiplyScalar(0.5)

  // Angled tip: a thin triangle on the end of the ribbon
  const tip = new THREE.Shape()
  tip.moveTo(-RIBBON_W / 2, 0)
  tip.lineTo(RIBBON_W / 2, 0)
  tip.lineTo(RIBBON_W / 2, 0.006)
  tip.lineTo(-RIBBON_W / 2, 0.0025)
  tip.closePath()
  const tipGeo = new THREE.ShapeGeometry(tip)
  tipGeo.rotateX(Math.PI / 2) // lie flat, pointing +Z

  const geos = {
    board: boardGeometry(),
    bandTop: new THREE.BoxGeometry(BAND_W, BAND_T, L + BAND_T * 2),
    bandEnd: new THREE.BoxGeometry(BAND_W, T + BAND_T, BAND_T),
    spine: spineGeometry(),
    pages: new THREE.BoxGeometry(PAGE_X1 - PAGE_X0, PAGE_T, PAGE_L),
    ribbon: new THREE.BoxGeometry(RIBBON_W, 0.0005, len),
    tip: tipGeo,
  }

  const textures = [frontMap, frontBump, backMap, backBump, spineMap, mats.paperSide.map, mats.paperEnd.map]
  return { mats, geos, frontFaces, backFaces, paperFaces, ribbonQuat, ribbonPos, ribbonEnd: to, textures, drawYear }
}

/* ---------------------------- component --------------------------- */

export default function DeskDiary(props) {
  const openDiary = useElectricalStore((s) => s.openDiary)
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)
  const liftRef = useRef()
  const hovered = useRef(false)

  const d = useMemo(() => buildDiary(), [])

  useEffect(
    () => () => {
      Object.values(d.mats).forEach((m) => m.dispose())
      Object.values(d.geos).forEach((g) => g.dispose())
      d.textures.forEach((t) => t.dispose())
      if (hovered.current) document.body.style.cursor = 'auto'
    },
    [d]
  )

  // Khand comes from Google Fonts: redraw the year once it's loaded (a canvas won't wait for it)
  useEffect(() => {
    let cancelled = false
    document.fonts
      ?.load(`400 64px ${YEAR_FONT}`)
      .then(() => {
        if (!cancelled) d.drawYear()
      })
      .catch(() => {})
    return () => {
      cancelled = true
    }
  }, [d])

  // Subtle hover lift + warm highlight (mutated via the scene graph, not the memo)
  useFrame((_, delta) => {
    const g = liftRef.current
    if (!g) return
    const target = hovered.current ? 1 : 0
    const k = THREE.MathUtils.damp(g.userData.k ?? 0, target, 12, delta)
    g.userData.k = k
    g.position.y = HOVER_LIFT * k
    g.traverse((o) => {
      if (o.isMesh) {
        const ms = Array.isArray(o.material) ? o.material : [o.material]
        ms.forEach((m) => {
          if (m.emissiveIntensity !== undefined && m.emissive) m.emissiveIntensity = 0.35 * k
        })
      }
    })
  })

  const inRoom = () => useElectricalStore.getState().cameraMode === 'ROOM'

  const { mats: m, geos: geo } = d
  return (
    <group {...props}>
      <group
        ref={liftRef}
        onClick={(e) => {
          if (!inRoom()) return // let the click bubble: exits monitor focus
          e.stopPropagation()
          openDiary()
        }}
        onPointerOver={(e) => {
          if (!inRoom()) return
          e.stopPropagation()
          hovered.current = true
          document.body.style.cursor = 'pointer'
          setHoverHint(HOVER_HINTS.diary)
        }}
        onPointerOut={() => {
          if (!hovered.current) return
          hovered.current = false
          document.body.style.cursor = 'auto'
          clearHoverHint(HOVER_HINTS.diary)
        }}
      >
        {/* Back (bottom) cover board */}
        <mesh geometry={geo.board} material={d.backFaces} position={[SPINE_X, 0, 0]} castShadow receiveShadow />
        {/* Front (top) cover board */}
        <mesh geometry={geo.board} material={d.frontFaces} position={[SPINE_X, T - BOARD, 0]} castShadow receiveShadow />
        {/* Black elastic band: across the front cover top → bottom, wrapping over both ends */}
        <mesh geometry={geo.bandTop} material={m.band} position={[BAND_X, T + BAND_T / 2, 0]} castShadow />
        <mesh geometry={geo.bandEnd} material={m.band} position={[BAND_X, (T + BAND_T) / 2, -L / 2 - BAND_T / 2]} />
        <mesh geometry={geo.bandEnd} material={m.band} position={[BAND_X, (T + BAND_T) / 2, L / 2 + BAND_T / 2]} />
        {/* Rounded spine */}
        <mesh geometry={geo.spine} material={m.spine} castShadow receiveShadow />
        {/* Cream page block, recessed between the boards */}
        <mesh
          geometry={geo.pages}
          material={d.paperFaces}
          position={[(PAGE_X0 + PAGE_X1) / 2, T / 2, 0]}
          receiveShadow
        />
        {/* Satin ribbon bookmark */}
        <mesh geometry={geo.ribbon} material={m.ribbon} position={d.ribbonPos} quaternion={d.ribbonQuat} castShadow />
        <mesh geometry={geo.tip} material={m.ribbon} position={[d.ribbonEnd.x, 0.0004, d.ribbonEnd.z]} />
      </group>
    </group>
  )
}
