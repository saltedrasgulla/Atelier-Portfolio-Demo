import { useEffect, useState } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'
import { KEYCAP_CSS, KEYCAP_SIZE, HUD_EDGE, HUD_GAP } from './keycapStyles'

// ESC keycap + Escape key listener, shown only while zoomed into the monitor.
// Sits to the right of the speaker keycap (MusicToggle) in the top-left HUD row.
export default function MonitorExitHud() {
  const isFocused = useElectricalStore((s) => s.cameraMode === 'MONITOR_FOCUS')
  const exitMonitor = useElectricalStore((s) => s.exitMonitor)

  // Keycap looks pressed while Escape is held (same animation as clicking it)
  const [pressed, setPressed] = useState(false)

  // Listeners stay mounted (not tied to isFocused): Escape exits focus immediately, and the
  // keyup still has to arrive afterwards to release the keycap.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return
      if (useElectricalStore.getState().cameraMode !== 'MONITOR_FOCUS') return
      setPressed(true)
      if (!e.repeat) exitMonitor()
    }
    const onKeyUp = (e) => {
      if (e.key === 'Escape') setPressed(false)
    }
    const release = () => setPressed(false)
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', release)
    }
  }, [exitMonitor])

  return (
    <>
      <style>{KEYCAP_CSS}</style>
      <button
        className={pressed ? 'keycap is-pressed' : 'keycap'}
        onClick={exitMonitor}
        aria-label="Back to room (Escape)"
        title="Back to room"
        tabIndex={isFocused ? 0 : -1}
        aria-hidden={!isFocused}
        style={{
          top: `${HUD_EDGE}px`,
          left: `${HUD_EDGE + KEYCAP_SIZE + HUD_GAP}px`,
          minWidth: '64px',
          opacity: isFocused ? 1 : 0,
          pointerEvents: isFocused ? 'auto' : 'none',
        }}
      >
        ESC
      </button>
    </>
  )
}
