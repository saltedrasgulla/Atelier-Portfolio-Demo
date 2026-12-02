import { useElectricalStore } from '../store/useElectricalStore'

// Bottom-centre controls pill while the ghost cat is out (hidden while zoomed into the monitor)
const key = {
  display: 'inline-block',
  minWidth: '18px',
  padding: '1px 5px',
  margin: '0 2px',
  borderRadius: '4px',
  border: '1px solid rgba(255,255,255,0.25)',
  borderBottomWidth: '2px',
  background: 'rgba(255,255,255,0.08)',
  fontSize: '11px',
  lineHeight: '16px',
  textAlign: 'center',
}

export default function GhostCatHud() {
  const show = useElectricalStore((s) => s.isCatPopped && s.cameraMode !== 'MONITOR_FOCUS')
  if (!show) return null

  return (
    <div
      style={{
        position: 'absolute',
        left: '50%',
        bottom: '22px',
        transform: 'translateX(-50%)',
        zIndex: 1050, // same band as the other HUD overlays (the 3D layers sit below ~100)
        display: 'flex',
        alignItems: 'center',
        gap: '10px',
        padding: '7px 14px',
        borderRadius: '999px',
        background: 'rgba(18, 18, 24, 0.72)',
        border: '1px solid rgba(255,255,255,0.12)',
        color: 'rgba(255,255,255,0.85)',
        fontFamily: "'Nunito', sans-serif",
        fontSize: '12px',
        fontWeight: 600,
        lineHeight: 1.2,
        whiteSpace: 'nowrap',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      <span>
        <span style={key}>←</span>
        <span style={key}>↑</span>
        <span style={key}>↓</span>
        <span style={key}>→</span> Fly
      </span>
      <span style={{ opacity: 0.4 }}>•</span>
      <span>
        <span style={key}>W</span>/<span style={key}>S</span> Up &amp; down
      </span>
    </div>
  )
}
