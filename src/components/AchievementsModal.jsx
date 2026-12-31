import { useEffect, useRef, useState } from 'react'
import { useAchievementStore } from '../store/useAchievementStore'
import { useElectricalStore } from '../store/useElectricalStore'
import { GATE_PASSCODE, GATE_UNLOCK_THRESHOLD, REWARDS, TASKS } from '../data/achievements'

/* Room achievements panel (Bruno Simon–style): counter, 4 reward tiles, the gate code once
   earned, the 10 task rows with progress bars, and Reset. Opened from the trophy button in
   the Sidebar or by clicking a toast. While open it swallows the game's shortcuts; Esc closes.
   Look since 2026-12-31 (Vibhu: match the room): hand-lettered Amatic SC titles + Dosis text like the
   dialogue box, pastel green instead of lime, square-cornered buttons / thin progress bars,
   pastel reward tiles, no ✓ on finished tasks. */

const GREEN = '#cce6b3' // pastel green (was lime #c4f59a)
const GREEN_TEXT = '#d8ecc6' // green text on the dark card (was #d4f79e)
const GREEN_INK = '#1f2a14' // text on a green fill
const PINK = '#f2b8b5'
const TEXT = '#f2eee8'
const MUTED = 'rgba(242, 238, 232, 0.6)'
const TITLE_FONT = "'Amatic SC', Georgia, serif"
const BODY_FONT = "'Dosis', system-ui, sans-serif" // self-hosted 500 + 700 only (was Nunito)
const total = TASKS.length

export default function AchievementsModal() {
  const isOpen = useAchievementStore((s) => s.isAchievementsOpen)
  if (!isOpen) return null
  return <Panel />
}

