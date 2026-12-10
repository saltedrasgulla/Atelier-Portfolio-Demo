import { create } from 'zustand'

/* World-level state (see MULTIVERSE_PLAN.md): which side of the walls the visitor is on,
   the two doors, and what the outside camera looks at. Room props / monitor / modals stay in
   useElectricalStore. */

// Default point the outside diorama camera orbits (≈ the room's centre); Phase 2 drives it
// from the car (position + velocity look-ahead)
export const OUTSIDE_DEFAULT_TARGET = [1.5, 0.8, 1.5]

export const useWorldStore = create((set, get) => ({
  worldMode: 'IN_ROOM', // 'IN_ROOM' | 'TRANSITIONING' | 'OUTSIDE_ROOM'
  transitionTo: null, // destination mode while TRANSITIONING
  openDoors: { entrance: false, balcony: false },
  activeExitDoor: null, // 'entrance' | 'balcony' | null
  outsideCameraTarget: OUTSIDE_DEFAULT_TARGET,

  setDoorOpen: (doorName, isOpen) => set((s) => ({ openDoors: { ...s.openDoors, [doorName]: isOpen } })),
  toggleDoor: (doorName) => set((s) => ({ openDoors: { ...s.openDoors, [doorName]: !s.openDoors[doorName] } })),
  closeAllDoors: () => set({ openDoors: { entrance: false, balcony: false } }),

  // Step out through an open door (defaults to whichever one is open)
  leaveRoom: (doorName) => {
    const s = get()
    if (s.worldMode !== 'IN_ROOM') return
    const door = doorName ?? (s.openDoors.entrance ? 'entrance' : s.openDoors.balcony ? 'balcony' : null)
    set({ worldMode: 'TRANSITIONING', transitionTo: 'OUTSIDE_ROOM', activeExitDoor: door })
  },
  enterRoom: () => {
    if (get().worldMode !== 'OUTSIDE_ROOM') return
    set({ worldMode: 'TRANSITIONING', transitionTo: 'IN_ROOM' })
  },
  // Called by CameraRig when a glide arrives: doors shut behind you, destination mode starts
  finishWorldTransition: () =>
    set((s) => ({
      worldMode: s.transitionTo ?? 'IN_ROOM',
      transitionTo: null,
      openDoors: { entrance: false, balcony: false },
      activeExitDoor: s.transitionTo === 'IN_ROOM' ? null : s.activeExitDoor,
    })),

  setWorldMode: (mode) => set({ worldMode: mode, transitionTo: null }),
  setOutsideCameraTarget: (vec3) => set({ outsideCameraTarget: vec3 }),
}))
