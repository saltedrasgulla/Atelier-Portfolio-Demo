import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import {
  ACHIEVEMENTS_STORAGE_KEY,
  GATE_PASSCODE,
  GATE_UNLOCK_THRESHOLD,
  TASKS,
  TASK_BY_ID,
} from '../data/achievements'
import { playLockedRattle } from '../utils/sfx'

/* Room achievements + the campus gate (src/data/achievements.js).
   progress = { [taskId]: unique step keys } → repeats never double-count. completedCount and
   isGateUnlocked are kept in state (recomputed by every action and on load) so components can
   select them directly. Persisted to localStorage (progress + the two gate flags only — nothing
   personal). useWorldStore.leaveRoom() refuses to go outside until isGateUnlocked. */

const total = TASKS.length

function derive(progress, unlockedByCode) {
  const completedCount = TASKS.filter((t) => (progress[t.id]?.length ?? 0) >= t.target).length
  return { completedCount, isGateUnlocked: completedCount >= GATE_UNLOCK_THRESHOLD || unlockedByCode }
}

let toastId = 0
const toast = (t) => ({ id: ++toastId, ...t })

const initial = {
  progress: {},
  unlockedByCode: false,
  hasEarnedGateCode: false, // reached the threshold once → the modal shows the code from then on
  completedCount: 0,
  isGateUnlocked: false,
}

export const useAchievementStore = create(
  persist(
    (set, get) => ({
      ...initial,

      // Achievements modal + gate code modal
      isAchievementsOpen: false,
      openAchievements: () => set({ isAchievementsOpen: true }),
      closeAchievements: () => set({ isAchievementsOpen: false }),
      toggleAchievements: () => set((s) => ({ isAchievementsOpen: !s.isAchievementsOpen })),
      isGateCodeModalOpen: false,
      openGateCodeModal: () => set({ isGateCodeModalOpen: true }),
      closeGateCodeModal: () => set({ isGateCodeModalOpen: false }),

      // Locked door clicked (or Enter / the portal tried to leave): the door rattles
      // (EntranceDoor / WindowPanel watch `seq`) and the locked banner shows (LockedGateBanner)
      lockedAttempt: { door: null, seq: 0 },
      reportLockedDoor: (door) => {
        playLockedRattle()
        set((s) => ({ lockedAttempt: { door, seq: s.lockedAttempt.seq + 1 } }))
      },

      // Toasts (AchievementToast shows the first one)
      toastQueue: [],
      // A toast that isn't a room task (the race medal): nothing is counted
      pushToast: (t) => set((s) => ({ toastQueue: [...s.toastQueue, toast(t)] })),
      dismissToast: (id) => set((s) => ({ toastQueue: s.toastQueue.filter((t) => t.id !== id) })),

      recordProgress: (taskId, stepKey = 'done') => {
        const task = TASK_BY_ID[taskId]
        if (!task) return
        const s = get()
        const steps = s.progress[taskId] ?? []
        if (steps.includes(stepKey) || steps.length >= task.target) return
        const nextSteps = [...steps, stepKey]
        const progress = { ...s.progress, [taskId]: nextSteps }
        const d = derive(progress, s.unlockedByCode)
        const toasts = []
        let hasEarnedGateCode = s.hasEarnedGateCode
        if (nextSteps.length >= task.target) {
          // No subtitle on task toasts (the "Achievement unlocked" line was removed 2026-12-31, Vibhu)
          toasts.push(toast({ variant: 'task', title: task.title, countText: `${d.completedCount}/${total}` }))
          if (!hasEarnedGateCode && d.completedCount >= GATE_UNLOCK_THRESHOLD) {
            hasEarnedGateCode = true
            toasts.push(toast({ variant: 'gate', title: 'Main gate unlocked!', subtitle: `Passcode: ${GATE_PASSCODE} (save for next time)`, countText: `${d.completedCount}/${total}` }))
          }
          if (d.completedCount === total) {
            toasts.push(toast({ variant: 'perfect', title: '100% explorer', subtitle: `Every task in EE 305 done`, countText: `${total}/${total}` }))
          }
        }
        set({ progress, ...d, hasEarnedGateCode, toastQueue: [...s.toastQueue, ...toasts] })
      },

      submitGateCode: (input) => {
        const code = String(input ?? '').replace(/\s+/g, '').toUpperCase()
        if (code !== GATE_PASSCODE) return false
        const s = get()
        set({
          unlockedByCode: true,
          ...derive(s.progress, true),
          isGateCodeModalOpen: false,
          toastQueue: [...s.toastQueue, toast({ variant: 'gate', title: 'Gate unlocked', subtitle: 'Open a door and step outside', countText: '' })],
        })
        return true
      },

      resetAchievements: () => {
        set({ ...initial, toastQueue: [] })
        useAchievementStore.persist.clearStorage()
      },
    }),
    {
      name: ACHIEVEMENTS_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ progress: s.progress, unlockedByCode: s.unlockedByCode, hasEarnedGateCode: s.hasEarnedGateCode }),
      merge: (saved, current) => {
        const progress = saved?.progress ?? {}
        const unlockedByCode = !!saved?.unlockedByCode
        return { ...current, progress, unlockedByCode, hasEarnedGateCode: !!saved?.hasEarnedGateCode, ...derive(progress, unlockedByCode) }
      },
    }
  )
)

// Dev-only console helpers (never in the production build: no hidden bypass on the live site)
if (import.meta.env.DEV && typeof window !== 'undefined') {
  window.__unlockRoomGate = () => useAchievementStore.getState().submitGateCode(GATE_PASSCODE)
  window.__resetAchievements = () => useAchievementStore.getState().resetAchievements()
}
