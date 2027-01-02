/* Campus day cycle: every colour, light level and time of the outside world's sky (Step 1 of the Campus
   Atmosphere Upgrade, 2027-01-02). Rendered by components/CampusAtmosphere.jsx + utils/campusSkyShader.js.

   Adapted from brunosimon/folio-2025 — MIT License, Copyright (c) 2025 Bruno Simon
   (sources/Game/Cycles/DayCycles.js, Cycles.js, Fog.js, Ligthing.js). Full notice: CREDITS.md. */

import * as THREE from 'three'

// Kill-switch: false = the campus exactly as before this step (flat light, CampusShadows' small shadow area)
export const ENABLE_CAMPUS_ATMOSPHERE = true

// A whole day in this many seconds (Bruno: 4 minutes). It starts at the real time in Patiala, then runs on.
export const CYCLE_DURATION_SECONDS = 240

/* The four moods. Colours:
   - skyTopColor → skyHorizonColor: the background gradient (top left → bottom right of the screen). The
     fog is the same gradient, so far things fade into exactly what's behind them.
   - sunColor / sunIntensity: the one light that casts shadows (the moon at night).
   - shadowHemisphere* + ambientShadow*: what's left in the shade, so this is the shadows' colour.
   fogNear / fogFar are multiples of the camera's distance to the cart (≈ 1 at the cart, 1.7 at the top of
   the screen), so the fog looks the same at every zoom. Metres wouldn't work here: this camera looks down
   and never sees further than ~40–65 m.
   selfGlow: the campus surfaces glow a little by themselves (they were tuned for the old flat light); this
   scales that. lampGlow: the same for lamps and lit signs. unlitTint: for unlit surfaces. sunGlow: how
   strong the glow is on the side of the screen the light comes from. */
const DAY_MOODS = {
  // Hazy golden Patiala morning: pale blue-grey haze into gold, blue-grey shadows (was Bruno's pink)
  dawn: {
    skyTopColor: '#c6d2e4',
    skyHorizonColor: '#ffc67c',
    fogNear: 1.05,
    fogFar: 2.7,
    sunColor: '#ffdcaa',
    sunIntensity: 3.9,
    sunGlowColor: '#fff1cc',
    sunGlow: 0.6,
    shadowHemisphereSkyColor: '#a2b4d8',
    shadowHemisphereGroundColor: '#d6bfa2',
    hemisphereIntensity: 1.2,
    ambientShadowColor: '#7c8cb8',
    ambientShadowIntensity: 0.5,
    selfGlow: 0.4,
    lampGlow: 1.3,
    unlitTint: '#ffe9d0',
  },
  day: {
    skyTopColor: '#7fe0f7',
    skyHorizonColor: '#a9a2ff',
    fogNear: 1.25,
    fogFar: 3.2,
    sunColor: '#fff0d2',
    sunIntensity: 3.2,
    sunGlowColor: '#ffffff',
    sunGlow: 0.3,
    shadowHemisphereSkyColor: '#98a6ff',
    shadowHemisphereGroundColor: '#c3a5f0',
    hemisphereIntensity: 1.25,
    ambientShadowColor: '#7d62ff',
    ambientShadowIntensity: 0.45,
    selfGlow: 0.5,
    lampGlow: 1,
    unlitTint: '#ffffff',
  },
  dusk: {
    skyTopColor: '#5a5cf0',
    skyHorizonColor: '#ff86b4',
    fogNear: 1.05,
    fogFar: 2.8,
    sunColor: '#ffc9a0',
    sunIntensity: 3.8,
    sunGlowColor: '#ffc27a',
    sunGlow: 0.75,
    shadowHemisphereSkyColor: '#8570f0',
    shadowHemisphereGroundColor: '#b070b4',
    hemisphereIntensity: 1.55,
    ambientShadowColor: '#7a40c4',
    ambientShadowIntensity: 0.6,
    selfGlow: 0.32,
    lampGlow: 1.9,
    unlitTint: '#ffc9c4',
  },
  night: {
    skyTopColor: '#16246e',
    skyHorizonColor: '#43185c',
    fogNear: 0.95,
    fogFar: 2.7,
    sunColor: '#a3b8ff',
    sunIntensity: 2,
    sunGlowColor: '#8fa4ff',
    sunGlow: 0.3,
    shadowHemisphereSkyColor: '#4c5cec',
    shadowHemisphereGroundColor: '#5c3ab4',
    hemisphereIntensity: 1.25,
    ambientShadowColor: '#3c2cc0',
    ambientShadowIntensity: 0.6,
    selfGlow: 0.14,
    lampGlow: 2.8,
    unlitTint: '#6f78c8',
  },
}

