/* The four gates (CP 1–3 + finish): a frameless curtain of glowing 45° stripes across the lanes, fading
   out towards its top, with a sensor in it. The next gate glows cyan; crossed in order it flashes
   lime, pulses and fades. The finish curtain also stands at the start line during the countdown and
   turns lime on green. Confetti over the line at the end of a lap.
   Plain blending, not additive: on our light pink track additive turned the stripes white. */

import { useEffect, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CuboidCollider } from '@react-three/rapier'
import { useRaceStore } from '../../store/useRaceStore'
import { playCheckpoint, playFinishFanfare } from '../../utils/sfx'
import { seeded } from '../landmarks/stoneCladding'
import { CHECKPOINTS, FINISH_INDEX, LANES_W, START_X, START_Z } from '../../data/raceLayout'
import { useBuilt } from './raceKit'

const H = 1.5
const HOLD = 0.35 // s the passed gate stays lime before fading
const rgb = (hex) => new THREE.Color().setStyle(hex, THREE.LinearSRGBColorSpace) // raw sRGB values: the shader writes them as they are

const VERT = /* glsl */ `
  varying vec2 vP;
  void main() {
    vP = position.xy;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }`
const FRAG = /* glsl */ `
  uniform vec3 uNext;
  uniform vec3 uPassed;
  uniform float uMix;
  uniform float uOpacity;
  uniform float uPulse;
  varying vec2 vP;
  void main() {
    float s = (vP.x + vP.y) / 0.92;
    float w = fwidth(s);
    float f = abs(fract(s) - 0.5) * 2.0;
    float stripe = smoothstep(0.5 - w, 0.5 + w, f);
    float fade = pow(1.0 - clamp(vP.y / ${H.toFixed(2)}, 0.0, 1.0), 0.85);
    vec3 c = mix(uNext, uPassed, uMix);
    c = mix(c, vec3(1.0), 0.45 * uPulse);
    gl_FragColor = vec4(c, (stripe * 0.95 + 0.06 + 0.25 * uPulse) * fade * uOpacity);
  }`

/* ---------------- Confetti ---------------- */
const BITS = 170
const LIFE = 3.6
const COLOURS = ['#F26422', '#FFC436', '#8CFF3B', '#2AF5D6', '#D94B43', '#F4F4F0', '#6E87B8']
const rand = seeded(77)
const spread = (a, b) => a + rand() * (b - a)
const BIT_SIM = Array.from({ length: BITS }, (_, i) => {
  const side = i % 2 ? 1 : -1
  return {
    x: START_X + side * (LANES_W / 2 - 0.4),
    vx: -side * spread(0.6, 5.2),
    vy: spread(6, 11),
    vz: spread(-4.2, 2),
    spin: [spread(-9, 9), spread(-9, 9), spread(-9, 9)],
    size: spread(0.09, 0.17),
    colour: COLOURS[i % COLOURS.length],
  }
})
const m4 = new THREE.Matrix4()
const e3 = new THREE.Euler()
const q4 = new THREE.Quaternion()
const pos = new THREE.Vector3()
const scl = new THREE.Vector3()
const drag = (t) => (1 - Math.exp(-1.3 * t)) / 1.3

