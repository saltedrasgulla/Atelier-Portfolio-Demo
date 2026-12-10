/* Main room light: 1 m LED tube batten on the wall opposite the desk (x = 2.67), above the bed,
   45 cm below the ceiling (Vibhu). Cool white, with the soft glow it throws on the wall around
   it (photo). Switched by the left rocker of MainSwitchBox (isMainLightOn).
   Light = a thin RectAreaLight facing into the room + a little extra ambient while on
   (the room's base ambient in App.jsx is the "light off" level). */

import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useElectricalStore } from '../store/useElectricalStore'

const LENGTH = 1.0
const Y = 2.9 - 0.45 // 45 cm below the 2.90 m ceiling
const Z = 1.3 // above the bed (bed z 0.495 → 2.495), a bit towards the window, as in the photo
const WALL_X = 2.67

const COOL_WHITE = '#eef4ff'

// Soft elongated halo painted on the wall behind / around the tube
function makeGlowTexture() {
  const c = document.createElement('canvas')
  c.width = 512
  c.height = 128
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(256, 64, 0, 256, 64, 256)
  g.addColorStop(0, 'rgba(255,255,255,0.85)')
  g.addColorStop(0.35, 'rgba(255,255,255,0.35)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.setTransform(1, 0, 0, 0.25, 0, 48) // squash the circle into a long ellipse
  ctx.fillRect(0, -192, 512, 512)
  const tex = new THREE.CanvasTexture(c)
  tex.colorSpace = THREE.SRGBColorSpace
  return tex
}

export default function TubeLight() {
  const on = useElectricalStore((s) => s.isMainLightOn)
  const glowTex = useMemo(() => makeGlowTexture(), [])
  useEffect(() => () => glowTex.dispose(), [glowTex])

  return (
    // Local +z = out of the wall into the room (-X); local +x along the wall (+Z)
    <group position={[WALL_X, Y, Z]} rotation={[0, -Math.PI / 2, 0]}>
      {/* Aluminium back channel + end caps */}
      <mesh position={[0, 0, 0.011]}>
        <boxGeometry args={[LENGTH, 0.026, 0.022]} />
        <meshStandardMaterial color="#c9ccd0" roughness={0.4} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} position={[s * (LENGTH / 2 + 0.006), 0, 0.012]}>
          <boxGeometry args={[0.012, 0.028, 0.024]} />
          <meshStandardMaterial color="#b9bcc0" roughness={0.4} />
        </mesh>
      ))}
      {/* Opal diffuser (rounded front): glows when on */}
      <mesh position={[0, 0, 0.022]} rotation={[0, 0, Math.PI / 2]} scale={[1, 1, 0.75]}>
        <cylinderGeometry args={[0.012, 0.012, LENGTH, 20, 1, false, -Math.PI / 2, Math.PI]} />
        {on ? <meshBasicMaterial color="#ffffff" toneMapped={false} /> : <meshStandardMaterial color="#e4e6e8" roughness={0.3} />}
      </mesh>

      {/* Lights stay mounted (intensity 0 when off): adding / removing a light recompiles
          every material's shader = a hitch on each flick of the switch */}
      {/* Halo on the wall */}
      <mesh position={[0, -0.01, 0.002]} visible={on}>
        <planeGeometry args={[LENGTH * 1.7, 0.6]} />
        <meshBasicMaterial map={glowTex} color={COOL_WHITE} transparent opacity={0.8} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* RectAreaLight emits toward its -Z: turned π to shine into the room, tipped down a bit */}
      <rectAreaLight position={[0, -0.02, 0.04]} rotation={[0.35, Math.PI, 0]} width={LENGTH} height={0.08} intensity={on ? 18 : 0} color={COOL_WHITE} />
      <ambientLight intensity={on ? 0.15 : 0} color={COOL_WHITE} />
    </group>
  )
}
