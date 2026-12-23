import { Suspense, useMemo } from 'react'
import * as THREE from 'three'
import { useTexture } from '@react-three/drei'

/* Vibhu's real sticky note from his pinboard: "STUDY WHEN YOU DON'T WANNA".
   The ink is his own handwriting, lifted out of a photo (straightened, paper removed) into
   /sticky-note-ink.png; the muted-yellow paper is painted on a canvas underneath.
   Built facing local +Z (texture right = local +X); the parent turns it onto the board. */

const NOTE_W = 0.105 // a bit bigger than the real ~3" note so it reads from the default view
const NOTE_H = 0.108
const TEX = 1024
const PAPER = '#d3c95c' // a little less bright than the real lime-yellow
// Where the ink crop sat on the straightened 1024 px note (his original layout), scaled up a touch
const INK_SCALE = 1.1
const INK_BOX = { x: 66 / 1024, y: 34 / 1024, w: (334 / 1024) * INK_SCALE, h: (840 / 1024) * INK_SCALE }
const INK_COLOR = '#0d0d0d' // black
const INK_BOLD_PX = 3 // stroke thickening (px on the texture)
const PIN_SCALE = 0.6
// White plastic pushpin, upper right like the real one (note-local metres from the centre)
const PIN = [0.016, NOTE_H / 2 - 0.014]

function Note() {
  const inkTex = useTexture('/sticky-note-ink.png')

  const map = useMemo(() => {
    const c = document.createElement('canvas')
    c.width = c.height = TEX
    const ctx = c.getContext('2d')
    ctx.fillStyle = PAPER
    ctx.fillRect(0, 0, TEX, TEX)
    // Adhesive strip along the top is a touch darker, the free bottom a touch lighter
    const grad = ctx.createLinearGradient(0, 0, 0, TEX)
    grad.addColorStop(0, 'rgba(120,100,20,0.10)')
    grad.addColorStop(0.16, 'rgba(120,100,20,0)')
    grad.addColorStop(1, 'rgba(255,250,210,0.06)')
    ctx.fillStyle = grad
    ctx.fillRect(0, 0, TEX, TEX)
    // Paper grain (seeded, so it's the same every load)
    const hash = (n) => {
      const s = Math.sin(n * 12.9898) * 43758.5453
      return s - Math.floor(s)
    }
    for (let i = 0; i < 10400; i++) {
      ctx.fillStyle = hash(i * 3) < 0.5 ? 'rgba(90,75,10,0.05)' : 'rgba(255,250,200,0.05)'
      ctx.fillRect(hash(i * 3 + 1) * TEX, hash(i * 3 + 2) * TEX, 3, 3)
    }
    // Soft darker rim
    const rim = ctx.createRadialGradient(TEX / 2, TEX / 2, TEX * 0.42, TEX / 2, TEX / 2, TEX * 0.75)
    rim.addColorStop(0, 'rgba(80,65,10,0)')
    rim.addColorStop(1, 'rgba(80,65,10,0.14)')
    ctx.fillStyle = rim
    ctx.fillRect(0, 0, TEX, TEX)
    // His handwriting: thickened (stamped in a small ring) and recoloured black
    const iw = Math.round(INK_BOX.w * TEX) + INK_BOLD_PX * 2
    const ih = Math.round(INK_BOX.h * TEX) + INK_BOLD_PX * 2
    const ink = document.createElement('canvas')
    ink.width = iw
    ink.height = ih
    const ictx = ink.getContext('2d')
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2
      for (const r of [INK_BOLD_PX, INK_BOLD_PX / 2]) {
        ictx.drawImage(inkTex.image, INK_BOLD_PX + Math.cos(a) * r, INK_BOLD_PX + Math.sin(a) * r, iw - INK_BOLD_PX * 2, ih - INK_BOLD_PX * 2)
      }
    }
    ictx.globalCompositeOperation = 'source-in'
    ictx.fillStyle = INK_COLOR
    ictx.fillRect(0, 0, iw, ih)
    ctx.drawImage(ink, INK_BOX.x * TEX - INK_BOLD_PX, INK_BOX.y * TEX - INK_BOLD_PX)
    const t = new THREE.CanvasTexture(c)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    return t
  }, [inkTex])

  // Pinned near the top, so the free bottom edge lifts off the board a little
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(NOTE_W, NOTE_H, 10, 10)
    const p = g.attributes.position
    for (let i = 0; i < p.count; i++) {
      const v = 0.5 - p.getY(i) / NOTE_H // 0 top → 1 bottom
      const u = p.getX(i) / NOTE_W + 0.5 // 0 left → 1 right
      const lift = Math.max(0, v - 0.55) / 0.45
      p.setZ(i, 0.0045 * lift * lift * (0.75 + 0.25 * u))
    }
    g.computeVertexNormals()
    return g
  }, [])

  return (
    <group rotation={[0, 0, 0.05]}>
      {/* Faint contact shadow on the board */}
      <mesh position={[0.0015, -0.002, -0.0004]}>
        <planeGeometry args={[NOTE_W * 1.02, NOTE_H * 1.02]} />
        <meshBasicMaterial color="#000000" transparent opacity={0.22} depthWrite={false} />
      </mesh>
      <mesh geometry={geo}>
        <meshStandardMaterial map={map} roughness={0.85} side={THREE.DoubleSide} />
      </mesh>
      {/* Pushpin: flange, neck, ridged head (axis along +Z, out of the board) */}
      <group position={[PIN[0], PIN[1], 0]} scale={PIN_SCALE}>
        <mesh position={[0, 0, 0.0008]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0062, 0.0062, 0.0016, 20]} />
          <meshStandardMaterial color="#ebe5d6" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0, 0.004]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0032, 0.0042, 0.005, 16]} />
          <meshStandardMaterial color="#e6e0d0" roughness={0.45} />
        </mesh>
        <mesh position={[0, 0, 0.0085]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.0058, 0.0058, 0.004, 20]} />
          <meshStandardMaterial color="#f1ece0" roughness={0.4} />
        </mesh>
      </group>
    </group>
  )
}

export default function StickyNote(props) {
  return (
    <group {...props}>
      <Suspense fallback={null}>
        <Note />
      </Suspense>
    </group>
  )
}
