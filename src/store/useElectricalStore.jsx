import { create } from 'zustand'

export const useElectricalStore = create((set) => ({
  // Switch 1: Under-desk warm task light
  taskLightOn: true,
  toggleTaskLight: () => set((state) => ({ taskLightOn: !state.taskLightOn })),

  // Switch 2: Ceiling fan / overhead light
  ceilingFanOn: false,
  toggleCeilingFan: () => set((state) => ({ ceilingFanOn: !state.ceilingFanOn })),


  // Book state
  isBookOpen: false,
openBook: () => set({ isBookOpen: true }),
closeBook: () => set({ isBookOpen: false }),

  // Camera focus state machine: 'ROOM' | 'MONITOR_HOVER' | 'MONITOR_FOCUS'
  cameraMode: 'ROOM',
  isTransitioningBack: false, // gliding back to the room view; OrbitControls stays off until done
  hoverMonitor: (isHovering) =>
    set((s) =>
      s.cameraMode === 'MONITOR_FOCUS' ? s : { cameraMode: isHovering ? 'MONITOR_HOVER' : 'ROOM' }
    ),
  focusMonitor: () => set({ cameraMode: 'MONITOR_FOCUS', isTransitioningBack: false }),
  exitMonitor: () =>
    set((s) =>
      s.cameraMode === 'MONITOR_FOCUS' ? { cameraMode: 'ROOM', isTransitioningBack: true } : s
    ),
  finishCameraTransition: () => set({ isTransitioningBack: false }),

  // Which DesktopOS window is open on the monitor
  desktopActiveWindow: null,
  setDesktopActiveWindow: (name) => set({ desktopActiveWindow: name }),
}))