// When each mood holds, on the 24 h clock as 0 → 1 (0 = midnight, 0.25 = 6:00, 0.5 = noon, 0.75 = 18:00).
// Between two stops the values ease from one to the other.
const STOPS = [
  ['night', 0],
  ['night', 0.17],
  ['dawn', 0.25],
  ['day', 0.35],
  ['day', 0.63],
  ['dusk', 0.75],
  ['night', 0.85],
  ['night', 1],
]
export const MOOD_TIME = { dawn: 0.25, day: 0.5, dusk: 0.75, night: 0 } // the dev keys jump here
export const MOOD_ORDER = ['dawn', 'day', 'dusk', 'night']

/* The sun's path: one smooth swing from the east (6:00) over the south (noon) to the south-west (18:00),
   then the moon the same way back. Like Bruno's it always stays on the camera's side, so the faces you see
   are lit. Azimuth 0° = south (+Z), 90° = east (+X). Low at dawn and dusk = long shadows. */
export const SUN_PATH = { azimuth: 26, swing: 66, minElevation: 24, rise: 25 }

const COLORS = Object.keys(DAY_MOODS.day).filter((k) => typeof DAY_MOODS.day[k] === 'string')
const NUMBERS = Object.keys(DAY_MOODS.day).filter((k) => typeof DAY_MOODS.day[k] === 'number')

export const MOODS = Object.fromEntries(
  Object.entries(DAY_MOODS).map(([name, m]) => [
    name,
    Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === 'string' ? new THREE.Color(v) : v])),
  ])
)

/* Live values, written every frame by CampusAtmosphere and read inside useFrame. A plain mutable object on
   purpose (like cartTelemetry): never React state. */
export const atmosphereStateRef = {
  progress: 0.5, // time of day, 0 → 1
  moodName: 'day',
  nightFactor: 0, // 0 by day … 1 at night
  fade: 0, // 0 in the room … 1 outside
  sunDir: new THREE.Vector3(0, 1, 0), // towards the sun / moon
  skyTopColor: new THREE.Color(),
  skyHorizonColor: new THREE.Color(),
  shadowTintColor: new THREE.Color(),
  ...Object.fromEntries(NUMBERS.map((k) => [k, 0])),
  ...Object.fromEntries(COLORS.filter((k) => !k.startsWith('sky')).map((k) => [k, new THREE.Color()])),
}

const wrap01 = (p) => p - Math.floor(p)

// Fills `out` with the values for a time of day (no allocations)
export function sampleDayCycle(progress, out = atmosphereStateRef) {
  const p = wrap01(progress)
  let i = 0
  while (i < STOPS.length - 2 && STOPS[i + 1][1] <= p) i++
  const [from, t0] = STOPS[i]
  const [to, t1] = STOPS[i + 1]
  const k = THREE.MathUtils.smoothstep(p, t0, t1)
  const a = MOODS[from]
  const b = MOODS[to]
  for (const key of COLORS) out[key].lerpColors(a[key], b[key], k)
  for (const key of NUMBERS) out[key] = a[key] + (b[key] - a[key]) * k
  out.progress = p
  out.moodName = k < 0.5 ? from : to
  out.nightFactor = (from === 'night' ? 1 - k : 0) + (to === 'night' ? k : 0)
  out.shadowTintColor.copy(out.ambientShadowColor)

  const turn = p * Math.PI * 2
  const azimuth = THREE.MathUtils.degToRad(SUN_PATH.azimuth + SUN_PATH.swing * Math.sin(turn))
  const elevation = THREE.MathUtils.degToRad(SUN_PATH.minElevation + SUN_PATH.rise * Math.cos(turn) ** 2)
  out.sunDir.set(Math.sin(azimuth) * Math.cos(elevation), Math.sin(elevation), Math.cos(azimuth) * Math.cos(elevation))
  return out
}

const istClock = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
})
// The real time in Patiala as 0 → 1 (00:00 → 24:00)
export function istProgress(date = new Date()) {
  const [h, m, s] = istClock.format(date).split(':').map(Number)
  return (h * 3600 + m * 60 + s) / 86400
}

// 0 → 1 as a clock time, for the dev log
export const clockLabel = (progress) => {
  const minutes = Math.round(progress * 1440) % 1440
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
}
