/* Room achievements (Bruno Simon–style, 2026-12-28 brief): 10 exploration tasks, 9 inside EE 305
   and 1 outside (Gravity check: the SALTED RASGULLA letters moved to the campus 2026-12-29).
   Any GATE_UNLOCK_THRESHOLD of them unlock both exit doors to the campus, or the gate code
   (earned at the threshold and shown in the Achievements modal for next time).
   Store: src/store/useAchievementStore.js · triggers: AchievementTracker.jsx + a few components
   (books, campus letters, almirah, About page, Spotify / Developer's Desk buttons in App). */

export const GATE_UNLOCK_THRESHOLD = 7
// Vibhu: "keep the gate password as ee305". Typed case-insensitively, spaces ignored ("ee 305" works).
export const GATE_PASSCODE = 'EE305'
export const ACHIEVEMENTS_STORAGE_KEY = 'saltedrasgulla_achievements_v1'

// Exact interactive items each multi-step task counts (keep in sync with the room)
export const DESKTOP_FOLDERS = ['portfolio', 'papers', 'photos'] // DesktopOS: My Portfolio · Something · sem1pics
export const SHELF_BOOKS = [1, 2, 3] // books.js: CHILDHOOD (PIN 2026) · BYSHAS · ARTS
export const ROOM_SWITCHES = ['taskLight', 'fairyLights', 'mainLight'] // Switchboard ×2 + MainSwitchBox left rocker

export const TASKS = [
  { id: 'monitor_focus', title: 'Screen time', description: 'Zoom in on the desk monitor.', target: 1 },
  { id: 'desktop_folders', title: 'Desktop detective', description: 'Open every folder on the desktop.', target: DESKTOP_FOLDERS.length },
  { id: 'shelf_books', title: 'Bookworm', description: 'Read all 3 books on the shelf (one needs a PIN).', target: SHELF_BOOKS.length },
  { id: 'desk_diary', title: 'Dear diary...', description: 'Open the black diary on the desk.', target: 1 },
  { id: 'wall_mirror', title: 'Mirror, mirror', description: 'Take a closer look in the wall mirror.', target: 1 },
  { id: 'switches', title: 'Flip the switch', description: 'Flip every light switch in the room.', target: ROOM_SWITCHES.length },
  // id kept from the cupboard days so saved progress carries over; CampusTitleLetters records it
  { id: 'shelf_letters', title: 'Gravity check', description: 'Plow through the giant SALTED RASGULLA letters outside with the golf cart.', target: 1 },
  // Replaces the brief's ghost cat (removed from the room on 2026-12-10)
  { id: 'almirah', title: 'Skeletons in the closet?', description: 'Open the almirah.', target: 1 },
  { id: 'music_vibe', title: 'Vibe check', description: 'Open the music player or toggle the room music.', target: 1 },
  { id: 'about_info', title: 'Who lives here?', description: "Open Developer's Desk or About on the desktop.", target: 1 },
]
export const TASK_BY_ID = Object.fromEntries(TASKS.map((t) => [t.id, t]))

// Reward tiles in the modal (unlocked at `at` completed tasks). Light pastels since 2026-12-31 (Vibhu);
// were orange #f3b35a→#b4561f, blue #7d93c9→#3a4a78, lime→gold, dark purple #2a1f4d→#120d26
export const REWARDS = [
  { at: 2, name: 'Room Newbie', bg: 'linear-gradient(145deg, #f9d9bb 0%, #ebb995 100%)' }, // peach
  { at: 4, name: 'Curious Mind', bg: 'linear-gradient(145deg, #d3dcf3 0%, #aebce3 100%)' }, // periwinkle
  { at: GATE_UNLOCK_THRESHOLD, name: 'Campus Gate Key', bg: 'linear-gradient(145deg, #e2f1d2 0%, #c3dfa9 100%)', gate: true }, // sage green
  { at: TASKS.length, name: 'EE 305 Master', bg: 'linear-gradient(145deg, #e3d8f3 0%, #c4b3e3 100%)', star: true }, // lavender
]
