import { useElectricalStore } from '../store/useElectricalStore'

/* Bottom-centre RETAKE + SAVE buttons once a mirror selfie has been taken (WallMirror.jsx).
   Stepping back is the top-left ESC keycap (MonitorExitHud), same as the monitor.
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
  const retake = useElectricalStore((s) => s.retakeMirrorSelfie)
  const save = useElectricalStore((s) => s.saveMirrorSelfie)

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
        transform: `translateX(-50%) translateY(${captured ? 0 : 10}px)`,
        opacity: captured ? 1 : 0,
        pointerEvents: captured ? 'auto' : 'none',
        transition: 'opacity 0.3s ease, transform 0.3s ease',
        zIndex: 150,
        display: 'flex',
        gap: '12px',
      }}
    >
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
