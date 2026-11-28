import { useEffect, useRef } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'

// "Listening to Raindrops (drizzle loop)" — NASA, public domain, no attribution required.
// Source: https://commons.wikimedia.org/wiki/File:Listening_to_Raindrops_(1035382_-_drizzle_loop).mp3
// MP3 so it plays in every browser (an OGG with a Theora stream was refused by Chrome).
const MUSIC_SRC = '/music/rain-drizzle-loop.mp3'
const VOLUME = 0.35 // quiet background level
const FADE_MS = 900

/*
  Looping background music (no UI). Browsers block audio until the visitor
  interacts with the page, so playback starts on the first click/tap/keypress.
  Muting (speaker keycap or M) fades out and pauses; unmuting fades back in.
*/
export default function BackgroundMusic() {
  const muted = useElectricalStore((s) => s.musicMuted)
  const audioRef = useRef(null)
  const unlockedRef = useRef(false) // has the visitor interacted yet?
  const fadeRef = useRef(null)

  // Smoothly move the volume to `target`; pause at the end when fading out
  const fadeTo = (target) => {
    const audio = audioRef.current
    if (!audio) return
    clearInterval(fadeRef.current)
    if (target > 0 && audio.paused) audio.play().catch(() => {})
    const steps = 30
    const step = (target - audio.volume) / steps
    let i = 0
    fadeRef.current = setInterval(() => {
      i += 1
      audio.volume = Math.min(1, Math.max(0, audio.volume + step))
      if (i >= steps) {
        clearInterval(fadeRef.current)
        audio.volume = target
        if (target === 0) audio.pause()
      }
    }, FADE_MS / steps)
  }

  // Create the audio element once
  useEffect(() => {
    const audio = new Audio(MUSIC_SRC)
    audio.loop = true
    audio.volume = 0
    audio.preload = 'auto'
    const onError = () =>
      console.warn(`BackgroundMusic: couldn't load ${MUSIC_SRC} — add the track to public/music/`)
    audio.addEventListener('error', onError)
    audioRef.current = audio

    // Start on the first interaction (autoplay policy). CAPTURE phase so it still fires when
    // the clicked element stops propagation (speaker keycap, dialogue box, 3D handlers…).
    const unlock = () => {
      if (unlockedRef.current) return
      unlockedRef.current = true
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('keydown', unlock, true)
      if (!useElectricalStore.getState().musicMuted) fadeTo(VOLUME)
    }
    window.addEventListener('pointerdown', unlock, true)
    window.addEventListener('keydown', unlock, true)

    return () => {
      clearInterval(fadeRef.current)
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('keydown', unlock, true)
      audio.removeEventListener('error', onError)
      audio.pause()
      audio.src = ''
    }
  }, [])

  // React to mute / unmute — only real changes, never the initial render (which isn't an
  // interaction). Toggling IS an interaction, so it also unlocks audio.
  const prevMutedRef = useRef(muted)
  useEffect(() => {
    if (prevMutedRef.current === muted) return
    prevMutedRef.current = muted
    unlockedRef.current = true
    fadeTo(muted ? 0 : VOLUME)
  }, [muted])

  return null
}
