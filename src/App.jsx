import { Suspense, lazy, useCallback, useRef, useState } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import { Physics } from '@react-three/rapier'
import Room from './components/Room'
import Sidebar from './components/Sidebar'
import InfoModal from './components/InfoModal'
import SpotifyModal from './components/SpotifyModal'
import SecretBookModal from './components/SecretBookModal'
import DiaryModal from './components/DiaryModal'
import CameraRig from './components/CameraRig'
import MonitorExitHud from './components/MonitorExitHud'
import MirrorHud from './components/MirrorHud'
import DialogueBox from './components/DialogueBox'
import RoomBGM from './components/RoomBGM'
import MusicToggle from './components/MusicToggle'
import { useElectricalStore } from './store/useElectricalStore'
import { ROOM_TWIN, DEVELOPERS_DESK, CONTACT, CONTROLS, SHOW_LOVE } from './data/infoBoxes'
import ContactLinks from './components/ContactLinks'
import ControlsList from './components/ControlsList'
import WorldControls from './components/WorldControls'
import CampusMap from './components/CampusMap'
import OrbitDragGuard from './components/OrbitDragGuard'
import BootOverlay from './components/BootOverlay'
import Screen5Controls from './components/Screen5Controls'
import CampusControlsModal from './components/CampusControlsModal'
import SceneReadyProbe, { BootMark } from './components/SceneReadyProbe'
import RenderQuality from './components/RenderQuality'
import RoomExteriorShell from './components/RoomExteriorShell'
import GardenWorld from './components/GardenWorld'
import GolfCart from './components/GolfCart'
import DriveHud from './components/DriveHud'
import CampusDialogues from './components/CampusDialogues'
import RaceHud, { RaceStrip } from './components/RaceHud'
import RaceResultsModal from './components/RaceResultsModal'
import { useRaceStore } from './store/useRaceStore'
import { useWorldStore } from './store/useWorldStore'
import { useAchievementStore } from './store/useAchievementStore'
import AchievementTracker from './components/AchievementTracker'
import AchievementsModal from './components/AchievementsModal'
import AchievementToast from './components/AchievementToast'
import GateCodeModal from './components/GateCodeModal'
import LockedGateBanner from './components/LockedGateBanner'
import { SHOW_SWIVEL_RECORDER, useSwivelStore } from './components/swivelConfig'
import SwivelPlayer from './components/SwivelPlayer'
import BuildingScaleGroup from './components/BuildingScaleGroup'
import { ENABLE_CAMPUS_ATMOSPHERE, atmosphereStateRef } from './data/dayCycleConfig'

// Dev-only campus-map capture tool (MapCapture.jsx) — never part of the production bundle
const MapCapture = import.meta.env.DEV ? lazy(() => import('./components/MapCapture')) : null
// Dev-only Screen 4 swivel waypoint recorder panel (swivelConfig.js; hidden while the flag is false)
const SwivelRecorderHud =
  import.meta.env.DEV && SHOW_SWIVEL_RECORDER ? lazy(() => import('./components/SwivelRecorderHud')) : null

// Room HUD wrapper: hidden (still mounted, so the dialogue doesn't restart) while the swivel plays.
// display: contents keeps the children positioned exactly as if the wrapper weren't there.
function SwivelHideable({ hidden, children }) {
  return <div style={{ display: 'contents', visibility: hidden ? 'hidden' : undefined }}>{children}</div>
}

// Render quality: 100 % = the screen's pixel ratio capped at 1.5×. RenderQuality keeps it there
// while the camera rests (every PC) and drops to 70 % while it moves only on slow PCs.
const FULL_DPR = Math.min(typeof window === 'undefined' ? 1 : window.devicePixelRatio || 1, 1.5)

// Stable reference so re-renders never re-apply (and snap) the controls target
const ORBIT_TARGET = [0, 1.12, 1.73] // room orbit centre: desk wall at the room's mid-length

// Clicking anything that isn't the monitor / mirror while zoomed in returns to the room
const exitIfFocused = () => {
  const { cameraMode, exitMonitor, exitMirrorFocus } = useElectricalStore.getState()
  if (cameraMode === 'MONITOR_FOCUS') exitMonitor()
  else if (cameraMode === 'MIRROR_FOCUS') exitMirrorFocus()
}

// Room-wide light follows the main-light rocker (TubeLight's switch), so the tube seems to light the
// whole room evenly (Vibhu, 2026-12-30). Inside the room only: outside, CampusAtmosphere's sky and sun
// take over and these fade to 0 on the way out (`outside` = the old fixed campus levels, used while its
// kill-switch is off). Own component so a switch flick doesn't re-render App. Lights stay mounted (no
// shader recompiles), only intensities change.
const ROOM_LIGHT = {
  ambient: { on: 0.8, off: 0.3, outside: 0.35 },
  fill: { on: 1.2, off: 0.6, outside: 1.2 },
}
function RoomLighting({ inRoom }) {
  const mainOn = useElectricalStore((s) => s.isMainLightOn)
  const ambient = useRef()
  const fill = useRef()
  const level = (l) => (inRoom || ENABLE_CAMPUS_ATMOSPHERE ? (mainOn ? l.on : l.off) : l.outside)
  useFrame(() => {
    if (!ENABLE_CAMPUS_ATMOSPHERE) return
    const k = 1 - atmosphereStateRef.fade // 1 in the room, 0 outside
    ambient.current.intensity = level(ROOM_LIGHT.ambient) * k
    fill.current.intensity = level(ROOM_LIGHT.fill) * k
  })
  return (
    <>
      <ambientLight ref={ambient} intensity={level(ROOM_LIGHT.ambient)} />
      {/* Studio fill light */}
      <directionalLight ref={fill} position={[6, 8, 5]} intensity={level(ROOM_LIGHT.fill)} />
    </>
  )
}

