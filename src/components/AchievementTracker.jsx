import { useEffect } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'
import { useAchievementStore } from '../store/useAchievementStore'
import { DESKTOP_FOLDERS } from '../data/achievements'

/* Records room achievements from existing store changes (renders nothing; mounted in App).
   Other triggers live where the event happens: SecretBookModal (a book's pages show — after the
   PIN for CHILDHOOD), CampusTitleLetters (the cart hits a letter outside), Almirah (a door
   opens), PortfolioWindow (About page), App (Spotify / Developer's Desk buttons). */
export default function AchievementTracker() {
  useEffect(
    () =>
      useElectricalStore.subscribe((s, p) => {
        const record = useAchievementStore.getState().recordProgress
        if (s.cameraMode !== p.cameraMode) {
          if (s.cameraMode === 'MONITOR_FOCUS') record('monitor_focus')
          if (s.cameraMode === 'MIRROR_FOCUS') record('wall_mirror') // on focus, so a denied webcam still counts
        }
        if (s.isDiaryOpen && !p.isDiaryOpen) record('desk_diary')
        if (s.desktopActiveWindow !== p.desktopActiveWindow && DESKTOP_FOLDERS.includes(s.desktopActiveWindow)) {
          record('desktop_folders', s.desktopActiveWindow)
        }
        if (s.taskLightOn !== p.taskLightOn) record('switches', 'taskLight')
        if (s.isFairyLightsOn !== p.isFairyLightsOn) record('switches', 'fairyLights')
        if (s.isMainLightOn !== p.isMainLightOn) record('switches', 'mainLight')
        if (s.musicMuted !== p.musicMuted) record('music_vibe', 'toggle')
      }),
    []
  )
  return null
}
