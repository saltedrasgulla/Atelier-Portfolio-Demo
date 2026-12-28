import { useEffect } from 'react'
import { useAchievementStore } from '../store/useAchievementStore'
import { playChime } from '../utils/sfx'

/* Top-centre achievement toasts, one at a time from useAchievementStore.toastQueue, each with a
   synthesized chime (muted with the room music). Click → Achievements panel. */

const DURATION = { task: 3500, gate: 5500, perfect: 5000 }
const LIME = '#c4f59a'
const FONT = "'Amatic SC', Georgia, serif"
const BODY_FONT = "'Nunito', system-ui, sans-serif"

const CSS = `
@keyframes achToastIn {
  from { opacity: 0; transform: translate(-50%, -14px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}`

let lastChimed = 0 // StrictMode runs effects twice in dev: chime once per toast

export default function AchievementToast() {
  const toast = useAchievementStore((s) => s.toastQueue[0])
  const dismissToast = useAchievementStore((s) => s.dismissToast)

  useEffect(() => {
    if (!toast) return
    if (lastChimed !== toast.id) {
      lastChimed = toast.id
      playChime(toast.variant)
    }
    const t = setTimeout(() => dismissToast(toast.id), DURATION[toast.variant] ?? 3500)
    return () => clearTimeout(t)
  }, [toast, dismissToast])

  if (!toast) return null

  const gate = toast.variant !== 'task'
  const icon = toast.variant === 'gate' ? '🔓' : toast.variant === 'perfect' ? '★' : '✓'

  return (
    <button
      key={toast.id}
      onClick={(e) => {
        e.currentTarget.blur()
        dismissToast(toast.id)
        useAchievementStore.getState().openAchievements()
      }}
      style={{
        position: 'fixed',
        top: '18px',
        left: '50%',
        transform: 'translate(-50%, 0)',
        zIndex: 1150,
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        maxWidth: 'calc(100vw - 120px)',
        padding: '9px 18px 10px 14px',
        background: 'rgba(10, 9, 12, 0.94)',
        border: `1.5px solid ${gate ? LIME : 'rgba(255, 255, 255, 0.22)'}`,
        borderRadius: '10px',
        boxShadow: gate ? '0 0 0 3px rgba(216, 178, 74, 0.35), 0 12px 30px rgba(0,0,0,0.5)' : '0 12px 30px rgba(0,0,0,0.5)',
        color: '#f2eee8',
        cursor: 'pointer',
        textAlign: 'left',
        animation: 'achToastIn 0.28s ease-out',
      }}
    >
      <style>{CSS}</style>
      <span
        style={{
          width: '30px',
          height: '30px',
          borderRadius: '50%',
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: toast.variant === 'task' ? LIME : 'rgba(196, 245, 154, 0.15)',
          color: '#16200c',
          fontSize: toast.variant === 'task' ? '17px' : '16px',
          fontWeight: 900,
        }}
      >
        {toast.variant === 'perfect' ? <span style={{ color: '#f5d76e', fontSize: '20px' }}>{icon}</span> : icon}
      </span>
      <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
        <span style={{ fontFamily: BODY_FONT, fontSize: '10.5px', fontWeight: 800, letterSpacing: '1.5px', color: LIME }}>
          {toast.variant === 'task' ? 'ACHIEVEMENT UNLOCKED' : toast.subtitle.toUpperCase()}
        </span>
        <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: '26px', letterSpacing: '2px', lineHeight: 1.05 }}>
          {toast.title.toUpperCase()}
        </span>
      </span>
      {toast.countText && (
        <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: '24px', letterSpacing: '1px', color: '#f2b8b5', marginLeft: '6px', flexShrink: 0 }}>
          {toast.countText}
        </span>
      )}
    </button>
  )
}