// Achievements recorded by App's own buttons (the rest: AchievementTracker + the components)
const record = (taskId, stepKey) => useAchievementStore.getState().recordProgress(taskId, stepKey)

export default function App() {
  const [isInfoOpen, setIsInfoOpen] = useState(false)
  const [isDeskOpen, setIsDeskOpen] = useState(false)
  const [isContactOpen, setIsContactOpen] = useState(false)
  const [isSpotifyOpen, setIsSpotifyOpen] = useState(false)
  const [isControlsOpen, setIsControlsOpen] = useState(false)
  const [isLoveOpen, setIsLoveOpen] = useState(false)

  // Exterior physics (golf cart) only runs outside — zero physics cost while in the room
  const worldMode = useWorldStore((s) => s.worldMode)
  // Inside, the room floats in a black void (the pre-multiverse look); the campus + sky only
  // show from the moment you leave until you're back in
  const showWorld = worldMode !== 'IN_ROOM'
  // OrbitControls (room orbit) only inside, and off while focused on / gliding back from the
  // monitor or the wall mirror
  const roomCamFree = useElectricalStore((s) => s.cameraMode === 'ROOM' && !s.isTransitioningBack)
  // Screen 4 swivel (right after START, or the dev recorder's preview) drives the camera itself
  const swivelPlaying = useSwivelStore((s) => s.playing)
  const hideHudForSwivel = useSwivelStore((s) => s.playing && s.hideHud)
  // Screen 5 (controls card after the swivel): no orbiting behind it
  const screen5Open = useWorldStore((s) => s.isScreen5Open)
  const controlsEnabled = roomCamFree && !showWorld && !swivelPlaying && !screen5Open
  const achievementsUiOpen = useAchievementStore((s) => s.isAchievementsOpen || s.isGateCodeModalOpen)
  const raceResultsOpen = useRaceStore((s) => s.isResultsModalOpen)
  const anyModalOpen =
    raceResultsOpen || isInfoOpen || isDeskOpen || isContactOpen || isSpotifyOpen || isControlsOpen || isLoveOpen || achievementsUiOpen

  const openCampusZone = useCallback((zone) => {
    if (zone === 'CONTACT') setIsContactOpen(true)
    else if (zone === 'SPOTIFY') {
      setIsSpotifyOpen(true)
      record('music_vibe', 'spotify')
    }
    else if (zone === 'DIARY') useElectricalStore.getState().openDiary()
    else if (zone === 'SHOW LOVE') setIsLoveOpen(true)
  }, [])

  return (
    <div style={{ width: '100vw', height: '100vh', background: '#0a0a0c', position: 'relative' }}>
      {/* Sidebar with modal triggers */}
      <SwivelHideable hidden={hideHudForSwivel}>
        <Sidebar
          onOpenInfo={() => setIsInfoOpen(true)}
          onOpenDesk={() => {
            setIsDeskOpen(true)
            record('about_info', 'desk')
          }}
          onOpenContact={() => setIsContactOpen(true)}
          onOpenSpotify={() => {
            setIsSpotifyOpen(true)
            record('music_vibe', 'spotify')
          }}
          onOpenControls={() => setIsControlsOpen(true)}
          onOpenLove={() => setIsLoveOpen(true)}
        />
      </SwivelHideable>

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

      {/* Room achievements: panel, toasts, locked-door banner + gate code keypad (the doors to
          campus stay locked until 7 of 10 tasks or the code) */}
      <AchievementTracker />
      <AchievementsModal />
      <GateCodeModal />
      <LockedGateBanner />
      <SwivelHideable hidden={hideHudForSwivel}>
        <AchievementToast />
      </SwivelHideable>

      {/* "← Back to Room" while zoomed into the monitor */}
      <MonitorExitHud />
      {/* Wall mirror: RETAKE / SAVE (bottom-centre) after a selfie; its exit is MonitorExitHud's ESC keycap */}
      <MirrorHud />

      {/* Leo / Mr. Koal banter + hover hints */}
      <SwivelHideable hidden={hideHudForSwivel}>
        <DialogueBox>
          <RaceStrip />
        </DialogueBox>
      </SwivelHideable>

      {/* Outside: what they say about where the cart is */}
      <CampusDialogues />

      {/* Room music (hidden YouTube player, "Daydream") + top-left speaker keycap (M to toggle) */}
      <RoomBGM />
      <SwivelHideable hidden={hideHudForSwivel}>
        <MusicToggle />
      </SwivelHideable>
      {SwivelRecorderHud && (
        <Suspense fallback={null}>
          <SwivelRecorderHud anyModalOpen={anyModalOpen} />
        </Suspense>
      )}

      {/* Leave / enter the room: Enter + Esc keys, ENTER ROOM / RETURN TO ROOM while outside */}
      <WorldControls anyModalOpen={anyModalOpen} onOpenCampusZone={openCampusZone} />
      {/* Outside: bottom-left driving keys hint */}
      <DriveHud />
      {/* Running-track time trial: start prompt, lap timer, results card */}
      <RaceHud anyModalOpen={anyModalOpen} />
      <RaceResultsModal />

      {/* Full-screen campus map (outside only): Map button / M → fast travel */}
      <CampusMap anyModalOpen={anyModalOpen} />

      {/* Black boot sequence: typing loader → START → fades out to reveal the room */}
      <BootOverlay />
      {/* Screen 5: zoom / pan / click card, once, right after the Screen 4 swivel */}
      <Screen5Controls anyModalOpen={anyModalOpen} />
      {/* Driving keys card, once, the first time outside */}
      <CampusControlsModal anyModalOpen={anyModalOpen} />

      <Canvas
        // 1. Desk mid-frame, EE 305 door (with its sign + handle) on the left, balcony door on the
        //    right; slightly raised so it looks down onto the desk top. Vibhu's pick (2026-12-02),
        //    Back to the pre-multiverse orbit view (2026-12-23); the 4th wall faces into the room
        //    only, so it's see-through from here.
        camera={{ position: [2.75, 1.68, 1.86], fov: 56 }}
        gl={{ antialias: true, alpha: false, powerPreference: 'high-performance' }}
        // Shadow maps on, PCF (three r185 deprecates PCFSoft with a console warning). Only the
        // campus sun casts (CampusShadows, outside only), so the room renders exactly as before.
        shadows="percentage"
        // Pixel ratio: 100 % (capped at 1.5x); RenderQuality lowers it to 70 % while moving on slow PCs
        dpr={FULL_DPR}
        onPointerMissed={exitIfFocused}
      >
        {/* Black void inside the room; outside, CampusAtmosphere draws its sky over it (plain blue with
            the kill-switch off) */}
        <color attach="background" args={[showWorld && !ENABLE_CAMPUS_ATMOSPHERE ? '#c9e1e8' : '#0a0a0c']} />

        {/* Ambient + studio fill: brighter with the main light on (room only) */}
        <RoomLighting inRoom={!showWorld} />

        {/* Loads the Room geometry (clicks on non-monitor meshes exit monitor focus). 1:1 inside;
            outside, the building (room walls + shell) is drawn 1.3× (buildingScale.js) */}
        <BuildingScaleGroup>
          <group onClick={exitIfFocused}>
            <Room />
          </group>
        </BuildingScaleGroup>

        {/* Outside world (MULTIVERSE_PLAN.md): stays mounted (cart state, no remount cost) but
            hidden while you're inside the room, so the room sits in the black void */}
        <group name="exteriorWorld" visible={showWorld}>
          <BuildingScaleGroup>
            <RoomExteriorShell />
          </BuildingScaleGroup>
          {/* Exterior Rapier world (ground / pod / buildings / Skywalk colliders, pad sensor, golf
              cart, bollards, SALTED RASGULLA letters) — the only Rapier world since the room's
              letters moved outside (2026-12-29); paused while you're inside the room */}
          <Suspense fallback={null}>
            <Physics gravity={[0, -18, 0]} paused={worldMode === 'IN_ROOM'}>
              <GardenWorld />
              <GolfCart blocked={anyModalOpen} />
              <BootMark id="exteriorPhysics" />
            </Physics>
          </Suspense>
        </group>

        {/* Boot screen waits on this: loaders done + physics mounted + 5 settled frames */}
        <SceneReadyProbe />
        {MapCapture && (
          <Suspense fallback={null}>
            <MapCapture />
          </Suspense>
        )}

        {/* 100 % at rest on every PC; 70 % while the camera moves, only on slow PCs */}
        <RenderQuality fullDpr={FULL_DPR} />

        {/* Orbit Controls */}

        {/* Inside the room: the original orbit camera (drag to orbit, scroll to zoom).
            Outside, CameraRig's golf-cart follow camera drives (controls disabled). */}
        <OrbitControls
          makeDefault
          enabled={controlsEnabled}
          target={ORBIT_TARGET}
          maxPolarAngle={Math.PI / 2 - 0.05}
          minDistance={0.5}
          maxDistance={5.0}
        />
        {/* Dragging to orbit never clicks the door / monitor / book it ends on */}
        <OrbitDragGuard />

        {/* Hover lean-in / monitor focus / return glide */}
        <CameraRig />
        {/* Screen 4: camera swivel into the room right after START (swivelConfig.js) */}
        <SwivelPlayer />
      </Canvas>
    </div>
  )
}
