import { useEffect, useRef, useState } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'
import { useWorldStore } from '../store/useWorldStore'
import { SCREEN4_SWIVEL_CONFIG, formatWaypoints, useSwivelStore } from './swivelConfig'

// Temporary dev panel for recording the Screen 4 swivel path (bottom-left, in the room only).
// P = record the current view, O = play / stop the glide, Backspace = drop the last point.
// The keys do nothing while typing in a field, with a modal open, or outside the plain orbit view
// (monitor / mirror / almirah focus, so the monitor's terminal keeps its Backspace).
const FONT = '"JetBrains Mono", ui-monospace, monospace'
const short = (a) => a.map((v) => (Math.round(v * 100) / 100).toFixed(2)).join(' ')

const isTyping = (el) =>
  !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT' || el.isContentEditable)

const keysAllowed = (anyModalOpen) => {
  const world = useWorldStore.getState()
  const room = useElectricalStore.getState()
  return (
    !anyModalOpen &&
    world.bootStage === 'STARTED' &&
    world.worldMode === 'IN_ROOM' &&
    !world.isMapOpen &&
    room.cameraMode === 'ROOM' &&
    !room.isTransitioningBack &&
    !room.isBookOpen &&
    !room.isDiaryOpen
  )
}

const btn = {
  background: 'rgba(255,255,255,0.08)',
  border: '1px solid rgba(255,255,255,0.18)',
  color: '#ece8e0',
  font: `11px ${FONT}`,
  padding: '5px 8px',
  borderRadius: '4px',
  cursor: 'pointer',
}

