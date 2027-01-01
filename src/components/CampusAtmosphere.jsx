/* The campus sky, day cycle, fog, sun and shadows (Step 1 of the Campus Atmosphere Upgrade, 2027-01-02).
   Colours, levels and times: data/dayCycleConfig.js (with the kill-switch). Fog + background gradient:
   utils/campusSkyShader.js. Mounted in GardenWorld, so its lights and sky are hidden with the whole outside
   world in the room: no shadow pass, no extra light there.

   Adapted from brunosimon/folio-2025 — MIT License, Copyright (c) 2025 Bruno Simon
   (sources/Game/Cycles, Fog.js, Ligthing.js). Full notice: CREDITS.md.

   Everything moving runs through refs in one useFrame: no React state, no allocations per frame. */

import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { useWorldStore } from '../store/useWorldStore'
import { CYCLE_DURATION_SECONDS, MOOD_ORDER, MOOD_TIME, atmosphereStateRef as sky, clockLabel, istProgress, sampleDayCycle } from '../data/dayCycleConfig'
import { SKY_GLSL, campusSky, campusSkyUniform } from '../utils/campusSkyShader'
import { setShadowFlags } from '../utils/campusShadowFlags'
import { GROUND, LAWNS, RED_STRIP, ROADS, Y } from '../data/campusLayout'
import { useMuteRoomShadows } from './useMuteRoomShadows'

const ROOM_BLACK = new THREE.Color('#0a0a0c') // the void round the room: the sky fades from / to it
const FADE_RATE = 5 // like CameraRig's glide
const MAX_STEP = 1 / 30
const VIEW_DISTANCE = { min: 18, max: 40 } // m from the camera to what it looks at, for the fog
const SHADOW = { half: 34, size: 2048, distance: 45, near: 5, far: 120, ahead: 7 } // m; ahead = the box sits this far up the screen from the cart
const TEXEL = (SHADOW.half * 2) / SHADOW.size
const SWEEP_EVERY = 1 // s between looks for newly mounted things

// Scratch (reused every frame)
const centre = new THREE.Vector3()
const right = new THREE.Vector3()
const up = new THREE.Vector3()
const ahead = new THREE.Vector3()
const offset = new THREE.Vector3()
const WORLD_UP = new THREE.Vector3(0, 1, 0)

/* ---------------- The ground's edge ---------------- */

/* The campus ends in mid-air: this carries its edge on outwards, in whatever colour it has there (grass, lawn,
   road), fading out into the sky. */
const EDGE = {
  fade: [[0, 1], [0.35, 0.72], [0.7, 0.24], [1, 0]], // [part of the width, opacity]
  width: 34,
  grass: '#a8e06c', // GardenWorld
  lawn: '#acf59a',
  road: '#4a4b50',
  redRoad: '#b4604a',
  walkway: '#cfc6b4',
}
function edgeGeometry() {
  const position = []
  const color = []
  const index = []
  const c = new THREE.Color()
  const inside = (r, x, z) => x >= r.x0 && x <= r.x1 && z >= r.z0 && z <= r.z1
  const strip = (r) => ({ x0: RED_STRIP.x0, ...r })
  const layers = [
    ...[ROADS.mainNS, ROADS.mainEW, ROADS.westNS].map((r) => [r, EDGE.road]),
    [strip(RED_STRIP.redRoad), EDGE.redRoad],
    [strip(RED_STRIP.walkway), EDGE.walkway],
    ...LAWNS.map((r) => [r, EDGE.lawn]),
  ]
  const colourAt = (x, z) => layers.find(([r]) => inside(r, x, z))?.[1] ?? EDGE.grass
  // quad from a → b along the edge, going out to a2 → b2
  const sheet = (a, b, a2, b2, hex) => {
    c.set(hex)
    // facing up, whichever way round this edge runs
    const [ex, ez, fx, fz] = [b2[0] - a[0], b2[1] - a[1], a2[0] - b[0], a2[1] - b[1]]
    const faceUp = ez * fx - ex * fz > 0
    const first = position.length / 3
    for (const [t, alpha] of EDGE.fade) {
      for (const [p, q] of [[a, a2], [b, b2]]) {
        position.push(p[0] + (q[0] - p[0]) * t, Y.ground, p[1] + (q[1] - p[1]) * t)
        color.push(c.r, c.g, c.b, alpha)
      }
    }
    for (let i = 0; i < EDGE.fade.length - 1; i++) {
      const k = first + i * 2
      index.push(...(faceUp ? [k, k + 3, k + 2, k, k + 1, k + 3] : [k, k + 3, k + 1, k, k + 2, k + 3]))
    }
  }
  const { x0, x1, z0, z1 } = GROUND
  const W = EDGE.width
  const cuts = (axis, lo, hi) => {
    const all = layers.flatMap(([r]) => [r[`${axis}0`], r[`${axis}1`]]).filter((v) => v > lo && v < hi)
    return [...new Set([lo, ...all, hi])].sort((a, b) => a - b)
  }
  const along = (axis, lo, hi, place) => {
    const at = cuts(axis, lo, hi)
    at.slice(1).forEach((b, i) => place(at[i], b))
  }
  along('x', x0, x1, (a, b) => {
    sheet([a, z0], [b, z0], [a, z0 - W], [b, z0 - W], colourAt((a + b) / 2, z0 + 0.1))
    sheet([a, z1], [b, z1], [a, z1 + W], [b, z1 + W], colourAt((a + b) / 2, z1 - 0.1))
  })
  along('z', z0, z1, (a, b) => {
    sheet([x0, a], [x0, b], [x0 - W, a], [x0 - W, b], colourAt(x0 + 0.1, (a + b) / 2))
    sheet([x1, a], [x1, b], [x1 + W, a], [x1 + W, b], colourAt(x1 - 0.1, (a + b) / 2))
  })
  for (const [x, z, sx, sz] of [[x0, z0, -1, -1], [x1, z0, 1, -1], [x0, z1, -1, 1], [x1, z1, 1, 1]]) {
    const n = 6
    const ray = (i) => [x + sx * W * Math.cos((i / n) * (Math.PI / 2)), z + sz * W * Math.sin((i / n) * (Math.PI / 2))]
    for (let i = 0; i < n; i++) sheet([x, z], [x, z], ray(i), ray(i + 1), colourAt(x - sx * 0.1, z - sz * 0.1))
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(position.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(color, 4))
  g.setIndex(index)
  return g
}

/* ---------------- Dev keys ---------------- */

const DEV_KEYS = { Digit1: 'dawn', Digit2: 'day', Digit3: 'dusk', Digit4: 'night' }
const isTyping = () => ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName) || document.activeElement?.isContentEditable

