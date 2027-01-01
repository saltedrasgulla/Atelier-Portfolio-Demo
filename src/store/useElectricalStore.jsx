import { create } from 'zustand'
import { DIALOGUES } from '../data/dialogues'
import { isNightIST } from '../utils/istTime'

export const useElectricalStore = create((set) => ({
  // Room music (RoomBGM.jsx plays it, MusicToggle.jsx is the speaker keycap / M key).
  // Starts ON. Browsers block sound until the first click / key press, so RoomBGM starts
  // the song on the visitor's first interaction anywhere on the page.
  musicMuted: false,
  toggleMusicMuted: () => set((s) => ({ musicMuted: !s.musicMuted })),
  // True while the music modal's playlist is playing a preview (SpotifyModal): RoomBGM pauses the
  // room song meanwhile so the two never play over each other (2026-12-31)
  playlistPlaying: false,
  setPlaylistPlaying: (v) => set({ playlistPlaying: v }),

  // Switch 1: Under-desk warm task light
  taskLightOn: true,
  toggleTaskLight: () => set((state) => ({ taskLightOn: !state.taskLightOn })),

  // Switch 2 (right rocker): fairy string lights on the overhead cupboard (FairyLights.jsx)
  isFairyLightsOn: true,
  toggleFairyLights: () => set((s) => ({ isFairyLightsOn: !s.isFairyLightsOn })),

  // Main tube light above the bed (TubeLight.jsx) — left rocker on the wall switch plate
  // left of the desk (MainSwitchBox.jsx). Starts off from 6 pm to 6 am IST (night vibes), on during
  // the day; only the starting state, the switch works as usual after that
  isMainLightOn: !isNightIST(),
  toggleMainLight: () => set((s) => ({ isMainLightOn: !s.isMainLightOn })),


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

  // Camera focus state machine: 'ROOM' | 'MONITOR_FOCUS' | 'MIRROR_FOCUS' | 'ALMIRAH_FOCUS' (click
  // the monitor / the wall mirror / a shut almirah door to glide up to it; there's no hover lean any
  // more — it shook the whole frame). The focus modes are mutually exclusive; CameraRig glides back
  // to the saved room view.
  cameraMode: 'ROOM',
  isTransitioningBack: false, // gliding back to the room view; OrbitControls stays off until done
  focusMonitor: () =>
    set((s) =>
      s.cameraMode === 'MIRROR_FOCUS' || s.cameraMode === 'ALMIRAH_FOCUS' ? s : { cameraMode: 'MONITOR_FOCUS', isTransitioningBack: false }
    ),
  exitMonitor: () =>
    set((s) =>
      s.cameraMode === 'MONITOR_FOCUS' ? { cameraMode: 'ROOM', isTransitioningBack: true } : s
    ),
  enterMirrorFocus: () =>
    set((s) => (s.cameraMode === 'ROOM' ? { cameraMode: 'MIRROR_FOCUS', isTransitioningBack: false } : s)),
  exitMirrorFocus: () =>
    set((s) =>
      s.cameraMode === 'MIRROR_FOCUS' ? { cameraMode: 'ROOM', isTransitioningBack: true } : s
    ),
  // Almirah close-up (Almirah.jsx: the doors open once the camera is there; closing both doors or
  // clicking anything else closes it up and comes back)
  enterAlmirahFocus: () =>
    set((s) => (s.cameraMode === 'ROOM' ? { cameraMode: 'ALMIRAH_FOCUS', isTransitioningBack: false } : s)),
  exitAlmirahFocus: () =>
    set((s) =>
      s.cameraMode === 'ALMIRAH_FOCUS' ? { cameraMode: 'ROOM', isTransitioningBack: true } : s
    ),
  finishCameraTransition: () => set({ isTransitioningBack: false }),

  // Wall mirror selfie (WallMirror.jsx runs it, MirrorHud.jsx shows the buttons):
  // 'IDLE' | 'CAPTURING' | 'CAPTURED' | 'FALLBACK'. RETAKE / SAVE bump a counter WallMirror watches.
  mirrorPhase: 'IDLE',
  setMirrorPhase: (phase) => set((s) => (s.mirrorPhase === phase ? s : { mirrorPhase: phase })),
  mirrorRetakeSeq: 0,
  retakeMirrorSelfie: () => set((s) => ({ mirrorRetakeSeq: s.mirrorRetakeSeq + 1 })),
  mirrorSaveSeq: 0,
  saveMirrorSelfie: () => set((s) => ({ mirrorSaveSeq: s.mirrorSaveSeq + 1 })),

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
  // vars fill the {words} in the lines, e.g. { lap: '00:21:400' }
  triggerDialogue: (key, vars) =>
    set((s) => {
      const seq = DIALOGUES[key]
      if (!seq?.length) return s
      // Don't restart the same exchange while it's still playing
      const stillPlaying =
        s.dialogueKey === key && s.currentDialogueIndex < s.dialogueQueue.length - 1
      if (stillPlaying) return s
      return {
        dialogueKey: key,
        dialogueQueue: vars ? seq.map((l) => ({ ...l, text: l.text.replace(/\{(\w+)\}/g, (m, k) => vars[k] ?? m) })) : seq,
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