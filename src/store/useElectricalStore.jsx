import { create } from 'zustand'
import { DIALOGUES } from '../data/dialogues'

export const useElectricalStore = create((set) => ({
  // Room music (RoomBGM.jsx plays it, MusicToggle.jsx is the speaker keycap / M key).
  // Starts ON. Browsers block sound until the first click / key press, so RoomBGM starts
  // the song on the visitor's first interaction anywhere on the page.
  musicMuted: false,
  toggleMusicMuted: () => set((s) => ({ musicMuted: !s.musicMuted })),

  // Switch 1: Under-desk warm task light
  taskLightOn: true,
  toggleTaskLight: () => set((state) => ({ taskLightOn: !state.taskLightOn })),

  // Switch 2 (right rocker): fairy string lights on the overhead cupboard (FairyLights.jsx)
  isFairyLightsOn: true,
  toggleFairyLights: () => set((s) => ({ isFairyLightsOn: !s.isFairyLightsOn })),


  // Book state
  // Which shelf book is open (1 = CHILDHOOD, 2 = orange, 3 = red — see src/data/books.js)
  isBookOpen: false,
  openBookId: 1,
  openBook: (id = 1) => set({ isBookOpen: true, openBookId: id }),
  closeBook: () => set({ isBookOpen: false }),

  // Leather diary on the desk (DeskDiary.jsx → DiaryModal.jsx)
  isDiaryOpen: false,
  openDiary: () => set({ isDiaryOpen: true }),
  closeDiary: () => set({ isDiaryOpen: false }),

  // Camera focus state machine: 'ROOM' | 'MONITOR_FOCUS' (click the monitor to zoom in;
  // there's no hover lean any more — it shook the whole frame)
  cameraMode: 'ROOM',
  isTransitioningBack: false, // gliding back to the room view; OrbitControls stays off until done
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

  // Ghost cat easter egg: the wallpaper cat pops out of the monitor (right-click → Pop)
  // and flies around the room (GhostCat.jsx). startleCat() makes it jump in fright
  // (doors call it when they open; GhostCat also reacts to the light/fan switches).
  isCatPopped: false,
  popCat: () => set({ isCatPopped: true }),
  returnCat: () => set({ isCatPopped: false }),
  catStartleSeq: 0,
  startleCat: () => set((s) => ({ catStartleSeq: s.catStartleSeq + 1 })),
  // Win95 right-click menu for the cat (CatContextMenu.jsx), at viewport px:
  // { x, y, kind: 'pop' | 'back' } — opened from the monitor in room view or zoomed in
  catMenu: null,
  openCatMenu: (menu) => set({ catMenu: menu }),
  closeCatMenu: () => set({ catMenu: null }),

  // Which DesktopOS window is open on the monitor
  desktopActiveWindow: null,
  setDesktopActiveWindow: (name) => set({ desktopActiveWindow: name }),
}))