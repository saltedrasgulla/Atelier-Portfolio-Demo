import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useProgress } from '@react-three/drei'
import { useWorldStore } from '../store/useWorldStore'
import { track } from '../utils/analytics'

/* Full-screen black boot sequence (outside <Canvas>, above everything):
   Screen 1 (bootStage LOADING) — terminal-style lines type out while the 3D scene loads behind
   it; thin progress bar (real loader progress blended with an eased creep, holds ≤ 97 % until
   the scene is truly ready). Min 2.2 s; once `isSceneReady` → "ALL SYSTEMS READY." → fade.
   Screen 2 (READY) — eyebrow + 'saltedrasgulla' title (Amatic SC Bold) + START button (click or Enter). START → bootStage STARTED, the
   overlay fades out over 0.8 s and unmounts.
   Until STARTED every keyboard shortcut is swallowed here (capture phase on `document`; the
   app's shortcuts all listen on `window` in the bubble phase). RoomBGM's "first key / click
   starts the music" listener is a window *capture* listener, so it still gets the START press. */

const LINES = [
  'BOOTING SALTEDRASGULLA.OS ...',
  'MOUNTING HOSTEL ROOM EE 305 ...',
  'CALIBRATING DESK LAMP & FAIRY LIGHTS ...',
  'WARMING UP EVYO GOLF CART SUSPENSION ...',
  'PAVING RED ROAD & COS MARKET ...',
  'COMPILING WEBGL SHADERS ...',
]
const FINAL = 'ALL SYSTEMS READY.'
const TYPE_SPEED = 1.75 // 1 = original pace
const CHAR_MS = 9 / TYPE_SPEED
const LINE_PAUSE_MS = 90 / TYPE_SPEED
const MIN_MS = 2200
const READY_HOLD_MS = 450
const SCREEN1_FADE_MS = 350
const FADE_OUT_MS = 800
// S skips the whole boot straight into the room. Dev builds only for now (npm run dev);
// set to true to give it to everyone.
const SKIP_ENABLED = import.meta.env.DEV
const FORCE_READY_MS = 15000 // safety net: never stuck on the loader if one asset never reports

const BG = '#060608'
const MONO = "'JetBrains Mono', ui-monospace, Consolas, monospace"
const LOG_W = 'min(620px, 86vw)'
const LOG_H = 236 // fixed, so the pre-boot cursor in index.html sits exactly where line 1 starts

const KEYFRAMES = `
@keyframes bootBlink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
@keyframes bootIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
.boot-start { transition: background 0.2s ease, color 0.2s ease, box-shadow 0.2s ease; }
.boot-about { color: rgba(255,255,255,0.3); text-decoration: none; transition: color 0.2s ease; }
.boot-about:hover, .boot-about:focus-visible { color: rgba(255,255,255,0.75); outline: none; text-decoration: underline; text-underline-offset: 4px; }
.boot-start:hover, .boot-start:focus-visible { background: #ffffff !important; color: #060608 !important; box-shadow: 0 0 28px rgba(255,255,255,0.22); outline: none; }
`

function Cursor() {
  return (
    <span
      style={{
        display: 'inline-block',
        width: '0.6em',
        height: '1.05em',
        marginLeft: '2px',
        verticalAlign: '-0.18em',
        background: '#ffffff',
        animation: 'bootBlink 1s steps(1) infinite',
      }}
    />
  )
}

