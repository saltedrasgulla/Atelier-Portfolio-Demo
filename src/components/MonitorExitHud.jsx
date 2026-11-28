import { useEffect } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'

// Keyboard-key look: slight rounding, thicker bottom "wall", presses down on click
const KEYCAP_CSS = `
.esc-keycap {
  position: absolute;
  top: 20px;
  left: 20px;
  z-index: 200;
  min-width: 64px;
  height: 52px;
  padding: 0 14px 4px;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-bottom-width: 5px;
  border-bottom-color: rgba(0, 0, 0, 0.55);
  background: linear-gradient(180deg, rgba(48, 49, 54, 0.92) 0%, rgba(22, 23, 26, 0.92) 100%);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    0 8px 20px rgba(0, 0, 0, 0.45);
  color: rgba(245, 245, 245, 0.92);
  font-family: 'Amatic SC', cursive;
  font-weight: 700;
  font-size: 28px;
  line-height: 1;
  letter-spacing: 1px;
  cursor: pointer;
  transition: opacity 0.35s ease, transform 0.08s ease, border-bottom-width 0.08s ease;
}
.esc-keycap:hover { background: linear-gradient(180deg, rgba(58, 59, 64, 0.94) 0%, rgba(28, 29, 33, 0.94) 100%); }
.esc-keycap:active {
  transform: translateY(3px);
  border-bottom-width: 2px;
}
`

// ESC keycap + Escape key listener, shown only while zoomed into the monitor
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
    <>
      <style>{KEYCAP_CSS}</style>
      <button
        className="esc-keycap"
        onClick={exitMonitor}
        aria-label="Back to room (Escape)"
        title="Back to room"
        tabIndex={isFocused ? 0 : -1}
        aria-hidden={!isFocused}
        style={{
          opacity: isFocused ? 1 : 0,
          pointerEvents: isFocused ? 'auto' : 'none',
        }}
      >
        ESC
      </button>
    </>
  )
}
