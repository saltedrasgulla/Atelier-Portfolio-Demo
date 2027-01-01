import { useEffect, useRef, useState } from 'react'
import { useRaceStore, raceTimingRef } from '../store/useRaceStore'
import { useWorldStore, cartTelemetry } from '../store/useWorldStore'
import { useElectricalStore } from '../store/useElectricalStore'
import { formatLap } from '../utils/lapTime'
import { isOnTrack } from '../data/raceLayout'

/* Race UI over the canvas: the RACE button near the top middle while the cart is anywhere on the lanes, the
   START RACE prompt while it is in the [ ] box, the lap timer
   bottom-left, above the gear / keys chips, and RaceStrip (the R / ESC keys) right under the dialogue box while racing. Keys: Enter / Space start, Esc leaves the race (R =
   restart lives in GolfCart, with the normal reset). */

const CHIP = {
  position: 'fixed',
  left: '50%',
  zIndex: 150,
  background: '#000000',
  color: '#ffffff',
  border: '1px solid rgba(255, 255, 255, 0.25)',
  borderRadius: '2px',
  fontFamily: "'Amatic SC', cursive",
  fontWeight: 700,
  boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
  whiteSpace: 'nowrap',
}
const SPACE_MAX_SPEED = 2.5 // m/s: faster, Space is the handbrake, not "start"

const isTyping = () => {
  const el = document.activeElement
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
}

