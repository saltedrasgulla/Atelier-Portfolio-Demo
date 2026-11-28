import { Html } from '@react-three/drei'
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

export default function Monitor({ position = [0, 0, 0] }) {
  // 18-inch Monitor CAD Specs: 457mm total width (0.457m)
  const totalWidth = 0.457
  const totalHeight = 0.265
  const bezelThickness = 0.016
  const screenCenterY = 0.215
  const screenPos = [0.004, screenCenterY, bezelThickness / 2 + 0.001]

  const isFocused = useElectricalStore((s) => s.cameraMode === 'MONITOR_FOCUS')
  const hoverMonitor = useElectricalStore((s) => s.hoverMonitor)
  const focusMonitor = useElectricalStore((s) => s.focusMonitor)
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)
  const triggerDialogue = useElectricalStore((s) => s.triggerDialogue)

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

        {/* 1. Monitor Flat Base */}
        <mesh position={[0, 0.005, 0]} castShadow receiveShadow>
          <boxGeometry args={[0.19, 0.01, 0.14]} />
          <meshStandardMaterial color="#0a0a0c" roughness={0.4} metalness={0.6} />
        </mesh>

        {/* 2. Monitor Stand Neck */}
        <mesh position={[0, 0.055, -0.025]} castShadow receiveShadow>
          <boxGeometry args={[0.04, 0.10, 0.02]} />
          <meshStandardMaterial color="#0a0a0c" roughness={0.4} metalness={0.6} />
        </mesh>
{/* 3. Outer Monitor Casing (457mm wide x 265mm tall) */}
        <mesh position={[0, screenCenterY, 0]} castShadow receiveShadow>
          <boxGeometry args={[totalWidth, totalHeight, bezelThickness]} />
          <meshStandardMaterial color="#050507" roughness={0.3} metalness={0.5} />
        </mesh>

        {/* 3b. Opaque Screen Backing Panel (Blocks HTML bleed-through) */}
        <mesh position={[0, screenCenterY, bezelThickness / 2]}>
          <planeGeometry args={[totalWidth - 0.01, totalHeight - 0.01]} />
          <meshBasicMaterial color="#050507" />
        </mesh>

        {/* Screen-centre anchor (faces local +Z) — CameraRig frames the camera on this */}
        <group name={MONITOR_SCREEN_ANCHOR} position={screenPos} />

        {/* Invisible hit-plane: hover/click to zoom in (removed once focused) */}
        {!isFocused && (
          <mesh
            position={[0, screenCenterY, bezelThickness / 2 + 0.003]}
            onPointerOver={(e) => {
              e.stopPropagation()
              document.body.style.cursor = 'pointer'
              hoverMonitor(true)
              setHoverHint(HOVER_HINTS.monitor)
            }}
            onPointerOut={() => {
              document.body.style.cursor = 'auto'
              hoverMonitor(false)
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
