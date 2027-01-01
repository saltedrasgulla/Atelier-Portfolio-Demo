/* The winners' stage: hidden under the lawn until a lap makes the top three. Then it rises beside the
   leaderboard, the cart is dropped on its step (useRaceStore.landOnPodium) and it stays up until the
   cart drives off or the next race starts. Steps and place: PODIUM in raceLayout.js. */

import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { asLamp } from '../../utils/campusSkyShader'
import { RigidBody, CuboidCollider } from '@react-three/rapier'
import { useRaceStore } from '../../store/useRaceStore'
import { cartTelemetry } from '../../store/useWorldStore'
import { formatLap } from '../../utils/lapTime'
import { PODIUM } from '../../data/raceLayout'
import { useBuilt, box, merge, paintedMaterial, canvasTexture, castShadows, shadowDecal, redraw } from './raceKit'

const { steps: STEPS, w: W, d: D } = PODIUM
const BAR = { w: 3.6, h: 0.7, y: 3.85, z: -D / 2 + 0.1 } // last time, over the cart's roof on step 1
const DOWN = -(BAR.y + BAR.h)
// Each step its own grey, lightest for 1st; ink = its number
const SHADES = {
  1: { step: '#DCDFE4', ink: '#4A4D59' },
  2: { step: '#A9AEB8', ink: '#363943' },
  3: { step: '#7B818D', ink: '#F4F1EA' },
}
const RISE = 7 // damp rate
const LEAVE = 7 // m from the middle: the cart has driven off

function podiumParts() {
  return [
    ...STEPS.map((s) => box([W - 0.02, s.h, D], [s.x, s.h / 2, 0], SHADES[s.rank].step)),
    ...[-1, 1].map((s) => box([0.12, BAR.y, 0.12], [s * (BAR.w / 2 - 0.3), BAR.y / 2, BAR.z - 0.03], '#5b5f6b')),
    box([BAR.w + 0.16, BAR.h + 0.16, 0.14], [0, BAR.y, BAR.z], '#8E847E'),
  ]
}
const numberTexture = (n, ink) =>
  canvasTexture(128, 128, (g) => {
    g.fillStyle = ink
    g.font = "800 104px 'Nunito', system-ui, sans-serif"
    g.textAlign = 'center'
    g.textBaseline = 'middle'
    g.fillText(n, 64, 70)
  })
function drawTime(g, w, h, text) {
  g.fillStyle = '#1F2028'
  g.fillRect(0, 0, w, h)
  g.fillStyle = '#FFFFFF'
  g.font = "700 104px 'Dosis', sans-serif"
  g.letterSpacing = '4px'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.fillText(text, w / 2, h / 2 + 6)
}

function build() {
  const parts = podiumParts()
  const shadow = shadowDecal(castShadows(parts, new THREE.Matrix4().makeRotationY(PODIUM.yaw).setPosition(PODIUM.x, 0, PODIUM.z)), 48)
  const time = canvasTexture(640, 124, (g) => g.fillRect(0, 0, 640, 124))
  const numbers = STEPS.map((s) => numberTexture(String(s.rank), SHADES[s.rank].ink))
  const basic = (map, rest) => asLamp(new THREE.MeshBasicMaterial({ map, toneMapped: false, ...rest })) // lit boards: same at night
  return {
    shadow,
    tex: { time, numbers },
    geo: { podium: merge(parts), number: new THREE.PlaneGeometry(0.55, 0.55), time: new THREE.PlaneGeometry(BAR.w, BAR.h) },
    mat: {
      paint: paintedMaterial({ glow: 0.28, roughness: 0.85 }),
      time: basic(time),
      numbers: numbers.map((map) => basic(map, { transparent: true, depthWrite: false })),
    },
  }
}

export default function RacePodium() {
  const p = useBuilt(build)
  const up = useRaceStore((s) => s.podiumRank !== null)
  const last = useRaceStore((s) => s.lastLapTimeMs)
  const group = useRef()
  const shadow = useRef()
  const time = useRef()

  useEffect(() => redraw(time.current, (g, w, h) => drawTime(g, w, h, last === null ? '--:--:---' : formatLap(last))), [p, last])

  useFrame((_, delta) => {
    const g = group.current
    if (!up && !g.visible) return
    g.visible = true
    g.position.y = THREE.MathUtils.damp(g.position.y, up ? 0 : DOWN, RISE, Math.min(delta, 1 / 30))
    if (!up && g.position.y < DOWN + 0.05) g.visible = false
    shadow.current.visible = g.visible && g.position.y > -0.6
    const c = cartTelemetry.position
    const race = useRaceStore.getState()
    if (up && race.raceState === 'IDLE' && Math.hypot(c.x - PODIUM.x, c.z - PODIUM.z) > LEAVE) race.clearPodium()
  })

  return (
    <>
      <mesh ref={shadow} geometry={p.shadow.geometry} material={p.shadow.material} renderOrder={1} visible={false} />
      <group position={[PODIUM.x, 0, PODIUM.z]} rotation={[0, PODIUM.yaw, 0]}>
        <group ref={group} position={[0, DOWN, 0]} visible={false} name="racePodium">
          <mesh geometry={p.geo.podium} material={p.mat.paint} />
          {STEPS.map((s, i) => (
            <mesh key={s.rank} geometry={p.geo.number} material={p.mat.numbers[i]} position={[s.x, s.h / 2, D / 2 + 0.006]} renderOrder={2} />
          ))}
          <mesh ref={time} geometry={p.geo.time} material={p.mat.time} position={[0, BAR.y, BAR.z + 0.076]} />
        </group>
      </group>
      {up && (
        <RigidBody type="fixed" colliders={false} position={[PODIUM.x, 0, PODIUM.z]} rotation={[0, PODIUM.yaw, 0]}>
          {STEPS.map((s) => (
            <CuboidCollider key={s.rank} args={[W / 2, s.h / 2, D / 2]} position={[s.x, s.h / 2, 0]} friction={0.1} />
          ))}
          <CuboidCollider args={[BAR.w / 2, (BAR.y + BAR.h / 2) / 2, 0.08]} position={[0, (BAR.y + BAR.h / 2) / 2, BAR.z - 0.02]} friction={0.1} />
        </RigidBody>
      )}
    </>
  )
}
