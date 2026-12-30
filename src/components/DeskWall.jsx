import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { RoundedBox } from '@react-three/drei'
import Switchboard from './Switchboard'
import { useElectricalStore } from '../store/useElectricalStore'
import Monitor from './Monitor'
import ShelfBook from './ShelfBook'
import FairyLights from './FairyLights'
import DeskDiary from './DeskDiary'
import WallPoster from './WallPoster'
import { BOOKS } from '../data/books'
import { HOVER_HINTS } from '../data/dialogues'

const THREE_DEG18 = (18 * Math.PI) / 180

// Micro-rounded edges (laminate edge-banding feel) on the desk and the task-light holder. Tweak here.
const DESK_BEVEL = {
  panelRadius: 0.0035, // 3.5 mm on side panels / footrest / modesty panel
  lightHolderRadius: 0.004, // 4 mm on the overhead light holder
  lightHolderTopRadius: 0, // top plank sharp: two rounded edges meeting at its front-top corner shimmered from afar
  smoothness: 4, // segments round each bevel
}

// Wood board with softly rounded edges; same outer size as the box it replaces, so faces stay put.
// radius 0 = a plain sharp box.
function WoodBox({ args, radius, color, roughness = 0.6, ...rest }) {
  if (!radius) {
    return (
      <mesh {...rest}>
        <boxGeometry args={args} />
        <meshStandardMaterial color={color} roughness={roughness} />
      </mesh>
    )
  }
  return (
    <RoundedBox args={args} radius={radius} smoothness={DESK_BEVEL.smoothness} {...rest}>
      <meshStandardMaterial color={color} roughness={roughness} />
    </RoundedBox>
  )
}

// Pinboard cloth (2026-12-30): fine, clean plain-weave linen. Tweak here.
const PINBOARD_FABRIC = {
  baseColor: '#67696c', // mean cloth colour: darker than the old grey #6e7075 so the board stands out (Vibhu's pick)
  tileDensity: 14, // texture tiles per metre (24 threads per tile ≈ 3 mm thread pitch)
  weaveContrast: 0.055, // thread-to-thread brightness variation (keep low)
  bumpStrength: 0.12, // three.js bumpScale (screen-space in r185: 0.0018 is invisible)
}

// Procedural plain weave: one seamless tile, colour map (base colour baked in, sRGB) + height map
function makePinboardFabric({ baseColor, weaveContrast }) {
  const SIZE = 384
  const THREADS = 24 // even, so the over/under checker wraps seamlessly
  const CELL = SIZE / THREADS
  const WIDTH = 0.84 // thread width as a share of the pitch; the rest is the gap between threads
  let seed = 7
  const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) * 2 - 1
  const warpVar = Array.from({ length: THREADS }, rand) // per-thread slub / dye variation
  const weftVar = Array.from({ length: THREADS }, rand)
  const srgb = new THREE.Color(baseColor).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace) // Color stores linear
  const rgb = [srgb.r, srgb.g, srgb.b].map((v) => v * 255)
  // fibre streaks: a fixed random offset per pixel row / column, so grain runs along each thread
  const streakX = Array.from({ length: SIZE }, rand)
  const streakY = Array.from({ length: SIZE }, rand)

  const color = document.createElement('canvas')
  const height = document.createElement('canvas')
  color.width = color.height = height.width = height.height = SIZE
  const cImg = color.getContext('2d').createImageData(SIZE, SIZE)
  const hImg = height.getContext('2d').createImageData(SIZE, SIZE)
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      const i = Math.floor(x / CELL)
      const j = Math.floor(y / CELL)
      const fx = (x % CELL + 0.5) / CELL
      const fy = (y % CELL + 0.5) / CELL
      const warpOver = (i + j) % 2 === 0 // warp runs vertically (column i), weft horizontally (row j)
      const across = warpOver ? fx : fy // position across the visible thread
      const along = warpOver ? fy : fx // position along it, between the two crossings
      const edge = (1 - WIDTH) / 2
      let h = 0
      let tone = -0.9 // gap between threads: slightly darker
      if (across > edge && across < 1 - edge) {
        const a = (across - edge) / WIDTH
        h = Math.sin(Math.PI * a) * (0.55 + 0.45 * Math.sin(Math.PI * along)) // round thread, rising over the crossing
        tone = (h - 0.5) * 1.1 + 0.3 * (warpOver ? warpVar[i] : weftVar[j])
      }
      tone += 0.35 * (warpOver ? streakX[x] : streakY[y]) + rand() * 0.15 // fibre grain along the thread
      const k = 1 + weaveContrast * tone
      const o = (y * SIZE + x) * 4
      for (let c = 0; c < 3; c++) cImg.data[o + c] = Math.max(0, Math.min(255, rgb[c] * k))
      cImg.data[o + 3] = 255
      const hv = Math.round(h * 255)
      hImg.data[o] = hImg.data[o + 1] = hImg.data[o + 2] = hv
      hImg.data[o + 3] = 255
    }
  }
  color.getContext('2d').putImageData(cImg, 0, 0)
  height.getContext('2d').putImageData(hImg, 0, 0)
  const map = new THREE.CanvasTexture(color)
  map.colorSpace = THREE.SRGBColorSpace
  const bump = new THREE.CanvasTexture(height)
  for (const t of [map, bump]) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping
    t.anisotropy = 8
  }
  return { map, bump }
}

