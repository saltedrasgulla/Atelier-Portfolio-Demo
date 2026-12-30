import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { Html } from '@react-three/drei'
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import DesktopOS from './DesktopOS'
import { useElectricalStore } from '../store/useElectricalStore'
import {
  MONITOR_SCREEN_ANCHOR,
  OS_WIDTH_PX,
  OS_HEIGHT_PX,
  OS_RENDER_SCALE,
  HTML_SCALE,
} from './monitorConfig'
import { HOVER_HINTS } from '../data/dialogues'

// Two-tone finish: anodized black frame + base (MONITOR_METAL), graphite neck + connector. Tweak here.
const MONITOR_FINISH = {
  neckColor: '#4a4d55', // graphite grey (neck + connector); #282b30 / #33363c / #3d4047 read too dark
}
const MONITOR_METAL = {
  frameColor: '#191b1f', // deep anodized charcoal-black (bezel, back, VESA plate)
  baseColor: '#16181c', // matching anodized black base
  grainContrast: 0.04, // very subtle bead-blasted grain in the colour
  bumpStrength: 0.02, // three.js bumpScale (screen-space in r185: 0.0008 is invisible)
  metalness: 0.46,
  roughness: 0.36,
}

// Base plate: rounded-rectangle footprint, thin, fine rounded perimeter bevel.
// w 0.19 → 0.208 (2026-12-30): keeps the old screen : base width ratio (0.457 / 0.19 = 2.405) on the 0.5 m screen
const BASE = { w: 0.208, d: 0.14, h: 0.008, corner: 0.01, bevel: 0.0018, sink: 0.002 } // sink: monitor group sits 2 mm above the desk
const GRAIN_TILE_M = 0.128 // one 256 px grain tile covers this much metal (~0.5 mm per pixel)

function makeBaseGeometry() {
  const { w, d, h, corner, bevel: b } = BASE
  const hw = w / 2 - b
  const hd = d / 2 - b
  const r = corner - b
  const sh = new THREE.Shape()
  sh.moveTo(-hw + r, -hd)
  sh.lineTo(hw - r, -hd)
  sh.quadraticCurveTo(hw, -hd, hw, -hd + r)
  sh.lineTo(hw, hd - r)
  sh.quadraticCurveTo(hw, hd, hw - r, hd)
  sh.lineTo(-hw + r, hd)
  sh.quadraticCurveTo(-hw, hd, -hw, hd - r)
  sh.lineTo(-hw, -hd + r)
  sh.quadraticCurveTo(-hw, -hd, -hw + r, -hd)
  const raw = new THREE.ExtrudeGeometry(sh, {
    depth: h - b * 2,
    bevelEnabled: true,
    bevelThickness: b,
    bevelSize: b,
    bevelSegments: 4,
    curveSegments: 16,
  })
  raw.rotateX(-Math.PI / 2) // extrude along +y: lies flat
  raw.translate(0, b, 0) // bevel starts at -b → bottom face at y 0
  const geo = toCreasedNormals(raw, Math.PI / 4)
  raw.dispose()
  return geo
}

// Fine isotropic grain (bead-blasted metal): greyscale around white, multiplies the colour; also the bump map
function makeGrainTexture(contrast) {
  const SIZE = 256
  const c = document.createElement('canvas')
  c.width = c.height = SIZE
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(SIZE, SIZE)
  let seed = 11
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < SIZE * SIZE; i++) {
    const v = Math.round(255 * (1 - contrast * rand()))
    img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v
    img.data[i * 4 + 3] = 255
  }
  ctx.putImageData(img, 0, 0)
  const tex = new THREE.CanvasTexture(c)
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping
  tex.anisotropy = 4
  return tex
}

