import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { ENABLE_CAMPUS_ATMOSPHERE, atmosphereStateRef } from '../data/dayCycleConfig'

/* A soft pool of lamplight on the ground that comes up at night (street lamps, the cart's headlights).
   Painted, not a real light: a real one would cost every surface on campus. All pools share one picture
   and the night factor; nothing is drawn by day. */

const geometry = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
let picture = null
function glowTexture() {
  if (picture) return picture
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const g = c.getContext('2d')
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (let i = 0; i <= 8; i++) r.addColorStop(i / 8, `rgba(255,255,255,${((1 - i / 8) ** 2).toFixed(3)})`)
  g.fillStyle = r
  g.fillRect(0, 0, 128, 128)
  return (picture = new THREE.CanvasTexture(c))
}

export default function LightPool({ position, size, strength, color = '#ffc56b' }) {
  const mesh = useRef()
  useFrame(() => {
    if (!mesh.current) return
    const o = strength * atmosphereStateRef.nightFactor
    mesh.current.visible = o > 0.01
    mesh.current.material.opacity = o
  })
  if (!ENABLE_CAMPUS_ATMOSPHERE) return null
  return (
    <mesh ref={mesh} geometry={geometry} position={position} scale={[size[0], 1, size[1]]} visible={false} userData={{ mapHide: true }}>
      <meshBasicMaterial map={glowTexture()} color={color} transparent blending={THREE.AdditiveBlending} depthWrite={false} fog={false} toneMapped={false} />
    </mesh>
  )
}