export default function DeskWall() {
  const taskLightOn = useElectricalStore((s) => s.taskLightOn)
  const openBook = useElectricalStore((s) => s.openBook)
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)
  const triggerDialogue = useElectricalStore((s) => s.triggerDialogue)

  const deskWood = '#cbb89d'
  const tabletopSurface = '#beac93' // top face only, ~6.5 % darker: the task light washed it out against the rest of the desk
  //const darkWood = '#8c765c'

  // Dimensions based on your AutoCAD drawings
  const deskDepth = 0.60         // 600mm table depth
  const deskWidth = 0.90         // 900mm table width
  const deskHeight = 0.75        // 750mm floor to tabletop height
  const topThickness = 0.035     // 35mm tabletop thickness
  const legHeight = deskHeight - topThickness // 715mm leg height
  const legThickness = 0.025     // Side panel thickness
  const deskCenterZ = 1.16 + deskWidth / 2

  // Middle span dimensions (760mm total height above desk surface)
  const middleSpanH = 0.76       
  const switchBoxPanelH = 0.21   // 210mm switch box panel at the bottom
  const lightBoxH = 0.10         // 100mm cuboidal light box at the top
  const pinboardH = 0.45         // 450mm grey pinboard in between (760 - 210 - 100 = 450mm)
  const posterW = 0.244          // "SHARAM aati NAHi" wall poster width (after the side crop)
  const posterGap = 0.10         // gap between the desk unit's right edge and the poster
  const posterCrop = 0.14        // share of the image width trimmed off the pink sides
  const lightBoxDepth = 0.15     // 150mm light box depth in sideview
  const backPlyT = 0.015         // 15mm continuous backing ply

  // Overhead cupboard dimensions (300mm height x 300mm depth)
  const cupboardGap = 0.04       // 40mm gap between light box and cupboard
  const cupboardH = 0.30         // 300mm cupboard height
  const cupboardDepth = 0.30     // 300mm cupboard depth in sideview
  const cupboardPly = 0.02       // 20mm ply thickness
  const cupboardBottomY = deskHeight + middleSpanH + cupboardGap

  // Woven cloth on the pinboard face (box +x face: u along z, v along y)
  const fabric = useMemo(() => {
    const tex = makePinboardFabric(PINBOARD_FABRIC)
    for (const t of [tex.map, tex.bump]) t.repeat.set((deskWidth - 0.02) * PINBOARD_FABRIC.tileDensity, pinboardH * PINBOARD_FABRIC.tileDensity)
    return tex
  }, [])
  useEffect(
    () => () => {
      fabric.map.dispose()
      fabric.bump.dispose()
    },
    [fabric]
  )

  return (
    <group position={[0, 0, 0]}>
      {/* STUDY & STORAGE UNIT */}
      <group position={[deskDepth / 2, 0, deskCenterZ]}>
        
        {/* ========================================================
            1. LOWER DESK STRUCTURE (750mm total height)
            ======================================================== */}
        {/* Tabletop Surface (35mm thick) */}
        {/* Sharp box; box face order +x, -x, +y, -y, +z, -z → material-2 is the top surface */}
        <mesh position={[0, deskHeight - topThickness / 2, 0]} receiveShadow castShadow>
          <boxGeometry args={[deskDepth, topThickness, deskWidth]} />
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <meshStandardMaterial key={i} attach={`material-${i}`} color={i === 2 ? tabletopSurface : deskWood} roughness={0.6} />
          ))}
        </mesh>

        {/* Left Side Panel */}
        <WoodBox position={[0, legHeight / 2, deskWidth / 2 - legThickness / 2]} args={[deskDepth, legHeight, legThickness]} radius={DESK_BEVEL.panelRadius} color={deskWood} />

        {/* Right Side Panel */}
        <WoodBox position={[0, legHeight / 2, -(deskWidth / 2 - legThickness / 2)]} args={[deskDepth, legHeight, legThickness]} radius={DESK_BEVEL.panelRadius} color={deskWood} />

        {/* Lower Footrest Plank */}
        <WoodBox position={[0.08, 0.1, 0]} args={[0.42, 0.03, deskWidth - 0.07]} radius={DESK_BEVEL.panelRadius} color={deskWood} roughness={0.7} />

        {/* Modesty / Back Panel */}
        <WoodBox position={[-(deskDepth / 2 - 0.015), legHeight / 2, 0]} args={[backPlyT, legHeight, deskWidth - legThickness * 2]} radius={DESK_BEVEL.panelRadius} color={deskWood} roughness={0.7} />


        {/* ========================================================
            2. MIDDLE ELEVATION (760mm span above desk)
            ======================================================== */}
        {/* Continuous Backing Ply supporting switchbox and pinboard */}
        <mesh position={[-(deskDepth / 2 - backPlyT / 2), deskHeight + middleSpanH / 2, 0]} castShadow receiveShadow>
          <boxGeometry args={[backPlyT, middleSpanH, deskWidth]} />
          <meshStandardMaterial color={deskWood} roughness={0.6} />
        </mesh>

        {/* Functional Interactive Switchboard */}
        <Switchboard
          position={[-(deskDepth / 2 - backPlyT - 0.005), deskHeight + switchBoxPanelH / 2, 0]}
          rotation={[0, Math.PI / 2, 0]}
        />

        {/* Grey Pinboard (450mm tall, zero sticky notes): fine woven linen cloth */}
        <mesh position={[-(deskDepth / 2 - backPlyT - 0.006), deskHeight + switchBoxPanelH + pinboardH / 2, 0]}>
          <boxGeometry args={[0.012, pinboardH, deskWidth - 0.02]} />
          <meshStandardMaterial map={fabric.map} bumpMap={fabric.bump} bumpScale={PINBOARD_FABRIC.bumpStrength} roughness={0.9} />
        </mesh>

     {/* ========================================================
            2.5 HOLLOW CUBOIDAL LIGHT BOX (Impenetrable Top + Downward Cone)
            ======================================================== */}
        {/* Solid Top Plank (Flush with the top edge of the cuboidal holder) */}
        <WoodBox position={[-(deskDepth / 2 - lightBoxDepth / 2), deskHeight + middleSpanH - 0.015, 0]} args={[lightBoxDepth, 0.03, deskWidth]} radius={DESK_BEVEL.lightHolderTopRadius} color={deskWood} castShadow receiveShadow />

        {/* Internal Blackout Shield (Sits directly under the top plank) */}
        <mesh position={[-(deskDepth / 2 - lightBoxDepth / 2), deskHeight + middleSpanH - 0.032, 0]} castShadow>
          <boxGeometry args={[lightBoxDepth - 0.01, 0.004, deskWidth - 0.01]} />
          <meshBasicMaterial color="#000000" />
        </mesh>

        {/* Front Baffle/Panel */}
        <WoodBox position={[-(deskDepth / 2 - lightBoxDepth + 0.01), deskHeight + middleSpanH - lightBoxH / 2, 0]} args={[0.02, lightBoxH, deskWidth]} radius={DESK_BEVEL.lightHolderRadius} color={deskWood} castShadow receiveShadow />

        {/* Left Side Baffle */}
        <WoodBox position={[-(deskDepth / 2 - lightBoxDepth / 2), deskHeight + middleSpanH - lightBoxH / 2, deskWidth / 2 - 0.01]} args={[lightBoxDepth, lightBoxH, 0.02]} radius={DESK_BEVEL.lightHolderRadius} color={deskWood} castShadow receiveShadow />

        {/* Right Side Baffle */}
        <WoodBox position={[-(deskDepth / 2 - lightBoxDepth / 2), deskHeight + middleSpanH - lightBoxH / 2, -(deskWidth / 2 - 0.01)]} args={[lightBoxDepth, lightBoxH, 0.02]} radius={DESK_BEVEL.lightHolderRadius} color={deskWood} castShadow receiveShadow />

    {/* Wided Downward Cones spanning the full width of the fixture */}
        {taskLightOn && [-0.26, -0.14,0, 0.14, 0.26].map((zOffset, i) => (
          <spotLight
            key={i}
            position={[-(deskDepth / 2 - lightBoxDepth / 2), deskHeight + middleSpanH - 0.04, zOffset]}
            angle={1.5}
            penumbra={1}
            intensity={0.7}
            distance={2.5}
            decay={1.2}
            color="#ffd599"
            onUpdate={(self) => {
              self.target.position.set(0.22, deskHeight, deskCenterZ + zOffset)
              self.target.updateMatrixWorld()
            }}
          />
        ))}

        {/* The LED Tube */}
        <mesh position={[-(deskDepth / 2 - lightBoxDepth / 2), deskHeight + middleSpanH - 0.038, 0]}>
          <boxGeometry args={[0.025, 0.008, deskWidth * 0.7]} />
          <meshStandardMaterial
            color={taskLightOn ? '#fff1cc' : '#4a463f'}
            emissive={taskLightOn ? '#ffd599' : '#000000'}
            emissiveIntensity={taskLightOn ? 0.8 : 0}
          />
        </mesh>
        {/* ========================================================
            3. OVERHEAD HOLLOW BOOKSHELF (300mm high x 300mm deep)[cite: 16]
            Completely open front, split into two compartments[cite: 16, 18]
            ======================================================== */}
        {/* Back Panel */}
        <mesh position={[-(deskDepth / 2 - 0.008), cupboardBottomY + cupboardH / 2, 0]}>
          <boxGeometry args={[0.016, cupboardH, deskWidth]} />
          <meshStandardMaterial color={deskWood} roughness={0.6} />
        </mesh>

        {/* Top Plank (300mm deep) */}
        <mesh position={[-(deskDepth / 2 - cupboardDepth / 2), cupboardBottomY + cupboardH - cupboardPly / 2, 0]}>
          <boxGeometry args={[cupboardDepth, cupboardPly, deskWidth]} />
          <meshStandardMaterial color={deskWood} roughness={0.6} />
        </mesh>

        {/* Bottom Plank (300mm deep) */}
        <mesh position={[-(deskDepth / 2 - cupboardDepth / 2), cupboardBottomY + cupboardPly / 2, 0]}>
          <boxGeometry args={[cupboardDepth, cupboardPly, deskWidth]} />
          <meshStandardMaterial color={deskWood} roughness={0.6} />
        </mesh>

        {/* Left Side Plank */}
        <mesh position={[-(deskDepth / 2 - cupboardDepth / 2), cupboardBottomY + cupboardH / 2, deskWidth / 2 - cupboardPly / 2]}>
          <boxGeometry args={[cupboardDepth, cupboardH - cupboardPly * 2, cupboardPly]} />
          <meshStandardMaterial color={deskWood} roughness={0.6} />
        </mesh>

        {/* Right Side Plank */}
        <mesh position={[-(deskDepth / 2 - cupboardDepth / 2), cupboardBottomY + cupboardH / 2, -(deskWidth / 2 - cupboardPly / 2)]}>
          <boxGeometry args={[cupboardDepth, cupboardH - cupboardPly * 2, cupboardPly]} />
          <meshStandardMaterial color={deskWood} roughness={0.6} />
        </mesh>

        {/* Center Vertical Divider (Splits into 2 empty cubbies)[cite: 16, 18] */}
        <mesh position={[-(deskDepth / 2 - cupboardDepth / 2), cupboardBottomY + cupboardH / 2, 0]}>
          <boxGeometry args={[cupboardDepth - 0.005, cupboardH - cupboardPly * 2, cupboardPly]} />
          <meshStandardMaterial color={deskWood} roughness={0.6} />
        </mesh>


        {/* --- FAIRY STRING LIGHTS draped across the cupboard front (right switch) --- */}
        <FairyLights
          frontX={-(deskDepth / 2 - cupboardDepth / 2) + cupboardDepth / 2}
          bottomY={cupboardBottomY}
          height={cupboardH}
          halfWidth={deskWidth / 2}
          ply={cupboardPly}
        />

        {/* --- SHELF BOOKS (Right Shelf Partition), numbered — see src/data/books.js ---
            Left → right from the room: Book 3 (coral, lying flat), then standing Book 1 "CHILDHOOD" (mint, PIN), Book 2 (mustard) */}
        {Object.values(BOOKS).map((book) => (
          <ShelfBook
            key={book.id}
            book={book}
            position={[
              -(deskDepth / 2 - cupboardDepth / 2) + 0.02, // Slightly forward on the shelf
              cupboardBottomY + cupboardPly,               // Book origin is its base → flush on the shelf floor
              -0.32 + book.zOffset                         // Right partition (-Z side)
            ]}
            onOpen={() => {
              openBook(book.id)
              if (book.id === 1) triggerDialogue('book')
            }}
            onHoverChange={
              book.id === 1
                ? (isHovering) =>
                    isHovering ? setHoverHint(HOVER_HINTS.book) : clearHoverHint(HOVER_HINTS.book)
                : undefined
            }
          />
        ))}



        {/* ========================================================
            4. UNTOUCHED DESKTOP ELEMENTS
            ======================================================== */}
        {/* Leather diary on the open right half of the desk (spine to the viewer's left),
            casually turned -18°. Click → DiaryModal. */}
        <DeskDiary
          position={[0.09, deskHeight, -0.2]}
          rotation={[0, Math.PI / 2 - THREE_DEG18, 0]}
        />

        <Monitor 
          position={[-0.10, deskHeight + 0.02, 0.12]}
          rotation={[0, Math.PI / 6, 0]} // <-- Angles the monitor 60° relative to the side edge
         />

      </group>

      {/* Taped paper poster on the bare Desk Wall right of the desk unit (towards the Window
          Wall), just above the pinboard band's centre. Pink sides cropped; height from the image. */}
      <WallPoster
        src="/posters/2.jpg"
        width={posterW}
        cropX={posterCrop}
        position={[0.003, deskHeight + switchBoxPanelH + pinboardH / 2 + 0.015, deskCenterZ - deskWidth / 2 - posterGap - posterW / 2]}
        rotation={[0, Math.PI / 2, 0]}
        rotationZ={0.014}
      />


      {/* SHOE RACK & CLOTHESLINE CORD (Kept commented out per your instructions) */}
      
      {/* <group position={[0.18, 0, 2.30]}>
        {[0.06, 0.22, 0.38, 0.54].map((y, idx) => (
          <mesh key={idx} position={[0, y, 0]}>
            <boxGeometry args={[0.26, 0.02, 0.38]} />
            <meshStandardMaterial color="#b0b5b8" metalness={0.4} roughness={0.5} />
          </mesh>
        ))}
        <mesh position={[0.11, 0.3, 0.17]}>
          <boxGeometry args={[0.02, 0.6, 0.02]} />
          <meshStandardMaterial color="#33383b" roughness={0.4} />
        </mesh>
        <mesh position={[-0.11, 0.3, 0.17]}>
          <boxGeometry args={[0.02, 0.6, 0.02]} />
          <meshStandardMaterial color="#33383b" roughness={0.4} />
        </mesh>
        <mesh position={[0.11, 0.3, -0.17]}>
          <boxGeometry args={[0.02, 0.6, 0.02]} />
          <meshStandardMaterial color="#33383b" roughness={0.4} />
        </mesh>
        <mesh position={[-0.11, 0.3, -0.17]}>
          <boxGeometry args={[0.02, 0.6, 0.02]} />
          <meshStandardMaterial color="#33383b" roughness={0.4} />
        </mesh>
      </group> */}

      {/* <mesh position={[0.12, 2.15, 2.45]} rotation={[0, 0, -0.05]}>
        <boxGeometry args={[0.008, 0.008, 0.8]} />
        <meshStandardMaterial color="#e07a3f" roughness={0.6} />
      </mesh>
      <mesh position={[0.12, 1.95, 2.30]} rotation={[0, 0.08, 0]}>
        <boxGeometry args={[0.04, 0.35, 0.20]} />
        <meshStandardMaterial color="#1f1f22" roughness={0.8} />
      </mesh>
      <mesh position={[0.12, 1.85, 2.52]} rotation={[0, -0.05, 0]}>
        <boxGeometry args={[0.04, 0.55, 0.22]} />
        <meshStandardMaterial color="#5e2b4d" roughness={0.8} />
      </mesh> */}

    </group>
  )
}