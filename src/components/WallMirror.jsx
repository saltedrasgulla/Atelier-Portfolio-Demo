/* Wall mirror on the Entrance Wall, between the EE 305 door and the almirah (mirrorConfig.js).

   Idle: a real planar reflection of the room (three's Reflector, 512², rendered only while
   IN_ROOM and while the glass isn't showing the webcam / selfie), so flipping switches shows
   up live in the glass. The room is a closed box, so every reflected ray lands on a
   room-facing wall: no black-void backdrop is needed.

   Click → MIRROR_FOCUS (CameraRig glides square-on) and a surprise selfie:
     IDLE → CAPTURING   getUserMedia straight away (the reflection stays up while the browser
                        asks); once the video plays, the live feed (mirrored, centre-cropped
                        like object-fit: cover) shows on the glass for SETTLE_MS
          → CAPTURED    one frame drawn to a canvas, webcam tracks stopped at once (LED off),
                        white flash + synthesized shutter click, a caption types in at the bottom
          → FALLBACK    no camera / permission denied: frosted glass + "Camera shy?" line
   The selfie only ever lives in memory (CanvasTexture); SAVE downloads a Polaroid PNG locally.
   Nothing is stored or uploaded. Stepping back / leaving / unmounting stops every track and
   disposes every texture; a getUserMedia that resolves after stepping back is stopped at once. */

import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { useElectricalStore } from '../store/useElectricalStore'
import { useWorldStore } from '../store/useWorldStore'
import { HOVER_HINTS } from '../data/dialogues'
import {
  MIRROR,
  MIRROR_ANCHOR,
  MIRROR_OUTER_W,
  MIRROR_OUTER_H,
  SELFIE_W,
  SELFIE_H,
  SETTLE_MS,
  MIRROR_CAPTIONS,
  MIRROR_FALLBACK_TEXT,
} from './mirrorConfig'

// Frameless LED mirror (2026-12-30, Vibhu's brief + a backlit LED bathroom mirror photo): a frosted
// whitish-grey diffuser band round the glass, flush with it, replacing the black bezel. Unlit when
// idle; lights up (band + soft wall spill) on hover and stays lit while looking in the mirror.
// Edit here.
const MIRROR_LED_CONFIG = {
  // Band width = the old 9 mm bezel (MIRROR.frameW) × this (<= 1 keeps it the same or slimmer)
  borderWidthScale: 0.9,

  // Unlit frosted diffuser (idle / unhovered)
  frostedOffColor: '#dce0e5', // clean matte whitish-grey frosted glass
  glassEdgeColor: '#c5cbd3', // the band's side edges only (invisible from the front)

  // LED colour modes (edit the hexes, or defaultModeIndex to pick one)
  modes: [
    { name: 'warm', ledColor: '#ffe0b2', glowColor: '#ffc87c' }, // warm soft glow like the photo
    { name: 'daylight', ledColor: '#f5f8ff', glowColor: '#dde8ff' }, // crisp neutral daylight
    { name: 'cool', ledColor: '#cfe4ff', glowColor: '#9ec8ff' }, // cool studio LED
  ],
  defaultModeIndex: 0,

  litEmissiveIntensity: 1.5, // radiant frosted band when lit
  wallSpillOpacity: 0.45, // peak alpha of the feathered wall halo behind the mirror when lit

  // First guesses (the brief was cut off after the numbers above):
  // minimalist touch-sensor icon on the glass near the bottom edge, like the photo's (hidden while
  // the glass shows the webcam / selfie); faint frosted when off, LED colour when lit
  touchIcon: { r: 0.0062, ring: 0.0011, innerR: 0.0026, fromBottom: 0.021, offOpacity: 0.45, litOpacity: 0.95 },
  bounceLight: { hover: 0.12, focus: 0.08 }, // faint bounce point light in the LED's glow colour
}
const LED = MIRROR_LED_CONFIG
const LED_MODE = LED.modes[LED.defaultModeIndex] ?? LED.modes[0]

