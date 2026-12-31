import { useEffect, useRef } from 'react'
import { useWorldStore, cartTelemetry } from '../store/useWorldStore'

/* Outside only: minimal pure-black driving-keys hint, bottom-left. Dims once you start
   driving (first throttle press of each outing — useWorldStore.hasDriven); the gear stays bright. */

const KEYS = [
  ['WASD / ARROWS', 'Drive'],
  ['SPACE', 'Drift'],
  ['SHIFT', 'Boost'],
  ['R', 'Reset'],
  ['M', 'Map'],
]

const CHIP = {
  padding: '6px 16px',
  background: '#000000',
  color: '#ffffff',
  border: '1px solid rgba(255, 255, 255, 0.25)',
  borderRadius: '2px',
  fontFamily: "'Amatic SC', cursive",
  fontWeight: 700,
  fontSize: '20px',
  letterSpacing: '1.5px',
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.3)',
}

// Current gear, straight from cartTelemetry into the DOM (no React state)
function Gear() {
  const ref = useRef()
  useEffect(() => {
    const id = setInterval(() => {
      if (ref.current && ref.current.textContent !== cartTelemetry.gear) ref.current.textContent = cartTelemetry.gear
    }, 80)
    return () => clearInterval(id)
  }, [])
  return (
    <span style={{ display: 'inline-block', width: '0.7em', textAlign: 'center' }} ref={ref}>
      N
    </span>
  )
}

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
        display: 'flex',
        gap: '8px',
        pointerEvents: 'none',
      }}
    >
      <div style={CHIP}>
        GEAR <Gear />
      </div>
      <div style={{ ...CHIP, opacity: hasDriven ? 0.35 : 1, transition: 'opacity 0.8s ease' }}>
        {KEYS.map(([key, label], i) => (
          <span key={key}>
            {i > 0 && <span style={{ opacity: 0.45, margin: '0 10px' }}>·</span>}
            {key} <span style={{ opacity: 0.7 }}>{label}</span>
          </span>
        ))}
      </div>
    </div>
  )
}
