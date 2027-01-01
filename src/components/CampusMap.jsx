import { useEffect, useMemo, useRef, useState } from 'react'
import { useWorldStore, cartTelemetry } from '../store/useWorldStore'
import { useElectricalStore } from '../store/useElectricalStore'
import { MAP_PLACES } from '../data/mapPlaces'
import { worldToMap } from '../utils/mapCoords'

/* Full-screen campus map (outside only) — Sidebar's Map button or M opens it; M / Esc / a click
   outside the map close it.
   - The image is the saved top-down capture (public/map/campus-map.webp, made by MapCapture.jsx);
     it and its bounds JSON load the first time the map opens. The campus is never re-rendered.
   - Markers are placed with worldToMap() as % of the image box, which always has the image's
     exact aspect ratio → they stay put at any window size.
   - Mouse / keyboard: click or Enter on a marker = fast travel (the cart is moved, the camera
     snaps behind it, the map fades out). Touch: a tap shows the name + a Go button first.
   - When the COS Market places sit closer on screen than a comfortable target (28 px mouse,
     44 px touch), they fold into one COS Market marker that opens a list of the five.
   - Live cart marker (yellow arrow, turns with the heading) moved through a ref in rAF.
   - While open: every game shortcut is swallowed (document capture phase; the game listens on
     window), the cart stops taking input and brakes to a halt (GolfCart), focus stays inside. */

const MAP_SRC = '/map/campus-map.webp'
const BOUNDS_SRC = '/map/campus-map.json'
const FADE_MS = 180
const MIN_TARGET_PX = { mouse: 28, touch: 44 } // mouse = the marker hit size, so hit areas never overlap
const BORDER = '1px solid rgba(255, 255, 255, 0.25)'
const AMATIC = "'Amatic SC', cursive"

let boundsPromise = null
const loadBounds = () => (boundsPromise ??= fetch(BOUNDS_SRC).then((r) => r.json()))

const isTyping = () => {
  const el = document.activeElement
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
}
const media = (q) => typeof window !== 'undefined' && window.matchMedia?.(q).matches

// Closest pair inside each cluster, in metres (decides when a cluster folds into one marker)
const CLUSTER_MIN_M = (() => {
  const out = {}
  const groups = {}
  MAP_PLACES.forEach((p) => p.cluster && (groups[p.cluster] ??= []).push(p))
  Object.entries(groups).forEach(([id, ps]) => {
    let min = Infinity
    for (let i = 0; i < ps.length; i++)
      for (let j = i + 1; j < ps.length; j++)
        min = Math.min(min, Math.hypot(ps[i].position.x - ps[j].position.x, ps[i].position.z - ps[j].position.z))
    out[id] = { min, members: ps }
  })
  return out
})()

const CSS = `
.cm-marker { position: absolute; transform: translate(-50%, -50%); background: none; border: 0; padding: 0;
  cursor: pointer; display: flex; align-items: center; justify-content: center; border-radius: 6px; }
.cm-diamond { width: 13px; height: 13px; background: #ffffff; border: 2.5px solid #1b1f27; transform: rotate(45deg);
  box-shadow: 0 2px 6px rgba(0, 0, 0, 0.45); transition: transform 0.15s ease; }
.cm-marker:hover .cm-diamond, .cm-marker:focus-visible .cm-diamond, .cm-marker.is-selected .cm-diamond { transform: rotate(45deg) scale(1.3); }
.cm-label { position: absolute; bottom: calc(50% + 14px); left: 50%; transform: translateX(-50%); pointer-events: none;
  opacity: 0; transition: opacity 0.15s ease; white-space: nowrap; }
.cm-marker:hover .cm-label, .cm-marker:focus-visible .cm-label { opacity: 1; }
.cm-chip { background: #000000; color: #ffffff; border: ${BORDER}; border-radius: 2px; font-family: ${AMATIC};
  font-weight: 700; font-size: 20px; letter-spacing: 1.5px; padding: 1px 10px; box-shadow: 0 6px 18px rgba(0, 0, 0, 0.4); }
.cm-btn { background: #000000; color: #ffffff; border: ${BORDER}; border-radius: 2px; font-family: ${AMATIC};
  font-weight: 700; font-size: 20px; letter-spacing: 1.5px; cursor: pointer; transition: background 0.15s ease, color 0.15s ease; }
.cm-btn:hover { background: #ffffff; color: #000000; }
.cm-root button:focus-visible { outline: 2px solid #ffd84a; outline-offset: 2px; }
.cm-badge { position: absolute; top: -4px; right: -6px; min-width: 16px; height: 16px; border-radius: 8px; background: #1b1f27;
  color: #fff; font: 700 10px/16px system-ui, sans-serif; text-align: center; pointer-events: none; }
@keyframes cmIn { from { opacity: 0; } to { opacity: 1; } }
.cm-reduced *, .cm-reduced { transition: none !important; animation: none !important; }
`

