import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { BOOK_SPINES, makeSpineTexture, spineFontsReady } from './bookSpines'

/* ------------------------------------------------------------------
   Realistic upright hardcover, spine facing the room (+X).
   Local origin = centre of the book's footprint at shelf level (y = 0),
   so the parent just places it on the shelf surface.
   ------------------------------------------------------------------ */

// Overall size (meters) â€” same footprint as the old placeholder block
const BOOK_W = 0.16 // cover width, fore-edge â†’ spine (X)
const BOOK_H = 0.2 // height (Y)
const BOOK_T = 0.036 // thickness across the covers (Z)

const BOARD_T = 0.003 // cover board thickness
const OVERHANG = 0.0035 // covers overhang the page block

// Nearly flat spine: a shallow arc bulging only SPINE_BULGE past the cover edges
const SPINE_BULGE = 0.0025
const HALF_T = BOOK_T / 2
const SPINE_R = (HALF_T * HALF_T + SPINE_BULGE * SPINE_BULGE) / (2 * SPINE_BULGE)
const SPINE_ANGLE = Math.asin(HALF_T / SPINE_R) // half-angle of the arc
const SPINE_X = BOOK_W / 2 - SPINE_BULGE // where the covers meet the spine
const SPINE_CX = SPINE_X + SPINE_BULGE - SPINE_R // arc centre (well inside the book)
const FORE_X = -BOOK_W / 2 // fore-edge side of the covers
const COVER_LEN = SPINE_X - FORE_X

const PAGE_T = BOOK_T - BOARD_T * 2 - 0.0008 // small gap avoids z-fighting
const PAGE_H = BOOK_H - OVERHANG * 2
const PAGE_FORE_X = FORE_X + OVERHANG
const PAGE_BACK_X = SPINE_X - BOARD_T // square back, just behind the spine board
const PAGE_LEN = PAGE_BACK_X - PAGE_FORE_X

// Spine decoration layout (y measured from the bottom)
const RIB_H = 0.004
const RIB_YS = [0.014, 0.024, BOOK_H - 0.028, BOOK_H - 0.018]
const TITLE_Y0 = 0.05
const TITLE_H = 0.105
// Canvas y (0 = top of the title patch) of the book's mid-height: titles are centred on the spine
const TITLE_MID = (TITLE_Y0 + TITLE_H - BOOK_H / 2) / TITLE_H

const HOVER_PULL = 0.045 // hover slides the book this far out toward the room (was 0.015, too subtle)

// `lieFlat` books (books.js) lie on the back cover instead of standing: spine still to the room,
// top to the viewer's left, so the spine title reads left → right. The origin stays the centre of
// the footprint at shelf level (lifted half a book + a hair so the foil frame clears the shelf).
const FLAT_ROTATION = [Math.PI / 2, 0, 0]
const FLAT_OFFSET = [0, HALF_T + 0.0005, -BOOK_H / 2]
const UPRIGHT_ROTATION = [0, 0, 0]
const UPRIGHT_OFFSET = [0, 0, 0]

const GOLD = '#d8be85'
const DEFAULT_TITLE_COLOR = '#e8d8b0'
// Printed paperback spines (bookSpines.js, 2026-12-30) are off since 2026-12-31: Vibhu went back to
// the plain cloth books (bands + cloth title). Set true to bring the printed spine art back.
const PRINTED_SPINES = false
const TITLE_EM = 0.026 // font size on the spine, in meters
// Self-hosted Amatic SC Bold, registered under its own name so the canvas
// never silently falls back to Arial
const TITLE_FONT_FAMILY = 'ShelfBookAmaticSC'
const TITLE_FONT_URL = '/fonts/AmaticSC-Bold.ttf'
// Per-book spine title font (`titleFont` in books.js): web fonts from src/fonts.css, drawn once loaded.
// No titleFont = Amatic SC Bold above.
const WEB_TITLE_FONTS = {
  // Khand Bold: the font of the "2026" on the desk diary, bold (all three books since 2026-12-31)
  khand: { css: '"Khand", "Arial Narrow", sans-serif', weight: 700, load: '700 64px "Khand"' },
}

