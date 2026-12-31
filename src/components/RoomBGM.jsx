import { useEffect, useRef } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'

/*
  Room background music: "Daydream" by Johnny Orlando (official lyric video), played through
  a hidden YouTube IFrame player and controlled by the speaker keycap / M key (store:
  musicMuted).

  ⚠️ Known trade-offs (Vibhu chose this knowingly): YouTube's API policies require a visible
  player (≥200×200) and disallow audio-only playback, so the embed may be blocked or stop
  working; ads can play as invisible audio; iPhones/many mobile browsers won't play a hidden
  iframe; ad blockers often block YouTube. Everything here fails silently in the console.
*/

const VIDEO_ID = 'w-UEn6P0B5Y'
const VOLUME = 38 // out of 100 — cozy background level
const API_SRC = 'https://www.youtube.com/iframe_api'

// Load the IFrame API once per page (safe under React StrictMode double-mounts)
let apiPromise = null
function loadYouTubeApi() {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (apiPromise) return apiPromise
  apiPromise = new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      resolve(window.YT)
    }
    if (!document.querySelector(`script[src="${API_SRC}"]`)) {
      const script = document.createElement('script')
      script.src = API_SRC
      script.async = true
      script.onerror = () => {
        apiPromise = null // allow a retry on a later mount
        reject(new Error('YouTube IFrame API failed to load (offline or blocked?)'))
      }
      document.head.appendChild(script)
    }
  })
  return apiPromise
}

export default function RoomBGM() {
  const hostRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    let player = null
    let ready = false

    // YouTube replaces this element with its iframe, so React must not own it
    const mountEl = document.createElement('div')
    hostRef.current?.appendChild(mountEl)

    // Desired state lives in the store; apply it whenever the player is ready.
    // (Clicks before onReady are effectively "queued" — onReady applies the latest state.)
    const apply = (muted) => {
      if (!ready || !player) return
      try {
        if (muted) {
          player.pauseVideo()
        } else {
          player.unMute()
          player.setVolume(VOLUME)
          player.playVideo()
        }
      } catch (err) {
        console.warn('RoomBGM: player call failed', err)
      }
    }

    // Quiet while muted, and while the music modal's playlist plays a preview (2026-12-31)
    const quiet = (s) => s.musicMuted || s.playlistPlaying

    // Zustand subscribers run synchronously inside set(), i.e. inside the click/keydown
    // that toggled music — so playVideo() happens within the user gesture (autoplay rules).
    const unsubscribe = useElectricalStore.subscribe((state, prev) => {
      if (quiet(state) !== quiet(prev)) apply(quiet(state))
    })

    // Music defaults to ON, but autoplay with sound is blocked until a user gesture: start it
    // on the first click / key press (capture phase, so it runs inside that gesture). Stays
    // armed until the player reports PLAYING (the first gesture may come before onReady).
    let unlocked = false
    const unlock = () => {
      if (!unlocked && !quiet(useElectricalStore.getState())) apply(false)
    }
    const removeUnlock = () => {
      unlocked = true
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('keydown', unlock, true)
    }
    window.addEventListener('pointerdown', unlock, true)
    window.addEventListener('keydown', unlock, true)

    loadYouTubeApi()
      .then((YT) => {
        if (cancelled) return
        player = new YT.Player(mountEl, {
          width: 1,
          height: 1,
          videoId: VIDEO_ID,
          playerVars: {
            autoplay: 0,
            controls: 0,
            disablekb: 1,
            fs: 0,
            modestbranding: 1,
            rel: 0,
            loop: 1,
            playlist: VIDEO_ID, // required by YouTube for single-video looping
            playsinline: 1,
          },
          events: {
            onReady: (e) => {
              if (cancelled) return
              ready = true
              e.target.setVolume(VOLUME)
              apply(quiet(useElectricalStore.getState()))
            },
            onStateChange: (e) => {
              if (e.data === window.YT.PlayerState.PLAYING) removeUnlock()
            },
            onError: (e) => {
              console.warn(`RoomBGM: YouTube player error ${e.data} (embed blocked or unavailable)`)
            },
          },
        })
      })
      .catch((err) => console.warn(`RoomBGM: ${err.message}`))

    return () => {
      cancelled = true
      ready = false
      unsubscribe()
      removeUnlock()
      try {
        player?.destroy()
      } catch {
        // player may already be gone
      }
      mountEl.remove()
    }
  }, [])

  // Off-screen, invisible, never blocks clicks
  return (
    <div
      ref={hostRef}
      aria-hidden
      style={{
        position: 'fixed',
        left: '-9999px',
        top: 0,
        width: '1px',
        height: '1px',
        overflow: 'hidden',
        opacity: 0,
        pointerEvents: 'none',
      }}
    />
  )
}
