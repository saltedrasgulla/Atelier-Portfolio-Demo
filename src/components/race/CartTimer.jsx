/* Floating lap timer over the cart (rendered inside GolfCart's rigid body). The digits are written
   straight into the DOM every frame: no React re-renders while the clock runs. */

import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import { useRaceStore, raceTimingRef } from '../../store/useRaceStore'
import { formatLap } from '../../utils/lapTime'

export default function CartTimer() {
  const show = useRaceStore((s) => s.raceState !== 'IDLE')
  const digits = useRef()

  useFrame(() => {
    if (!digits.current) return
    if (useRaceStore.getState().raceState === 'RACING') raceTimingRef.elapsedMs = performance.now() - raceTimingRef.startTimePerf
    const text = formatLap(raceTimingRef.elapsedMs)
    if (digits.current.textContent !== text) digits.current.textContent = text
  })

  if (!show) return null
  return (
    <Html position={[0, 2.55, 0]} center zIndexRange={[90, 80]} style={{ pointerEvents: 'none' }}>
      <div
        ref={digits}
        style={{
          padding: '5px 14px 6px',
          background: 'rgba(42, 38, 44, 0.92)',
          border: '3px solid #8E847E',
          borderRadius: '10px',
          boxShadow: '0 6px 16px rgba(0, 0, 0, 0.3)',
          color: '#ffffff',
          fontFamily: "'JetBrains Mono', monospace",
          fontWeight: 800,
          fontSize: '21px',
          lineHeight: 1.1,
          whiteSpace: 'nowrap',
          userSelect: 'none',
        }}
      >
        00:00:000
      </div>
    </Html>
  )
}
