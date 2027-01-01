import { useCallback, useEffect, useRef, useState } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'
import { useWorldStore } from '../store/useWorldStore'
import { useSwivelStore } from './swivelConfig'
import ControlsFigures from './ControlsFigures'

/* Screen 5 (SCREENS.SCREEN_5_CONTROLS): the controls card (zoom, pan, click) over the live room,
   once per page load, right after Screen 4's camera swivel lands. Any click outside the card,
   GOT IT, Enter, Space or Esc fades it out. While it's up it takes every pointer event and
   shortcut, App keeps the OrbitControls off, and DialogueBox holds the intro banter back. */

const OPEN_DELAY_MS = 180 // the camera visibly settles first
const FADE_MS = 320
const CRIMSON = '#d03a55' // START's hover colour (BootOverlay)

// The scrim and the card fade separately: an opacity on a shared parent would switch the card's
// backdrop blur off until the fade ends
const CSS = `
.s5-root { position: fixed; inset: 0; z-index: 9000; display: flex; align-items: center; justify-content: center;
  outline: none; user-select: none; text-align: center; font-family: 'Dosis', system-ui, sans-serif; font-weight: 500; }
.s5-scrim { position: absolute; inset: 0; background: rgba(6, 6, 8, 0.38); }
.s5-fade { animation: s5FadeIn ${FADE_MS}ms ease both; }
.s5-leaving .s5-fade { animation: s5FadeOut ${FADE_MS}ms ease both; }
.s5-card { position: relative; box-sizing: border-box; width: calc(100vw - 40px); max-width: 680px;
  max-height: calc(100vh - 40px); max-height: calc(100dvh - 40px); overflow-y: auto; scrollbar-width: none;
  padding: 30px 32px; background: rgba(10, 11, 15, 0.84);
  -webkit-backdrop-filter: blur(16px) saturate(120%); backdrop-filter: blur(16px) saturate(120%);
  border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 16px;
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.08); }
.s5-eyebrow { font-size: 10.5px; line-height: 1.4; letter-spacing: 0.22em; text-indent: 0.22em; color: rgba(255, 255, 255, 0.45); }
.s5-btn { margin: 7px 0; padding: 9.4px 37.4px 10.7px; background: transparent; border: 1px solid rgba(255, 255, 255, 0.22); border-radius: 2px;
  font-family: 'Amatic SC', cursive; font-weight: 700; font-size: 29.9px; line-height: 1.2; letter-spacing: 0.08em; text-indent: 0.08em;
  color: #F5F4F0; cursor: pointer; transition: color 0.15s ease, border-color 0.15s ease; -webkit-tap-highlight-color: transparent; }
.s5-btn:hover, .s5-btn:focus-visible { color: ${CRIMSON}; border-color: ${CRIMSON}; outline: none; }
@keyframes s5FadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes s5FadeOut { from { opacity: 1; } to { opacity: 0; } }

@media (max-width: 600px) {
  .s5-card { padding: 24px; }
}
`

// Nothing that happens on the overlay may reach the 3D scene
const stop = (e) => e.stopPropagation()
const stopAll = { onPointerDown: stop, onPointerUp: stop, onPointerMove: stop, onWheel: stop, onContextMenu: stop }

export default function Screen5Controls({ anyModalOpen }) {
  const isOpen = useWorldStore((s) => s.isScreen5Open)
  // Screen 4 has played and ended, and the plain room view is showing. A click on the monitor, mirror,
  // a book… cuts the swivel short: then the card waits until the visitor is back in the room view.
  const swivelDone = useSwivelStore((s) => s.playSeq > 0 && !s.playing)
  const inRoom = useWorldStore((s) => s.bootStage === 'STARTED' && s.worldMode === 'IN_ROOM' && !s.hasSeenScreen5)
  const roomViewFree = useElectricalStore((s) => s.cameraMode === 'ROOM' && !s.isTransitioningBack && !s.isBookOpen && !s.isDiaryOpen)
  const due = swivelDone && inRoom && roomViewFree && !anyModalOpen && !isOpen

  useEffect(() => {
    if (!due) return undefined
    const t = setTimeout(() => useWorldStore.getState().openScreen5(), OPEN_DELAY_MS)
    return () => clearTimeout(t)
  }, [due])

  return isOpen ? <Overlay /> : null
}

function Overlay() {
  const [leaving, setLeaving] = useState(false)
  const rootRef = useRef(null)
  const buttonRef = useRef(null)
  const dismiss = useCallback(() => setLeaving(true), [])

  // Faded out → gone. Until then the overlay keeps catching clicks (a double click on GOT IT)
  useEffect(() => {
    if (!leaving) return undefined
    const t = setTimeout(() => useWorldStore.getState().closeScreen5(), FADE_MS)
    return () => clearTimeout(t)
  }, [leaving])

  // Swallow every shortcut while up (they all listen on window); Enter / Space / Esc dismiss
  useEffect(() => {
    const root = rootRef.current
    root.focus({ preventScroll: true })
    const onKey = (e) => {
      e.stopPropagation()
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (['Enter', ' ', 'Escape'].includes(e.key)) {
        e.preventDefault()
        if (e.type === 'keydown' && !e.repeat) dismiss()
      } else if (e.key === 'Tab') {
        e.preventDefault() // the button is the only stop; nothing behind the card gets focus
        if (e.type === 'keydown') buttonRef.current?.focus()
      }
    }
    // Trying the pinch on the card itself mustn't zoom the whole web page
    const onWheel = (e) => {
      if (e.ctrlKey) e.preventDefault()
    }
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('keyup', onKey, true)
    root.addEventListener('wheel', onWheel, { passive: false })
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('keyup', onKey, true)
      root.removeEventListener('wheel', onWheel)
    }
  }, [dismiss])

  return (
    <div
      ref={rootRef}
      className={leaving ? 's5-root s5-leaving' : 's5-root'}
      role="dialog"
      aria-modal="true"
      aria-label="How to explore"
      tabIndex={-1}
      {...stopAll}
      onClick={(e) => {
        e.stopPropagation()
        dismiss()
      }}
    >
      <style>{CSS}</style>
      <div className="s5-scrim s5-fade" />
      <div className="s5-card s5-fade" onClick={stop}>
        <div className="s5-eyebrow">HOW TO EXPLORE</div>
        <ControlsFigures />
        <button ref={buttonRef} type="button" className="s5-btn" onClick={dismiss}>
          GOT IT
        </button>
      </div>
    </div>
  )
}