export default function CampusMap({ anyModalOpen }) {
  const isOpen = useWorldStore((s) => s.isMapOpen)
  const openMap = useWorldStore((s) => s.openMap)
  const closeMap = useWorldStore((s) => s.closeMap)
  const travelTo = useWorldStore((s) => s.travelTo)

  // Mount on first open only (the image never loads before that), then stay mounted
  const [everOpened, setEverOpened] = useState(false)
  if (isOpen && !everOpened) setEverOpened(true)
  const [bounds, setBounds] = useState(null)
  const [boxW, setBoxW] = useState(0)
  const [selected, setSelected] = useState(null) // touch: place showing its name + Go
  const [listOpen, setListOpen] = useState(null) // cluster id whose list is open
  const [prevOpen, setPrevOpen] = useState(isOpen)
  if (prevOpen !== isOpen) {
    setPrevOpen(isOpen)
    setSelected(null)
    setListOpen(null)
  }

  const rootRef = useRef(null)
  const boxRef = useRef(null)
  const cartRef = useRef(null)
  const lastPointer = useRef('mouse')

  const reduced = media('(prefers-reduced-motion: reduce)')
  const coarse = media('(pointer: coarse)')

  useEffect(() => {
    if (everOpened && !bounds) loadBounds().then(setBounds)
  }, [everOpened, bounds])

  // Rendered width of the map box (for the cluster decision)
  useEffect(() => {
    const el = boxRef.current
    if (!el) return
    const ro = new ResizeObserver(([entry]) => setBoxW(entry.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [everOpened])

  // M opens the map (outside, nothing else open, not typing). Closing is handled below.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'm' && e.key !== 'M') return
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isTyping() || anyModalOpen) return
      const world = useWorldStore.getState()
      const room = useElectricalStore.getState()
      if (world.worldMode !== 'OUTSIDE_ROOM' || world.isMapOpen || room.isBookOpen || room.isDiaryOpen) return
      e.preventDefault()
      openMap()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [anyModalOpen, openMap])

  const close = () => {
    document.activeElement?.blur?.() // nothing left focused for Space / Enter to "press"
    closeMap()
  }

  // While open: swallow every game shortcut, M / Esc close, Tab stays inside the map
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e) => {
      e.stopPropagation() // the game's shortcuts all listen on window → none of them fire
      lastPointer.current = 'keyboard'
      if (e.type !== 'keydown') return
      if (e.key === 'Escape') {
        e.preventDefault()
        document.activeElement?.blur?.()
        useWorldStore.getState().closeMap()
        return
      }
      if ((e.key === 'm' || e.key === 'M') && !e.ctrlKey && !e.metaKey && !e.altKey && !isTyping()) {
        e.preventDefault()
        if (!e.repeat) {
          document.activeElement?.blur?.()
          useWorldStore.getState().closeMap()
        }
        return
      }
      if (e.key === 'Tab') {
        const items = [...(rootRef.current?.querySelectorAll('button') ?? [])].filter((b) => b.offsetParent !== null)
        if (!items.length) return
        const i = items.indexOf(document.activeElement)
        const next = e.shiftKey ? (i <= 0 ? items.length - 1 : i - 1) : i === -1 || i === items.length - 1 ? 0 : i + 1
        e.preventDefault()
        items[next].focus()
      }
      // Enter / Space keep their default: they press the focused map button, nothing else
    }
    document.addEventListener('keydown', onKey, true)
    document.addEventListener('keyup', onKey, true)
    // The dialog itself, not the ×: opening with M would draw the keyboard focus ring round it
    const t = setTimeout(() => rootRef.current?.focus(), 0)
    return () => {
      document.removeEventListener('keydown', onKey, true)
      document.removeEventListener('keyup', onKey, true)
      clearTimeout(t)
    }
  }, [isOpen])

  // Live cart marker: position + heading straight from cartTelemetry, no React state
  useEffect(() => {
    if (!isOpen || !bounds) return
    let raf
    const tick = () => {
      const el = cartRef.current
      if (el) {
        const { u, v } = worldToMap(cartTelemetry.position.x, cartTelemetry.position.z, bounds)
        el.style.left = `${u * 100}%`
        el.style.top = `${v * 100}%`
        // Arrow drawn pointing up (−Z on the map); forward = (sin yaw, cos yaw) in (x, z)
        el.style.transform = `translate(-50%, -50%) rotate(${Math.PI - cartTelemetry.yaw}rad)`
      }
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => cancelAnimationFrame(raf)
  }, [isOpen, bounds])

  // Fold crowded clusters into one marker when they'd overlap / be hard to tap
  const folded = useMemo(() => {
    const out = new Set()
    if (!bounds || !boxW) return out
    const pxPerM = boxW / (bounds.maxX - bounds.minX)
    const minPx = coarse ? MIN_TARGET_PX.touch : MIN_TARGET_PX.mouse
    Object.entries(CLUSTER_MIN_M).forEach(([id, c]) => c.min * pxPerM < minPx && out.add(id))
    return out
  }, [bounds, boxW, coarse])

  if (!everOpened) return null

  const go = (place) => {
    travelTo({ x: place.spawn.x, z: place.spawn.z, yaw: place.yaw })
    close()
  }
  const onMarker = (place) => {
    if (place.cluster && folded.has(place.cluster)) {
      setSelected(null)
      setListOpen((id) => (id === place.cluster ? null : place.cluster))
      return
    }
    setListOpen(null)
    if (lastPointer.current === 'touch' || lastPointer.current === 'pen') setSelected(place.id)
    else go(place)
  }

  const shown = MAP_PLACES.filter((p) => !p.cluster || !folded.has(p.cluster) || p.id === p.cluster)
  const aspect = bounds ? bounds.width / bounds.height : 1
  const hit = coarse ? 44 : 28
  const at = (p) => worldToMap(p.position.x, p.position.z, bounds)
  const selectedPlace = selected && MAP_PLACES.find((p) => p.id === selected)
  const listPlaces = listOpen ? CLUSTER_MIN_M[listOpen].members : null
  const listAnchor = listOpen && MAP_PLACES.find((p) => p.id === listOpen)

  return (
    <div
      ref={rootRef}
      tabIndex={-1}
      className={`cm-root${reduced ? ' cm-reduced' : ''}`}
      role="dialog"
      aria-modal="true"
      aria-label="Campus map"
      aria-hidden={!isOpen}
      onPointerDown={(e) => (lastPointer.current = e.pointerType || 'mouse')}
      onClick={(e) => e.target === e.currentTarget && close()}
      style={{
        outline: 'none',
        position: 'fixed',
        inset: 0,
        zIndex: 2000,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'rgba(8, 10, 14, 0.5)',
        backdropFilter: 'blur(5px)',
        WebkitBackdropFilter: 'blur(5px)',
        opacity: isOpen ? 1 : 0,
        visibility: isOpen ? 'visible' : 'hidden',
        pointerEvents: isOpen ? 'auto' : 'none',
        transition: `opacity ${FADE_MS}ms ease, visibility 0s linear ${isOpen ? 0 : FADE_MS}ms`,
        animation: isOpen ? `cmIn ${FADE_MS}ms ease` : 'none',
      }}
    >
      <style>{CSS}</style>

      <div
        ref={boxRef}
        onClick={() => {
          setSelected(null)
          setListOpen(null)
        }}
        style={{
          position: 'relative',
          width: `min(92vw, calc(86vh * ${aspect}))`,
          aspectRatio: bounds ? `${bounds.width} / ${bounds.height}` : '1 / 1',
          borderRadius: '14px',
          border: BORDER,
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.55)',
          background: '#141a24',
        }}
      >
        <img
          src={MAP_SRC}
          alt="Top-down map of the campus"
          draggable={false}
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', borderRadius: '13px', display: 'block', userSelect: 'none' }}
        />

        {/* Title + close */}
        <div className="cm-chip" style={{ position: 'absolute', left: '12px', top: '12px', pointerEvents: 'none' }}>
          CAMPUS MAP <span style={{ opacity: 0.6 }}>· M / ESC to close</span>
        </div>
        {/* Plain × like the other boxes (2027-01-01, Vibhu; was a black square) */}
        <button
          aria-label="Close map"
          onClick={(e) => {
            e.stopPropagation()
            close()
          }}
          style={{
            position: 'absolute',
            top: '10px',
            right: '12px',
            width: '32px',
            height: '32px',
            background: 'transparent',
            border: 'none',
            color: 'rgba(242, 238, 232, 0.7)',
            fontSize: '24px',
            lineHeight: 1,
            cursor: 'pointer',
          }}
        >
          ×
        </button>

        {bounds && (
          <>
            {shown.map((p) => {
              const { u, v } = at(p)
              const isFold = p.cluster && folded.has(p.cluster) && p.id === p.cluster
              const count = isFold ? CLUSTER_MIN_M[p.cluster].members.length : 0
              return (
                <button
                  key={p.id}
                  className={`cm-marker${selected === p.id || listOpen === p.id ? ' is-selected' : ''}`}
                  aria-label={isFold ? `${p.name} and ${count - 1} more places` : `Travel to ${p.name}`}
                  aria-expanded={isFold ? listOpen === p.cluster : undefined}
                  onClick={(e) => {
                    e.stopPropagation()
                    onMarker(p)
                  }}
                  style={{ left: `${u * 100}%`, top: `${v * 100}%`, width: `${hit}px`, height: `${hit}px` }}
                >
                  <span className="cm-diamond" />
                  {isFold && <span className="cm-badge">{count}</span>}
                  {selected !== p.id && listOpen !== p.id && (
                    <span className="cm-label cm-chip">{isFold ? `${p.name} · ${count} places` : p.name}</span>
                  )}
                </button>
              )
            })}

            {/* Touch: name + Go before travelling */}
            {selectedPlace && (
              <Popover at={at(selectedPlace)}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <span>{selectedPlace.name}</span>
                  <button
                    className="cm-btn"
                    onClick={(e) => {
                      e.stopPropagation()
                      go(selectedPlace)
                    }}
                    style={{ padding: '2px 14px', minHeight: '36px' }}
                  >
                    GO
                  </button>
                </div>
              </Popover>
            )}

            {/* Folded cluster: list of its places (naming each, so a tap here travels) */}
            {listPlaces && listAnchor && (
              <Popover at={at(listAnchor)}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '6px', minWidth: '150px' }}>
                  {listPlaces.map((p) => (
                    <button
                      key={p.id}
                      className="cm-btn"
                      aria-label={`Travel to ${p.name}`}
                      onClick={(e) => {
                        e.stopPropagation()
                        go(p)
                      }}
                      style={{ padding: '4px 12px', minHeight: coarse ? '44px' : '32px', textAlign: 'left' }}
                    >
                      {p.name}
                    </button>
                  ))}
                </div>
              </Popover>
            )}

            {/* You (golf cart) — moved by the rAF loop above */}
            <div
              ref={cartRef}
              aria-hidden
              style={{ position: 'absolute', left: '50%', top: '50%', width: '26px', height: '26px', pointerEvents: 'none' }}
            >
              <svg viewBox="0 0 26 26" width="26" height="26" style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))' }}>
                <circle cx="13" cy="13" r="11.5" fill="#1b1f27" stroke="#ffd84a" strokeWidth="2" />
                <path d="M13 4.5 L19.5 19 L13 15.5 L6.5 19 Z" fill="#ffd84a" />
              </svg>
            </div>
            <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>
              The yellow arrow is your golf cart.
            </span>
          </>
        )}
      </div>
    </div>
  )
}

// Small card anchored above a map point (in the image box's % space)
function Popover({ at, children }) {
  return (
    <div
      className="cm-chip"
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        left: `${at.u * 100}%`,
        top: `${at.v * 100}%`,
        transform: 'translate(-50%, calc(-100% - 18px))',
        padding: '8px 10px',
        whiteSpace: 'nowrap',
        zIndex: 2,
      }}
    >
      {children}
    </div>
  )
}