// The digits are written straight into the DOM every frame: no React re-renders while the clock runs.
// One fixed-width cell per character: the digits differ in width and would make the box jitter.
const CELLS = [...'00:00:000']
function LapTimer() {
  const ref = useRef()
  useEffect(() => {
    let id
    const tick = () => {
      if (useRaceStore.getState().raceState === 'RACING') raceTimingRef.elapsedMs = performance.now() - raceTimingRef.startTimePerf
      const text = formatLap(raceTimingRef.elapsedMs)
      const cells = ref.current.children
      for (let i = 0; i < cells.length; i++) if (cells[i].textContent !== text[i]) cells[i].textContent = text[i]
      id = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(id)
  }, [])
  return (
    <div
      ref={ref}
      style={{
        position: 'fixed',
        left: '24px',
        bottom: '80px',
        zIndex: 150,
        padding: '15.3px 31.3px 9.3px',
        background: 'rgba(42, 38, 44, 0.92)',
        border: '2px solid #ABA39D',
        borderRadius: '6px',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
        color: '#ffffff',
        fontFamily: "'Khand', sans-serif", // like the 2026 on the desk diary
        fontWeight: 400,
        fontSize: '40px',
        lineHeight: 1.1,
        whiteSpace: 'nowrap',
        userSelect: 'none',
        pointerEvents: 'none',
      }}
    >
      {CELLS.map((ch, i) => (
        <span key={i} style={{ display: 'inline-block', width: ch === ':' ? '0.24em' : '0.47em', textAlign: 'center' }}>
          {ch}
        </span>
      ))}
    </div>
  )
}

const STRIP_KEY = { color: '#ffffff', fontSize: '26.4px' }

// Rendered inside DialogueBox's column, so it is as wide as the box and stays under it when a long line
// makes the box taller (at the top middle it hid the track ahead)
export function RaceStrip() {
  const outside = useWorldStore((s) => s.worldMode === 'OUTSIDE_ROOM')
  const raceState = useRaceStore((s) => s.raceState)
  if (!outside || (raceState !== 'COUNTDOWN' && raceState !== 'RACING')) return null
  return (
    <div
      style={{
        marginTop: '8px',
        boxSizing: 'border-box',
        padding: '5px 12px',
        background: '#000000',
        color: 'rgba(255, 255, 255, 0.72)', // the keys are pure white (STRIP_KEY)
        borderRadius: '2px',
        fontFamily: "'Amatic SC', cursive",
        fontWeight: 700,
        fontSize: '22.8px',
        letterSpacing: '1.2px',
        whiteSpace: 'nowrap',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '14px',
      }}
    >
      <span>
        <span style={STRIP_KEY}>R</span> · RESTART LAP
      </span>
      <span style={{ opacity: 0.45 }}>·</span>
      <span>
        <span style={STRIP_KEY}>ESC</span> · EXIT RACE
      </span>
    </div>
  )
}

// A little below the top middle, clear of the cart; the box is InfoModal's dark grey, more see-through. White
// with a 1 px black edge on the letters (half of the 2 px stroke shows) and on both sides of the box line
const RACE_CSS = `
.race-btn { position: fixed; left: 50%; top: 12vh; transform: translateX(-50%); z-index: 150; padding: 6px 34px 8px;
  background: rgba(20, 20, 25, 0.5); border: 2px solid #ffffff; border-radius: 2px; color: #ffffff; font-family: 'Amatic SC', cursive; font-weight: 700;
  font-size: 76px; line-height: 1.1; letter-spacing: 0.08em; text-indent: 0.08em; white-space: nowrap; user-select: none; cursor: pointer;
  -webkit-text-stroke: 2px #000000; paint-order: stroke fill; box-shadow: 0 0 0 1px #000000, inset 0 0 0 1px #000000;
  opacity: 0; visibility: hidden; transition: opacity 0.25s ease, visibility 0.25s, background 0.15s ease; }
.race-btn.is-on { opacity: 1; visibility: visible; }
.race-btn.is-on:hover, .race-btn.is-on:focus-visible { background: rgba(52, 52, 60, 0.6); outline: none; }
`
const TRACK_CHECK_MS = 150

// Mounted only outside, so it always starts hidden
function RaceButton({ enabled }) {
  const [onTrack, setOnTrack] = useState(false)
  useEffect(() => {
    const id = setInterval(() => setOnTrack(isOnTrack(cartTelemetry.position.x, cartTelemetry.position.z)), TRACK_CHECK_MS)
    return () => clearInterval(id)
  }, [])
  return (
    <>
      <style>{RACE_CSS}</style>
      <button
        type="button"
        className={enabled && onTrack ? 'race-btn is-on' : 'race-btn'}
        onClick={(e) => {
          e.currentTarget.blur() // Space must never re-press it
          useRaceStore.getState().startRaceSequence()
        }}
      >
        RACE
      </button>
    </>
  )
}

export default function RaceHud({ anyModalOpen }) {
  const outside = useWorldStore((s) => s.worldMode === 'OUTSIDE_ROOM')
  const mapOpen = useWorldStore((s) => s.isMapOpen)
  const raceState = useRaceStore((s) => s.raceState)
  const inBox = useRaceStore((s) => s.isInStartBox)

  useEffect(() => {
    const onKey = (e) => {
      if (e.defaultPrevented || e.repeat || anyModalOpen || isTyping()) return
      const world = useWorldStore.getState()
      const room = useElectricalStore.getState()
      if (world.worldMode !== 'OUTSIDE_ROOM' || world.isMapOpen || room.isBookOpen || room.isDiaryOpen) return
      const race = useRaceStore.getState()
      if (e.key === 'Escape' && race.raceState !== 'IDLE') {
        e.preventDefault()
        race.cancelRace()
      } else if (race.raceState === 'IDLE' && race.isInStartBox && (e.key === 'Enter' || (e.code === 'Space' && cartTelemetry.speed < SPACE_MAX_SPEED))) {
        e.preventDefault()
        race.startRaceSequence()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [anyModalOpen])

  if (!outside) return null
  const canStart = raceState === 'IDLE' && !anyModalOpen && !mapOpen
  const prompt = canStart && inBox

  return (
    <>
      <RaceButton enabled={canStart} />
      <button
        onClick={(e) => {
          e.currentTarget.blur() // Space must never re-press it
          useRaceStore.getState().startRaceSequence()
        }}
        tabIndex={prompt ? 0 : -1}
        style={{
          ...CHIP,
          bottom: '84px',
          transform: `translateX(-50%) translateY(${prompt ? 0 : 10}px)`,
          opacity: prompt ? 1 : 0,
          pointerEvents: prompt ? 'auto' : 'none',
          transition: 'opacity 0.25s ease, transform 0.25s ease',
          padding: '8px 26px',
          fontSize: '24px',
          letterSpacing: '2.5px',
          cursor: 'pointer',
        }}
      >
        PRESS ENTER · START RACE
      </button>

      {raceState !== 'IDLE' && <LapTimer />}
    </>
  )
}