export default function SwivelRecorderHud({ anyModalOpen }) {
  const waypoints = useSwivelStore((s) => s.waypoints)
  const duration = useSwivelStore((s) => s.duration)
  const reverse = useSwivelStore((s) => s.reverse)
  const hideHud = useSwivelStore((s) => s.hideHud)
  const playing = useSwivelStore((s) => s.playing)
  const inRoom = useWorldStore((s) => s.worldMode === 'IN_ROOM' && s.bootStage === 'STARTED')
  const [durText, setDurText] = useState(String(duration))
  const [flash, setFlash] = useState('')
  const flashTimer = useRef(0)
  const modalRef = useRef(anyModalOpen)

  useEffect(() => {
    modalRef.current = anyModalOpen
  }, [anyModalOpen])

  const say = (text) => {
    setFlash(text)
    clearTimeout(flashTimer.current)
    flashTimer.current = setTimeout(() => setFlash(''), 1800)
  }

  useEffect(() => () => clearTimeout(flashTimer.current), [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.repeat || e.ctrlKey || e.metaKey || e.altKey) return
      if (isTyping(e.target) || isTyping(document.activeElement)) return
      const key = e.key.toLowerCase()
      if (key !== 'p' && key !== 'o' && e.key !== 'Backspace') return
      const store = useSwivelStore.getState()
      if (store.playing) {
        if (key === 'o') {
          e.preventDefault()
          store.stop()
        }
        return
      }
      if (!keysAllowed(modalRef.current)) return
      e.preventDefault()
      if (key === 'p') store.record()
      else if (key === 'o') store.play()
      else store.undo()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const copy = () => {
    const text = formatWaypoints(useSwivelStore.getState().waypoints)
    console.log(`[Screen 4 swivel]\n${text}`)
    if (!navigator.clipboard) {
      say('Copy failed: it is in the console')
      return
    }
    navigator.clipboard.writeText(text).then(
      () => say('Copied. Paste over savedWaypoints'),
      () => say('Copy failed: it is in the console'),
    )
  }

  if (!inRoom) return null

  const box = {
    position: 'absolute',
    left: '16px', // bottom-left: the sidebar runs down the right edge
    bottom: '16px',
    zIndex: 1200,
    background: 'rgba(12,12,14,0.88)',
    border: '1px solid rgba(255,255,255,0.14)',
    borderRadius: '8px',
    color: '#ece8e0',
    font: `11px/1.5 ${FONT}`,
    boxShadow: '0 8px 24px rgba(0,0,0,0.45)',
  }

  if (playing && hideHud) {
    return <div style={{ ...box, padding: '6px 10px', opacity: 0.7 }}>▶ playing · O to stop</div>
  }

  const store = useSwivelStore.getState()
  const canPlay = waypoints.length >= 2

  return (
    <div style={{ ...box, width: '310px', padding: '12px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
        <strong style={{ fontSize: '12px' }}>{SCREEN4_SWIVEL_CONFIG.label}</strong>
        <span style={{ opacity: 0.5 }}>DEV</span>
      </div>
      <div style={{ opacity: 0.6, marginBottom: '8px' }}>P record · O play/stop · ⌫ undo · click a row to go there</div>

      <div style={{ maxHeight: '150px', overflowY: 'auto', marginBottom: '8px', borderTop: '1px solid rgba(255,255,255,0.1)' }}>
        {waypoints.length === 0 && <div style={{ opacity: 0.5, padding: '6px 0' }}>No points yet: orbit to a view, press P.</div>}
        {waypoints.map((w, i) => (
          <div
            key={i}
            onClick={() => store.jumpTo(i)}
            title="Move the camera to this point"
            style={{ display: 'flex', gap: '6px', padding: '3px 0', cursor: 'pointer', borderBottom: '1px solid rgba(255,255,255,0.06)' }}
          >
            <span style={{ width: '18px', opacity: 0.5 }}>{i + 1}</span>
            <span style={{ flex: 1 }}>
              {short(w.position)}
              <span style={{ opacity: 0.45 }}> → {short(w.target)}</span>
            </span>
            <span
              onClick={(e) => {
                e.stopPropagation()
                store.removeAt(i)
              }}
              title="Remove this point"
              style={{ opacity: 0.5, padding: '0 4px' }}
            >
              ×
            </span>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '8px', flexWrap: 'wrap' }}>
        <label>
          time{' '}
          <input
            type="number"
            min="0.5"
            max="30"
            step="0.5"
            value={durText}
            onChange={(e) => {
              setDurText(e.target.value)
              const d = parseFloat(e.target.value)
              if (d > 0) store.setDuration(d)
            }}
            style={{ width: '48px', font: `11px ${FONT}`, background: 'rgba(255,255,255,0.08)', color: '#ece8e0', border: '1px solid rgba(255,255,255,0.18)', borderRadius: '3px', padding: '2px 4px' }}
          />{' '}
          s
        </label>
        <label style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={reverse} onChange={(e) => store.setReverse(e.target.checked)} /> reverse
        </label>
        <label style={{ cursor: 'pointer' }}>
          <input type="checkbox" checked={hideHud} onChange={(e) => store.setHideHud(e.target.checked)} /> hide HUD
        </label>
      </div>

      {/* mousedown default off: the buttons never keep focus, so Enter / Space stay the room's keys */}
      <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }} onMouseDown={(e) => e.preventDefault()}>
        <button style={btn} onClick={() => store.record()}>Record (P)</button>
        <button style={{ ...btn, opacity: canPlay ? 1 : 0.4 }} disabled={!canPlay} onClick={() => store.play()}>
          {reverse ? 'Play ◀' : 'Play ▶'} (O)
        </button>
        <button style={btn} onClick={() => store.undo()}>Undo</button>
        <button style={{ ...btn, opacity: canPlay ? 1 : 0.4 }} disabled={!canPlay} onClick={copy}>Copy</button>
        <button
          style={btn}
          onClick={() => {
            if (waypoints.length && window.confirm('Clear all recorded points?')) store.clear()
          }}
        >
          Clear
        </button>
        {SCREEN4_SWIVEL_CONFIG.savedWaypoints.length > 0 && (
          <button style={btn} onClick={() => store.loadSaved()}>Load saved</button>
        )}
      </div>
      {flash && <div style={{ marginTop: '8px', color: '#cce6b3' }}>{flash}</div>}
    </div>
  )
}
