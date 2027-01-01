import { useCallback, useEffect, useRef, useState } from 'react'
import { useProgress } from '@react-three/drei'
import { useWorldStore } from '../store/useWorldStore'
import { track } from '../utils/analytics'
import { loadWebFonts } from '../utils/loadFonts'
import { campusWarmUp } from '../utils/warmUpCampus'

/* Full-screen black boot sequence (outside <Canvas>, above everything):
   Screen 1 (bootStage LOADING) — one witty Amatic SC line at a time, centred exactly where START
   appears, crossfading through LOADING_LINES while the 3D scene loads behind it; slim crimson
   progress bar below (no % text since 2026-12-31; real loader progress blended with an eased creep, holds ≤ 97 %
   until the scene is truly ready). Once `isSceneReady`, the minimum time has passed and the last
   line has been up long enough → READY_LINE for a moment → fade. (Was a 7-line uppercase
   monospace terminal log until 2026-12-30.)
   Screen 2 (READY) — just a big plain START (no box, no ABOUT link since 2026-12-30; the 'saltedrasgulla' title went 2026-12-27; the 'EE 305 · SALTED RASGULLA' eyebrow and 'PRESS ENTER' line 2026-12-28 — Enter still starts) (click or Enter). START → bootStage STARTED, the
   overlay fades out over 0.8 s and unmounts.
   Until STARTED every keyboard shortcut is swallowed here (capture phase on `document`; the
   app's shortcuts all listen on `window` in the bubble phase). RoomBGM's "first key / click
   starts the music" listener is a window *capture* listener, so it still gets the START press. */

// Screen 1 copy: edit freely. Shown in order, one at a time; the last one holds until the scene is ready.
const LOADING_LINES = [
  'tidying up room...',
  'pretending I actually study at this desk...',
  'switching on the fairy lights...',
  'hiding a password somewhere obvious...',
]
const READY_LINE = 'okay, you can come in now.'
const LINE_MS = 900 // each loading line stays up this long
const LAST_LINE_MIN_MS = 700 // the last line is readable at least this long before READY_LINE
const MIN_MS = 2200
const READY_HOLD_MS = 550
const SCREEN1_FADE_MS = 350
const FONT_WAIT_MS = 1500 // lines stay hidden until Amatic SC is in (no fallback flash), at most this long
const FADE_OUT_MS = 800
// S skips the whole boot straight into the room. Dev builds only (npm run dev), and silent:
// the "S · SKIP" hint was removed from both screens 2026-12-30 (Vibhu).
const SKIP_ENABLED = import.meta.env.DEV
const FORCE_READY_MS = 15000 // safety net: never stuck on the loader if one asset never reports
// START click sound (Vibhu's file, 2026-12-31): loaded with the boot screen, played on click / Enter
const START_SOUND_URL = '/sounds/startbutton.mp3'
const START_SOUND_VOLUME = 0.4

const BG = '#060608'
const MONO = "'JetBrains Mono', ui-monospace, Consolas, monospace"
const HAND = "'Amatic SC', cursive"
const CRIMSON = '#d03a55' // START's hover colour (Vibhu's swatch), also Screen 1's accent
// Screen 1 geometry: the line box is centred on the screen's middle (where START sits); the bar sits
// BAR_TOP px below the middle. index.html's #pre-boot draws the empty bar track at the same spot.
const LINE_BOX_H = 52
const BAR_TOP = LINE_BOX_H / 2 + 26
const BAR_W = 'min(240px, 60vw)'

const KEYFRAMES = `
@keyframes bootLineIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
@keyframes bootLineOut { from { opacity: 1; transform: translateY(0); } to { opacity: 0; transform: translateY(-6px); } }
@keyframes bootIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
.boot-start { transition: color 0.15s ease; -webkit-tap-highlight-color: transparent; }
.boot-start:hover, .boot-start:focus-visible { color: ${CRIMSON} !important; outline: none; }
`

