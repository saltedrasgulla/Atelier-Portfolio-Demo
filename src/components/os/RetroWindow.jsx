import { useRef, useState } from 'react'

/*
  Windows 95/98-style window for the monitor's DesktopOS.
  - Title bar: drag to move (double-click to maximize/restore)
  - Buttons: minimize (_), maximize/restore (□), close (×)
  - Status bar at the bottom
  Coordinates are DesktopOS layout pixels (the desktop is `bounds.w` × `bounds.h`
  above the taskbar). The desktop sits inside a 3D-transformed, CSS-zoomed <Html>,
  so pointer movement is converted from screen pixels using the desktop's real
  on-screen size (`desktopRef`).
*/

const TITLE_FONT = "Tahoma, 'Segoe UI', Verdana, sans-serif"

/* Title-bar metrics are measured from the reference (henryheffernan.com window, 894px wide:
   17px bar, ~11px bold title, ~16×14 buttons) and scaled to our 620px-wide window (×0.69).
   0.5px bevels = exactly 1px in the monitor's 2× rasterised screen, so they stay crisp. */
const TITLE_BAR_H = 12
const RW_CSS = `
.rw-btn {
  width: 11px; height: 9px; padding: 0; margin: 0; box-sizing: border-box;
  display: inline-flex; align-items: center; justify-content: center;
  background: #c0c0c0;
  border: 0.5px solid; border-color: #ffffff #404040 #404040 #ffffff;
  box-shadow: inset -0.5px -0.5px #808080, inset 0.5px 0.5px #dfdfdf;
  cursor: pointer;
}
.rw-btn:active { border-color: #404040 #ffffff #ffffff #404040; box-shadow: inset 0.5px 0.5px #808080; }
.rw-btn:active svg { transform: translate(0.5px, 0.5px); }
.rw-scroll::-webkit-scrollbar { width: 14px; height: 14px; }
.rw-scroll::-webkit-scrollbar-track { background: #e4e4e4; }
.rw-scroll::-webkit-scrollbar-thumb {
  background: #c0c0c0;
  border: 1px solid; border-color: #ffffff #404040 #404040 #ffffff;
  box-shadow: inset -1px -1px #808080;
}
`

// Glyphs drawn on an 8–9 unit grid, displayed smaller via viewBox to fit the 11×9 buttons
const MinIcon = () => (
  <svg width="5" height="5" viewBox="0 0 8 8" aria-hidden>
    <rect x="1" y="6" width="6" height="2" fill="#000" />
  </svg>
)
const MaxIcon = () => (
  <svg width="5.5" height="5.5" viewBox="0 0 9 9" aria-hidden>
    <rect x="0.5" y="0.5" width="8" height="8" fill="none" stroke="#000" />
    <rect x="0" y="0" width="9" height="2" fill="#000" />
  </svg>
)
const RestoreIcon = () => (
  <svg width="5.5" height="5.5" viewBox="0 0 9 9" aria-hidden>
    <rect x="2.5" y="0.5" width="6" height="5" fill="none" stroke="#000" />
    <rect x="2" y="0" width="7" height="2" fill="#000" />
    <rect x="0.5" y="3.5" width="6" height="5" fill="#c0c0c0" stroke="#000" />
    <rect x="0" y="3" width="7" height="2" fill="#000" />
  </svg>
)
const CloseIcon = () => (
  <svg width="5" height="4.4" viewBox="0 0 8 7" aria-hidden>
    <path d="M0.5 0.5 L7.5 6.5 M7.5 0.5 L0.5 6.5" stroke="#000" strokeWidth="1.6" />
  </svg>
)

