import { useEffect } from 'react'
import { useAchievementStore } from '../store/useAchievementStore'
import { playChime } from '../utils/sfx'

/* Top-centre achievement toasts, one at a time from useAchievementStore.toastQueue, each with a
   synthesized chime (muted with the room music). Click → Achievements panel.
   Look (2026-12-31, Vibhu's reference screenshot): flat dark card with square corners, the title in
   big lime Amatic SC (as written, not upper-cased), a thin lime timer bar along the top edge that
   shrinks toward the right while the toast is up; small grey subtitle on the gate / 100 %
   toasts only (the passcode lives there; task toasts have none since 2026-12-31) and the n/10 count. Was a rounded 10 px pill with a border + round ✓ icon. */

const DURATION = { task: 3500, gate: 5500, perfect: 5000, medal: 4500 }
const LIME = '#c4f59a'
const CARD_BG = 'rgba(30, 26, 34, 0.97)' // dark plum-black, like the reference
// Size of the whole toast (text, padding, gaps, bar); 0.85 since 2026-12-31 (Vibhu: "0.85× everything")
const SCALE = 0.85
const px = (n) => `${+(n * SCALE).toFixed(2)}px`
const FONT = "'Amatic SC', Georgia, serif"
const BODY_FONT = "'Nunito', system-ui, sans-serif"

const CSS = `
@keyframes achToastIn {
  from { opacity: 0; transform: translate(-50%, -14px); }
  to { opacity: 1; transform: translate(-50%, 0); }
}
@keyframes achToastTimer {
  from { transform: scaleX(1); }
  to { transform: scaleX(0); }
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

  const duration = DURATION[toast.variant] ?? 3500

  return (
    <button
      key={toast.id}
      onClick={(e) => {
        e.currentTarget.blur()
        dismissToast(toast.id)
        if (toast.variant !== 'medal') useAchievementStore.getState().openAchievements() // the race medal isn't in the panel
      }}
      style={{
        position: 'fixed',
        top: '18px',
        left: '50%',
        transform: 'translate(-50%, 0)',
        zIndex: 1150,
        display: 'flex',
        alignItems: 'center',
        gap: px(22),
        minWidth: `min(${px(340)}, calc(100vw - 120px))`,
        maxWidth: 'calc(100vw - 120px)',
        padding: `${px(12)} ${px(24)} ${px(11)} ${px(20)}`,
        background: CARD_BG,
        border: 'none',
        borderRadius: 0,
        boxShadow: `0 ${px(12)} ${px(30)} rgba(0, 0, 0, 0.45)`,
        color: LIME,
        cursor: 'pointer',
        textAlign: 'left',
        overflow: 'hidden',
        animation: 'achToastIn 0.28s ease-out',
      }}
    >
      <style>{CSS}</style>

      {/* Timer bar along the top edge, shrinking toward the right */}
      <span
        aria-hidden
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          height: px(3),
          background: LIME,
          transformOrigin: 'right',
          animation: `achToastTimer ${duration}ms linear forwards`,
        }}
      />

      <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
        <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: px(38), letterSpacing: px(1), lineHeight: 1.05 }}>
          {toast.title}
        </span>
        {toast.subtitle && (
          <span style={{ fontFamily: BODY_FONT, fontSize: px(12), fontWeight: 600, letterSpacing: px(0.3), color: 'rgba(255, 255, 255, 0.55)', marginTop: px(2) }}>
            {toast.subtitle}
          </span>
        )}
      </span>
      {toast.countText && (
        <span style={{ fontFamily: FONT, fontWeight: 700, fontSize: px(26), letterSpacing: px(1), color: 'rgba(255, 255, 255, 0.55)', flexShrink: 0 }}>
          {toast.countText}
        </span>
      )}
    </button>
  )
}
