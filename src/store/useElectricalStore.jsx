import { create } from 'zustand'
import { DIALOGUES } from '../data/dialogues'

export const useElectricalStore = create((set) => ({
  // Room music (RoomBGM.jsx plays it, MusicToggle.jsx is the speaker keycap / M key).
  // Always starts muted/paused: browsers won't start YouTube audio before a click, so a
  // remembered "playing" state would just leave the icon out of sync with silence.
  musicMuted: true,
  toggleMusicMuted: () => set((s) => ({ musicMuted: !s.musicMuted })),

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

  // Dialogue box — bottom line: hover hint ({ tag, text } from HOVER_HINTS)
  hoverHint: null,
  setHoverHint: (hint) => set({ hoverHint: hint }),
  // Pass the hint you set to clear only if it's still showing (avoids
  // wiping a newer hint when pointer over/out events arrive out of order)
  clearHoverHint: (hint) =>
    set((s) => (hint && s.hoverHint !== hint ? s : { hoverHint: null })),

  // Dialogue box — top zone: Leo / Mr. Koal banter
  dialogueKey: null,
  dialogueQueue: [],
  currentDialogueIndex: 0,
  dialogueSeq: 0, // bumps on every new sequence (drives typewriter reset + unread dot)
  triggerDialogue: (key) =>
    set((s) => {
      const seq = DIALOGUES[key]
      if (!seq?.length) return s
      // Don't restart the same exchange while it's still playing
      const stillPlaying =
        s.dialogueKey === key && s.currentDialogueIndex < s.dialogueQueue.length - 1
      if (stillPlaying) return s
      return {
        dialogueKey: key,
        dialogueQueue: seq,
        currentDialogueIndex: 0,
        dialogueSeq: s.dialogueSeq + 1,
      }
    }),
  nextDialogue: () =>
    set((s) =>
      s.currentDialogueIndex < s.dialogueQueue.length - 1
        ? { currentDialogueIndex: s.currentDialogueIndex + 1 }
        : s
    ),

  // Which DesktopOS window is open on the monitor
  desktopActiveWindow: null,
  setDesktopActiveWindow: (name) => set({ desktopActiveWindow: name }),
}))