import { useEffect, useRef, useState } from 'react'
import { useAchievementStore } from '../store/useAchievementStore'
import { GATE_PASSCODE, GATE_UNLOCK_THRESHOLD, REWARDS, TASKS } from '../data/achievements'

/* Room achievements panel (Bruno Simon–style): counter, 4 reward tiles, the gate code once
   earned, the 10 task rows with progress bars, and Reset. Opened from the trophy button in
   the Sidebar or by clicking a toast. While open it swallows the game's shortcuts; Esc closes. */

const LIME = '#c4f59a'
const LIME_TEXT = '#d4f79e'
const PINK = '#f2b8b5'
const TEXT = '#f2eee8'
const TITLE_FONT = "'Amatic SC', Georgia, serif"
const BODY_FONT = "'Nunito', system-ui, sans-serif"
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
      }}
    >
      <div
        role="dialog"
        aria-label="Achievements"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: 'min(480px, 92vw)',
          maxHeight: '82vh',
          display: 'flex',
          flexDirection: 'column',
          background: 'rgba(20, 18, 24, 0.94)',
          border: '1px solid rgba(255, 255, 255, 0.12)',
          borderRadius: '14px',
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
          <div style={{ marginTop: '8px' }}>
            <span
              style={{
                display: 'inline-block',
                padding: '3px 10px',
                borderRadius: '999px',
                fontSize: '11px',
                fontWeight: 800,
                letterSpacing: '1px',
                color: isGateUnlocked ? '#16200c' : LIME,
                background: isGateUnlocked ? LIME : 'transparent',
                border: `1px solid ${LIME}`,
              }}
            >
              {isGateUnlocked ? '✓ GATE UNLOCKED' : `UNLOCK GATE AT ${GATE_UNLOCK_THRESHOLD}`}
            </span>
          </div>

          {/* Rewards */}
          <div style={{ marginTop: '18px', fontSize: '11px', fontWeight: 800, letterSpacing: '2px', color: 'rgba(242, 238, 232, 0.55)' }}>
            REWARDS
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 72px))', gap: '16px', marginTop: '8px' }}>
            {REWARDS.map((r) => (
              <RewardTile key={r.at} reward={r} unlocked={r.gate ? isGateUnlocked : completedCount >= r.at} />
            ))}
          </div>

          {/* Gate code, once the gate is open */}
          {isGateUnlocked && (
            <div
              style={{
                marginTop: '14px',
                padding: '10px 12px',
                borderRadius: '10px',
                border: `1px solid ${LIME}`,
                background: 'rgba(196, 245, 154, 0.08)',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '10px' }}>
                <span style={{ fontFamily: TITLE_FONT, fontWeight: 700, fontSize: '24px', letterSpacing: '2px', color: LIME_TEXT }}>
                  MAIN GATE CODE: {GATE_PASSCODE}
                </span>
                <button
                  onClick={copyCode}
                  style={{
                    padding: '4px 12px',
                    borderRadius: '999px',
                    border: `1px solid ${LIME}`,
                    background: copied ? LIME : 'transparent',
                    color: copied ? '#16200c' : LIME,
                    fontFamily: BODY_FONT,
                    fontWeight: 800,
                    fontSize: '11px',
                    letterSpacing: '1px',
                    cursor: 'pointer',
                    flexShrink: 0,
                  }}
                >
                  {copied ? 'Copied!' : 'COPY'}
                </button>
              </div>
              <div style={{ marginTop: '2px', fontSize: '12px', color: 'rgba(242, 238, 232, 0.65)' }}>
                Use this code next time to unlock the gate right away.
              </div>
            </div>
          )}
        </div>

        {/* Tasks */}
        <div style={{ marginTop: '14px', padding: '0 24px', overflowY: 'auto', flex: 1, minHeight: 0 }}>
          {TASKS.map((t) => (
            <TaskRow key={t.id} task={t} count={Math.min(progress[t.id]?.length ?? 0, t.target)} />
          ))}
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
          <span style={{ fontSize: '12.5px', color: isGateUnlocked ? LIME_TEXT : 'rgba(242, 238, 232, 0.7)' }}>
            {isGateUnlocked
              ? 'Doors unlocked — step outside to explore campus!'
              : `Complete any ${GATE_UNLOCK_THRESHOLD} tasks to unlock the hostel doors`}
          </span>
          {confirmReset ? (
            <span style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              <span style={{ fontSize: '11px', color: 'rgba(242, 238, 232, 0.7)' }}>Reset all?</span>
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
        <span style={{ fontWeight: 800, fontSize: '15px', color: done ? LIME_TEXT : TEXT }}>{task.title}</span>
        <span style={{ fontWeight: 800, fontSize: '12px', color: done ? LIME : 'rgba(242, 238, 232, 0.6)', flexShrink: 0 }}>
          {done ? `✓ ${task.target}/${task.target}` : `${count}/${task.target}`}
        </span>
      </div>
      <div style={{ fontSize: '12.5px', color: 'rgba(242, 238, 232, 0.6)', marginTop: '2px' }}>{task.description}</div>
      <div style={{ marginTop: '7px', height: '8px', borderRadius: '4px', background: 'rgba(255, 255, 255, 0.08)', overflow: 'hidden' }}>
        <div
          style={{
            width: `${frac * 100}%`,
            height: '100%',
            borderRadius: '4px',
            background: done ? LIME : PINK,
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
          borderRadius: '10px',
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
      <span style={{ fontSize: '11px', fontWeight: 800, color: unlocked ? TEXT : 'rgba(242, 238, 232, 0.45)' }}>
        {reward.at}/{total}
      </span>
      <span style={{ fontSize: '10.5px', lineHeight: 1.15, textAlign: 'center', minHeight: '24px', color: unlocked ? 'rgba(242, 238, 232, 0.85)' : 'rgba(242, 238, 232, 0.4)' }}>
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
      <svg {...common} fill="#f5d76e" stroke="#fff3c4" strokeWidth="0.8" strokeLinejoin="round">
        <path d="M12 2.8l2.8 5.9 6.4.8-4.7 4.4 1.2 6.3L12 17.1l-5.7 3.1 1.2-6.3L2.8 9.5l6.4-.8z" />
      </svg>
    )
  }
  if (reward.gate) {
    return (
      <svg {...common} fill="none" stroke="#1f2a10" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="8" cy="12" r="4" />
        <path d="M12 12h9M18 12v3M21 12v2" />
      </svg>
    )
  }
  if (reward.at === 2) {
    // Room Newbie: a door
    return (
      <svg {...common} fill="none" stroke="#3a1a06" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 21V4h12v17M3 21h18" />
        <circle cx="15" cy="12.5" r="0.9" fill="#3a1a06" />
      </svg>
    )
  }
  // Curious Mind: a magnifier
  return (
    <svg {...common} fill="none" stroke="#eef2ff" strokeWidth="2" strokeLinecap="round">
      <circle cx="10.5" cy="10.5" r="6" />
      <path d="M15 15l5.5 5.5" />
    </svg>
  )
}

function smallBtn(color, filled = false) {
  return {
    padding: '3px 10px',
    borderRadius: '999px',
    border: `1px solid ${color}`,
    background: filled ? color : 'transparent',
    color: filled ? '#1a1416' : color,
    fontFamily: BODY_FONT,
    fontWeight: 800,
    fontSize: '11px',
    letterSpacing: '0.5px',
    cursor: 'pointer',
  }
}