const { glassW: GW, glassH: GH, frameW: FW, glassZ: GZ } = MIRROR
const BW = FW * LED.borderWidthScale // diffuser band width (8.1 mm)
const LED_OUTER_W = GW + BW * 2 // the glass is unchanged, so the outside edge shrinks by 0.9 mm a side
const LED_OUTER_H = GH + BW * 2
const BAND_Z0 = 0.002 // band from just off the wall…
const BAND_D = GZ - BAND_Z0 // …to flush with the glass face
const ICON_OFF = new THREE.Color(LED.frostedOffColor)
const ICON_ON = new THREE.Color(LED_MODE.ledColor)
const FRAME_COLOR = '#161619' // backing board behind the glass (hidden)
const SHIELD_Z = 0.7 // click shield (focus only): in front of the almirah's door fronts (0.6 off the wall)
const CAPTION_BAND = 0.2 // caption strip = bottom 20% of the glass
const CAPTION_DELAY_MS = 180 // after the flash starts
const TYPE_MS = 38 // per character
const FLASH_MS = 380
const FLASH_PEAK = 0.92
// LED on (hover / focus): band + wall spill fade in evenly all round
const HALO_MARGIN = 0.14 // spill plane extends this far past the frame on every side
const HALO_DAMP = 8 // ~0.4 s glide
const FONT = "'Amatic SC', cursive"
const CAMERA = { video: { facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false }

// ---------------------------------------------------------------------------
// Pure helpers
// ---------------------------------------------------------------------------

const stopTracks = (stream) => stream?.getTracks().forEach((t) => t.stop())

// Source rect (video px) with the glass's portrait aspect, centred: object-fit: cover
function coverCrop(vw, vh) {
  const aspect = GW / GH
  if (vw / vh > aspect) {
    const sw = vh * aspect
    return { sx: (vw - sw) / 2, sy: 0, sw, sh: vh }
  }
  const sh = vw / aspect
  return { sx: 0, sy: (vh - sh) / 2, sw: vw, sh }
}

// Deterministic 0..1 hash (no Math.random during render)
const hash = (n) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

function canvasTexture(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  return { canvas, ctx: canvas.getContext('2d'), texture }
}

// "LOOK IN MIRROR" hover label, drawn on a canvas and shown on a small plane above the frame.
// Not a drei <Html>: a plain <Html> mounting resets the canvas z-index / position that the
// monitor's <Html occlude="blending"> depends on, and the desktop then shows through every wall.
const TIP_W = 0.28 // m (narrower than the shrunk 0.30 m frame)
function makeTooltip() {
  // Pure black box, no border, crisp white Amatic SC (2026-12-30, Vibhu); drawn at 2× (1024 × 192)
  // so the letters stay sharp up close
  const kit = canvasTexture(1024, 192)
  const draw = () => {
    const { canvas, ctx } = kit
    const { width: w, height: h } = canvas
    ctx.fillStyle = '#000000'
    ctx.fillRect(0, 0, w, h)
    ctx.fillStyle = '#ffffff'
    ctx.font = `700 124px ${FONT}`
    ctx.letterSpacing = '20px'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('LOOK IN MIRROR', w / 2 + 10, h / 2 + 6) // +10: letter spacing trails the last letter
    kit.texture.needsUpdate = true
  }
  draw()
  return { ...kit, draw }
}

// Soft dark edge vignette + a faint diagonal glass sheen, laid over the webcam / selfie
function makeVignette() {
  const { canvas, ctx, texture } = canvasTexture(256, Math.round((256 * GH) / GW))
  const { width: w, height: h } = canvas
  const v = ctx.createRadialGradient(w / 2, h / 2, Math.min(w, h) * 0.42, w / 2, h / 2, Math.hypot(w, h) * 0.56)
  v.addColorStop(0, 'rgba(0,0,0,0)')
  v.addColorStop(1, 'rgba(0,0,0,0.5)')
  ctx.fillStyle = v
  ctx.fillRect(0, 0, w, h)
  const sheen = ctx.createLinearGradient(0, 0, w, h)
  sheen.addColorStop(0.18, 'rgba(255,255,255,0)')
  sheen.addColorStop(0.3, 'rgba(255,255,255,0.09)')
  sheen.addColorStop(0.42, 'rgba(255,255,255,0)')
  ctx.fillStyle = sheen
  ctx.fillRect(0, 0, w, h)
  return texture
}

// Caption strip: dark gradient scrim + "etched" text, redrawn as it types in
function makeCaption() {
  const kit = canvasTexture(SELFIE_W, Math.round(SELFIE_W * CAPTION_BAND * (GH / GW)))
  kit.draw = (text, fitText = text) => {
    const { canvas, ctx, texture } = kit
    const { width: w, height: h } = canvas
    ctx.clearRect(0, 0, w, h)
    const g = ctx.createLinearGradient(0, 0, 0, h)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,0.62)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    let px = 66
    ctx.font = `700 ${px}px ${FONT}`
    while (px > 30 && ctx.measureText(fitText).width > w * 0.9) {
      px -= 2
      ctx.font = `700 ${px}px ${FONT}`
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = 'rgba(0,0,0,0.55)'
    ctx.shadowBlur = 8
    ctx.fillStyle = 'rgba(255,255,255,0.93)'
    ctx.fillText(text, w / 2, h * 0.6)
    ctx.shadowBlur = 0
    texture.needsUpdate = true
  }
  return kit
}

// Frosted glass + "Camera shy?" (no camera / permission denied)
function makeFrost() {
  const kit = canvasTexture(480, Math.round((480 * GH) / GW))
  kit.draw = () => {
    const { canvas, ctx, texture } = kit
    const { width: w, height: h } = canvas
    ctx.clearRect(0, 0, w, h)
    ctx.fillStyle = 'rgba(226,232,238,0.64)'
    ctx.fillRect(0, 0, w, h)
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = `rgba(255,255,255,${0.05 + hash(i + 0.3) * 0.12})`
      ctx.fillRect(hash(i) * w, hash(i + 0.7) * h, 1 + hash(i + 0.1) * 2, 1 + hash(i + 0.9) * 2)
    }
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.shadowColor = 'rgba(255,255,255,0.8)'
    ctx.shadowBlur = 6
    ctx.fillStyle = 'rgba(24,26,30,0.86)'
    ctx.font = `700 64px ${FONT}`
    ctx.fillText(MIRROR_FALLBACK_TEXT[0], w / 2, h * 0.44)
    // Amatic SC Bold is still thin: a same-ink stroke makes "Camera shy?" read bold
    ctx.shadowBlur = 0
    ctx.strokeStyle = 'rgba(24,26,30,0.86)'
    ctx.lineWidth = 2.4
    ctx.lineJoin = 'round'
    ctx.strokeText(MIRROR_FALLBACK_TEXT[0], w / 2, h * 0.44)
    ctx.shadowBlur = 6
    ctx.font = `700 44px ${FONT}`
    ctx.fillText(MIRROR_FALLBACK_TEXT[1], w / 2, h * 0.53)
    ctx.shadowBlur = 0
    texture.needsUpdate = true
  }
  kit.draw()
  return kit
}

