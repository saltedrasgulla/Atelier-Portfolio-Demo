import { Suspense, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { AdaptiveDpr, OrbitControls } from '@react-three/drei'
import { Physics } from '@react-three/rapier'
import Room from './components/Room'
import Sidebar from './components/Sidebar'
import InfoModal from './components/InfoModal'
import SpotifyModal from './components/SpotifyModal'
import SecretBookModal from './components/SecretBookModal'
import DiaryModal from './components/DiaryModal'
import CameraRig from './components/CameraRig'
import MonitorExitHud from './components/MonitorExitHud'
import DialogueBox from './components/DialogueBox'
import RoomBGM from './components/RoomBGM'
import MusicToggle from './components/MusicToggle'
import GhostCat from './components/GhostCat'
import GhostCatHud from './components/GhostCatHud'
import CatContextMenu from './components/CatContextMenu'
import PhysicsLetters, { RoomColliders } from './components/PhysicsLetters'
import { useElectricalStore } from './store/useElectricalStore'
import { ROOM_TWIN, DEVELOPERS_DESK, CONTACT, CONTROLS, SHOW_LOVE } from './data/infoBoxes'
import ContactLinks from './components/ContactLinks'
import ControlsList from './components/ControlsList'

// Stable reference so re-renders never re-apply (and snap) the controls target
const ORBIT_TARGET = [0, 1.12, 1.73]

// Clicking anything that isn't the monitor while zoomed in returns to the room
const exitIfFocused = () => {
  const { cameraMode, exitMonitor } = useElectricalStore.getState()
  if (cameraMode === 'MONITOR_FOCUS') exitMonitor()
}

export default function App() {
  const [isInfoOpen, setIsInfoOpen] = useState(false)
  const [isDeskOpen, setIsDeskOpen] = useState(false)
  const [isContactOpen, setIsContactOpen] = useState(false)
  const [isSpotifyOpen, setIsSpotifyOpen] = useState(false)
  const [isControlsOpen, setIsControlsOpen] = useState(false)
  const [isLoveOpen, setIsLoveOpen] = useState(false)

  // OrbitControls stay off while focused AND while gliding back, so they never fight CameraRig
  const isCatPopped = useElectricalStore((s) => s.isCatPopped)
  const controlsEnabled = useElectricalStore(
    (s) => s.cameraMode !== 'MONITOR_FOCUS' && !s.isTransitioningBack
  )

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#0a0a0c', position: 'relative' }}>
      {/* Sidebar with modal triggers */}
      <Sidebar
        onOpenInfo={() => setIsInfoOpen(true)}
        onOpenDesk={() => setIsDeskOpen(true)}
        onOpenContact={() => setIsContactOpen(true)}
        onOpenSpotify={() => setIsSpotifyOpen(true)}
        onOpenControls={() => setIsControlsOpen(true)}
        onOpenLove={() => setIsLoveOpen(true)}
      />

      {/* Modals */}
      <InfoModal isOpen={isInfoOpen} onClose={() => setIsInfoOpen(false)} {...ROOM_TWIN} />
      <InfoModal isOpen={isDeskOpen} onClose={() => setIsDeskOpen(false)} {...DEVELOPERS_DESK} />
      <InfoModal isOpen={isContactOpen} onClose={() => setIsContactOpen(false)} {...CONTACT}>
        <ContactLinks />
      </InfoModal>
      <InfoModal isOpen={isControlsOpen} onClose={() => setIsControlsOpen(false)} title={CONTROLS.title}>
        <ControlsList />
      </InfoModal>
      <InfoModal isOpen={isLoveOpen} onClose={() => setIsLoveOpen(false)} {...SHOW_LOVE} />
      <SpotifyModal isOpen={isSpotifyOpen} onClose={() => setIsSpotifyOpen(false)} />
      <SecretBookModal />
      <DiaryModal />

      {/* "← Back to Room" while zoomed into the monitor */}
      <MonitorExitHud />

      {/* Leo / Mr. Koal banter + hover hints */}
      <DialogueBox />

      {/* Room music (hidden YouTube player, "Daydream") + top-left speaker keycap (M to toggle) */}
      <RoomBGM />
      <MusicToggle />

      {/* Ghost cat controls hint (while the cat is out of the monitor) */}
      <GhostCatHud />
      {/* Right-click "Pop" / "Call Cat Back" menu (opened from the monitor) */}
      <CatContextMenu />

      <Canvas
        // 1. Desk mid-frame, EE 305 door (with its sign + handle) on the left, balcony door on the
        //    right; slightly raised so it looks down onto the desk top. Vibhu's pick (2026-12-02).
        camera={{ position: [2.75, 1.68, 1.86], fov: 45 }}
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

        {/* Ghost cat easter egg: right-click the wallpaper cat → Pop. Outside the Room
            group so clicking it never counts as "clicked the room". */}
        {/* Rapier world: "saltedrasgulla" letters on the cupboard + invisible room colliders.
            The ghost cat lives in here too (kinematic ball that knocks the letters). */}
        <Suspense fallback={null}>
          <Physics gravity={[0, -9.81, 0]}>
            <RoomColliders />
            <PhysicsLetters />
            {isCatPopped && <GhostCat paused={isInfoOpen || isDeskOpen || isContactOpen || isSpotifyOpen || isControlsOpen || isLoveOpen} />}
          </Physics>
        </Suspense>

        {/* Orbit Controls */}
        {/* Lowers resolution while the camera is moving, restores it when still */}
        <AdaptiveDpr />

        <OrbitControls
          makeDefault
          regress // tells AdaptiveDpr "camera is moving"
          enabled={controlsEnabled}
          // 2. Focal target: desk wall at the room's mid-length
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
