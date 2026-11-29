/*
  Full-screen overlays for the monitor's power cycle (covers desktop + taskbar):
    shuttingDown → safe ("It's now safe to turn off your computer.") → off (dark)
    off --click--> booting (logo + progress bar) → back to the desktop
  Timing lives in DesktopOS (bootMs is passed in so the progress bar matches it);
  this only draws each phase.
*/

const PS_CSS = `
@keyframes psBoot { from { width: 0%; } to { width: 100%; } }
@keyframes psPulse { 0%, 100% { opacity: 0.25; } 50% { opacity: 0.6; } }
@keyframes psFade { from { opacity: 0; } to { opacity: 1; } }
`

const center = {
  position: 'absolute',
  inset: 0,
  zIndex: 50,
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  textAlign: 'center',
  userSelect: 'none',
}

export default function PowerScreen({ phase, onPowerOn, bootMs = 2400 }) {
  if (phase === 'on') return null

  if (phase === 'shuttingDown') {
    return (
      <div style={{ ...center, background: '#008080', color: '#ffffff', animation: 'psFade 0.25s ease-out' }}>
        <style>{PS_CSS}</style>
        <div style={{ fontFamily: "'Amatic SC', cursive", fontWeight: 700, fontSize: '46px', letterSpacing: '2px' }}>AtelierOS</div>
        <div style={{ fontFamily: "Tahoma, 'Segoe UI', sans-serif", fontSize: '13px', marginTop: '10px' }}>
          Shutting down…
        </div>
      </div>
    )
  }

  if (phase === 'safe') {
    return (
      <div style={{ ...center, background: '#000000' }}>
        <style>{PS_CSS}</style>
        <div
          style={{
            fontFamily: "'Courier New', monospace",
            fontWeight: 700,
            fontSize: '13px',
            lineHeight: 1.5,
            color: '#8a8a8a',
            animation: 'psFade 0.4s ease-out',
          }}
        >
          It&apos;s now safe to turn off
          <br />
          your computer.
        </div>
      </div>
    )
  }

  if (phase === 'off') {
    return (
      <button
        onClick={(e) => {
          e.stopPropagation()
          onPowerOn()
        }}
        aria-label="Power on the computer"
        style={{ ...center, background: '#000000', border: 'none', padding: 0, cursor: 'pointer', width: '100%' }}
      >
        <style>{PS_CSS}</style>
        <span
          style={{
            fontFamily: "Tahoma, 'Segoe UI', sans-serif",
            fontSize: '12px',
            color: '#ffffff',
            animation: 'psPulse 2.4s ease-in-out infinite',
          }}
        >
          ⏻ click to power on
        </span>
      </button>
    )
  }

  // booting
  return (
    <div style={{ ...center, background: '#000000', color: '#ffffff' }}>
      <style>{PS_CSS}</style>
      <div style={{ fontFamily: "'Amatic SC', cursive", fontWeight: 700, fontSize: '56px', letterSpacing: '2px', animation: 'psFade 0.5s ease-out' }}>
        AtelierOS
      </div>
      <div style={{ fontFamily: "Tahoma, 'Segoe UI', sans-serif", fontSize: '11px', opacity: 0.7, marginTop: '12px' }}>
        Starting up…
      </div>
      <div
        style={{
          width: '220px',
          height: '14px',
          marginTop: '18px',
          padding: '2px',
          boxSizing: 'border-box',
          border: '1px solid #808080',
          background: '#111',
        }}
      >
        <div
          style={{
            height: '100%',
            // segmented Win95-style progress blocks
            background: 'repeating-linear-gradient(90deg, #1084d0 0 8px, transparent 8px 10px)',
            animation: `psBoot ${bootMs}ms steps(22, end) forwards`,
          }}
        />
      </div>
    </div>
  )
}
