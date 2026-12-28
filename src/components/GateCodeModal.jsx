import { useEffect, useState } from 'react'
import { useAchievementStore } from '../store/useAchievementStore'
import { GATE_UNLOCK_THRESHOLD } from '../data/achievements'

/* Main gate code entry (opened from the locked-door banner): same translucent dark keypad as the
   book PIN screen. The code has letters (EE305), so the keypad has an E key and the physical
   keyboard takes letters + digits. Enter submits, Backspace deletes, Esc closes; wrong → shake +
   "WRONG CODE". While open it swallows the game's shortcuts. */

const FONT = "'Amatic SC', Georgia, serif"
const MAX_LEN = 8
const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'E', '0', '⌫']

const SHAKE_CSS = `
@keyframes gateShake {
  0%, 100% { transform: translateX(0); }
  20% { transform: translateX(-10px); }
  40% { transform: translateX(9px); }
  60% { transform: translateX(-6px); }
  80% { transform: translateX(4px); }
}`

export default function GateCodeModal() {
  const isOpen = useAchievementStore((s) => s.isGateCodeModalOpen)
  if (!isOpen) return null
  return <Keypad />
}

function Keypad() {
  const close = useAchievementStore((s) => s.closeGateCodeModal)
  const [code, setCode] = useState('')
  const [error, setError] = useState(false)
  const [shakeSeq, setShakeSeq] = useState(0)

  const type = (ch) => {
    setError(false)
    setCode((c) => (c.length >= MAX_LEN ? c : c + ch))
  }
  const back = () => {
    setError(false)
    setCode((c) => c.slice(0, -1))
  }
  const submit = () => {
    if (!code) return
    if (useAchievementStore.getState().submitGateCode(code)) return // closes the modal
    setError(true)
    setCode('')
    setShakeSeq((n) => n + 1)
  }
  // Keyboard: letters / digits type, Backspace, Enter, Esc. Swallowed so no game shortcut fires.
  useEffect(() => {
    const onKey = (e) => {
      e.stopPropagation()
      if (e.type !== 'keydown' || e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key === 'Escape') {
        e.preventDefault()
        useAchievementStore.getState().closeGateCodeModal()
      } else if (e.key === 'Enter') {
        e.preventDefault() // never "clicks" a focused keypad button as well
        submit()
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        back()
      } else if (/^[a-z0-9]$/i.test(e.key)) {
        e.preventDefault()
        type(e.key.toUpperCase())
      }
    }
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('keyup', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('keyup', onKey, true)
    }
  })

  return (
    <div
      onClick={close}
      style={{
        position: 'fixed',
        inset: 0,
        background: 'rgba(0, 0, 0, 0.55)',
        backdropFilter: 'blur(5px)',
        WebkitBackdropFilter: 'blur(5px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1001,
      }}
    >
      <style>{SHAKE_CSS}</style>
      <div
        key={shakeSeq}
        role="dialog"
        aria-label="Enter main gate code"
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          width: '360px',
          maxWidth: '92vw',
          padding: '24px 24px 22px',
          background: 'rgba(20, 20, 22, 0.72)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          border: '1px solid rgba(255, 255, 255, 0.16)',
          borderRadius: '14px',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '16px',
          boxSizing: 'border-box',
          animation: shakeSeq ? 'gateShake 0.42s ease' : 'none',
        }}
      >
        <button
          onClick={close}
          aria-label="Close"
          style={{
            position: 'absolute',
            top: '8px',
            right: '10px',
            background: 'transparent',
            border: 'none',
            color: 'rgba(255, 255, 255, 0.65)',
            fontSize: '24px',
            lineHeight: 1,
            cursor: 'pointer',
          }}
        >
          ×
        </button>

        <div style={{ fontFamily: FONT, fontWeight: 700, fontSize: '30px', letterSpacing: '3px', color: '#f5f5f5', lineHeight: 1 }}>
          MAIN GATE CODE
        </div>

        <div
          style={{
            width: '100%',
            height: '58px',
            background: 'rgba(42, 42, 46, 0.72)',
            border: `1.5px solid ${error ? 'rgba(255, 90, 90, 0.8)' : 'rgba(255, 255, 255, 0.32)'}`,
            borderRadius: '8px',
            color: error ? '#ff9999' : '#f5f5f5',
            fontSize: '32px',
            letterSpacing: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontFamily: FONT,
            fontWeight: 700,
          }}
        >
          {error ? (
            'WRONG CODE'
          ) : code ? (
            code
          ) : (
            <span style={{ fontSize: '18px', letterSpacing: '0.5px', color: 'rgba(245, 245, 245, 0.45)' }}>
              earned at {GATE_UNLOCK_THRESHOLD} tasks
            </span>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 64px)', gap: '10px' }}>
          {KEYS.map((k) => (
            <button
              key={k}
              onClick={(e) => {
                e.currentTarget.blur()
                if (k === '⌫') back()
                else type(k)
              }}
              style={keyStyle(k === '⌫' ? 'rgba(16, 16, 18, 0.88)' : 'rgba(68, 68, 72, 0.78)')}
            >
              {k}
            </button>
          ))}
        </div>

        <button
          onClick={(e) => {
            e.currentTarget.blur()
            submit()
          }}
          style={{ ...keyStyle('rgba(16, 16, 18, 0.88)'), width: '212px', height: '50px', fontSize: '28px', letterSpacing: '3px' }}
        >
          UNLOCK
        </button>
      </div>
    </div>
  )
}

function keyStyle(bg) {
  return {
    height: '58px',
    background: bg,
    border: '1.5px solid rgba(255, 255, 255, 0.35)',
    borderRadius: '8px',
    color: '#ffffff',
    fontSize: '34px',
    fontFamily: FONT,
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  }
}