// Synthesized camera shutter: filtered noise burst + two mechanical clicks (no audio files)
function playShutter(ctx) {
  if (!ctx || ctx.state === 'closed') return
  const t = ctx.currentTime + 0.01
  const out = ctx.createGain()
  out.gain.value = 0.55
  out.connect(ctx.destination)

  const len = Math.floor(ctx.sampleRate * 0.09)
  const buf = ctx.createBuffer(1, len, ctx.sampleRate)
  const data = buf.getChannelData(0)
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3)
  const noise = ctx.createBufferSource()
  noise.buffer = buf
  const band = ctx.createBiquadFilter()
  band.type = 'bandpass'
  band.frequency.value = 2600
  band.Q.value = 0.9
  const ng = ctx.createGain()
  ng.gain.setValueAtTime(0.6, t)
  ng.gain.exponentialRampToValueAtTime(0.001, t + 0.09)
  noise.connect(band).connect(ng).connect(out)
  noise.start(t)

  for (const [at, f, v] of [
    [0, 1900, 0.32],
    [0.075, 1150, 0.2],
  ]) {
    const o = ctx.createOscillator()
    o.type = 'square'
    o.frequency.setValueAtTime(f, t + at)
    o.frequency.exponentialRampToValueAtTime(f * 0.4, t + at + 0.02)
    const g = ctx.createGain()
    g.gain.setValueAtTime(v, t + at)
    g.gain.exponentialRampToValueAtTime(0.001, t + at + 0.025)
    o.connect(g).connect(out)
    o.start(t + at)
    o.stop(t + at + 0.03)
  }
}

