import { create } from 'zustand'
import * as THREE from 'three'
import { PARKING_PAD_POS } from '../data/campusLayout'
import { track } from '../utils/analytics'
import { useAchievementStore } from './useAchievementStore'

/* World-level state (see MULTIVERSE_PLAN.md): which side of the walls the visitor is on,
   the two doors, the golf cart's parking state, and what the outside camera looks at.
   Room props / monitor / modals stay in useElectricalStore. */

// Default point the outside diorama camera looks at when there's no cart yet (≈ room centre)
export const OUTSIDE_DEFAULT_TARGET = [1.5, 0.8, 1.5]

// Golf cart parking pad east of the hostel, beside the main road (GardenWorld draws it + the
// path from the EE 305 entrance; the cart spawns / resets on it). See src/data/campusLayout.js.
export const PARKING_PAD = PARKING_PAD_POS
// Parked facing west, back to the road (Vibhu): W drives straight into the SALTED RASGULLA letters
export const CART_SPAWN = { position: [PARKING_PAD.x, 0.02, PARKING_PAD.z], yaw: -Math.PI / 2 }

/* Live golf-cart telemetry, written by GolfCart every frame and read by CameraRig inside
   useFrame. A plain mutable object on purpose — NOT Zustand state — so 60 updates a second
   never re-render React. */
export const cartTelemetry = {
  position: new THREE.Vector3(...CART_SPAWN.position),
  velocity: new THREE.Vector3(),
  speed: 0,
  yaw: CART_SPAWN.yaw, // heading: forward = (sin yaw, cos yaw); the campus map's cart marker
  isBoosting: false, // Shift held
  gear: 'N', // 'N' | 'R' | '1'–'4', shown by DriveHud
  ready: false, // true once the cart's rigid body exists
  wet: 0, // in Nirvana Park's lake: 0 dry … 1 wheels on its bed
  snapCamera: false, // set by a fast travel: CameraRig jumps straight behind the cart, then clears it
}

// Parts that must be done before the scene counts as ready (see SceneReadyProbe): Suspense trees
// that have mounted, and 'fonts' = the web fonts loaded or 8 s gone (src/utils/loadFonts.js).
// (The room's own Rapier world went with its letters, 2026-12-29.)
export const BOOT_PARTS = ['exteriorPhysics', 'fonts']

