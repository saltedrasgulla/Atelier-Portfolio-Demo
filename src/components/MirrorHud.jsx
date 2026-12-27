import { useEffect } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'

/* Bottom-centre buttons while looking in the wall mirror (WallMirror.jsx):
   STEP BACK (or Esc) always; RETAKE + SAVE once a selfie has been taken.
   Same pure-black Amatic SC style as the ENTER ROOM prompt (WorldControls). */

const button = {
  padding: '6px 22px',
  background: '#000000',
  color: '#ffffff',
  border: '1px solid rgba(255, 255, 255, 0.25)',
  borderRadius: '2px',
  fontFamily: "'Amatic SC', cursive",
  fontWeight: 700,
  fontSize: '22px',
  letterSpacing: '3px',
  cursor: 'pointer',
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
  whiteSpace: 'nowrap',
}

export default function MirrorHud() {
  const focused = useElectricalStore((s) => s.cameraMode === 'MIRROR_FOCUS')
  const phase = useElectricalStore((s) => s.mirrorPhase)
  const exitMirrorFocus = useElectricalStore((s) => s.exitMirrorFocus)
  const retake = useElectricalStore((s) => s.retakeMirrorSelfie)
  const save = useElectricalStore((s) => s.saveMirrorSelfie)

  // Esc steps back from the mirror (the monitor's Esc is MonitorExitHud's)
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Escape' || e.repeat) return
      if (useElectricalStore.getState().cameraMode !== 'MIRROR_FOCUS') return
      e.preventDefault()
      exitMirrorFocus()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [exitMirrorFocus])

  const captured = focused && phase === 'CAPTURED'
  // Blur after clicking so Enter / Space never re-press a focused button
  const click = (fn) => (e) => {
    e.currentTarget.blur()
    fn()
  }

  return (
    <div
      style={{
        position: 'fixed',
        left: '50%',
        bottom: '28px',
        transform: `translateX(-50%) translateY(${focused ? 0 : 10}px)`,
        opacity: focused ? 1 : 0,
        pointerEvents: focused ? 'auto' : 'none',
        transition: 'opacity 0.3s ease, transform 0.3s ease',
        zIndex: 150,
        display: 'flex',
        gap: '12px',
      }}
    >
      <button style={button} tabIndex={focused ? 0 : -1} onClick={click(exitMirrorFocus)}>
        STEP BACK · ESC
      </button>
      {captured && (
        <>
          <button style={button} onClick={click(retake)}>
            RETAKE
          </button>
          <button style={button} onClick={click(save)}>
            SAVE
          </button>
        </>
      )}
    </div>
  )
}
