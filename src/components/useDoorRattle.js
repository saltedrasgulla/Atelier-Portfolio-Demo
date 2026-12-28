import { useEffect, useRef } from 'react'
import { useAchievementStore } from '../store/useAchievementStore'

/* Locked-door rattle (room achievements gate): when a locked exit door is clicked,
   useAchievementStore.reportLockedDoor(door) bumps lockedAttempt.seq. The door keeps the time in
   a ref and adds rattleOffset() to its hinge angle inside useFrame (no React state per frame). */

const RATTLE = { amp: 0.03, decay: 9, freq: 55, dur: 0.55 } // rad, 1/s, rad/s, s

export function useDoorRattle(door) {
  const startedAt = useRef(-Infinity)
  useEffect(
    () =>
      useAchievementStore.subscribe((s, p) => {
        if (s.lockedAttempt.seq !== p.lockedAttempt.seq && s.lockedAttempt.door === door) startedAt.current = performance.now()
      }),
    [door]
  )
  return startedAt
}

export function rattleOffset(startedAt) {
  const t = (performance.now() - startedAt) / 1000
  if (t < 0 || t > RATTLE.dur) return 0
  return RATTLE.amp * Math.exp(-t * RATTLE.decay) * Math.sin(t * RATTLE.freq)
}

// Opening a door while the gate is locked → rattle + locked banner instead. Returns true if blocked.
export function blockIfLocked(door) {
  const gate = useAchievementStore.getState()
  if (gate.isGateUnlocked) return false
  gate.reportLockedDoor(door)
  return true
}
