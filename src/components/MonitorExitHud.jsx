import { useEffect, useState } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'
import { KEYCAP_CSS, KEYCAP_SIZE, HUD_EDGE, HUD_GAP } from './keycapStyles'

// ESC keycap + Escape key listener, shown only while zoomed into the monitor or the wall
// mirror (MirrorHud keeps just RETAKE / SAVE). Sits to the right of the speaker keycap
// (MusicToggle) in the top-left HUD row.
const FOCUS_MODES = ['MONITOR_FOCUS', 'MIRROR_FOCUS']

function exitFocus() {
  const st = useElectricalStore.getState()
  if (st.cameraMode === 'MIRROR_FOCUS') st.exitMirrorFocus()
  else if (st.cameraMode === 'MONITOR_FOCUS') st.exitMonitor()
}

export default function MonitorExitHud() {
  const isFocused = useElectricalStore((s) => FOCUS_MODES.includes(s.cameraMode))

  // Keycap looks pressed while Escape is held (same animation as clicking it)
  const [pressed, setPressed] = useState(false)

  // Listeners stay mounted (not tied to isFocused): Escape exits focus immediately, and the
  // keyup still has to arrive afterwards to release the keycap.
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return
      if (!FOCUS_MODES.includes(useElectricalStore.getState().cameraMode)) return
      e.preventDefault()
      setPressed(true)
      if (!e.repeat) exitFocus()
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
  }, [])

  return (
    <>
      <style>{KEYCAP_CSS}</style>
      <button
        className={pressed ? 'keycap is-pressed' : 'keycap'}
        onClick={(e) => {
          e.currentTarget.blur()
          exitFocus()
        }}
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