export default function BootOverlay() {
  const stage = useWorldStore((s) => s.bootStage)
  const ready = useWorldStore((s) => s.isSceneReady)
  const setBootStage = useWorldStore((s) => s.setBootStage)

  const [lineIdx, setLineIdx] = useState(0) // index into LOADING_LINES
  const [lastLineSeen, setLastLineSeen] = useState(false) // the last line has been up LAST_LINE_MIN_MS
  const [fontReady, setFontReady] = useState(false)
  const [minPassed, setMinPassed] = useState(false)
  const [screen1Out, setScreen1Out] = useState(false)
  const [leaving, setLeaving] = useState(false)
  const [gone, setGone] = useState(false)
  const barRef = useRef(null)
  const startSound = useRef(null)

  // Hand-off from the static #pre-boot screen in index.html
  useEffect(() => {
    document.getElementById('pre-boot')?.remove()
    const sound = new Audio(START_SOUND_URL)
    sound.preload = 'auto'
    sound.volume = START_SOUND_VOLUME
    startSound.current = sound
    loadWebFonts() // every web font, START button's included; the loader waits ≤ 8 s for them
    // Screen 1's own font (preloaded in index.html): show the lines once it's in, or after FONT_WAIT_MS
    let fontDone = false
    const showFont = () => {
      if (!fontDone) setFontReady(true)
      fontDone = true
    }
    if (document.fonts?.load) document.fonts.load(`400 36px ${HAND}`).then(showFont, showFont)
    else showFont()
    const fw = setTimeout(showFont, FONT_WAIT_MS)
    const t = setTimeout(() => setMinPassed(true), MIN_MS)
    const f = setTimeout(() => {
      if (!campusWarmUp.running) useWorldStore.getState().setSceneReady() // (the warm-up has its own limit)
    }, FORCE_READY_MS)
    return () => {
      clearTimeout(t)
      clearTimeout(f)
      clearTimeout(fw)
      fontDone = true
    }
  }, [])

  // Loading lines: step through LOADING_LINES (the clock starts once the font is in), hold on the last
  const lastIdx = LOADING_LINES.length - 1
  useEffect(() => {
    if (stage !== 'LOADING' || !fontReady) return
    const t =
      lineIdx < lastIdx
        ? setTimeout(() => setLineIdx(lineIdx + 1), LINE_MS)
        : setTimeout(() => setLastLineSeen(true), LAST_LINE_MIN_MS)
    return () => clearTimeout(t)
  }, [stage, fontReady, lineIdx, lastIdx])

  // READY_LINE once the scene is ready, the minimum time has passed and the last line was readable
  const showFinal = ready && minPassed && lastLineSeen
  useEffect(() => {
    if (!showFinal || stage !== 'LOADING') return
    const hold = setTimeout(() => setScreen1Out(true), READY_HOLD_MS)
    return () => clearTimeout(hold)
  }, [showFinal, stage, lastIdx])
  const lineKey = showFinal ? 'ready' : lineIdx
  const lineText = showFinal ? READY_LINE : LOADING_LINES[lineIdx]
  // The line before, fading out underneath (keyed with the new line, so it only animates on a change)
  const outgoing = showFinal ? LOADING_LINES[lastIdx] : lineIdx > 0 ? LOADING_LINES[lineIdx - 1] : null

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
      if (barRef.current) barRef.current.style.width = `${(shown * 100).toFixed(2)}%`
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [stage])

  const start = useCallback(() => {
    if (useWorldStore.getState().bootStage !== 'READY') return
    track('start_room')
    startSound.current?.play().catch(() => {}) // a blocked / missing sound never stops START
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
        if (e.target?.closest?.('a')) return // Enter on a focused link follows it (none on the START screen now)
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
      {stage === 'LOADING' ? (
        /* ---------- Screen 1: one centred line + crimson bar ---------- */
        <div
          style={{
            position: 'absolute',
            inset: 0,
            opacity: screen1Out ? 0 : 1,
            transition: `opacity ${SCREEN1_FADE_MS}ms ease`,
          }}
        >
          {/* Fixed-height line box centred on the middle of the screen, where START will be */}
          <div
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: '50%',
              height: `${LINE_BOX_H}px`,
              marginTop: `${-LINE_BOX_H / 2}px`,
              fontFamily: HAND,
              fontWeight: 400,
              fontSize: 'clamp(26px, 3.2vw, 36px)',
              letterSpacing: '0.08em',
              lineHeight: `${LINE_BOX_H}px`,
              textAlign: 'center',
              whiteSpace: 'nowrap',
              visibility: fontReady ? 'visible' : 'hidden',
            }}
          >
            {outgoing && (
              <div
                key={`out-${lineKey}`}
                style={{ position: 'absolute', inset: 0, color: '#e6e2da', animation: 'bootLineOut 200ms ease both' }}
              >
                {outgoing}
              </div>
            )}
            <div
              key={lineKey}
              style={{
                position: 'absolute',
                inset: 0,
                color: showFinal ? CRIMSON : '#e6e2da',
                animation: 'bootLineIn 220ms ease both',
              }}
            >
              {lineText}
            </div>
          </div>

          {/* Slim crimson progress bar */}
          <div
            style={{
              position: 'absolute',
              left: '50%',
              top: `calc(50% + ${BAR_TOP}px)`,
              width: BAR_W,
              transform: 'translateX(-50%)',
            }}
          >
            <div style={{ position: 'relative', height: '1.5px', background: 'rgba(255,255,255,0.12)' }}>
              <div ref={barRef} style={{ position: 'relative', height: '100%', width: '0%', background: CRIMSON }}>
                {/* faint glow on the leading tip */}
                <div
                  style={{
                    position: 'absolute',
                    right: 0,
                    top: '50%',
                    width: '6px',
                    height: '6px',
                    marginTop: '-3px',
                    marginRight: '-3px',
                    borderRadius: '50%',
                    background: 'rgba(208,58,85,0.35)',
                    boxShadow: `0 0 8px 2px rgba(208,58,85,0.45)`,
                  }}
                />
              </div>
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
          <button
            className="boot-start"
            onClick={start}
            style={{
              padding: '0 24px',
              background: 'transparent',
              color: '#ffffff',
              border: 'none',
              fontFamily: "'Amatic SC', cursive",
              fontWeight: 400,
              fontSize: 'clamp(44px, 8vh, 86px)', // ~72 px on a 1080p window (Vibhu: a bit under his reference)
              letterSpacing: '0.04em',
              lineHeight: 1,
              cursor: 'pointer',
            }}
          >
            START
          </button>
        </div>
      )}
    </div>
  )
}
