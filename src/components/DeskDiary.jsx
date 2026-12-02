import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { useElectricalStore } from '../store/useElectricalStore'
import { HOVER_HINTS } from '../data/dialogues'

/* ------------------------------------------------------------------
   Closed A5 leather hardcover diary lying flat on the desk.
   Local frame: lies in XZ, thickness up +Y from y = 0 (desk surface).
     X: spine (-W/2) → fore-edge (+W/2)
     Z: top of the diary (-L/2) → bottom (+L/2, where the ribbon hangs out)
   The parent rotates it so the spine faces the viewer's left.
   ------------------------------------------------------------------ */

const W = 0.15
const L = 0.21
const T = 0.024
const BOARD = 0.0025
const OVERHANG = 0.003
const SPINE_R = T / 2
const SPINE_X = -W / 2 + SPINE_R // spine arc centre; boards run from here to the fore-edge
const BOARD_LEN = W / 2 - SPINE_X

const PAGE_X0 = SPINE_X
const PAGE_X1 = W / 2 - OVERHANG
const PAGE_L = L - OVERHANG * 2
const PAGE_T = T - BOARD * 2 - 0.0006

const RIBBON_W = 0.006
const RIBBON_OUT = 0.025 // peeks out of the bottom

const HOVER_LIFT = 0.006

const LEATHER = '#563822'
const LEATHER_DARK = '#3b2414'
const STITCH = '#2e1b0e'
const PAPER = '#efe4ce'
const RIBBON = '#382113'

/* ---------------------------- textures ---------------------------- */

// Distressed saddle-brown leather: mottling + fine grain + scuffs, stitched border and a
// blind-debossed monogram (bottom-right of the front cover). Returns colour + grain canvases.
function makeLeatherCanvases(rand, { stitch = true, monogram = true } = {}) {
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
    g.addColorStop(0, dark ? 'rgba(59,36,20,0.28)' : 'rgba(110,73,46,0.22)')
    g.addColorStop(1, 'rgba(0,0,0,0)')
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
  }

  // Fine pebbled grain (colour + bump)
  const img = c.getImageData(0, 0, size, size)
  const bimg = b.getImageData(0, 0, size, size)
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rand() - 0.5) * 22
    img.data[i] += n
    img.data[i + 1] += n * 0.8
    img.data[i + 2] += n * 0.6
    const v = 128 + (rand() - 0.5) * 90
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
    c.strokeStyle = rand() < 0.5 ? 'rgba(110,73,46,0.35)' : 'rgba(46,27,14,0.35)'
    c.lineWidth = 1 + rand() * 2
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x + Math.cos(a) * len * 0.5 + (rand() - 0.5) * 10, y + Math.sin(a) * len * 0.5, x + Math.cos(a) * len, y + Math.sin(a) * len)
    c.stroke()
  }

  // Slightly darker, worn edges
  const edge = c.createRadialGradient(size / 2, size / 2, size * 0.35, size / 2, size / 2, size * 0.75)
  edge.addColorStop(0, 'rgba(0,0,0,0)')
  edge.addColorStop(1, 'rgba(30,16,6,0.35)')
  c.fillStyle = edge
  c.fillRect(0, 0, size, size)

  if (stitch) {
    // Stitched perimeter seam, inset from the edge (dashes = stitches, holes pressed into bump)
    const inset = size * 0.045
    c.save()
    c.setLineDash([14, 9])
    c.lineCap = 'round'
    c.strokeStyle = 'rgba(0,0,0,0.35)' // groove shadow
    c.lineWidth = 6
    c.strokeRect(inset + 1, inset + 2, size - inset * 2, size - inset * 2)
    c.strokeStyle = STITCH
    c.lineWidth = 4
    c.strokeRect(inset, inset, size - inset * 2, size - inset * 2)
    c.restore()
    b.save()
    b.setLineDash([14, 9])
    b.strokeStyle = '#3a3a3a'
    b.lineWidth = 6
    b.strokeRect(inset, inset, size - inset * 2, size - inset * 2)
    b.restore()
  }

  if (monogram) {
    // Blind-debossed geometric monogram: nested diamonds + a bar, darker pressed imprint
    const cx = size * 0.8
    const cy = size * 0.84
    const s = size * 0.055
    const press = (ctx, colorStr, w) => {
      ctx.save()
      ctx.translate(cx, cy)
      ctx.strokeStyle = colorStr
      ctx.lineWidth = w
      for (const k of [1, 0.62]) {
        ctx.beginPath()
        ctx.moveTo(0, -s * k)
        ctx.lineTo(s * k, 0)
        ctx.lineTo(0, s * k)
        ctx.lineTo(-s * k, 0)
        ctx.closePath()
        ctx.stroke()
      }
      ctx.beginPath()
      ctx.moveTo(-s * 1.5, s * 1.45)
      ctx.lineTo(s * 1.5, s * 1.45)
      ctx.stroke()
      ctx.restore()
    }
    press(c, 'rgba(110,73,46,0.35)', 7) // worn rim highlight
    press(c, 'rgba(40,22,10,0.55)', 4)
    press(b, '#303030', 6)
  }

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

