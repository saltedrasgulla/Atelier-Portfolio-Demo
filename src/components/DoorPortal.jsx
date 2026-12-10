import { Suspense, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { useWorldStore } from '../store/useWorldStore'
import { useElectricalStore } from '../store/useElectricalStore'

/* Diegetic "LEAVE ROOM" doorway portal. The opening stays see-through (the real garden
   shows behind it); an invisible hit plane fills it for hover / click, with the label floating
   just in front. Everything is one-sided (room side only), so from outside you see straight
   in and never get mirrored text.
   Local frame: origin = bottom-centre of the opening, faces +Z (into the room).
   Only live while its door is open and we're IN_ROOM: click it to step outside. */

const FONT = '/fonts/AmaticSC-Bold.ttf' // self-hosted Amatic SC Bold
const FADE = 6 // damp rate for the text fade
const HOVER_SCALE = 1.06

export default function DoorPortal({ door, width, height, ...props }) {
  const open = useWorldStore((s) => s.openDoors[door])
  const worldMode = useWorldStore((s) => s.worldMode)
  const leaveRoom = useWorldStore((s) => s.leaveRoom)
  const active = open && worldMode === 'IN_ROOM'

  // One-sided base material for the text (troika defaults to double-sided)
  const textMat = useMemo(() => new THREE.MeshBasicMaterial({ side: THREE.FrontSide, transparent: true }), [])

  const labelRef = useRef()
  const textGroupRef = useRef()
  const hovered = useRef(false)
  const fade = useRef(0)

  useFrame((_, delta) => {
    const st = useWorldStore.getState()
    const live = st.openDoors[door] && st.worldMode === 'IN_ROOM'
    fade.current = THREE.MathUtils.damp(fade.current, live ? 1 : 0, FADE, delta)
    const f = fade.current < 0.002 ? 0 : fade.current
    if (labelRef.current) labelRef.current.fillOpacity = f
    const g = textGroupRef.current
    if (g) {
      g.visible = f > 0
      const k = THREE.MathUtils.damp(g.scale.x, hovered.current && live ? HOVER_SCALE : 1, 10, delta)
      g.scale.setScalar(k)
    }
  })

  const canUse = () => active && useElectricalStore.getState().cameraMode === 'ROOM'

  return (
    <group {...props}>
      {/* Invisible hit area filling the opening (front side only → clicks from outside pass through) */}
      <mesh
        position={[0, height / 2, 0]}
        onClick={(e) => {
          if (!canUse()) return
          e.stopPropagation()
          leaveRoom(door)
        }}
        onPointerOver={(e) => {
          if (!canUse()) return
          e.stopPropagation()
          hovered.current = true
          document.body.style.cursor = 'pointer'
        }}
        onPointerOut={() => {
          if (!hovered.current) return
          hovered.current = false
          document.body.style.cursor = 'auto'
        }}
      >
        <planeGeometry args={[width, height]} />
        <meshBasicMaterial transparent opacity={0} depthWrite={false} colorWrite={false} side={THREE.FrontSide} />
      </mesh>

      {/* LEAVE ROOM label, upper-middle of the opening, 1 cm in front of the hit plane */}
      {/* (Suspense: drei <Text> suspends while its font loads — never blank the room for it) */}
      <group ref={textGroupRef} position={[0, height * 0.62, 0.01]} visible={false}>
        <Suspense fallback={null}>
        <Text
          ref={labelRef}
          material={textMat}
          font={FONT}
          fontSize={0.22}
          lineHeight={0.9}
          letterSpacing={0.03}
          color="#ffffff"
          anchorX="center"
          anchorY="middle"
          textAlign="center"
          fillOpacity={0}
          // Thin dark outline keeps it readable over the bright garden / sky
          outlineWidth={0.007}
          outlineColor="#000000"
        >
          {'LEAVE\nROOM'}
        </Text>
        </Suspense>
      </group>
    </group>
  )
}
