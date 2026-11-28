import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { AdaptiveDpr, OrbitControls } from '@react-three/drei'
import Room from './components/Room'
import Sidebar from './components/Sidebar'
import InfoModal from './components/InfoModal'
import SpotifyModal from './components/SpotifyModal'
import SecretBookModal from './components/SecretBookModal'
import CameraRig from './components/CameraRig'
import MonitorExitHud from './components/MonitorExitHud'
import DialogueBox from './components/DialogueBox'
import RoomBGM from './components/RoomBGM'
import MusicToggle from './components/MusicToggle'
import { useElectricalStore } from './store/useElectricalStore'

// Stable reference so re-renders never re-apply (and snap) the controls target
const ORBIT_TARGET = [0, 0.95, 0.89]

// Clicking anything that isn't the monitor while zoomed in returns to the room
const exitIfFocused = () => {
  const { cameraMode, exitMonitor } = useElectricalStore.getState()
  if (cameraMode === 'MONITOR_FOCUS') exitMonitor()
}

export default function App() {
  const [isInfoOpen, setIsInfoOpen] = useState(false)
  const [isSpotifyOpen, setIsSpotifyOpen] = useState(false)

  // OrbitControls stay off while focused AND while gliding back, so they never fight CameraRig
  const controlsEnabled = useElectricalStore(
    (s) => s.cameraMode !== 'MONITOR_FOCUS' && !s.isTransitioningBack
  )

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#0a0a0c', position: 'relative' }}>
      {/* Sidebar with modal triggers */}
      <Sidebar
        onOpenInfo={() => setIsInfoOpen(true)}
        onOpenSpotify={() => setIsSpotifyOpen(true)}
      />

      {/* Modals */}
      <InfoModal isOpen={isInfoOpen} onClose={() => setIsInfoOpen(false)} />
      <SpotifyModal isOpen={isSpotifyOpen} onClose={() => setIsSpotifyOpen(false)} />
      <SecretBookModal />

      {/* "← Back to Room" while zoomed into the monitor */}
      <MonitorExitHud />

      {/* Leo / Mr. Koal banter + hover hints */}
      <DialogueBox />

      {/* Room music (hidden YouTube player, "Daydream") + top-left speaker keycap (M to toggle) */}
      <RoomBGM />
      <MusicToggle />

      <Canvas
        // 1. Pulled back into the room (X: 2.2), eye-level (Y: 1.15), centered on desk (Z: 0.89)
        camera={{ position: [2.2, 1.15, 0.89], fov: 45 }}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        // Performance: cap pixel ratio at 1.5x (default goes up to 2x = up to 4x the pixels on
        // hi-DPI screens), and let <AdaptiveDpr> drop to 60% of that while the camera moves
        dpr={[1, 1.5]}
        performance={{ min: 0.6 }}
        onPointerMissed={exitIfFocused}
      >
        <color attach="background" args={['#0a0a0c']} />

        {/* Ambient base lighting */}
        <ambientLight intensity={0.5} />

        {/* Studio fill light */}
        <directionalLight position={[6, 8, 5]} intensity={1.2} />

        {/* Loads the Room geometry (clicks on non-monitor meshes exit monitor focus) */}
        <group onClick={exitIfFocused}>
          <Room />
        </group>

        {/* Orbit Controls */}
        {/* Lowers resolution while the camera is moving, restores it when still */}
        <AdaptiveDpr />

        <OrbitControls
          makeDefault
          regress // tells AdaptiveDpr "camera is moving"
          enabled={controlsEnabled}
          // 2. Focal target looking exactly at the monitor's center on the left wall
          target={ORBIT_TARGET}
          maxPolarAngle={Math.PI / 2 - 0.05}
          minDistance={0.5}
          maxDistance={5.0}
        />

        {/* Hover lean-in / monitor focus / return glide */}
        <CameraRig />
      </Canvas>
    </div>
  )
}