export default function BootOverlay() {
  const stage = useWorldStore((s) => s.bootStage)
  const ready = useWorldStore((s) => s.isSceneReady)
  const setBootStage = useWorldStore((s) => s.setBootStage)

  const [typed, setTyped] = useState({ line: 0, chars: 0 }) // through LINES, then FINAL
  const [minPassed, setMinPassed] = useState(false)
  const [screen1Out, setScreen1Out] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [gone, setGone] = useState(false)
  const barRef = useRef(null)
  const pctRef = useRef(null)

  // Hand-off from the static #pre-boot screen in index.html
  useEffect(() => {
    document.getElementById('pre-boot')?.remove()
    document.fonts?.load("700 40px 'Amatic SC'") // the START-screen title font, fetched while the loader runs
    const t = setTimeout(() => setMinPassed(true), MIN_MS)
    const f = setTimeout(() => useWorldStore.getState().setSceneReady(), FORCE_READY_MS)
    return () => {
      clearTimeout(t)
      clearTimeout(f)
    }
  }, [])

  // Typewriter: base lines straight away; the final line only once the scene is ready
  const showFinal = ready && minPassed
  const allLines = useMemo(() => (showFinal ? [...LINES, FINAL] : LINES), [showFinal])
  const finished = typed.line >= LINES.length + 1
  useEffect(() => {
    if (stage !== 'LOADING') return
    if (typed.line >= allLines.length) {
      if (!finished) return // waiting for the scene (or the minimum time)
      const hold = setTimeout(() => setScreen1Out(true), READY_HOLD_MS)
      return () => clearTimeout(hold)
    }
    const text = allLines[typed.line]
    const t =
      typed.chars < text.length
        ? setTimeout(() => setTyped({ line: typed.line, chars: typed.chars + 1 }), CHAR_MS)
        : setTimeout(() => setTyped({ line: typed.line + 1, chars: 0 }), LINE_PAUSE_MS)
    return () => clearTimeout(t)
  }, [stage, typed, allLines, finished])

  // Screen 1 faded → Screen 2
  useEffect(() => {
    if (!screen1Out) return
    const t = setTimeout(() => setBootStage('READY'), SCREEN1_FADE_MS)
    return () => clearTimeout(t)
  }, [screen1Out, setBootStage])

  // Progress bar: monotonic, eased; real loader progress + a time creep, capped at 97 % until ready
  useEffect(() => {
    if (stage !== 'LOADING') return
    let raf
    let shown = 0
    let last = performance.now()
    const start = last
    const tick = (now) => {
      const dt = Math.min(0.1, (now - last) / 1000)
      last = now
      const real = useProgress.getState().progress / 100
      const creep = 0.92 * (1 - Math.exp(-(now - start) / 1400))
      const target = useWorldStore.getState().isSceneReady ? 1 : Math.min(0.97, Math.max(creep, real * 0.97))
      shown = Math.max(shown, shown + (target - shown) * (1 - Math.exp(-6 * dt)))
      if (target === 1 && 1 - shown < 0.004) shown = 1
      if (barRef.current) barRef.current.style.transform = `scaleX(${shown})`
      if (pctRef.current) pctRef.current.textContent = `${String(Math.round(shown * 100)).padStart(3, '0')}%`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [stage])

  const start = useCallback(() => {
    if (useWorldStore.getState().bootStage !== 'READY') return
    track('start_room')
    setLeaving(true) // pointer-events off immediately
    setBootStage('STARTED')
    setTimeout(() => setGone(true), FADE_OUT_MS)
  }, [setBootStage])

  // S = skip: from any boot stage, straight into the room, no fade
  const skip = useCallback(() => {
    if (useWorldStore.getState().bootStage === 'STARTED') return
    setBootStage('STARTED')
    setGone(true)
  }, [setBootStage])

  // Swallow every shortcut until STARTED (Enter = START on screen 2, S = skip)
  useEffect(() => {
    if (stage === 'STARTED') return
    const onKey = (e) => {
      e.stopPropagation()
      if (e.type === 'keydown' && e.key === 'Enter') {
        if (e.target?.closest?.('a')) return // Enter on the focused About link follows the link
        e.preventDefault()
        start()
      } else if (
        SKIP_ENABLED &&
        e.type === 'keydown' &&
        !e.repeat &&
        !e.ctrlKey && !e.metaKey && !e.altKey &&
        e.key.toLowerCase() === 's'
      ) {
        e.preventDefault()
        skip()
      }
    }
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('keyup', onKey, true)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('keyup', onKey, true)
    }
  }, [stage, start, skip])

  if (gone) return null

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        zIndex: 9999,
        background: BG,
        color: '#ffffff',
        fontFamily: MONO,
        textAlign: 'left',
        opacity: leaving ? 0 : 1,
        transition: `opacity ${FADE_OUT_MS}ms ease-out`,
        pointerEvents: leaving ? 'none' : 'auto',
        userSelect: 'none',
      }}
    >
      <style>{KEYFRAMES}</style>
      {SKIP_ENABLED && (
        <div
          style={{
            position: 'absolute',
            right: '24px',
            bottom: '20px',
            fontSize: '10px',
            letterSpacing: '0.28em',
            color: 'rgba(255,255,255,0.3)',
          }}
        >
          S · SKIP
        </div>
      )}

      {stage === 'LOADING' ? (
        /* ---------- Screen 1: typing loader ---------- */
        <div
          style={{
            position: 'absolute',
            left: '50%',
            top: '50%',
            transform: 'translate(-50%, -50%)',
            width: LOG_W,
            height: `${LOG_H}px`,
            opacity: screen1Out ? 0 : 1,
            transition: `opacity ${SCREEN1_FADE_MS}ms ease`,
            fontSize: '13px',
            lineHeight: '24px',
            letterSpacing: '0.08em',
          }}
        >
          {allLines.slice(0, typed.line + 1).map((text, i) => {
            const isCurrent = i === typed.line
            const shownText = isCurrent ? text.slice(0, typed.chars) : text
            const isFinal = text === FINAL
            return (
              <div key={i} style={{ color: isFinal ? '#ffffff' : isCurrent ? 'rgba(255,255,255,0.92)' : 'rgba(255,255,255,0.55)', whiteSpace: 'pre' }}>
                {shownText}
                {isCurrent && <Cursor />}
              </div>
            )
          })}
          {/* All typed (waiting for the scene, or holding on READY): cursor on a fresh line */}
          {typed.line >= allLines.length && (
            <div>
              <Cursor />
            </div>
          )}

          {/* Razor-thin progress bar + readout */}
          <div style={{ position: 'absolute', left: 0, right: 0, bottom: 0 }}>
            <div style={{ height: '1px', background: 'rgba(255,255,255,0.14)', overflow: 'hidden' }}>
              <div ref={barRef} style={{ height: '100%', background: '#ffffff', transform: 'scaleX(0)', transformOrigin: 'left center' }} />
            </div>
            <div style={{ marginTop: '8px', display: 'flex', justifyContent: 'space-between', fontSize: '11px', color: 'rgba(255,255,255,0.4)' }}>
              <span>LOADING</span>
              <span ref={pctRef}>000%</span>
            </div>
          </div>
        </div>
      ) : (
        /* ---------- Screen 2: black start screen ---------- */
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '22px',
            animation: 'bootIn 0.5s ease both',
          }}
        >
          <div style={{ fontSize: '11px', letterSpacing: '0.32em', color: 'rgba(255,255,255,0.42)' }}>EE 305 · SALTED RASGULLA</div>
          <h1
            style={{
              margin: '0 0 6px',
              fontFamily: "'Amatic SC', cursive",
              fontWeight: 700,
              fontSize: 'clamp(40px, 9vw, 100px)', // Amatic is narrow: a bit bigger than the old Mansalva size
              lineHeight: 1,
              letterSpacing: '0.01em',
              color: '#f4f1ea', // warm off-white
            }}
          >
            saltedrasgulla
          </h1>
          <button
            className="boot-start"
            onClick={start}
            style={{
              padding: '10px 46px',
              background: '#000000',
              color: '#ffffff',
              border: '1px solid rgba(255,255,255,0.28)',
              borderRadius: '2px',
              fontFamily: "'Amatic SC', cursive",
              fontWeight: 700,
              fontSize: '30px',
              letterSpacing: '6px',
              cursor: 'pointer',
            }}
          >
            START
          </button>
          <div style={{ fontSize: '10px', letterSpacing: '0.3em', color: 'rgba(255,255,255,0.3)' }}>PRESS ENTER</div>
          {/* Plain text page for search engines + anyone without 3D (seo/seoPages.js) */}
          <a className="boot-about" href="/about/" style={{ fontSize: '10px', letterSpacing: '0.3em', marginTop: '-12px' }}>
            ABOUT
          </a>
        </div>
      )}
    </div>
  )
}