function Confetti() {
  const p = useBuilt(buildConfetti)
  const mesh = useRef()
  const t = useRef(LIFE)
  const finished = useRaceStore((s) => s.raceState === 'FINISHED')
  useEffect(() => {
    const c = new THREE.Color()
    BIT_SIM.forEach((b, i) => mesh.current.setColorAt(i, c.set(b.colour)))
  }, [])
  useEffect(() => {
    if (finished) t.current = 0
  }, [finished])
  useFrame((_, delta) => {
    const inst = mesh.current
    if (t.current >= LIFE) {
      inst.visible = false
      return
    }
    t.current += Math.min(delta, 1 / 30)
    const s = t.current
    BIT_SIM.forEach((b, i) => {
      const y = Math.max(0.03, 0.9 + b.vy * drag(s) - 1.9 * s * s)
      pos.set(b.x + b.vx * drag(s), y, START_Z - 1 + b.vz * drag(s))
      const land = y <= 0.03 ? 0 : 1
      q4.setFromEuler(e3.set(land * b.spin[0] * s + (1 - land) * (Math.PI / 2), land * b.spin[1] * s, land * b.spin[2] * s))
      const k = b.size * Math.min(1, (LIFE - s) * 2)
      inst.setMatrixAt(i, m4.compose(pos, q4, scl.set(k, k * 0.6, k)))
    })
    inst.instanceMatrix.needsUpdate = true
    inst.visible = true
  })
  return <instancedMesh ref={mesh} args={[p.geo, p.mat, BITS]} frustumCulled={false} visible={false} userData={{ mapHide: true }} />
}
function buildConfetti() {
  return { geo: new THREE.PlaneGeometry(1, 1), mat: new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, toneMapped: false }) }
}

/* ---------------- Curtains ---------------- */
function build() {
  return {
    geo: new THREE.PlaneGeometry(LANES_W, H).translate(0, H / 2, 0),
    mats: CHECKPOINTS.map(
      () =>
        new THREE.ShaderMaterial({
          vertexShader: VERT,
          fragmentShader: FRAG,
          uniforms: {
            uNext: { value: rgb('#2AF5D6') },
            uPassed: { value: rgb('#A6FF3B') },
            uMix: { value: 0 },
            uOpacity: { value: 0 },
            uPulse: { value: 0 },
          },
          transparent: true,
          depthWrite: false,
          side: THREE.DoubleSide,
        })
    ),
  }
}
const damp = THREE.MathUtils.damp

export default function RaceCheckpoints() {
  const p = useBuilt(build)
  const meshes = useRef([])
  const passed = useRef(CHECKPOINTS.map(() => Infinity)) // s since each gate turned lime
  const was = useRef('IDLE')

  const cross = (i) => {
    if (!useRaceStore.getState().passCheckpoint(i)) return
    passed.current[i] = 0
    if (i === FINISH_INDEX) playFinishFanfare()
    else playCheckpoint(i)
  }

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 30)
    const { raceState, nextCheckpointIndex: next } = useRaceStore.getState()
    if (was.current !== raceState) {
      if (raceState === 'RACING') passed.current[FINISH_INDEX] = 0 // green light: the start curtain opens
      if (raceState === 'COUNTDOWN' || raceState === 'IDLE') passed.current.fill(Infinity)
      was.current = raceState
    }
    meshes.current.forEach((mesh, i) => {
      const t = (passed.current[i] += dt)
      const active = raceState === 'COUNTDOWN' ? i === FINISH_INDEX : raceState === 'RACING' && i === next
      const lime = !active && t < HOLD
      if (!active && !lime && !mesh.visible) return
      const u = mesh.material.uniforms
      if (active && !mesh.visible) u.uMix.value = 0
      u.uMix.value = lime ? 1 : active ? 0 : u.uMix.value
      u.uOpacity.value = damp(u.uOpacity.value, active || lime ? 1 : 0, active || lime ? 9 : 5, dt)
      u.uPulse.value = lime ? 1 - t / HOLD : 0
      mesh.visible = u.uOpacity.value > 0.01
      mesh.scale.y = 1 + 0.35 * u.uPulse.value
    })
  })

  return (
    <>
      {CHECKPOINTS.map((c, i) => (
        <group key={i} position={[c.x, 0.02, c.z]} rotation={[0, c.yaw, 0]}>
          <mesh ref={(m) => void (meshes.current[i] = m)} geometry={p.geo} material={p.mats[i]} visible={false} renderOrder={4} />
          <CuboidCollider
            sensor
            args={[LANES_W / 2 + 0.9, 1, 0.5]}
            position={[0, 1, 0]}
            onIntersectionEnter={(e) => e.other.rigidBodyObject?.name === 'golfCart' && cross(i)}
          />
        </group>
      ))}
      <Confetti />
    </>
  )
}
