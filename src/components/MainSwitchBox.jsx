/* Wall switch plate on the Desk Wall, left of the desk (towards the entrance door), from
   Vibhu's photo: white modular plate with, left → right, a C25 DP breaker (MCB), two rocker
   switches and a round fan-regulator knob. Left rocker = main tube light (TubeLight.jsx);
   right rocker has nothing wired yet; MCB + regulator are decorative for now (fan later). */

import { useState } from 'react'
import { RoundedBox } from '@react-three/drei'
import { useElectricalStore } from '../store/useElectricalStore'
import { HOVER_HINTS } from '../data/dialogues'
import { RockerSwitch } from './Switchboard'

// Placement: on the Desk Wall (x = 0, facing +X), centre ~1.25 m up, ~0.3 m past the desk's
// left edge (desk z 1.16 → 2.06) — read off the photo against the pinboard
const POSITION = [0, 1.25, 2.4]
const PLATE = { w: 0.25, h: 0.1, d: 0.01 } // photo proportions 2.5 : 1

const WHITE = '#f4f4f2'
const MODULE = '#ececea'

function Module({ x, w, h, children }) {
  return (
    <group position={[x, 0, PLATE.d]}>
      {/* recessed module face, framed by a thin shadow line */}
      <mesh position={[0, 0, -0.0005]}>
        <planeGeometry args={[w + 0.003, h + 0.003]} />
        <meshStandardMaterial color="#c9c9c6" roughness={0.5} />
      </mesh>
      <mesh>
        <planeGeometry args={[w, h]} />
        <meshStandardMaterial color={MODULE} roughness={0.35} />
      </mesh>
      {children}
    </group>
  )
}

export default function MainSwitchBox() {
  const isMainLightOn = useElectricalStore((s) => s.isMainLightOn)
  const toggleMainLight = useElectricalStore((s) => s.toggleMainLight)
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)
  const [spareOn, setSpareOn] = useState(false) // right rocker: not wired to anything yet

  return (
    // Local +z = out of the wall (+X in the room); local +x = right as you face the wall (-Z)
    <group
      position={POSITION}
      rotation={[0, Math.PI / 2, 0]}
      onPointerOver={() => setHoverHint(HOVER_HINTS.mainSwitch)}
      onPointerOut={() => clearHoverHint(HOVER_HINTS.mainSwitch)}
    >
      {/* Faceplate */}
      <RoundedBox args={[PLATE.w, PLATE.h, PLATE.d]} radius={0.004} smoothness={3} position={[0, 0, PLATE.d / 2]}>
        <meshStandardMaterial color={WHITE} roughness={0.3} />
      </RoundedBox>

      {/* 1. MCB (C25 DP): white body, dark-grey double toggle in its upper half */}
      <Module x={-0.0705} w={0.045} h={0.043}>
        <mesh position={[0, 0.008, 0.004]}>
          <boxGeometry args={[0.028, 0.02, 0.008]} />
          <meshStandardMaterial color="#3d3f42" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.008, 0.0085]}>
          <boxGeometry args={[0.0012, 0.02, 0.0012]} />
          <meshStandardMaterial color="#9a9ca0" roughness={0.5} />
        </mesh>
      </Module>

      {/* 2. Two rockers — left one = main light */}
      <Module x={-0.0042} w={0.047} h={0.046}>
        <RockerSwitch position={[-0.0116, 0, 0.0005]} isOn={isMainLightOn} onToggle={toggleMainLight} />
        <RockerSwitch position={[0.0116, 0, 0.0005]} isOn={spareOn} onToggle={() => setSpareOn((o) => !o)} />
      </Module>

      {/* 3. Fan regulator: round knob with a pointer notch */}
      <Module x={0.0646} w={0.0485} h={0.0455}>
        <mesh position={[0.002, -0.002, 0.006]} rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.019, 0.019, 0.012, 32]} />
          <meshStandardMaterial color="#fafaf8" roughness={0.3} />
        </mesh>
        <mesh position={[0.002, 0.009, 0.0121]}>
          <planeGeometry args={[0.0025, 0.009]} />
          <meshStandardMaterial color="#b8b8b4" roughness={0.5} />
        </mesh>
      </Module>
    </group>
  )
}