// Polaroid PNG (white border, the selfie, caption), downloaded locally — never uploaded
function savePolaroid(photo, caption) {
  const B = 48
  const BOTTOM = 210
  const W = SELFIE_W + B * 2
  const H = SELFIE_H + B + BOTTOM
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fbfaf6'
  ctx.fillRect(0, 0, W, H)
  ctx.drawImage(photo, B, B)
  ctx.strokeStyle = 'rgba(0,0,0,0.1)'
  ctx.strokeRect(B + 0.5, B + 0.5, SELFIE_W - 1, SELFIE_H - 1)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#2a2a2e'
  let px = 58
  ctx.font = `700 ${px}px ${FONT}`
  while (px > 28 && ctx.measureText(caption ?? '').width > SELFIE_W) {
    px -= 2
    ctx.font = `700 ${px}px ${FONT}`
  }
  ctx.fillText(caption ?? '', W / 2, B + SELFIE_H + BOTTOM * 0.42)
  canvas.toBlob((blob) => {
    if (!blob) return
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'ee305-mirror-selfie.png'
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }, 'image/png')
}

/* The selfie engine: plain closure state (stream, timers, textures), outside React so teardown
   never waits on a render. `cb` pushes what the scene needs to show back into React. Every
   async step carries the run number it started with; reset() bumps it, so anything that
   resolves later (e.g. getUserMedia after Esc) is dropped and its stream stopped. */
function createSelfieEngine(cb) {
  let run = 0
  let stream = null
  let video = null
  let timer = 0
  let videoTex = null
  let photoTex = null
  let photoCanvas = null
  let caption = null
  let lastCaption = -1
  let snapAt = 0
  let audio = null

  const stopCamera = () => {
    stopTracks(stream)
    stream = null
    if (video) {
      video.pause()
      video.srcObject = null
      video = null
    }
  }
  const dropVideo = () => {
    if (!videoTex) return
    videoTex.dispose()
    videoTex = null
    cb.video(null)
  }
  const dropPhoto = () => {
    if (photoTex) photoTex.dispose()
    photoTex = null
    photoCanvas = null
    caption = null
    cb.photo(null, null)
  }
  const fail = (r) => {
    if (r !== run) return
    stopCamera()
    dropVideo()
    cb.phase('FALLBACK')
  }

  const snap = (r) => {
    if (r !== run || !video) return
    const canvas = document.createElement('canvas')
    canvas.width = SELFIE_W
    canvas.height = SELFIE_H
    const ctx = canvas.getContext('2d')
    const { sx, sy, sw, sh } = coverCrop(video.videoWidth, video.videoHeight)
    ctx.translate(SELFIE_W, 0)
    ctx.scale(-1, 1) // mirrored, like the glass
    ctx.drawImage(video, sx, sy, sw, sh, 0, 0, SELFIE_W, SELFIE_H)
    stopCamera() // webcam LED off the instant we have the frame
    dropVideo()

    const tex = new THREE.CanvasTexture(canvas)
    tex.colorSpace = THREE.SRGBColorSpace
    photoTex = tex
    photoCanvas = canvas
    let i = Math.floor(Math.random() * MIRROR_CAPTIONS.length)
    if (i === lastCaption) i = (i + 1) % MIRROR_CAPTIONS.length // never the same line twice in a row
    lastCaption = i
    caption = MIRROR_CAPTIONS[i]
    snapAt = performance.now()
    cb.photo(tex, caption)
    cb.phase('CAPTURED')
    if (!cb.isMuted()) playShutter(audio)
  }

  const start = () => {
    const r = ++run
    clearTimeout(timer)
    stopCamera()
    dropVideo()
    dropPhoto()
    cb.phase('CAPTURING')
    // Made inside the click (a user gesture), so the shutter can play a second later
    if (!audio && window.AudioContext) audio = new window.AudioContext()
    audio?.resume?.().catch(() => {})

    const md = navigator.mediaDevices
    if (!md?.getUserMedia) {
      fail(r) // insecure origin / no camera API
      return
    }
    md.getUserMedia(CAMERA)
      .then((s) => {
        if (r !== run) {
          stopTracks(s) // stepped back while the browser was asking
          return
        }
        stream = s
        const v = document.createElement('video')
        v.muted = true
        v.playsInline = true
        v.setAttribute('playsinline', '')
        v.srcObject = s
        video = v
        const onPlaying = () => {
          if (r !== run) return
          if (!v.videoWidth) {
            requestAnimationFrame(onPlaying)
            return
          }
          const tex = new THREE.VideoTexture(v)
          tex.colorSpace = THREE.SRGBColorSpace
          const { sx, sy, sw, sh } = coverCrop(v.videoWidth, v.videoHeight)
          const rx = sw / v.videoWidth
          const ry = sh / v.videoHeight
          // Cover crop + horizontal flip: u 0 → crop's right edge, u 1 → its left edge
          tex.repeat.set(-rx, ry)
          tex.offset.set((sx + sw) / v.videoWidth, 1 - (sy + sh) / v.videoHeight)
          videoTex = tex
          cb.video(tex)
          timer = setTimeout(() => snap(r), SETTLE_MS)
        }
        v.addEventListener('playing', onPlaying, { once: true })
        v.play().catch(() => fail(r))
      })
      .catch(() => fail(r)) // NotAllowedError / NotFoundError / NotReadableError …
  }

  const reset = () => {
    run++
    clearTimeout(timer)
    stopCamera()
    dropVideo()
    dropPhoto()
    cb.phase('IDLE')
  }

  return {
    start,
    reset,
    save: () => photoCanvas && savePolaroid(photoCanvas, caption),
    sinceSnap: () => performance.now() - snapAt,
    destroy: () => {
      reset()
      audio?.close?.().catch(() => {})
      audio = null
    },
  }
}