/* ---------------------------- geometry ---------------------------- */

// Shallow arc shell (spine board / bands) extruded upward, bulging toward +X.
function spineArcGeometry(outerR, innerR, height) {
  const a = SPINE_ANGLE
  const shape = new THREE.Shape()
  shape.moveTo(SPINE_CX + outerR * Math.cos(a), outerR * Math.sin(a))
  shape.absarc(SPINE_CX, 0, outerR, a, -a, true)
  shape.lineTo(SPINE_CX + innerR * Math.cos(a), -innerR * Math.sin(a))
  shape.absarc(SPINE_CX, 0, innerR, -a, a, false)
  shape.closePath()

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: height,
    bevelEnabled: false,
    curveSegments: 16,
  })
  geo.rotateX(-Math.PI / 2) // extrusion axis â†’ +Y
  return geo
}

/* ---------------------------- textures ---------------------------- */

// Woven bookcloth: grayscale weave used as colour multiplier, bump and roughness.
function makeClothCanvas() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const img = ctx.createImageData(size, size)

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const cellX = x >> 2
      const cellY = y >> 2
      const overWarp = (cellX + cellY) % 2 === 0
      // Each thread is brightest along its centre line
      const t = overWarp ? (y % 4) / 3 : (x % 4) / 3
      const thread = 1 - Math.abs(t - 0.5) * 0.9
      const noise = (Math.random() - 0.5) * 0.08
      const v = Math.max(0, Math.min(1, 0.8 + thread * 0.18 + noise))
      const i = (y * size + x) * 4
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v * 255
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas
}

function clothTexture(canvas, repeatX, repeatY) {
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(repeatX, repeatY)
  tex.anisotropy = 8
  return tex
}