export default function RetroWindow({
  title,
  icon,
  status,
  hidden = false,
  bounds, // { w, h } desktop area above the taskbar, in layout px
  desktopRef,
  defaultSize = { w: 620, h: 410 },
  onMinimize,
  onClose,
  children,
}) {
  const [maximized, setMaximized] = useState(false)
  const [pos, setPos] = useState(() => ({
    x: Math.max(110, Math.round((bounds.w - defaultSize.w) / 2)),
    y: Math.max(0, Math.round((bounds.h - defaultSize.h) / 2)),
  }))
  const drag = useRef(null)

  // ---- Title-bar dragging ----
  const onTitlePointerDown = (e) => {
    if (maximized || e.button !== 0 || e.target.closest('button')) return
    // Screen px per desktop layout px (includes the CSS zoom + 3D projection)
    const rect = desktopRef?.current?.getBoundingClientRect()
    const scale = rect && rect.width ? rect.width / bounds.w : 1
    drag.current = { startX: e.clientX, startY: e.clientY, x: pos.x, y: pos.y, scale }
    e.currentTarget.setPointerCapture(e.pointerId)
  }
  const onTitlePointerMove = (e) => {
    const d = drag.current
    if (!d) return
    const x = d.x + (e.clientX - d.startX) / d.scale
    const y = d.y + (e.clientY - d.startY) / d.scale
    // Keep at least part of the title bar on the desktop
    setPos({
      x: Math.round(Math.min(bounds.w - 60, Math.max(60 - defaultSize.w, x))),
      y: Math.round(Math.min(bounds.h - 20, Math.max(0, y))),
    })
  }
  const endDrag = (e) => {
    if (!drag.current) return
    drag.current = null
    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId)
    }
  }

  const box = maximized
    ? { left: 0, top: 0, width: bounds.w, height: bounds.h }
    : { left: pos.x, top: pos.y, width: defaultSize.w, height: defaultSize.h }

  return (
    <div
      role="dialog"
      aria-label={title}
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        ...box,
        zIndex: 10,
        display: hidden ? 'none' : 'flex',
        flexDirection: 'column',
        boxSizing: 'border-box',
        padding: '3px',
        background: '#c0c0c0',
        border: '1px solid',
        borderColor: '#dfdfdf #000000 #000000 #dfdfdf',
        boxShadow: 'inset 1px 1px #ffffff, inset -1px -1px #808080, 0 10px 28px rgba(0, 0, 0, 0.35)',
        color: '#000',
        textAlign: 'left', // #root in index.css centres text by default
        cursor: 'default',
      }}
    >
      <style>{RW_CSS}</style>

      {/* Title bar */}
      <div
        onPointerDown={onTitlePointerDown}
        onPointerMove={onTitlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onDoubleClick={(e) => {
          if (!e.target.closest('button')) setMaximized((m) => !m)
        }}
        style={{
          height: `${TITLE_BAR_H}px`,
          flexShrink: 0,
          display: 'flex',
          alignItems: 'center',
          padding: '0 1.5px 0 2px',
          // Near-flat indigo, sampled from the reference: rgb(70,74,184) → rgb(75,80,188)
          background: 'linear-gradient(90deg, #464ab8 0%, #4b50bc 100%)',
          color: '#ffffff',
          fontFamily: TITLE_FONT,
          fontSize: '7.5px',
          fontWeight: 700,
          lineHeight: 1,
          userSelect: 'none',
          touchAction: 'none',
        }}
      >
        {icon && <span style={{ fontSize: '7.5px', lineHeight: 1, marginRight: '3px' }}>{icon}</span>}
        <span style={{ flex: 1, minWidth: 0, marginRight: '4px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {title}
        </span>
        {/* Win95 spacing: minimize + maximize touch, small gap before close */}
        <button className="rw-btn" aria-label="Minimize" onClick={onMinimize}>
          <MinIcon />
        </button>
        <button
          className="rw-btn"
          aria-label={maximized ? 'Restore' : 'Maximize'}
          onClick={() => setMaximized((m) => !m)}
        >
          {maximized ? <RestoreIcon /> : <MaxIcon />}
        </button>
        <button className="rw-btn" aria-label="Close" onClick={onClose} style={{ marginLeft: '1.5px' }}>
          <CloseIcon />
        </button>
      </div>

      {/* Client area (sunken) */}
      <div
        style={{
          flex: 1,
          minHeight: 0,
          marginTop: '1.5px',
          display: 'flex',
          border: '1px solid',
          borderColor: '#808080 #ffffff #ffffff #808080',
          boxShadow: 'inset 1px 1px #404040',
          overflow: 'hidden',
        }}
      >
        {children}
      </div>

      {/* Status bar */}
      <div
        style={{
          height: '17px',
          flexShrink: 0,
          marginTop: '2px',
          display: 'flex',
          gap: '2px',
          fontFamily: TITLE_FONT,
          fontSize: '10px',
          color: '#000',
        }}
      >
        {[{ flex: 1, text: status }, { width: '40px' }, { width: '40px' }].map((p, i) => (
          <div
            key={i}
            style={{
              flex: p.flex,
              width: p.width,
              display: 'flex',
              alignItems: 'center',
              padding: '0 4px',
              border: '1px solid',
              borderColor: '#808080 #ffffff #ffffff #808080',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {p.text}
          </div>
        ))}
      </div>
    </div>
  )
}
