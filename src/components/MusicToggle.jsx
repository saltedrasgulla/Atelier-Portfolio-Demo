import { useEffect, useState } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'
import { useWorldStore } from '../store/useWorldStore'
import { HOVER_HINTS } from '../data/dialogues'
import { KEYCAP_CSS, KEYCAP_SIZE, HUD_EDGE } from './keycapStyles'

function SpeakerIcon({ muted }) {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
    >
      {/* Speaker body */}
      <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" fill="currentColor" stroke="none" />
      {muted ? (
        <>
          <line x1="16" y1="9" x2="21" y2="14" />
          <line x1="21" y1="9" x2="16" y2="14" />
        </>
      ) : (
        <>
          <path d="M15.5 9.2a4 4 0 0 1 0 5.6" />
          <path d="M18.2 6.6a7.6 7.6 0 0 1 0 10.8" />
        </>
      )}
    </svg>
  )
}

// Top-left speaker keycap: mutes / unmutes the background music. The M key does the same, but
// only in the room — outside, M opens the campus map (CampusMap.jsx); the button works anywhere.
export default function MusicToggle() {
  const muted = useElectricalStore((s) => s.musicMuted)
  const toggleMusicMuted = useElectricalStore((s) => s.toggleMusicMuted)
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)
  const inRoom = useWorldStore((s) => s.worldMode === 'IN_ROOM')

  // Keycap looks pressed while M is held (same animation as clicking it)
  const [pressed, setPressed] = useState(false)

  // M toggles music in the room (ignored while typing in a text field, and outside)
  useEffect(() => {
    const isM = (e) => e.key === 'm' || e.key === 'M'
    const onKeyDown = (e) => {
      if (!isM(e) || e.ctrlKey || e.metaKey || e.altKey) return
      if (useWorldStore.getState().worldMode !== 'IN_ROOM') return
      const tag = e.target?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || e.target?.isContentEditable) return
      setPressed(true)
      if (!e.repeat) toggleMusicMuted()
    }
    const onKeyUp = (e) => {
      if (isM(e)) setPressed(false)
    }
    const release = () => setPressed(false) // e.g. window loses focus mid-press
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', release)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', release)
    }
  }, [toggleMusicMuted])

  return (
    <>
      <style>{KEYCAP_CSS}</style>
      <button
        className={pressed ? 'keycap is-pressed' : 'keycap'}
        onClick={(e) => {
          e.stopPropagation()
          toggleMusicMuted()
        }}
        onPointerDown={(e) => e.stopPropagation()}
        onMouseEnter={() => setHoverHint(HOVER_HINTS.music)}
        onMouseLeave={() => clearHoverHint(HOVER_HINTS.music)}
        aria-label={`${muted ? 'Unmute' : 'Mute'} music${inRoom ? ' (M)' : ''}`}
        aria-pressed={!muted}
        title={`${muted ? 'Unmute' : 'Mute'} music${inRoom ? ' (M)' : ''}`}
        style={{
          top: `${HUD_EDGE}px`,
          left: `${HUD_EDGE}px`,
          width: `${KEYCAP_SIZE}px`,
          padding: '0 0 4px',
          color: muted ? 'rgba(245, 245, 245, 0.45)' : 'rgba(245, 245, 245, 0.92)',
        }}
      >
        <SpeakerIcon muted={muted} />
      </button>
    </>
  )
}
