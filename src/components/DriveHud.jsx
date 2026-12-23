import { useWorldStore } from '../store/useWorldStore'

/* Outside only: minimal pure-black driving-keys hint, bottom-left. Dims once you start
   driving (first throttle press of each outing — useWorldStore.hasDriven). */

const KEYS = [
  ['WASD / ARROWS', 'Drive'],
  ['SPACE', 'Drift'],
  ['SHIFT', 'Boost'],
  ['R', 'Reset'],
  ['M', 'Map'],
]

export default function DriveHud() {
  const outside = useWorldStore((s) => s.worldMode === 'OUTSIDE_ROOM')
  const hasDriven = useWorldStore((s) => s.hasDriven)
  if (!outside) return null

  return (
    <div
      style={{
        position: 'fixed',
        left: '24px',
        bottom: '24px',
        zIndex: 150,
        padding: '6px 16px',
        background: '#000000',
        color: '#ffffff',
        border: '1px solid rgba(255, 255, 255, 0.25)',
        borderRadius: '2px',
        fontFamily: "'Amatic SC', cursive",
        fontWeight: 700,
        fontSize: '20px',
        letterSpacing: '1.5px',
        pointerEvents: 'none',
        opacity: hasDriven ? 0.35 : 1,
        transition: 'opacity 0.8s ease',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
      }}
    >
      {KEYS.map(([key, label], i) => (
        <span key={key}>
          {i > 0 && <span style={{ opacity: 0.45, margin: '0 10px' }}>·</span>}
          {key} <span style={{ opacity: 0.7 }}>{label}</span>
        </span>
      ))}
    </div>
  )
}
