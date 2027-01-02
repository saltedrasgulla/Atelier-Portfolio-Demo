/* Tiny synthesized UI sounds (Web Audio, no audio files). They respect the room's mute toggle
   (useElectricalStore.musicMuted — the speaker keycap / M key), except the race's start lights and the door handles, and only ever play right after a
   click or key press, so the browser lets the AudioContext start. */

import { useElectricalStore } from '../store/useElectricalStore'

let ctx = null
function audio(evenMuted = false) {
  if (!evenMuted && useElectricalStore.getState().musicMuted) return null
  const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null
  if (!AC) return null
  if (!ctx) ctx = new AC()
  if (ctx.state === 'suspended') ctx.resume()
  return ctx
}

function tone(c, { freq, start, dur, gain = 0.12, type = 'sine', glideTo }) {
  const o = c.createOscillator()
  const g = c.createGain()
  o.type = type
  o.frequency.setValueAtTime(freq, start)
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, start + dur)
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(gain, start + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  o.connect(g).connect(c.destination)
  o.start(start)
  o.stop(start + dur + 0.02)
}

// Locked door: two dry latch clicks + a low wooden thunk
export function playLockedRattle() {
  const c = audio(true)
  if (!c) return
  const t = c.currentTime
  for (const [dt, f] of [[0, 1900], [0.09, 1500], [0.2, 1700]]) {
    const len = Math.floor(c.sampleRate * 0.025)
    const buf = c.createBuffer(1, len, c.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 3
    const src = c.createBufferSource()
    src.buffer = buf
    const bp = c.createBiquadFilter()
    bp.type = 'bandpass'
    bp.frequency.value = f
    bp.Q.value = 4
    const g = c.createGain()
    g.gain.value = 0.5
    src.connect(bp).connect(g).connect(c.destination)
    src.start(t + dt)
  }
  tone(c, { freq: 140, glideTo: 90, start: t, dur: 0.16, gain: 0.18, type: 'triangle' })
}

// Door handle latch release (~35 ms): high-passed noise tick + a faint metallic ping
export function playLatchClick() {
  try {
    const c = audio(true)
    if (!c) return
    const t = c.currentTime
    const len = Math.floor(c.sampleRate * 0.012)
    const buf = c.createBuffer(1, len, c.sampleRate)
    const d = buf.getChannelData(0)
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 4
    const src = c.createBufferSource()
    src.buffer = buf
    const hp = c.createBiquadFilter()
    hp.type = 'highpass'
    hp.frequency.value = 2600
    const g = c.createGain()
    g.gain.value = 0.35
    src.connect(hp).connect(g).connect(c.destination)
    src.start(t)
    tone(c, { freq: 3150, start: t + 0.002, dur: 0.033, gain: 0.025 })
    tone(c, { freq: 4870, start: t + 0.002, dur: 0.022, gain: 0.012 })
  } catch {
    // audio not unlocked / unavailable: stay silent
  }
}

// Skeleton in the almirah: a quick dry rattle of bones (short band-passed knocks + a hollow tock)
export function playBoneClack() {
  try {
    const c = audio()
    if (!c) return
    const t = c.currentTime
    for (const [dt, f] of [[0, 1500], [0.05, 1150], [0.085, 1700], [0.14, 1300], [0.2, 1550]]) {
      const len = Math.floor(c.sampleRate * 0.018)
      const buf = c.createBuffer(1, len, c.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 5
      const src = c.createBufferSource()
      src.buffer = buf
      const bp = c.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = f
      bp.Q.value = 6
      const g = c.createGain()
      g.gain.value = 0.45
      src.connect(bp).connect(g).connect(c.destination)
      src.start(t + dt)
    }
    tone(c, { freq: 420, glideTo: 300, start: t, dur: 0.06, gain: 0.05, type: 'triangle' })
  } catch {
    // audio not unlocked / unavailable: stay silent
  }
}

// Achievement chime: 'task' = two bright notes, 'gate' / 'perfect' = a rising arpeggio
export function playChime(variant = 'task') {
  const c = audio()
  if (!c) return
  const t = c.currentTime + 0.01
  const notes = variant === 'task' ? [880, 1318.5] : [659.3, 880, 1108.7, 1318.5]
  notes.forEach((freq, i) => {
    tone(c, { freq, start: t + i * 0.09, dur: 0.5, gain: 0.07 })
    tone(c, { freq: freq * 2, start: t + i * 0.09, dur: 0.25, gain: 0.02 })
  })
}

/* ---- Time trial on the running track ---- */

const safely = (play, evenMuted) => {
  try {
    const c = audio(evenMuted)
    if (c) play(c, c.currentTime + 0.005)
  } catch {
    // audio not unlocked / unavailable: stay silent
  }
}

// Filtered noise; the filter can glide (freq → glideTo)
function noise(c, { start, dur, freq, glideTo, q = 1, gain = 0.2, type = 'bandpass', attack = 0.01 }) {
  const len = Math.floor(c.sampleRate * dur)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = type
  f.frequency.setValueAtTime(freq, start)
  if (glideTo) f.frequency.exponentialRampToValueAtTime(glideTo, start + dur)
  f.Q.value = q
  const g = c.createGain()
  g.gain.setValueAtTime(0.0001, start)
  g.gain.exponentialRampToValueAtTime(gain, start + attack)
  g.gain.exponentialRampToValueAtTime(0.0001, start + dur)
  src.connect(f).connect(g).connect(c.destination)
  src.start(start)
}

// Start lights: low pip per amber light, one long high tone on green. They play with the music muted
// too (Vibhu): they're part of the countdown
export const playStartPip = () =>
  safely((c, t) => {
    tone(c, { freq: 392, start: t, dur: 0.22, gain: 0.13, type: 'square' })
    tone(c, { freq: 196, start: t, dur: 0.22, gain: 0.08 })
  }, true)
export const playStartGo = () =>
  safely((c, t) => {
    tone(c, { freq: 784, start: t, dur: 0.75, gain: 0.13, type: 'square' })
    tone(c, { freq: 1568, start: t, dur: 0.5, gain: 0.04 })
  }, true)

// Guardrails sliding out of the ground: short servo hum + clunk at the top
export const playRailRise = () =>
  safely((c, t) => {
    tone(c, { freq: 70, glideTo: 150, start: t, dur: 0.45, gain: 0.07, type: 'sawtooth' })
    noise(c, { start: t, dur: 0.45, freq: 500, glideTo: 1400, q: 2, gain: 0.05 })
    tone(c, { freq: 160, glideTo: 80, start: t + 0.43, dur: 0.14, gain: 0.14, type: 'triangle' })
  })

// Checkpoint: two rising notes, a step higher at every gate
export const playCheckpoint = (i = 0) =>
  safely((c, t) => {
    const base = [659.3, 740, 830.6][i] ?? 659.3
    for (const [k, f] of [base, base * 1.5].entries()) {
      tone(c, { freq: f, start: t + k * 0.08, dur: 0.35, gain: 0.1 })
      tone(c, { freq: f * 2, start: t + k * 0.08, dur: 0.2, gain: 0.03 })
    }
  })

export const playFinishFanfare = () =>
  safely((c, t) => {
    for (const [dt, f, dur] of [[0, 523.3, 0.16], [0.13, 659.3, 0.16], [0.26, 784, 0.16], [0.39, 1046.5, 0.7], [0.39, 784, 0.7], [0.39, 659.3, 0.7]]) {
      tone(c, { freq: f, start: t + dt, dur, gain: 0.08, type: 'triangle' })
      tone(c, { freq: f * 2, start: t + dt, dur: dur * 0.7, gain: 0.02 })
    }
  })

// Bouncing off the rubber tyres: a thump with a wobbling "boing" on top
export const playTyreBoing = (strength = 1) =>
  safely((c, t) => {
    const g = 0.12 + 0.1 * Math.min(1, strength)
    tone(c, { freq: 130, glideTo: 55, start: t, dur: 0.2, gain: g })
    tone(c, { freq: 180, glideTo: 420, start: t + 0.02, dur: 0.14, gain: g * 0.55, type: 'triangle' })
    tone(c, { freq: 400, glideTo: 210, start: t + 0.15, dur: 0.2, gain: g * 0.35, type: 'triangle' })
  })

// A plastic barrel knocked over
export const playBarrelKnock = () =>
  safely((c, t) => {
    noise(c, { start: t, dur: 0.09, freq: 700, q: 3, gain: 0.25, attack: 0.003 })
    tone(c, { freq: 210, glideTo: 120, start: t, dur: 0.16, gain: 0.12, type: 'triangle' })
  })

/* ---- The basketball court's chain-link fence ---- */

// Loose wire links knocking together: a run of short, bright, slightly off ticks that thins out
function jingle(c, t, { ticks, span, gain }) {
  for (let i = 0; i < ticks; i++) {
    const at = t + span * (i / ticks) ** 1.5 + Math.random() * 0.012
    const g = gain * (1 - i / ticks) * (0.6 + Math.random() * 0.4)
    noise(c, { start: at, dur: 0.05, freq: 2600 + Math.random() * 3200, q: 5, gain: g, attack: 0.002 })
    tone(c, { freq: 1500 + Math.random() * 1900, start: at, dur: 0.07, gain: g * 0.16, type: 'triangle' })
  }
}
// A net holding against a bump
export const playNetRattle = (strength = 1) =>
  safely((c, t) => {
    tone(c, { freq: 150, glideTo: 85, start: t, dur: 0.14, gain: 0.1 * strength, type: 'triangle' })
    jingle(c, t, { ticks: 6 + Math.round(6 * strength), span: 0.45, gain: 0.34 * strength })
  })
// A net torn out of its frame: a clang off the posts, a thump, a long jingle
export const playNetBreak = (strength = 1) =>
  safely((c, t) => {
    tone(c, { freq: 120, glideTo: 48, start: t, dur: 0.24, gain: 0.24 * strength })
    noise(c, { start: t, dur: 0.16, freq: 1900, glideTo: 700, q: 0.8, gain: 0.32 * strength, attack: 0.003 })
    for (const [f, dur] of [[412, 0.7], [1103, 0.5], [1787, 0.35], [2671, 0.25]]) tone(c, { freq: f, start: t, dur, gain: 0.035 * strength, type: 'triangle' })
    jingle(c, t + 0.03, { ticks: 15, span: 0.7, gain: 0.36 * strength })
  })
// …and clattering down
export const playNetLand = (strength = 1) =>
  safely((c, t) => {
    noise(c, { start: t, dur: 0.1, freq: 1200, q: 0.9, gain: 0.16 * strength, attack: 0.003 })
    jingle(c, t, { ticks: 7, span: 0.25, gain: 0.24 * strength })
  })

/* ---- Nirvana Park's lake ---- */

// Cart driving into the water: a low whoosh + a brighter spray on top
export const playSplash = (strength = 1) =>
  safely((c, t) => {
    const g = 0.08 + 0.12 * strength
    noise(c, { start: t, dur: 0.55, freq: 900, glideTo: 260, q: 0.7, gain: g, attack: 0.03 })
    noise(c, { start: t + 0.05, dur: 0.4, freq: 3200, glideTo: 1500, q: 0.8, gain: g * 0.4, attack: 0.05 })
  })
// Wading: a soft slosh, a little different each time
export const playWade = (strength = 1) =>
  safely((c, t) => {
    const f = 420 + Math.random() * 260
    noise(c, { start: t, dur: 0.3, freq: f, glideTo: f * 0.6, q: 1.2, gain: 0.02 + 0.03 * strength, attack: 0.08 })
  })