// Stacked paper lines. `alongU` = lines vary across the texture's U axis.
function makePaperTexture(alongU) {
  const lines = 512
  const canvas = document.createElement('canvas')
  canvas.width = alongU ? lines : 4
  canvas.height = alongU ? 4 : lines
  const ctx = canvas.getContext('2d')

  const light = new THREE.Color('#f3e7ce')
  const aged = new THREE.Color('#d8c5a0')
  const shadow = new THREE.Color('#a8926c')
  const c = new THREE.Color()

  for (let i = 0; i < lines; i++) {
    c.copy(light).lerp(aged, Math.random() * 0.75)
    if (Math.random() < 0.06) c.lerp(shadow, 0.35 + Math.random() * 0.25) // occasional deep seam
    // Darken toward the covers (both ends of the stack)
    const d = Math.abs(i / (lines - 1) - 0.5) * 2
    const edge = THREE.MathUtils.smoothstep(d, 0.82, 1)
    c.lerp(shadow, edge * 0.55)
    ctx.fillStyle = `#${c.getHexString()}`
    if (alongU) ctx.fillRect(i, 0, 1, canvas.height)
    else ctx.fillRect(0, i, canvas.width, 1)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 8
  return tex
}

// Vertical spine title, drawn on a canvas that wraps the curved spine.
const TITLE_R = SPINE_R + 0.0003
const TITLE_ARC = TITLE_R * SPINE_ANGLE * 2

function makeTitleTexture(text, color, fontCss = `"${TITLE_FONT_FAMILY}", cursive`, weight = 700) {
  const canvas = document.createElement('canvas')
  canvas.height = 1024
  canvas.width = Math.round((canvas.height * TITLE_ARC) / TITLE_H) // keep true aspect

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8

  const draw = () => {
    const ctx = canvas.getContext('2d')
    const { width: w, height: h } = canvas
    ctx.clearRect(0, 0, w, h)

    const pxPerMeter = h / TITLE_H
    let size = Math.round(TITLE_EM * pxPerMeter)
    ctx.font = `${weight} ${size}px ${fontCss}`
    const maxLen = h * 0.92
    const measured = ctx.measureText(text).width
    if (measured > maxLen) {
      size = Math.floor((size * maxLen) / measured)
      ctx.font = `${weight} ${size}px ${fontCss}`
    }

    ctx.save()
    // Centred on the spine (2026-12-31; was a little above the middle); rotated so it reads top → bottom
    ctx.translate(w / 2, h * TITLE_MID)
    ctx.rotate(Math.PI / 2)
    ctx.textAlign = 'center'
    ctx.textBaseline = 'alphabetic'
    // Centre the letters' ink, not the font box (Khand's box sits off-centre)
    const m = ctx.measureText(text)
    const dx = (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2
    const dy = (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)'
    ctx.shadowBlur = 3
    ctx.shadowOffsetY = 2
    ctx.fillStyle = color
    ctx.fillText(text, dx, dy)
    ctx.restore()

    tex.needsUpdate = true
  }

  draw()
  return { tex, draw }
}

/* ---------------------------- component --------------------------- */

// `book` comes from src/data/books.js (cloth colours + spine title)
export default function ShelfBook({ book, onOpen, onHoverChange, ...props }) {
  const { cloth, clothDark, clothGlow, spineTitle } = book
  const bandColor = book.bandColor ?? null // null = bands in the cloth, like the spine
  const customTitle = Boolean(book.titleColor)
  const titleColor = book.titleColor ?? DEFAULT_TITLE_COLOR
  const flat = Boolean(book.lieFlat)
  const webFont = WEB_TITLE_FONTS[book.titleFont] ?? null
  // Printed full-height spine art (bookSpines.js) replaces the bands + cloth title when present
  const spineArt = PRINTED_SPINES ? (BOOK_SPINES[book.id] ?? null) : null
  const slideRef = useRef()
  const hovered = useRef(false)

  const assets = useMemo(() => {
    const clothCanvas = makeClothCanvas()
    // Box UVs are 0â€“1 per face; extruded UVs are in meters â€” repeat accordingly
    const coverCloth = clothTexture(clothCanvas, 4, 5)
    const spineCloth = clothTexture(clothCanvas, 26, 26)

    // Box UVs: top/bottom faces vary along V across the thickness,
    // fore-edge face varies along U across the thickness
    const paperCap = makePaperTexture(false)
    const paperEdge = makePaperTexture(true)

    const title = makeTitleTexture(spineTitle, titleColor, webFont?.css, webFont?.weight)
    const print = spineArt ? makeSpineTexture(spineArt, TITLE_ARC / BOOK_H) : null

    const clothProps = (tex) => ({
      color: cloth,
      map: tex,
      bumpMap: tex,
      bumpScale: 0.35,
      roughnessMap: tex,
      roughness: 0.72,
      metalness: 0.05,
      emissive: new THREE.Color(clothGlow),
    })

    const materials = {
      cover: new THREE.MeshStandardMaterial(clothProps(coverCloth)),
      spine: new THREE.MeshStandardMaterial(clothProps(spineCloth)),
      // Raised spine bands: the spine's own cloth, or a bandColor from books.js (none set since 2026-12-31)
      band: new THREE.MeshStandardMaterial(
        bandColor
          ? { ...clothProps(spineCloth), color: bandColor, emissive: new THREE.Color(bandColor).multiplyScalar(0.06) }
          : clothProps(spineCloth)
      ),
      groove: new THREE.MeshStandardMaterial({ color: clothDark, roughness: 0.85 }),
      gold: new THREE.MeshStandardMaterial({
        color: GOLD,
        metalness: 0.35,
        roughness: 0.4,
        emissive: new THREE.Color('#2e2410'),
      }),
      pageCap: new THREE.MeshStandardMaterial({ map: paperCap, roughness: 0.9 }),
      pageEdge: new THREE.MeshStandardMaterial({ map: paperEdge, roughness: 0.9 }),
      title: new THREE.MeshStandardMaterial({
        map: title.tex,
        transparent: true,
        depthWrite: false,
        roughness: 0.4,
        metalness: 0.25,
        // Cream title keeps its warm lift; custom colours glow toward their own colour (black = none)
        emissive: customTitle ? new THREE.Color(titleColor).multiplyScalar(0.5) : new THREE.Color('#3a3020'),
        emissiveMap: title.tex,
      }),
      // Matte printed paperback spine; a slight self-lift so it doesn't sink in the dark cupboard
      print: print
        ? new THREE.MeshStandardMaterial({
            map: print.tex,
            roughness: 0.88,
            metalness: 0,
            emissive: new THREE.Color(0.09, 0.09, 0.09),
            emissiveMap: print.tex,
          })
        : null,
    }

    const geometries = {
      spine: spineArcGeometry(SPINE_R, SPINE_R - BOARD_T, BOOK_H),
      rib: spineArcGeometry(SPINE_R + 0.0015, SPINE_R - BOARD_T, RIB_H),
      pages: new THREE.BoxGeometry(PAGE_LEN, PAGE_H, PAGE_T),
      // Arc patch hugging the spine; Î¸ = Ï€/2 faces +X
      title: new THREE.CylinderGeometry(
        TITLE_R,
        TITLE_R,
        TITLE_H,
        24,
        1,
        true,
        Math.PI / 2 - SPINE_ANGLE,
        SPINE_ANGLE * 2
      ),
      // Same arc as the title patch, full spine height
      print: new THREE.CylinderGeometry(
        TITLE_R,
        TITLE_R,
        BOOK_H,
        24,
        1,
        true,
        Math.PI / 2 - SPINE_ANGLE,
        SPINE_ANGLE * 2
      ),
    }

    const textures = [coverCloth, spineCloth, paperCap, paperEdge, title.tex]
    if (print) textures.push(print.tex)
    return { materials, geometries, textures, redrawTitle: title.draw, drawPrint: print?.draw }
  }, [cloth, clothDark, clothGlow, bandColor, spineTitle, titleColor, customTitle, spineArt, webFont])

  // Letter the printed spine once its web fonts have loaded (background only until then)
  useEffect(() => {
    if (!assets.drawPrint) return
    let cancelled = false
    spineFontsReady().then(() => {
      if (!cancelled) assets.drawPrint(true)
    })
    return () => {
      cancelled = true
    }
  }, [assets])

  // Redraw the title once its font has actually loaded (avoids Arial fallback)
  useEffect(() => {
    let cancelled = false
    if (spineArt) return
    if (webFont) {
      if (!document.fonts) return
      document.fonts
        .load(webFont.load)
        .then(() => {
          if (!cancelled) assets.redrawTitle()
        })
        .catch((err) => console.warn('ShelfBook: spine font failed to load', err))
    } else if (typeof FontFace !== 'undefined' && document.fonts) {
      const face = new FontFace(TITLE_FONT_FAMILY, `url(${TITLE_FONT_URL})`, { weight: '700' })
      face
        .load()
        .then((loaded) => {
          document.fonts.add(loaded)
          return document.fonts.ready
        })
        .then(() => {
          if (!cancelled) assets.redrawTitle()
        })
        .catch((err) => console.warn('ShelfBook: spine font failed to load', err))
    }
    return () => {
      cancelled = true
    }
  }, [assets, spineArt, webFont])

  // Dispose generated GPU resources on unmount
  useEffect(() => {
    return () => {
      Object.values(assets.materials).forEach((m) => m?.dispose())
      Object.values(assets.geometries).forEach((g) => g.dispose())
      assets.textures.forEach((t) => t.dispose())
      if (hovered.current) document.body.style.cursor = 'auto'
    }
  }, [assets])

  // Smoothly slide the book out toward the room while hovered
  useFrame((_, delta) => {
    const g = slideRef.current
    if (!g) return
    const target = hovered.current ? HOVER_PULL : 0
    g.position.x = THREE.MathUtils.damp(g.position.x, target, 12, delta)
  })

  const { materials: m, geometries: geo } = assets

  // Gold-foil border frame on each cover
  const frameInset = 0.008
  const frameX0 = FORE_X + frameInset
  const frameX1 = SPINE_X - 0.013
  const frameW = frameX1 - frameX0
  const frameH = BOOK_H - frameInset * 2
  const lineW = 0.0012
  const foilT = 0.0004
  const frameLines = [
    { pos: [frameX0 + frameW / 2, frameInset, 0], size: [frameW, lineW, foilT] },
    { pos: [frameX0 + frameW / 2, BOOK_H - frameInset, 0], size: [frameW, lineW, foilT] },
    { pos: [frameX0, BOOK_H / 2, 0], size: [lineW, frameH, foilT] },
    { pos: [frameX1, BOOK_H / 2, 0], size: [lineW, frameH, foilT] },
  ]

  return (
    <group {...props}>
      <group rotation={flat ? FLAT_ROTATION : UPRIGHT_ROTATION} position={flat ? FLAT_OFFSET : UPRIGHT_OFFSET}>
        <group
          ref={slideRef}
          onClick={(e) => {
            e.stopPropagation()
            onOpen?.()
          }}
          onPointerOver={(e) => {
            e.stopPropagation()
            hovered.current = true
            document.body.style.cursor = 'pointer'
            onHoverChange?.(true)
          }}
          onPointerOut={() => {
            hovered.current = false
            document.body.style.cursor = 'auto'
            onHoverChange?.(false)
          }}
        >
          {/* Front & back cover boards */}
          {[1, -1].map((side) => (
            <group key={side}>
              <mesh
                position={[FORE_X + COVER_LEN / 2, BOOK_H / 2, side * (HALF_T - BOARD_T / 2)]}
                material={m.cover}
                castShadow
                receiveShadow
              >
                <boxGeometry args={[COVER_LEN, BOOK_H, BOARD_T]} />
              </mesh>

              {/* Hinge groove where the board bends into the spine */}
              <mesh position={[SPINE_X - 0.006, BOOK_H / 2, side * HALF_T]} material={m.groove}>
                <cylinderGeometry args={[0.0009, 0.0009, BOOK_H - 0.001, 8]} />
              </mesh>

              {/* Gold foil frame */}
              <group position={[0, 0, side * (HALF_T + foilT / 2)]}>
                {frameLines.map((l, i) => (
                  <mesh key={i} position={l.pos} material={m.gold}>
                    <boxGeometry args={l.size} />
                  </mesh>
                ))}
              </group>
            </group>
          ))}

          {/* Spine board (very shallow arc) */}
          <mesh geometry={geo.spine} material={m.spine} castShadow receiveShadow />

          {/* Printed paperback spine (bookSpines.js) */}
          {m.print && <mesh geometry={geo.print} material={m.print} position={[SPINE_CX, BOOK_H / 2, 0]} />}

          {/* Raised spine bands (cloth books without printed spine art only) */}
          {!m.print &&
            RIB_YS.map((y) => (
              <mesh key={`rib-${y}`} geometry={geo.rib} material={m.band} position={[0, y, 0]} castShadow />
            ))}

          {/* Spine title (e.g. "CHILDHOOD"); blank books have none */}
          {!m.print && spineTitle && (
            <mesh
              geometry={geo.title}
              material={m.title}
              position={[SPINE_CX, TITLE_Y0 + TITLE_H / 2, 0]}
            />
          )}

          {/* Recessed page block â€” box faces: +x, -x (fore-edge), +y, -y, +z, -z */}
          <mesh
            geometry={geo.pages}
            position={[PAGE_FORE_X + PAGE_LEN / 2, OVERHANG + PAGE_H / 2, 0]}
            material={[m.pageEdge, m.pageEdge, m.pageCap, m.pageCap, m.pageCap, m.pageCap]}
            receiveShadow
          />
        </group>
      </group>
    </group>
  )
}
