import { useEffect } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'

// "← Back to Room" pill + Escape key, shown only while zoomed into the monitor
export default function MonitorExitHud() {
  const isFocused = useElectricalStore((s) => s.cameraMode === 'MONITOR_FOCUS')
  const exitMonitor = useElectricalStore((s) => s.exitMonitor)

  useEffect(() => {
    if (!isFocused) return
    const onKey = (e) => {
      if (e.key === 'Escape') exitMonitor()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isFocused, exitMonitor])

  return (
    <button
      onClick={exitMonitor}
      tabIndex={isFocused ? 0 : -1}
      aria-hidden={!isFocused}
      style={{
        position: 'absolute',
        top: '20px',
        left: '20px',
        zIndex: 200,
        padding: '9px 16px',
        borderRadius: '999px',
        border: '1px solid rgba(255, 255, 255, 0.18)',
        background: 'rgba(20, 20, 22, 0.72)',
        backdropFilter: 'blur(14px)',
        WebkitBackdropFilter: 'blur(14px)',
        boxShadow: '0 10px 28px rgba(0, 0, 0, 0.45)',
        color: 'rgba(245, 245, 245, 0.92)',
        fontFamily: 'Georgia, serif',
        fontSize: '13px',
        letterSpacing: '0.3px',
        cursor: 'pointer',
        opacity: isFocused ? 1 : 0,
        transform: isFocused ? 'translateY(0)' : 'translateY(-8px)',
        pointerEvents: isFocused ? 'auto' : 'none',
        transition: 'opacity 0.35s ease, transform 0.35s ease',
      }}
    >
      ← Back to Room <span style={{ opacity: 0.55 }}>(Esc)</span>
    </button>
  )
}
