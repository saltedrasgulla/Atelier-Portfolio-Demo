import { useCallback, useEffect, useRef, useState } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'
import { useWorldStore } from '../store/useWorldStore'

/* Driving controls card (drive, drift & boost, map & reset): once per page load, the first time the
   visitor steps out to the golf cart. The outdoor twin of Screen5Controls: same glass card, fades and
   ways to close, so restyle the two together. While it's up it takes every pointer event and
   shortcut, GolfCart takes no input (from the moment of stepping out), useWorldStore.enterRoom does nothing (the cart is parked on the
   ENTER ROOM pad, so Enter must only close the card) and CampusDialogues holds its lines back. */

const OPEN_DELAY_MS = 220 // a glimpse of the cart and the campus first
const FADE_MS = 320
const CRIMSON = '#d03a55' // START's hover colour (BootOverlay)
const LINE = '#F2F2F0'

// The scrim and the card fade separately: an opacity on a shared parent would switch the card's
// backdrop blur off until the fade ends
const CSS = `
.cc-root { position: fixed; inset: 0; z-index: 9000; display: flex; align-items: center; justify-content: center;
  outline: none; user-select: none; text-align: center; font-family: 'Dosis', system-ui, sans-serif; font-weight: 500; }
.cc-scrim { position: absolute; inset: 0; background: rgba(6, 6, 8, 0.38); }
.cc-fade { animation: ccFadeIn ${FADE_MS}ms ease both; }
.cc-leaving .cc-fade { animation: ccFadeOut ${FADE_MS}ms ease both; }
.cc-card { position: relative; box-sizing: border-box; width: calc(100vw - 40px); max-width: 720px;
  max-height: calc(100vh - 40px); max-height: calc(100dvh - 40px); overflow-y: auto; scrollbar-width: none;
  padding: 30px 32px; background: rgba(10, 11, 15, 0.84);
  -webkit-backdrop-filter: blur(16px) saturate(120%); backdrop-filter: blur(16px) saturate(120%);
  border: 1px solid rgba(255, 255, 255, 0.14); border-radius: 16px;
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.42), inset 0 1px 0 rgba(255, 255, 255, 0.08); }
.cc-eyebrow { font-size: 11px; line-height: 1.4; letter-spacing: 0.20em; text-indent: 0.20em; color: rgba(255, 255, 255, 0.55); }
.cc-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin: 24px 0 26px; }
.cc-col { position: relative; display: flex; flex-direction: column; align-items: center; }
.cc-col + .cc-col::before { content: ''; position: absolute; left: -10px; top: 0; bottom: 0; border-left: 1px solid rgba(255, 255, 255, 0.09); }
.cc-title { margin: 12px 0 6px; font-family: 'Amatic SC', cursive; font-weight: 700; font-size: 24px; line-height: 1.1;
  letter-spacing: 0.08em; text-indent: 0.08em; color: #F5F4F0; }
.cc-sub { margin: 0; max-width: 170px; font-size: 12px; line-height: 1.5; text-wrap: balance; white-space: pre-line; color: rgba(224, 228, 236, 0.72); }
.cc-btn { margin: 7px 0; padding: 9.4px 37.4px 10.7px; background: transparent; border: 1px solid rgba(255, 255, 255, 0.22); border-radius: 2px;
  font-family: 'Amatic SC', cursive; font-weight: 700; font-size: 29.9px; line-height: 1.2; letter-spacing: 0.08em; text-indent: 0.08em;
  color: #F5F4F0; cursor: pointer; transition: color 0.15s ease, border-color 0.15s ease; -webkit-tap-highlight-color: transparent; }
.cc-btn:hover, .cc-btn:focus-visible { color: ${CRIMSON}; border-color: ${CRIMSON}; outline: none; }

.cc-legend { fill: ${LINE}; stroke: none; font-family: 'Dosis', system-ui, sans-serif; font-weight: 700; text-anchor: middle; }
.cc-lit { fill: ${LINE}; fill-opacity: 0; animation: ccLit 2.4s ease-in-out infinite; }
.cc-streaks { animation: ccStreaks 2s ease-in-out infinite; }

@keyframes ccFadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes ccFadeOut { from { opacity: 1; } to { opacity: 0; } }
@keyframes ccLit { 0%, 100% { fill-opacity: 0; } 50% { fill-opacity: 0.24; } }
@keyframes ccStreaks { 0%, 100% { opacity: 0.35; transform: translateX(-1px); } 50% { opacity: 1; transform: translateX(1.5px); } }

@media (max-width: 600px) {
  .cc-card { padding: 24px; }
  .cc-grid { grid-template-columns: 1fr; gap: 28px; margin: 18px 0 22px; }
  .cc-col + .cc-col::before { left: 15%; right: 15%; top: -14px; bottom: auto; border-left: 0; border-top: 1px solid rgba(255, 255, 255, 0.09); }
  .cc-title { margin: 6px 0 2px; }
  .cc-sub { max-width: 240px; }
}
@media (prefers-reduced-motion: reduce) {
  .cc-lit, .cc-streaks { animation: none; }
}
`

