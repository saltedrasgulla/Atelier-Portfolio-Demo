import { useEffect, useState } from 'react'
import { useAchievementStore } from '../store/useAchievementStore'
import { useWorldStore } from '../store/useWorldStore'
import { GATE_UNLOCK_THRESHOLD } from '../data/achievements'

/* Bottom-centre black banner shown when a locked exit door is clicked (lockedAttempt.seq bumps).
   Hides ~5 s after the last attempt unless hovered; VIEW TASKS opens the Achievements panel,
   ENTER CODE the gate code keypad. Only in the room, only while the gate is still locked. */

const SHOW_MS = 5000
const FONT = "'Amatic SC', Georgia, serif"

export default function LockedGateBanner() {
  const seq = useAchievementStore((s) => s.lockedAttempt.seq)
  const completedCount = useAchievementStore((s) => s.completedCount)
  const isGateUnlocked = useAchievementStore((s) => s.isGateUnlocked)
  const inRoom = useWorldStore((s) => s.worldMode === 'IN_ROOM')
  const [dismissedSeq, setDismissedSeq] = useState(0)
  const [hovered, setHovered] = useState(false)

  const visible = seq > dismissedSeq && inRoom && !isGateUnlocked

  useEffect(() => {
    if (!visible || hovered) return
    const t = setTimeout(() => setDismissedSeq(seq), SHOW_MS)
    return () => clearTimeout(t)
  }, [visible, hovered, seq])

  if (!visible) return null

  const left = Math.max(0, GATE_UNLOCK_THRESHOLD - completedCount)
  const hide = () => {
    setDismissedSeq(seq)
    setHovered(false)
  }

  return (
    <div
      role="status"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        position: 'fixed',
        bottom: '28px',
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 150,
        display: 'flex',
        alignItems: 'center',
        gap: '16px',
        flexWrap: 'wrap',
        justifyContent: 'center',
        maxWidth: 'calc(100vw - 120px)',
        padding: '10px 18px',
        background: '#000000',
        border: '1px solid rgba(255, 255, 255, 0.25)',
        borderRadius: '2px',
        color: '#ffffff',
        fontFamily: FONT,
        fontWeight: 700,
        userSelect: 'none',
      }}
    >
      <span style={{ fontSize: '24px', letterSpacing: '3px', whiteSpace: 'nowrap' }}>
        🔒 GATE LOCKED · COMPLETE {left} MORE {left === 1 ? 'TASK' : 'TASKS'} ({completedCount}/{GATE_UNLOCK_THRESHOLD})
      </span>
      <span style={{ display: 'flex', gap: '8px' }}>
        <button
          onClick={(e) => {
            e.currentTarget.blur()
            hide()
            useAchievementStore.getState().openAchievements()
          }}
          style={pill}
        >
          VIEW TASKS
        </button>
        <button
          onClick={(e) => {
            e.currentTarget.blur()
            hide()
            useAchievementStore.getState().openGateCodeModal()
          }}
          style={pill}
        >
          ENTER CODE
        </button>
      </span>
    </div>
  )
}

const pill = {
  padding: '3px 14px',
  borderRadius: '999px',
  border: '1px solid rgba(255, 255, 255, 0.55)',
  background: 'transparent',
  color: '#ffffff',
  fontFamily: FONT,
  fontWeight: 700,
  fontSize: '19px',
  letterSpacing: '2px',
  cursor: 'pointer',
}
