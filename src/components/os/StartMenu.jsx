/*
  Windows 95-style Start menu for the monitor's DesktopOS: a vertical "AtelierOS"
  banner on the left, app shortcuts, a separator, and "Shut down…" at the bottom.
  Positioned by the parent (just above the taskbar).
*/

const MENU_FONT = "Tahoma, 'Segoe UI', Verdana, sans-serif"

const SM_CSS = `
.sm-item {
  width: 100%; display: flex; align-items: center; gap: 10px;
  padding: 0 10px 0 6px; height: 30px; box-sizing: border-box;
  background: none; border: none; text-align: left; cursor: pointer;
  font-family: ${MENU_FONT}; font-size: 11px; color: #000;
}
.sm-item:hover, .sm-item:focus-visible { background: #000080; color: #fff; outline: none; }
.sm-icon { width: 22px; text-align: center; font-size: 17px; line-height: 1; }
`

export default function StartMenu({ menuRef, items, onShutDown, style }) {
  return (
    <div
      ref={menuRef}
      role="menu"
      aria-label="Start menu"
      onClick={(e) => e.stopPropagation()}
      style={{
        position: 'absolute',
        zIndex: 30,
        display: 'flex',
        width: '200px',
        background: '#c0c0c0',
        border: '1px solid',
        borderColor: '#dfdfdf #000000 #000000 #dfdfdf',
        boxShadow: 'inset 1px 1px #ffffff, inset -1px -1px #808080, 4px 4px 14px rgba(0, 0, 0, 0.35)',
        padding: '3px',
        boxSizing: 'border-box',
        textAlign: 'left',
        ...style,
      }}
    >
      <style>{SM_CSS}</style>

      {/* Vertical banner */}
      <div
        aria-hidden
        style={{
          width: '24px',
          flexShrink: 0,
          background: '#494dba', // Vibhu's pick (was the Win95 navy → blue gradient)
          display: 'flex',
          alignItems: 'flex-end',
          justifyContent: 'center',
          paddingBottom: '8px',
        }}
      >
        <span
          style={{
            writingMode: 'vertical-rl',
            transform: 'rotate(180deg)',
            fontFamily: "'Amatic SC', cursive",
            fontWeight: 700,
            fontSize: '21px',
            lineHeight: 1,
            letterSpacing: '1px',
            color: '#ffffff',
            whiteSpace: 'nowrap',
          }}
        >
          Atelier
          <span style={{ opacity: 0.85 }}>OS</span>
        </span>
      </div>

      {/* Items */}
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', justifyContent: 'flex-end' }}>
        {items.map((it) => (
          <button key={it.label} role="menuitem" className="sm-item" onClick={it.onClick}>
            <span className="sm-icon" aria-hidden>
              {it.icon}
            </span>
            {it.label}
          </button>
        ))}

        {/* Etched separator */}
        <div style={{ margin: '3px 2px', borderTop: '1px solid #808080', borderBottom: '1px solid #ffffff' }} />

        <button role="menuitem" className="sm-item" onClick={onShutDown}>
          <span className="sm-icon" aria-hidden>
            🖥️
          </span>
          <span>
            Sh<u>u</u>t down…
          </span>
        </button>
      </div>
    </div>
  )
}