export const useWorldStore = create((set, get) => ({
  // Boot sequence (BootOverlay): typing loader → START screen → room. Every keyboard shortcut
  // is held back by BootOverlay until 'STARTED'.
  bootStage: 'LOADING', // 'LOADING' | 'READY' | 'STARTED'
  isSceneReady: false, // assets loaded + physics mounted + a few frames rendered
  bootParts: {}, // BOOT_PARTS ids that have mounted
  markBootPart: (id) => {
    if (!get().bootParts[id]) set((s) => ({ bootParts: { ...s.bootParts, [id]: true } }))
  },
  setSceneReady: () => {
    if (!get().isSceneReady) set({ isSceneReady: true })
  },
  setBootStage: (stage) => set({ bootStage: stage }),

  // Screen 5 (Screen5Controls): the controls card, once per page load, right after the Screen 4 swivel
  isScreen5Open: false,
  hasSeenScreen5: false,
  openScreen5: () => {
    const s = get()
    if (!s.hasSeenScreen5 && !s.isScreen5Open && s.worldMode === 'IN_ROOM') set({ isScreen5Open: true })
  },
  closeScreen5: () => set({ isScreen5Open: false, hasSeenScreen5: true }),

  // Its outdoor twin (CampusControlsModal): the driving keys, once per page load, the first time outside
  isCampusControlsOpen: false,
  hasSeenCampusControls: false,
  openCampusControls: () => {
    const s = get()
    if (!s.hasSeenCampusControls && !s.isCampusControlsOpen && s.worldMode === 'OUTSIDE_ROOM') set({ isCampusControlsOpen: true })
  },
  closeCampusControls: () => set({ isCampusControlsOpen: false, hasSeenCampusControls: true }),

  worldMode: 'IN_ROOM', // 'IN_ROOM' | 'TRANSITIONING' | 'OUTSIDE_ROOM'
  transitionTo: null, // destination mode while TRANSITIONING
  openDoors: { entrance: false, balcony: false },
  activeExitDoor: null, // 'entrance' | 'balcony' | null
  outsideCameraTarget: OUTSIDE_DEFAULT_TARGET, // fallback look-at when the cart isn't ready

  // Golf cart (Phase 2)
  isParkedOnPad: true, // parking-pad sensor (GardenWorld); ENTER ROOM prompt shows while true
  hasDriven: false, // first throttle press of this outing → the controls hint dims
  // Bumped by R outside and by going back inside: everything knocked over stands up again, and the cart
  // respawns where it is (R: cartResetInPlace) or back on the pad (going inside)
  cartResetSeq: 0,
  cartResetInPlace: false,
  activeCampusZone: null, // COS Market kiosk pad under the cart ('CONTACT' | 'SPOTIFY' | 'DIARY' | 'SHOW LOVE')

  // Campus map (CampusMap.jsx): open only outside; while open the cart takes no input and stops.
  // Fast travel: cartTravelTarget = { x, z, yaw } + bump cartTravelSeq → GolfCart moves the body.
  // (The race's grid snap uses it too: race: true, and snap: false lets the camera glide.)
  isMapOpen: false,
  cartTravelSeq: 0,
  cartTravelTarget: null,
  openMap: () => {
    if (get().worldMode === 'OUTSIDE_ROOM' && !get().isMapOpen) set({ isMapOpen: true })
  },
  closeMap: () => {
    if (get().isMapOpen) set({ isMapOpen: false })
  },
  travelTo: (target) => set((s) => ({ cartTravelTarget: target, cartTravelSeq: s.cartTravelSeq + 1 })),

  setDoorOpen: (doorName, isOpen) => set((s) => ({ openDoors: { ...s.openDoors, [doorName]: isOpen } })),
  toggleDoor: (doorName) => set((s) => ({ openDoors: { ...s.openDoors, [doorName]: !s.openDoors[doorName] } })),
  closeAllDoors: () => set({ openDoors: { entrance: false, balcony: false } }),

  // Step out through an open door (defaults to whichever one is open). Hard guard: the campus
  // stays locked until the room achievements (or the gate code) unlock it — the doors don't open
  // while locked, and this catches every other path (portal click, Enter).
  leaveRoom: (doorName) => {
    const s = get()
    if (s.worldMode !== 'IN_ROOM') return
    const door = doorName ?? (s.openDoors.entrance ? 'entrance' : s.openDoors.balcony ? 'balcony' : null)
    const gate = useAchievementStore.getState()
    if (!gate.isGateUnlocked) {
      gate.reportLockedDoor(door ?? 'entrance')
      return
    }
    track('leave_room', { door: door ?? 'unknown' })
    set({ worldMode: 'TRANSITIONING', transitionTo: 'OUTSIDE_ROOM', activeExitDoor: door, hasDriven: false })
  },
  enterRoom: () => {
    if (get().worldMode !== 'OUTSIDE_ROOM' || get().isCampusControlsOpen) return
    set({ worldMode: 'TRANSITIONING', transitionTo: 'IN_ROOM', activeCampusZone: null, isMapOpen: false })
  },
  // Called by CameraRig when a glide arrives: doors shut behind you, destination mode starts.
  // Back inside, the cart is parked on the pad again for the next outing.
  finishWorldTransition: () =>
    set((s) => {
      const toRoom = (s.transitionTo ?? 'IN_ROOM') === 'IN_ROOM'
      return {
        worldMode: s.transitionTo ?? 'IN_ROOM',
        transitionTo: null,
        openDoors: { entrance: false, balcony: false },
        activeExitDoor: toRoom ? null : s.activeExitDoor,
        ...(toRoom ? { cartResetSeq: s.cartResetSeq + 1, cartResetInPlace: false } : {}),
      }
    }),

  setWorldMode: (mode) => set({ worldMode: mode, transitionTo: null }),
  setOutsideCameraTarget: (vec3) => set({ outsideCameraTarget: vec3 }),

  setParkedOnPad: (v) => {
    if (get().isParkedOnPad !== v) set({ isParkedOnPad: v })
  },
  setActiveCampusZone: (zone) => {
    if (get().activeCampusZone !== zone) set({ activeCampusZone: zone })
  },
  clearActiveCampusZone: (zone) => {
    if (get().activeCampusZone === zone) set({ activeCampusZone: null })
  },
  markDriven: () => {
    if (!get().hasDriven) set({ hasDriven: true })
  },
  resetCart: () => set((s) => ({ cartResetSeq: s.cartResetSeq + 1, cartResetInPlace: true })),
}))