// Stand (local metres; monitor back face at z -0.008). SCREEN_RAISE lifts the screen + VESA + connector
// on a taller neck (Vibhu, 2026-12-30: +0.02, then back down to 0 the same day — less neck, the
// bezel's bottom edge ~5 cm above the base)
const SCREEN_RAISE = 0
const SCREEN_TOP = 0.3475 + SCREEN_RAISE // bezel top edge
const NECK = { w: 0.06, d: 0.02, z: -0.025, top: 0.14 + SCREEN_RAISE } // runs up behind the screen to the connector
const VESA = { size: 0.08, t: 0.008, y: 0.135 + SCREEN_RAISE } // square plate on the monitor back, fully above its bottom edge
const BRIDGE = { w: 0.054, h: 0.03, z0: -0.019, z1: -0.006 } // neck → monitor back, overlapping both

export default function Monitor({ position = [0, 0, 0] }) {
  // Bezel 500 × 289 mm (was 457 × 265: screen scaled 1.1× on 2026-12-30). The top edge (SCREEN_TOP) and the
  // edge away from the door (local +x 0.2285) stay where they were: the extra width goes towards the
  // entrance door (local -x), the extra height downwards (less neck shows). The stand follows the screen centre.
  const totalWidth = 0.5
  const totalHeight = 0.289
  const bezelThickness = 0.016
  const screenCenterX = 0.2285 - totalWidth / 2
  const screenCenterY = SCREEN_TOP - totalHeight / 2
  const screenPos = [screenCenterX + 0.004, screenCenterY, bezelThickness / 2 + 0.001]

  const isFocused = useElectricalStore((s) => s.cameraMode === 'MONITOR_FOCUS')
  const focusMonitor = useElectricalStore((s) => s.focusMonitor)
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)
  const triggerDialogue = useElectricalStore((s) => s.triggerDialogue)

  const metal = useMemo(() => {
    const grain = makeGrainTexture(MONITOR_METAL.grainContrast)
    // Extrude UVs are in metres; box UVs run 0..1 per face (sized by the casing width)
    const baseGrain = grain.clone()
    baseGrain.repeat.set(1 / GRAIN_TILE_M, 1 / GRAIN_TILE_M)
    grain.repeat.set(totalWidth / GRAIN_TILE_M, totalHeight / GRAIN_TILE_M)
    const finish = (color, tex) =>
      new THREE.MeshStandardMaterial({
        color,
        map: tex,
        bumpMap: tex,
        bumpScale: MONITOR_METAL.bumpStrength,
        metalness: MONITOR_METAL.metalness,
        roughness: MONITOR_METAL.roughness,
      })
    return {
      baseGeo: makeBaseGeometry(),
      frame: finish(MONITOR_METAL.frameColor, grain),
      base: finish(MONITOR_METAL.baseColor, baseGrain),
      textures: [grain, baseGrain],
    }
  }, [])
  useEffect(
    () => () => {
      metal.baseGeo.dispose()
      metal.frame.dispose()
      metal.base.dispose()
      metal.textures.forEach((t) => t.dispose())
    },
    [metal]
  )

  return (
    <group
      position={position}
      // Any click on the monitor itself never counts as "clicking outside"
      onClick={(e) => {
        e.stopPropagation()
        if (isFocused) return
        focusMonitor()
        triggerDialogue('monitor')
        // The hit-plane unmounts on focus, so its pointer-out never fires
        clearHoverHint(HOVER_HINTS.monitor)
      }}
    >
      {/* 67mm from switchboard wall (x = 0.01), 15mm from left edge (z = 0.13), 60° angle */}
      <group
        position={[0.01, -0.018, 0.13]}
        rotation={[0, (2 * Math.PI) / 3, 0]}
      >

        {/* Stand (base, neck, connector, VESA plate), centred under the screen */}
        <group position={[screenCenterX, 0, 0]}>
        {/* 1. Monitor Flat Base: thin rounded-corner anodized plate, bottom flush on the desk */}
        <mesh geometry={metal.baseGeo} material={metal.base} position={[0, -BASE.sink, 0]} castShadow receiveShadow />

        {/* 2. Monitor Stand Neck (graphite), up to the connector behind the screen */}
        <mesh position={[0, (0.005 + NECK.top) / 2, NECK.z]} castShadow receiveShadow>
          <boxGeometry args={[NECK.w, NECK.top - 0.005, NECK.d]} />
          <meshStandardMaterial color={MONITOR_FINISH.neckColor} roughness={0.5} metalness={0.15} />
        </mesh>

        {/* 2b. Horizontal connector: neck top → monitor back (no air gap), flush with the neck top */}
        <mesh position={[0, NECK.top - BRIDGE.h / 2, (BRIDGE.z0 + BRIDGE.z1) / 2]} castShadow receiveShadow>
          <boxGeometry args={[BRIDGE.w, BRIDGE.h, BRIDGE.z1 - BRIDGE.z0]} />
          <meshStandardMaterial color={MONITOR_FINISH.neckColor} roughness={0.5} metalness={0.15} />
        </mesh>

        {/* 2c. VESA backing plate on the monitor back (0.5 mm into the casing) */}
        <mesh position={[0, VESA.y, -bezelThickness / 2 - VESA.t / 2 + 0.0005]} castShadow receiveShadow>
          <boxGeometry args={[VESA.size, VESA.size, VESA.t]} />
          <meshStandardMaterial color={MONITOR_METAL.frameColor} metalness={MONITOR_METAL.metalness} roughness={MONITOR_METAL.roughness} />
        </mesh>
        </group>
{/* 3. Outer Monitor Casing (500mm wide x 289mm tall) */}
        <mesh position={[screenCenterX, screenCenterY, 0]} material={metal.frame} castShadow receiveShadow>
          <boxGeometry args={[totalWidth, totalHeight, bezelThickness]} />
        </mesh>

        {/* 3b. Opaque Screen Backing Panel (Blocks HTML bleed-through) */}
        <mesh position={[screenCenterX, screenCenterY, bezelThickness / 2]}>
          <planeGeometry args={[totalWidth - 0.01, totalHeight - 0.01]} />
          <meshBasicMaterial color="#050507" />
        </mesh>

        {/* Screen-centre anchor (faces local +Z) — CameraRig frames the camera on this */}
        <group name={MONITOR_SCREEN_ANCHOR} position={screenPos} />

        {/* Invisible hit-plane: click to zoom in; right-click the wallpaper cat to pop it
            (removed once focused — the desktop handles its own clicks then) */}
        {!isFocused && (
          <mesh
            position={[screenCenterX, screenCenterY, bezelThickness / 2 + 0.003]}
            onPointerOver={(e) => {
              e.stopPropagation()
              document.body.style.cursor = 'pointer'
              setHoverHint(HOVER_HINTS.monitor)
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto'
              clearHoverHint(HOVER_HINTS.monitor)
            }}
          >
            <planeGeometry args={[totalWidth, totalHeight]} />
            <meshBasicMaterial colorWrite={false} depthWrite={false} />
          </mesh>
        )}

        {/* 4. Calibrated HTML OS Screen */}
        <Html
          transform
          occlude="blending" // Uses WebGL masking instead of raycasting so it layers perfectly behind UI and other meshes
          zIndexRange={[100, 0]} // Forces the 3D screen to render below your standard z-index: 1000 modals
          position={screenPos}
          scale={HTML_SCALE}
          // Only interactive once zoomed in, so tiny icons can't be clicked from across the room
          pointerEvents={isFocused ? 'auto' : 'none'}
        >
          {/* Rendered at OS_RENDER_SCALE× pixels and zoomed, so text stays sharp up close */}
          <div
            style={{
              width: `${OS_WIDTH_PX * OS_RENDER_SCALE}px`,
              height: `${OS_HEIGHT_PX * OS_RENDER_SCALE}px`,
              overflow: 'hidden',
              background: '#0d1117',
              userSelect: 'none'
            }}
          >
            <div
              style={{
                width: `${OS_WIDTH_PX}px`,
                height: `${OS_HEIGHT_PX}px`,
                zoom: OS_RENDER_SCALE,
              }}
            >
              <DesktopOS />
            </div>
          </div>
        </Html>

      </group>
    </group>
  )
}
