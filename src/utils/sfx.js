/* Tiny synthesized UI sounds (Web Audio, no audio files). They respect the room's mute toggle
   (useElectricalStore.musicMuted — the speaker keycap / M key) and only ever play right after a
   click or key press, so the browser lets the AudioContext start. */

import { useElectricalStore } from '../store/useElectricalStore'

let ctx = null
function audio() {
  if (useElectricalStore.getState().musicMuted) return null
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
  const c = audio()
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
    const c = audio()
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