// Every figure is 64 px high at 1:1, its keys standing on the same line (y = 49)
function Figure({ width, children }) {
  return (
    <svg width={width} height="64" viewBox={`0 0 ${width} 64`} fill="none" stroke={LINE} strokeWidth="1.45" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

// One keycap, top-left at (x, y), with a letter / word; lit = softly pulsing
function Key({ x, y, w = 16, h = 16, label, size = 9.5, lit = false, children }) {
  return (
    <>
      <rect className={lit ? 'cc-lit' : undefined} x={x} y={y} width={w} height={h} rx="3.5" />
      {label && (
        <text className="cc-legend" x={x + w / 2} y={y + h / 2 + size * 0.34} fontSize={size}>
          {label}
        </text>
      )}
      {children}
    </>
  )
}

const DriveFigure = () => (
  <Figure width={120}>
    <Key x={20} y={15} label="W" lit />
    <Key x={2} y={33} label="A" />
    <Key x={20} y={33} label="S" />
    <Key x={38} y={33} label="D" />
    <path d="M58.2 36.5L61.8 27.5" opacity="0.35" />
    <Key x={84} y={15} lit />
    <Key x={66} y={33} />
    <Key x={84} y={33} />
    <Key x={102} y={33} />
    {/* arrowheads: up, left, down, right */}
    <path d="M89 24.5L92 21.5L95 24.5M75.5 38L72.5 41L75.5 44M89 39.5L92 42.5L95 39.5M108.5 38L111.5 41L108.5 44" />
  </Figure>
)

const DriftFigure = () => (
  <Figure width={112}>
    <Key x={28} y={15} w={42} label="SHIFT" size={9} />
    <path className="cc-streaks" d="M75 19.5H83M75 23H88M75 26.5H80" />
    <Key x={16} y={33} w={80} label="SPACE" size={9} />
    {/* drift arc */}
    <path d="M42 53.5Q56 60.5 70 53.5M68.9 56.6L70 53.5L66.8 53" opacity="0.55" />
  </Figure>
)

const MapFigure = () => (
  <Figure width={112}>
    {/* folded map over M, reset arrow over R */}
    <path d="M31 13.5L36.3 11.5L41.7 13.5L47 11.5V22L41.7 24L36.3 22L31 24ZM36.3 11.5V22M41.7 13.5V24" opacity="0.65" />
    <path d="M79.4 13.5V16.9H76M78 19.7A5 5 0 1 1 76.8 14.4L79.4 16.9" opacity="0.65" />
    <Key x={30} y={31} w={18} h={18} label="M" size={10.5} />
    <Key x={64} y={31} w={18} h={18} label="R" size={10.5} />
  </Figure>
)

// The real outdoor keys: DRIVE_KEYS + KeyR in GolfCart, M in CampusMap
const COMMANDS = [
  { Icon: DriveFigure, title: 'DRIVE', text: 'Use WASD or Arrow keys to steer & drive' },
  { Icon: DriftFigure, title: 'DRIFT & BOOST', text: 'Hold Space to drift\nHold Shift to boost' },
  { Icon: MapFigure, title: 'MAP & RESET', text: 'Press M for campus map\nPress R to reset cart' },
]

// Nothing that happens on the overlay may reach the 3D scene
const stop = (e) => e.stopPropagation()
const stopAll = { onPointerDown: stop, onPointerUp: stop, onPointerMove: stop, onWheel: stop, onContextMenu: stop }

export default function CampusControlsModal({ anyModalOpen }) {
  const isOpen = useWorldStore((s) => s.isCampusControlsOpen)
  // Out of the door for the first time, and nothing else (map, diary…) opened in the meantime
  const firstTimeOut = useWorldStore((s) => s.worldMode === 'OUTSIDE_ROOM' && !s.hasSeenCampusControls && !s.isMapOpen)
  const reading = useElectricalStore((s) => s.isBookOpen || s.isDiaryOpen)
  const due = firstTimeOut && !reading && !anyModalOpen && !isOpen

  useEffect(() => {
    if (!due) return undefined
    const t = setTimeout(() => useWorldStore.getState().openCampusControls(), OPEN_DELAY_MS)
    return () => clearTimeout(t)
  }, [due])

  return isOpen ? <Overlay /> : null
}

function Overlay() {
  const [leaving, setLeaving] = useState(false)
  const rootRef = useRef(null)
  const buttonRef = useRef(null)
  const dismiss = useCallback(() => setLeaving(true), [])

  // Faded out → gone. Until then the overlay keeps catching clicks and keys
  useEffect(() => {
    if (!leaving) return undefined
    const t = setTimeout(() => useWorldStore.getState().closeCampusControls(), FADE_MS)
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
    // A pinch on the card mustn't zoom the whole web page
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
      className={leaving ? 'cc-root cc-leaving' : 'cc-root'}
      role="dialog"
      aria-modal="true"
      aria-label="Explore the campus by driving the cart"
      tabIndex={-1}
      {...stopAll}
      onClick={(e) => {
        e.stopPropagation()
        dismiss()
      }}
    >
      <style>{CSS}</style>
      <div className="cc-scrim cc-fade" />
      <div className="cc-card cc-fade" onClick={stop}>
        <div className="cc-eyebrow">EXPLORE THE CAMPUS BY DRIVING THE CART</div>
        <div className="cc-grid">
          {COMMANDS.map(({ Icon, title, text }) => (
            <div key={title} className="cc-col">
              <Icon />
              <h2 className="cc-title">{title}</h2>
              <p className="cc-sub">{text}</p>
            </div>
          ))}
        </div>
        <button ref={buttonRef} type="button" className="cc-btn" onClick={dismiss}>
          LET&apos;S DRIVE
        </button>
      </div>
    </div>
  )
}
