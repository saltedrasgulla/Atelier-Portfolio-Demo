import * as THREE from 'three'
import { create } from 'zustand'

// Intro screens. Screen 4 (the camera swivel) plays right after START (SwivelPlayer); Screen 3 is
// only reserved for now.
export const SCREENS = {
  // SCREEN 3 (RESERVED): Future intro screen with 3D model of me → transitions into Screen 4
  SCREEN_3_SELF_MODEL: 'SCREEN_3_SELF_MODEL',
  SCREEN_4_SWIVEL: 'SCREEN_4_SWIVEL',
  SCREEN_5_CONTROLS: 'SCREEN_5_CONTROLS', // controls card once the swivel lands (Screen5Controls.jsx)
}

// Temporary waypoint recorder for Screen 4 (SwivelRecorderHud). Dev server only (App also checks
// import.meta.env.DEV), so it never shows on the live site.
export const SHOW_SWIVEL_RECORDER = false // set to false once final waypoints are pasted below (true = recorder back)
export const SCREEN4_SWIVEL_CONFIG = {
  label: 'Screen 4 — Room Swivel',
  duration: 4.5,                  // total glide time in seconds (adjustable in UI too)
  reversePlayback: false,         // false = Point 1 → Latest; true = Latest → Point 1
  hideHudDuringPlay: true,        // hides room HUD (dialogue, sidebar, mute) while gliding
  playOnStart: true,              // Screen 4 glide right after START (Vibhu, 2026-12-31)
  // Paste exported waypoints here once finalized:
  // Vibhu's Screen 4 path (2026-12-31): from outside the room in, round to the desk view
  savedWaypoints: [
    { position: [-1.37, 1.82, 6.49], target: [0, 1.12, 1.73] },
    { position: [4.86, 1.44, 2.88], target: [0, 1.12, 1.73] },
    { position: [4.85, 1.44, 0.57], target: [0, 1.12, 1.73] },
    { position: [3.22, 1.33, 0.96], target: [0, 1.12, 1.73] },
    { position: [2.41, 1.4, 0.88], target: [0, 1.12, 1.73] },
  ],
}

// ---------------------------------------------------------------------------------------------
// Recorder state. While the recorder is on, points survive a page reload on the dev server
// (localStorage), so an HMR reload mid-session doesn't lose them. Otherwise (and on the live site)
// the path is always savedWaypoints.
const STORAGE_KEY = 'atelier_swivel_waypoints_dev'
const loadPoints = () => {
  if (import.meta.env.DEV && SHOW_SWIVEL_RECORDER) {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
      if (Array.isArray(saved) && saved.length) return saved
    } catch {
      // bad JSON: fall through to the config's points
    }
  }
  return SCREEN4_SWIVEL_CONFIG.savedWaypoints.map((w) => ({ position: [...w.position], target: [...w.target] }))
}

// The in-Canvas player registers how to read and set the camera (the HUD lives outside the Canvas)
let cameraLink = null
export const registerSwivelCamera = (link) => {
  cameraLink = link
  return () => {
    if (cameraLink === link) cameraLink = null
  }
}

export const useSwivelStore = create((set, get) => ({
  waypoints: loadPoints(),
  duration: SCREEN4_SWIVEL_CONFIG.duration,
  reverse: SCREEN4_SWIVEL_CONFIG.reversePlayback,
  hideHud: SCREEN4_SWIVEL_CONFIG.hideHudDuringPlay,
  playing: false,
  playSeq: 0,

  record: () => {
    const pose = cameraLink?.read()
    if (pose) set((s) => ({ waypoints: [...s.waypoints, pose] }))
  },
  undo: () => set((s) => ({ waypoints: s.waypoints.slice(0, -1) })),
  removeAt: (i) => set((s) => ({ waypoints: s.waypoints.filter((_, j) => j !== i) })),
  clear: () => set({ waypoints: [] }),
  loadSaved: () => set({ waypoints: SCREEN4_SWIVEL_CONFIG.savedWaypoints.map((w) => ({ ...w })) }),
  jumpTo: (i) => {
    const w = get().waypoints[i]
    if (w && !get().playing) cameraLink?.jump(w)
  },
  setDuration: (d) => set({ duration: d }),
  setReverse: (v) => set({ reverse: v }),
  setHideHud: (v) => set({ hideHud: v }),
  play: () => {
    if (get().waypoints.length < 2 || !cameraLink) return
    set((s) => ({ playing: true, playSeq: s.playSeq + 1 }))
  },
  stop: () => set({ playing: false }),
}))

if (import.meta.env.DEV && SHOW_SWIVEL_RECORDER) {
  useSwivelStore.subscribe((s, prev) => {
    if (s.waypoints === prev.waypoints) return
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(s.waypoints))
    } catch {
      // storage full / blocked: points just won't survive a reload
    }
  })
}

// The array as text, ready to paste over savedWaypoints above
export const formatWaypoints = (points) => {
  const n = (v) => String(Math.round(v * 1000) / 1000)
  const v3 = (a) => `[${a.map(n).join(', ')}]`
  const rows = points.map((w) => `    { position: ${v3(w.position)}, target: ${v3(w.target)} },`)
  return `savedWaypoints: [\n${rows.join('\n')}\n  ],`
}

// ---------------------------------------------------------------------------------------------
// Smooth path through the points: centripetal Catmull-Rom splines for the camera position and the
// look-at target, both on one shared parameter so they reach each waypoint together. Speed is
// even along the way (camera travel + target travel), eased in and out at the ends.
const SAMPLES = 240
export function buildSwivelPath(points, reverse) {
  const list = reverse ? [...points].reverse() : points
  const vec = (a) => new THREE.Vector3(a[0], a[1], a[2])
  const pos = new THREE.CatmullRomCurve3(list.map((w) => vec(w.position)), false, 'centripetal')
  const tgt = new THREE.CatmullRomCurve3(list.map((w) => vec(w.target)), false, 'centripetal')

  // Cumulative "travel" at even steps of the shared parameter, to map eased progress → parameter
  const cum = new Float32Array(SAMPLES + 1)
  const p0 = new THREE.Vector3()
  const p1 = new THREE.Vector3()
  const q0 = new THREE.Vector3()
  const q1 = new THREE.Vector3()
  pos.getPoint(0, p0)
  tgt.getPoint(0, q0)
  for (let i = 1; i <= SAMPLES; i++) {
    pos.getPoint(i / SAMPLES, p1)
    tgt.getPoint(i / SAMPLES, q1)
    cum[i] = cum[i - 1] + p1.distanceTo(p0) + q1.distanceTo(q0)
    p0.copy(p1)
    q0.copy(q1)
  }
  const total = cum[SAMPLES]

  const toParam = (u) => {
    if (total < 1e-6) return u
    const want = u * total
    let i = 1
    while (i < SAMPLES && cum[i] < want) i++
    const span = cum[i] - cum[i - 1]
    const f = span > 1e-9 ? (want - cum[i - 1]) / span : 0
    return (i - 1 + f) / SAMPLES
  }

  // progress 0..1 (linear time) → camera position + target written into outPos / outTarget
  return (progress, outPos, outTarget) => {
    const u = Math.min(Math.max(progress, 0), 1)
    const eased = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2 // easeInOutCubic
    const t = toParam(eased)
    pos.getPoint(t, outPos)
    tgt.getPoint(t, outTarget)
  }
}