// ---------------------------------------------------------------------------
// Component
// ---------------------------------------------------------------------------

const canLook = () => {
  const room = useElectricalStore.getState()
  return useWorldStore.getState().worldMode === 'IN_ROOM' && room.cameraMode === 'ROOM' && !room.isTransitioningBack
}

const bars = [
  // [x, y, w, h]: top, bottom, left, right (diffuser band)
  [0, GH / 2 + BW / 2, LED_OUTER_W, BW],
  [0, -GH / 2 - BW / 2, LED_OUTER_W, BW],
  [-GW / 2 - BW / 2, 0, BW, GH],
  [GW / 2 + BW / 2, 0, BW, GH],
]
// Backlit wall spill: rounded-rect distance to the band's outer edge → the LED colour right at the
// edge, tapering into the glow colour and gone ~9 cm out. uProgress fades the whole perimeter evenly.
// Normal blending + tone mapping, peak alpha uPeak, so it never clips to white on the grey wall.
const HALO_VERT = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`
const HALO_FRAG = /* glsl */ `
  uniform float uProgress;
  uniform float uPeak; // peak alpha (MIRROR_LED_CONFIG.wallSpillOpacity)
  uniform vec2 uHalf;  // frame outer half-size (m)
  uniform vec2 uPlane; // halo plane size (m)
  uniform vec3 uLip;   // LED colour at the band (linear)
  uniform vec3 uWash;  // glow colour further out (linear)
  varying vec2 vUv;

  float sdRoundedBox(vec2 p, vec2 b, float r) {
    vec2 q = abs(p) - b + r;
    return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  }

  void main() {
    vec2 p = (vUv - 0.5) * uPlane;
    float d = sdRoundedBox(p, uHalf, 0.003);
    if (d <= 0.0 || uProgress <= 0.001) discard; // never inside the frame

    float falloff = exp(-d / 0.022) * (1.0 - smoothstep(0.06, 0.095, d));
    vec3 col = mix(uWash, uLip, exp(-d / 0.012));
    gl_FragColor = vec4(col, uPeak * falloff * uProgress);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`

function makeHalo() {
  const plane = [MIRROR_OUTER_W + HALO_MARGIN * 2, MIRROR_OUTER_H + HALO_MARGIN * 2]
  const geometry = new THREE.PlaneGeometry(plane[0], plane[1])
  const material = new THREE.ShaderMaterial({
    vertexShader: HALO_VERT,
    fragmentShader: HALO_FRAG,
    uniforms: {
      uProgress: { value: 0 },
      uPeak: { value: LED.wallSpillOpacity },
      uHalf: { value: new THREE.Vector2(LED_OUTER_W / 2, LED_OUTER_H / 2) },
      uPlane: { value: new THREE.Vector2(plane[0], plane[1]) },
      uLip: { value: new THREE.Color(LED_MODE.ledColor) },
      uWash: { value: new THREE.Color(LED_MODE.glowColor) },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
    toneMapped: true,
  })
  return { geometry, material }
}

// Diffuser band materials (front face frosted + emissive, sides glass edge) + the touch icon
function makeLed() {
  const diffuser = new THREE.MeshStandardMaterial({
    color: LED.frostedOffColor,
    roughness: 0.85,
    metalness: 0,
    emissive: LED_MODE.ledColor,
    emissiveIntensity: 0,
  })
  const edge = new THREE.MeshStandardMaterial({ color: LED.glassEdgeColor, roughness: 0.3, metalness: 0.1 })
  const { r, ring, innerR } = LED.touchIcon
  return {
    diffuser,
    edge,
    barMaterials: [edge, edge, edge, edge, diffuser, edge], // box groups: ±x, ±y, +z (front), -z
    iconRing: new THREE.RingGeometry(r - ring, r, 48),
    iconDot: new THREE.RingGeometry(innerR - ring, innerR, 32),
    icon: new THREE.MeshBasicMaterial({
      color: LED.frostedOffColor,
      transparent: true,
      opacity: LED.touchIcon.offOpacity,
      depthWrite: false,
      toneMapped: false,
    }),
  }
}

export default function WallMirror() {
  const inRoom = useWorldStore((s) => s.worldMode === 'IN_ROOM')
  const focused = useElectricalStore((s) => s.cameraMode === 'MIRROR_FOCUS')
  const phase = useElectricalStore((s) => s.mirrorPhase)
  const setMirrorPhase = useElectricalStore((s) => s.setMirrorPhase)
  const enterMirrorFocus = useElectricalStore((s) => s.enterMirrorFocus)
  const exitMirrorFocus = useElectricalStore((s) => s.exitMirrorFocus)
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)

  const [hovered, setHovered] = useState(false)
  const [videoTex, setVideoTex] = useState(null)
  const [photo, setPhoto] = useState({ tex: null, caption: null })

  const haloRef = useRef()
  const haloLightRef = useRef()
  const bandRef = useRef() // one band mesh: all four share the materials
  const iconRef = useRef() // icon ring (both icon meshes share its material)
  const flashRef = useRef()
  const frostRef = useRef()
  const captionRef = useRef()
  const typed = useRef(-1) // caption characters currently drawn

  const reflector = useMemo(() => {
    const r = new Reflector(new THREE.PlaneGeometry(GW, GH), {
      textureWidth: 512,
      textureHeight: 512,
      color: 0xd8dce0, // faint cool tint: reads as glass, not a screen
      clipBias: 0.003,
    })
    r.userData.mirrorGlass = true
    return r
  }, [])
  const vignette = useMemo(() => makeVignette(), [])
  const captionKit = useMemo(() => makeCaption(), [])
  const frost = useMemo(() => makeFrost(), [])
  const tooltip = useMemo(() => makeTooltip(), [])
  const halo = useMemo(() => makeHalo(), [])
  const led = useMemo(() => makeLed(), [])
  const engine = useMemo(
    () =>
      createSelfieEngine({
        phase: setMirrorPhase,
        video: setVideoTex,
        photo: (tex, caption) => setPhoto({ tex, caption }),
        isMuted: () => useElectricalStore.getState().musicMuted,
      }),
    [setMirrorPhase]
  )

  // GPU cleanup + bulletproof camera teardown on unmount
  useEffect(
    () => () => {
      engine.destroy()
      reflector.dispose() // render target + material
      reflector.geometry.dispose()
      vignette.dispose()
      captionKit.texture.dispose()
      frost.texture.dispose()
      tooltip.texture.dispose()
      halo.geometry.dispose()
      halo.material.dispose()
      led.diffuser.dispose()
      led.edge.dispose()
      led.iconRing.dispose()
      led.iconDot.dispose()
      led.icon.dispose()
    },
    [engine, reflector, vignette, captionKit, frost, tooltip, halo, led]
  )

  // Amatic SC may still be loading the first time the frost is drawn: redraw once it's in
  useEffect(() => {
    document.fonts?.load(`700 44px ${FONT}`).then(() => {
      frost.draw()
      tooltip.draw()
    }).catch(() => {})
  }, [frost, tooltip])

  // Stepping back (Esc / ESC keycap / click outside) ends the session; RETAKE / SAVE from the HUD.
  // Leaving the room while focused (shouldn't happen: Enter / portals are off) steps back too.
  useEffect(() => {
    const offRoom = useElectricalStore.subscribe((s, prev) => {
      if (prev.cameraMode === 'MIRROR_FOCUS' && s.cameraMode !== 'MIRROR_FOCUS') engine.reset()
      if (s.mirrorRetakeSeq !== prev.mirrorRetakeSeq && s.cameraMode === 'MIRROR_FOCUS') engine.start()
      if (s.mirrorSaveSeq !== prev.mirrorSaveSeq) engine.save()
    })
    const offWorld = useWorldStore.subscribe((s) => {
      if (s.worldMode !== 'IN_ROOM' && useElectricalStore.getState().cameraMode === 'MIRROR_FOCUS') exitMirrorFocus()
    })
    return () => {
      offRoom()
      offWorld()
    }
  }, [engine, exitMirrorFocus])

  const shownTex = photo.tex ?? videoTex
  // Reflection only renders inside the room and while the glass isn't showing the camera
  const showReflection = inRoom && !shownTex

  useFrame((_, delta) => {
    const dt = Math.min(delta, 1 / 30)
    // LED (band + wall spill + touch icon) and bounce light: off idle, on while hovered or focused
    const glow = inRoom && (focused || hovered) ? 1 : 0
    const lightTarget = !inRoom ? 0 : focused ? LED.bounceLight.focus : hovered ? LED.bounceLight.hover : 0
    const u = haloRef.current?.material.uniforms.uProgress // via the scene graph, not the memo
    const light = haloLightRef.current
    if (u && (glow > 0 || u.value > 0.001)) {
      u.value = THREE.MathUtils.damp(u.value, glow, HALO_DAMP, dt)
      if (glow === 0 && u.value < 0.001) u.value = 0
      const k = u.value
      const band = bandRef.current?.material[4]
      if (band) band.emissiveIntensity = LED.litEmissiveIntensity * k
      const icon = iconRef.current?.material
      if (icon) {
        icon.color.lerpColors(ICON_OFF, ICON_ON, k)
        icon.opacity = THREE.MathUtils.lerp(LED.touchIcon.offOpacity, LED.touchIcon.litOpacity, k)
      }
    }
    if (light && (lightTarget > 0 || light.intensity > 0)) {
      light.intensity = THREE.MathUtils.damp(light.intensity, lightTarget, HALO_DAMP, dt)
      if (lightTarget === 0 && light.intensity < 0.001) light.intensity = 0
    }
    if (frostRef.current) {
      const m = frostRef.current.material
      m.opacity = THREE.MathUtils.damp(m.opacity, phase === 'FALLBACK' ? 1 : 0, 3, dt)
      frostRef.current.visible = m.opacity > 0.01
    }
    if (photo.tex) {
      const t = engine.sinceSnap()
      if (flashRef.current) {
        const k = Math.min(t / FLASH_MS, 1)
        flashRef.current.material.opacity = FLASH_PEAK * (1 - k) * (1 - k) // ease-out
        flashRef.current.visible = k < 1
      }
      const n = Math.max(0, Math.min(photo.caption.length, Math.floor((t - CAPTION_DELAY_MS) / TYPE_MS)))
      if (n !== typed.current) {
        typed.current = n
        captionKit.draw(photo.caption.slice(0, n), photo.caption)
      }
      if (captionRef.current) captionRef.current.visible = n > 0
    } else {
      typed.current = -1
      if (flashRef.current) flashRef.current.visible = false
      if (captionRef.current) captionRef.current.visible = false
    }
  })

  const bandH = GH * CAPTION_BAND

  return (
    // Wall face z = 3.40; turned π so local +Z (the glass normal) points into the room (-Z)
    <group position={[MIRROR.x, MIRROR.y, MIRROR.wallZ]} rotation={[0, Math.PI, 0]}>
      <object3D name={MIRROR_ANCHOR} position={[0, 0, GZ]} />

      {/* LED wall spill, 1.5 mm off the wall behind the band (not clickable), plus a very faint
          bounce light in front in the LED's glow colour */}
      <mesh ref={haloRef} geometry={halo.geometry} material={halo.material} position={[0, 0, 0.0015]} raycast={() => null} />
      <pointLight ref={haloLightRef} position={[0, 0, 0.22]} color={LED_MODE.glowColor} intensity={0} distance={0.9} decay={2} />

      <group
        onClick={(e) => {
          e.stopPropagation()
          if (!canLook()) return
          setHovered(false)
          clearHoverHint(HOVER_HINTS.mirror)
          document.body.style.cursor = 'auto'
          enterMirrorFocus()
          engine.start() // inside the click: the browser's own permission prompt, no extra UI
        }}
        onPointerOver={(e) => {
          e.stopPropagation()
          if (!canLook()) return
          document.body.style.cursor = 'pointer'
          setHovered(true)
          setHoverHint(HOVER_HINTS.mirror)
        }}
        onPointerOut={() => {
          if (!hovered) return
          document.body.style.cursor = 'auto'
          setHovered(false)
          clearHoverHint(HOVER_HINTS.mirror)
        }}
      >
        {/* Backing board behind the glass (tucked inside the band), then the four frosted LED
            diffuser strips, flush with the glass face */}
        <mesh position={[0, 0, 0.005]}>
          <boxGeometry args={[GW + BW, GH + BW, 0.006]} />
          <meshStandardMaterial color={FRAME_COLOR} roughness={0.9} />
        </mesh>
        {bars.map(([x, y, w, h], i) => (
          <mesh key={i} ref={i === 0 ? bandRef : undefined} position={[x, y, BAND_Z0 + BAND_D / 2]} material={led.barMaterials}>
            <boxGeometry args={[w, h, BAND_D]} />
          </mesh>
        ))}
        {/* Touch-sensor icon on the glass, just above the bottom band (hidden under the camera / selfie) */}
        <group position={[0, -GH / 2 + LED.touchIcon.fromBottom, GZ + 0.0003]} visible={!shownTex}>
          <mesh ref={iconRef} geometry={led.iconRing} material={led.icon} />
          <mesh geometry={led.iconDot} material={led.icon} />
        </group>
        {/* Plain dark glass: what shows whenever the reflection is off (outside, transitions) */}
        <mesh position={[0, 0, GZ - 0.0008]} userData={{ mirrorGlass: true }}>
          <planeGeometry args={[GW, GH]} />
          <meshStandardMaterial color="#3a4148" roughness={0.12} metalness={0.2} />
        </mesh>
        <primitive object={reflector} position={[0, 0, GZ]} visible={showReflection} />

        {/* Webcam feed, then the frozen selfie (+ vignette and sheen) */}
        {shownTex && (
          <>
            <mesh key={shownTex.uuid} position={[0, 0, GZ + 0.0004]} userData={{ mirrorGlass: true }}>
              <planeGeometry args={[GW, GH]} />
              <meshBasicMaterial map={shownTex} toneMapped={false} />
            </mesh>
            <mesh position={[0, 0, GZ + 0.0008]}>
              <planeGeometry args={[GW, GH]} />
              <meshBasicMaterial map={vignette} transparent depthWrite={false} toneMapped={false} />
            </mesh>
          </>
        )}
        <mesh ref={captionRef} position={[0, -GH / 2 + bandH / 2, GZ + 0.0012]} visible={false}>
          <planeGeometry args={[GW, bandH]} />
          <meshBasicMaterial map={captionKit.texture} transparent depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh ref={frostRef} position={[0, 0, GZ + 0.0012]} visible={false}>
          <planeGeometry args={[GW, GH]} />
          <meshBasicMaterial map={frost.texture} transparent opacity={0} depthWrite={false} toneMapped={false} />
        </mesh>
        <mesh ref={flashRef} position={[0, 0, GZ + 0.0016]} visible={false}>
          <planeGeometry args={[GW, GH]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>

      {/* Hover tooltip just above the frame */}
      {hovered && (
        <mesh position={[0, MIRROR_OUTER_H / 2 + 0.05, 0.03]} raycast={() => null}>
          <planeGeometry args={[TIP_W, (TIP_W * 192) / 1024]} />
          <meshBasicMaterial map={tooltip.texture} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      )}

      {/* While focused: an invisible shield in front of everything nearby (door, almirah, desk…)
          swallows clicks / hovers. A click that isn't on the glass steps back. */}
      {focused && (
        <mesh
          position={[0, 0, SHIELD_Z]}
          visible={false}
          onClick={(e) => {
            e.stopPropagation()
            if (e.intersections.some((h) => h.object.userData.mirrorGlass)) return
            exitMirrorFocus()
          }}
          onPointerOver={(e) => e.stopPropagation()}
          onPointerMove={(e) => e.stopPropagation()}
        >
          <planeGeometry args={[6, 6]} />
          <meshBasicMaterial />
        </mesh>
      )}
    </group>
  )
}