// npm run dev only, outside: Shift+1…4 = dawn / day / dusk / night (held), [ and ] = the one before / after,
// Shift+0 = the clock runs again. Logged in the console, nothing on screen.
function useMoodKeys(clock) {
  useEffect(() => {
    if (!import.meta.env.DEV) return
    const onKey = (e) => {
      const world = useWorldStore.getState()
      if (world.worldMode !== 'OUTSIDE_ROOM' || world.isMapOpen || e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTyping()) return
      if (document.querySelector('[role="dialog"]')) return
      const c = clock.current
      const step = e.code === 'BracketRight' ? 1 : e.code === 'BracketLeft' ? -1 : 0
      const mood = step ? MOOD_ORDER[(MOOD_ORDER.indexOf(sky.moodName) + step + 4) % 4] : e.shiftKey && DEV_KEYS[e.code]
      if (mood) {
        c.progress = MOOD_TIME[mood]
        c.held = true
      } else if (e.shiftKey && e.code === 'Digit0') c.held = false
      else return
      sampleDayCycle(c.progress)
      console.info(`[sky] ${sky.moodName} ${clockLabel(c.progress)}${c.held ? ' (held)' : ' (running)'}`)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [clock])
}

/* ---------------- Component ---------------- */

export default function CampusAtmosphere() {
  const gl = useThree((s) => s.gl)
  const get = useThree((s) => s.get)
  const worldMode = useWorldStore((s) => s.worldMode)
  const dome = useRef()
  const sunRef = useRef()
  const world3d = useRef(null) // the exterior group
  const hemisphere = useRef()
  const ambient = useRef()
  const clock = useRef({ progress: null, held: false, sweep: 0 }) // progress: set the first time outside
  useMoodKeys(clock)
  useMuteRoomShadows()

  const { sun, fog, domeMaterial, edge, edgeMaterial } = useMemo(() => {
    const sun = new THREE.DirectionalLight('#ffffff', 0)
    sun.castShadow = true
    sun.shadow.mapSize.set(SHADOW.size, SHADOW.size)
    sun.shadow.bias = -0.0004
    sun.shadow.normalBias = 0.035
    sun.shadow.radius = 2 // softens the map's pixels
    Object.assign(sun.shadow.camera, { left: -SHADOW.half, right: SHADOW.half, top: SHADOW.half, bottom: -SHADOW.half, near: SHADOW.near, far: SHADOW.far })
    sun.shadow.camera.updateProjectionMatrix()
    return {
      sun,
      fog: new THREE.Fog('#ffffff', 1, 100),
      domeMaterial: new THREE.ShaderMaterial({
        vertexShader: 'void main() { gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }',
        fragmentShader: `${SKY_GLSL}\nvoid main() { gl_FragColor = vec4( campusSkyColor(), 1.0 ); }`,
        uniforms: { campusSky: campusSkyUniform },
        side: THREE.BackSide,
        depthWrite: false,
        depthTest: false,
        fog: false,
        toneMapped: false,
      }),
      edge: edgeGeometry(),
      edgeMaterial: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, transparent: true, depthWrite: false }),
    }
  }, [])
  useEffect(
    () => () => {
      sun.dispose()
      domeMaterial.dispose()
      edge.dispose()
      edgeMaterial.dispose()
    },
    [sun, domeMaterial, edge, edgeMaterial]
  )

  useLayoutEffect(() => {
    if (worldMode === 'IN_ROOM') sky.fade = 0
  }, [worldMode])
  useEffect(() => () => void (get().scene.fog = null), [get])

  useFrame(({ camera, controls, scene }, delta) => {
    /* Fog exactly in the frames that draw the campus. Not with worldMode: the campus shows / hides a frame
       later than that, and a single frame with one but not the other makes three compile every shader for a
       mix that's never used again (3 s, measured). */
    const exterior = (world3d.current ??= scene.getObjectByName('exteriorWorld'))
    scene.fog = exterior?.visible ? fog : null
    const world = useWorldStore.getState()
    if (world.worldMode === 'IN_ROOM' || !scene.fog) return
    const sun = sunRef.current
    const dt = Math.min(delta, MAX_STEP)
    const c = clock.current
    c.progress ??= istProgress()
    if (!c.held) c.progress = (c.progress + delta / CYCLE_DURATION_SECONDS) % 1
    sampleDayCycle(c.progress)

    const outside = world.worldMode === 'OUTSIDE_ROOM' || world.transitionTo === 'OUTSIDE_ROOM'
    sky.fade = THREE.MathUtils.damp(sky.fade, outside ? 1 : 0, FADE_RATE, dt)
    if (outside && sky.fade > 0.999) sky.fade = 1
    const fade = sky.fade

    // Lights
    sun.color.copy(sky.sunColor)
    sun.intensity = sky.sunIntensity * fade
    hemisphere.current.color.copy(sky.shadowHemisphereSkyColor)
    hemisphere.current.groundColor.copy(sky.shadowHemisphereGroundColor)
    hemisphere.current.intensity = sky.hemisphereIntensity * fade
    ambient.current.color.copy(sky.ambientShadowColor)
    ambient.current.intensity = sky.ambientShadowIntensity * fade

    /* Sun + shadow box. The box follows the view, but only ever by whole shadow-map texels across the
       light, so shadow edges don't crawl while driving. */
    const target = controls?.target ?? sun.target.position
    ahead.setFromMatrixColumn(camera.matrixWorld, 2).setY(0).normalize().multiplyScalar(-SHADOW.ahead)
    centre.copy(target).add(ahead)
    right.crossVectors(WORLD_UP, sky.sunDir).normalize()
    up.crossVectors(sky.sunDir, right)
    offset.copy(centre).sub(sun.target.position)
    if (offset.lengthSq() > SHADOW.half * SHADOW.half) sun.target.position.copy(centre)
    else {
      const along = offset.dot(sky.sunDir)
      const x = Math.round(offset.dot(right) / TEXEL) * TEXEL
      const y = Math.round(offset.dot(up) / TEXEL) * TEXEL
      sun.target.position.addScaledVector(right, x).addScaledVector(up, y).addScaledVector(sky.sunDir, along)
    }
    sun.position.copy(sun.target.position).addScaledVector(sky.sunDir, SHADOW.distance)

    // Sky + fog, out of the room's black
    campusSky.top.lerpColors(ROOM_BLACK, sky.skyTopColor, fade).convertLinearToSRGB()
    campusSky.horizon.lerpColors(ROOM_BLACK, sky.skyHorizonColor, fade).convertLinearToSRGB()
    campusSky.sunGlow.copy(sky.sunGlowColor).convertLinearToSRGB()
    right.setFromMatrixColumn(camera.matrixWorld, 0)
    campusSky.sun.set(0.5 + 0.62 * (right.x * sky.sunDir.x + right.z * sky.sunDir.z), 1.04, sky.sunGlow * fade)
    campusSky.unlit.copy(sky.unlitTint).convertLinearToSRGB()
    campusSky.glow = sky.selfGlow
    campusSky.lamp = sky.lampGlow
    gl.getDrawingBufferSize(campusSky.size)
    scene.fog.color.copy(sky.skyHorizonColor)
    const view = THREE.MathUtils.clamp(camera.position.distanceTo(target), VIEW_DISTANCE.min, VIEW_DISTANCE.max)
    const clear = 1 + 4 * (1 - fade) // (pushed back while you're still in the room)
    scene.fog.near = view * sky.fogNear * clear
    scene.fog.far = view * sky.fogFar * clear
    dome.current.position.copy(camera.position)

    c.sweep -= delta
    if (c.sweep <= 0) {
      c.sweep = SWEEP_EVERY
      setShadowFlags(exterior)
    }
  })

  return (
    <group name="campusAtmosphere" userData={{ mapHide: true }}>
      <mesh ref={dome} name="campusSky" material={domeMaterial} renderOrder={-1000} frustumCulled={false}>
        <sphereGeometry args={[260, 24, 16]} />
      </mesh>
      <mesh name="campusEdge" geometry={edge} material={edgeMaterial} renderOrder={-2} />
      <primitive ref={sunRef} object={sun} />
      <primitive object={sun.target} />
      <hemisphereLight ref={hemisphere} intensity={0} />
      <ambientLight ref={ambient} intensity={0} />
    </group>
  )
}