function buildDiary() {
  const rand = seeded(2024)
  const front = makeLeatherCanvases(rand)
  const back = makeLeatherCanvases(rand, { monogram: false })

  const tex = (canvas, srgb) => {
    const t = new THREE.CanvasTexture(canvas)
    if (srgb) t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }
  const frontMap = tex(front.color, true)
  const frontBump = tex(front.bump, false)
  const backMap = tex(back.color, true)
  const backBump = tex(back.bump, false)
  // Spine/edges: leather grain repeated in meter-scale UVs
  const spineMap = tex(back.color, true)
  spineMap.wrapS = spineMap.wrapT = THREE.RepeatWrapping
  spineMap.repeat.set(5, 5)

  const leather = (map, bumpMap) =>
    new THREE.MeshStandardMaterial({
      color: '#ffffff', // the map already carries the brown
      map,
      bumpMap,
      bumpScale: 0.6,
      roughnessMap: bumpMap,
      roughness: 0.78,
      metalness: 0.02,
      emissive: new THREE.Color(LEATHER_DARK),
      emissiveIntensity: 0,
    })
  const edgeLeather = new THREE.MeshStandardMaterial({ color: LEATHER_DARK, roughness: 0.8, emissive: new THREE.Color(LEATHER_DARK), emissiveIntensity: 0 })

  const mats = {
    front: leather(frontMap, frontBump),
    back: leather(backMap, backBump),
    spine: new THREE.MeshStandardMaterial({ color: '#ffffff', map: spineMap, roughness: 0.78, emissive: new THREE.Color(LEATHER_DARK), emissiveIntensity: 0 }),
    edge: edgeLeather,
    paperTop: new THREE.MeshStandardMaterial({ color: PAPER, roughness: 0.9 }),
    paperSide: new THREE.MeshStandardMaterial({ map: makePageEdgeTexture(rand, false), roughness: 0.9 }),
    paperEnd: new THREE.MeshStandardMaterial({ map: makePageEdgeTexture(rand, false), roughness: 0.9 }),
    ribbon: new THREE.MeshStandardMaterial({ color: RIBBON, roughness: 0.45, metalness: 0.1, side: THREE.DoubleSide }),
  }
  // Cover-board box faces: +x, -x, +y, -y, +z, -z
  const frontFaces = [mats.edge, mats.edge, mats.front, mats.edge, mats.edge, mats.edge]
  const backFaces = [mats.edge, mats.edge, mats.edge, mats.back, mats.edge, mats.edge]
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
    board: new THREE.BoxGeometry(BOARD_LEN, BOARD, L),
    spine: spineGeometry(),
    pages: new THREE.BoxGeometry(PAGE_X1 - PAGE_X0, PAGE_T, PAGE_L),
    ribbon: new THREE.BoxGeometry(RIBBON_W, 0.0005, len),
    tip: tipGeo,
  }

  const textures = [frontMap, frontBump, backMap, backBump, spineMap, mats.paperSide.map, mats.paperEnd.map]
  return { mats, geos, frontFaces, backFaces, paperFaces, ribbonQuat, ribbonPos, ribbonEnd: to, textures }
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
        <mesh geometry={geo.board} material={d.backFaces} position={[SPINE_X + BOARD_LEN / 2, BOARD / 2, 0]} castShadow receiveShadow />
        {/* Front (top) cover board — stitched border + debossed monogram */}
        <mesh geometry={geo.board} material={d.frontFaces} position={[SPINE_X + BOARD_LEN / 2, T - BOARD / 2, 0]} castShadow receiveShadow />
        {/* Rounded leather spine */}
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