function Panel() {
  const close = useAchievementStore((s) => s.closeAchievements)
  const progress = useAchievementStore((s) => s.progress)
  const completedCount = useAchievementStore((s) => s.completedCount)
  const isGateUnlocked = useAchievementStore((s) => s.isGateUnlocked)
  const resetAchievements = useAchievementStore((s) => s.resetAchievements)
  const [confirmReset, setConfirmReset] = useState(false)
  const [copied, setCopied] = useState(false)
  const copyTimer = useRef(null)

  // Swallow every game shortcut while open (they all listen on window); Esc closes
  useEffect(() => {
    const onKey = (e) => {
      e.stopPropagation()
      if (e.type === 'keydown' && e.key === 'Escape') {
        e.preventDefault()
        useAchievementStore.getState().closeAchievements()
      }
    }
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('keyup', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('keyup', onKey, true)
      clearTimeout(copyTimer.current)
    }
  }, [])

  // Leo / Mr. Koal comment each time the panel opens (2026-12-31; lines in dialogues.js). StrictMode's
  // second run doesn't restart it: triggerDialogue ignores the exchange that's already playing.
  useEffect(() => {
    const key = useAchievementStore.getState().isGateUnlocked ? 'achievementsDone' : 'achievements'
    useElectricalStore.getState().triggerDialogue(key)
  }, [])

  const copyCode = () => {
    const done = () => {
      setCopied(true)
      clearTimeout(copyTimer.current)
      copyTimer.current = setTimeout(() => setCopied(false), 1600)
    }
    if (navigator.clipboard?.writeText) navigator.clipboard.writeText(GATE_PASSCODE).then(done, done)
    else done()
  }

  return (
    <div
      onClick={close}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.55)',
        backdropFilter: 'blur(4px)',
        WebkitBackdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
        fontFamily: BODY_FONT,
        fontWeight: 500,
      }}
    >
      <div
        role="dialog"
        aria-label="Achievements"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: 'min(580px, 92vw)', // wider so it doesn't look squeezed (Vibhu, 2026-12-31; was 480)
          maxHeight: '82vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'rgba(20, 18, 24, 0.94)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '6px', // like the dialogue box (was 14 px)
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.6)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          color: TEXT,
          textAlign: 'left',
          boxSizing: 'border-box',
          overflow: 'hidden',
        }}
      >
        <button
          onClick={close}
          aria-label="Close achievements"
          style={{
            position: 'absolute',
            top: '10px',
            right: '12px',
            width: '32px',
            height: '32px',
            background: 'transparent',
            border: 'none',
            color: 'rgba(242, 238, 232, 0.7)',
            fontSize: '24px',
            lineHeight: 1,
            cursor: 'pointer',
          }}
        >
          ×
        </button>

        {/* Header */}
        <div style={{ padding: '22px 24px 0' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: '14px', flexWrap: 'wrap' }}>
            <h2 style={{ margin: 0, fontFamily: TITLE_FONT, fontWeight: 700, fontSize: '46px', letterSpacing: '3px', lineHeight: 1, color: TEXT }}>
              ACHIEVEMENTS
            </h2>
            <span style={{ fontFamily: TITLE_FONT, fontWeight: 700, fontSize: '30px', letterSpacing: '2px', color: PINK }}>
              {completedCount} / {total}
            </span>
          </div>
          {/* (The UNLOCK GATE AT 7 / GATE UNLOCKED badge under the title was removed 2026-12-31, Vibhu:
              the footer already says how many tasks open the doors, and the gate code box shows once open.) */}

          {/* Gate code, once the gate is open */}
          {isGateUnlocked && (
            <div
              style={{
                marginTop: '14px',
                padding: '10px 12px',
                border: `1px solid ${GREEN}`,
                background: 'rgba(204, 230, 179, 0.08)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <span style={{ fontFamily: TITLE_FONT, fontWeight: 700, fontSize: '24px', letterSpacing: '2px', color: GREEN_TEXT }}>
                  MAIN GATE CODE: {GATE_PASSCODE}
                </span>
                <button
                  onClick={copyCode}
                  style={{
                    padding: '4px 12px',
                    border: `1px solid ${GREEN}`,
                    background: copied ? GREEN : 'transparent',
                    color: copied ? GREEN_INK : GREEN,
                    fontFamily: BODY_FONT,
                    fontWeight: 700,
                    fontSize: '12.5px',
                    letterSpacing: '1px',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {copied ? 'Copied!' : 'COPY'}
                </button>
              </div>
              <div style={{ marginTop: '2px', fontSize: '13.5px', color: 'rgba(242, 238, 232, 0.65)' }}>
                Use this code next time to unlock the gate right away.
              </div>
            </div>
          )}
        </div>

        {/* Tasks */}
        <div
          style={{
            marginTop: '14px',
            padding: '0 24px',
            overflowY: 'auto',
            flex: 1,
            minHeight: 0,
            scrollbarWidth: 'thin', // slim, dark scrollbar instead of the grey system one
            scrollbarColor: 'rgba(242, 238, 232, 0.25) transparent',
          }}
        >
          {TASKS.map((t) => (
            <TaskRow key={t.id} task={t} count={Math.min(progress[t.id]?.length ?? 0, t.target)} />
          ))}

          {/* Rewards: at the very bottom of the scroll list (Vibhu, 2026-12-31; was in the header above the tasks) */}
          <div style={{ marginTop: '16px', fontFamily: TITLE_FONT, fontSize: '28px', fontWeight: 700, letterSpacing: '2px', lineHeight: 1, color: 'rgba(242, 238, 232, 0.7)' }}>
            REWARDS
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 72px))', gap: '16px', margin: '8px 0 16px' }}>
            {REWARDS.map((r) => (
              <RewardTile key={r.at} reward={r} unlocked={r.gate ? isGateUnlocked : completedCount >= r.at} />
            ))}
          </div>
        </div>

        {/* Footer */}
        <div
          style={{
            padding: '12px 24px 16px',
            borderTop: '1px solid rgba(255, 255, 255, 0.08)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '12px',
          }}
        >
          <span style={{ fontSize: '14px', color: isGateUnlocked ? GREEN_TEXT : 'rgba(242, 238, 232, 0.7)' }}>
            {isGateUnlocked
              ? 'Doors unlocked — step outside to explore campus!'
              : `Complete any ${GATE_UNLOCK_THRESHOLD} tasks`}
          </span>
          {confirmReset ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              <span style={{ fontSize: '13px', color: 'rgba(242, 238, 232, 0.7)' }}>Reset all?</span>
              <button
                onClick={() => {
                  resetAchievements()
                  setConfirmReset(false)
                }}
                style={smallBtn(PINK, true)}
              >
                YES
              </button>
              <button onClick={() => setConfirmReset(false)} style={smallBtn('rgba(242, 238, 232, 0.5)')}>
                NO
              </button>
            </span>
          ) : (
            <button onClick={() => setConfirmReset(true)} style={smallBtn('rgba(242, 238, 232, 0.45)')}>
              Reset
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

function TaskRow({ task, count }) {
  const done = count >= task.target
  const frac = count / task.target
  return (
    <div style={{ padding: '10px 0', borderBottom: '1px solid rgba(255, 255, 255, 0.06)' }}>
      <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '10px' }}>
        <span style={{ fontFamily: TITLE_FONT, fontWeight: 700, fontSize: '26px', letterSpacing: '0.5px', lineHeight: 1.1, color: done ? GREEN_TEXT : TEXT }}>
          {task.title}
        </span>
        <span style={{ fontWeight: 700, fontSize: '14px', color: done ? GREEN : MUTED, flexShrink: 0 }}>
          {count}/{task.target}
        </span>
      </div>
      <div style={{ fontSize: '14px', color: MUTED, marginTop: '1px' }}>{task.description}</div>
      {/* Thin square-ended bar (was 8 px, rounded) */}
      <div style={{ marginTop: '8px', height: '4px', background: 'rgba(255, 255, 255, 0.08)', overflow: 'hidden' }}>
        <div
          style={{
            width: `${frac * 100}%`,
            height: '100%',
            background: done ? GREEN : PINK,
            transition: 'width 0.4s ease',
          }}
        />
      </div>
    </div>
  )
}

function RewardTile({ reward, unlocked }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '3px' }}>
      <div
        style={{
          width: '100%',
          aspectRatio: '1 / 1',
          borderRadius: '6px',
          background: unlocked ? reward.bg : 'rgba(255, 255, 255, 0.05)',
          border: `1px solid ${unlocked ? 'rgba(255, 255, 255, 0.25)' : 'rgba(255, 255, 255, 0.1)'}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          boxShadow: unlocked ? '0 6px 18px rgba(0, 0, 0, 0.35)' : 'none',
        }}
      >
        <RewardIcon reward={reward} unlocked={unlocked} />
      </div>
      <span style={{ fontSize: '13px', fontWeight: 700, color: unlocked ? TEXT : 'rgba(242, 238, 232, 0.45)' }}>
        {reward.at}/{total}
      </span>
      <span style={{ fontSize: '12px', lineHeight: 1.15, textAlign: 'center', minHeight: '26px', color: unlocked ? 'rgba(242, 238, 232, 0.85)' : 'rgba(242, 238, 232, 0.4)' }}>
        {reward.name}
      </span>
    </div>
  )
}

function RewardIcon({ reward, unlocked }) {
  const common = { width: '46%', height: '46%', viewBox: '0 0 24 24', 'aria-hidden': true }
  if (!unlocked) {
    return (
      <svg {...common} fill="none" stroke="rgba(242, 238, 232, 0.45)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
      </svg>
    )
  }
  if (reward.star) {
    return (
      <svg {...common} fill="#f6d77a" stroke="#8a6a24" strokeWidth="1" strokeLinejoin="round">
        <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.3L12 17.1l-5.7 3.1 1.2-6.3L2.8 9.5l6.4-.8z" />
      </svg>
    )
  }
  if (reward.gate) {
    return (
      <svg {...common} fill="none" stroke="#2c3a1c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="8" cy="12" r="4" />
        <path d="M12 12h9M18 12v3M21 12v2" />
      </svg>
    )
  }
  if (reward.at === 2) {
    // Room Newbie: a door
    return (
      <svg {...common} fill="none" stroke="#5a3418" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 21V4h12v17M3 21h18" />
        <circle cx="15" cy="12.5" r="0.9" fill="#5a3418" />
      </svg>
    )
  }
  // Curious Mind: a magnifier
  return (
    <svg {...common} fill="none" stroke="#2f3a5e" strokeWidth="2" strokeLinecap="round">
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5.5 5.5" />
    </svg>
  )
}

function smallBtn(color, filled = false) {
  return {
    padding: '3px 10px',
    borderRadius: 0, // square like the gate badge (was a pill)
    border: `1px solid ${color}`,
    background: filled ? color : 'transparent',
    color: filled ? '#1a1416' : color,
    fontFamily: BODY_FONT,
    fontWeight: 700,
    fontSize: '12.5px',
    letterSpacing: '1px',
    cursor: 'pointer',
  }
}
