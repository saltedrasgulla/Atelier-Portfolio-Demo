import { useEffect, useRef, useState } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'
import { OS_WIDTH_PX, OS_HEIGHT_PX, DESKTOP_TASKBAR_H, CAT_ZONE } from './monitorConfig'
import PortfolioWindow from './os/PortfolioWindow'
import StartMenu from './os/StartMenu'
import PowerScreen from './os/PowerScreen'

const TASKBAR_H = DESKTOP_TASKBAR_H

// Power cycle: on → shuttingDown → safe → off --click--> booting → on
const SHUTDOWN_MS = 1600
const SAFE_MS = 2600
const BOOT_MS = 2400
const NEXT_POWER = {
  shuttingDown: ['safe', SHUTDOWN_MS],
  safe: ['off', SAFE_MS],
  booting: ['on', BOOT_MS],
}
// Desktop area above the taskbar, in DesktopOS layout px (windows live in here)
const DESK_BOUNDS = { w: OS_WIDTH_PX, h: OS_HEIGHT_PX - TASKBAR_H }

const WINDOW_TITLES = { portfolio: 'My Portfolio', papers: 'Something', photos: 'Photos' }

// Ghost cat easter egg: the wallpaper's background grey, for after the cat leaves
// (CAT_ZONE — where the cat sits in the wallpaper — lives in monitorConfig)
const WALLPAPER_GREY = '#61616d'

function DesktopIcon({ icon, label, onOpen }) {
  return (
    <div
      onClick={onOpen}
      style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center',
        cursor: 'pointer', width: '76px', textAlign: 'center',
        padding: '6px', borderRadius: '6px', transition: 'background 0.2s'
      }}
      onMouseOver={(e) => e.currentTarget.style.background = 'rgba(255,255,255,0.1)'}
      onMouseOut={(e) => e.currentTarget.style.background = 'transparent'}
    >
      <div style={{ fontSize: '32px', lineHeight: 1, marginBottom: '5px' }}>{icon}</div>
      {/* One line, compact: explicit lineHeight overrides the large inherited page default */}
      <span
        style={{
          fontSize: '10.5px',
          lineHeight: 1.25,
          whiteSpace: 'nowrap',
          textShadow: '0 1px 3px rgba(0,0,0,0.8)',
          fontWeight: '500',
        }}
      >
        {label}
      </span>
    </div>
  )
}

// Real Indian Standard Time, whatever the visitor's own timezone is
// (device clock → Asia/Kolkata via Intl; no network call needed)
const istFormatter = new Intl.DateTimeFormat('en-GB', {
  timeZone: 'Asia/Kolkata',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
})
const istNow = () => `${istFormatter.format(new Date())} IST`

function IstClock() {
  const [label, setLabel] = useState(istNow)

  useEffect(() => {
    // Check every second; React skips the re-render when the minute hasn't changed
    const iv = setInterval(() => setLabel(istNow()), 1000)
    return () => clearInterval(iv)
  }, [])

  return label
}

// Keeps clicks on OS widgets inside the OS (they never reach the 3D scene)
const stop = (e) => e.stopPropagation()

export default function DesktopOS() {
  const activeWindow = useElectricalStore((s) => s.desktopActiveWindow)
  const setActiveWindow = useElectricalStore((s) => s.setDesktopActiveWindow)
  const triggerDialogue = useElectricalStore((s) => s.triggerDialogue)
  const [minimized, setMinimized] = useState(false)
  const [startOpen, setStartOpen] = useState(false)
  const [power, setPower] = useState('on')
  const isCatPopped = useElectricalStore((s) => s.isCatPopped)
  const openCatMenu = useElectricalStore((s) => s.openCatMenu)
  const desktopRef = useRef(null)
  const menuRef = useRef(null)
  const startBtnRef = useRef(null)

  const open = (name) => {
    if (name === 'portfolio' && activeWindow !== 'portfolio') triggerDialogue('portfolio')
    setActiveWindow(name)
    setMinimized(false)
  }
  const openWindow = (name) => (e) => {
    e.stopPropagation()
    open(name)
  }

  const closeWindow = () => {
    setActiveWindow(null)
    setMinimized(false)
  }

  const shutDown = () => {
    setStartOpen(false)
    closeWindow()
    setPower('shuttingDown')
    triggerDialogue('shutdown')
  }

  const startItems = [
    { icon: '📁', label: 'My Portfolio', name: 'portfolio' },
    { icon: '📁', label: 'Something', name: 'papers' },
    { icon: '🖼️', label: 'Photos', name: 'photos' },
  ].map((it) => ({
    ...it,
    onClick: () => {
      open(it.name)
      setStartOpen(false)
    },
  }))

  // Right-click → the cat's Win95 menu (CatContextMenu, drawn at the cursor in screen px)
  const openCtxMenu = (e, kind) => {
    e.preventDefault()
    e.stopPropagation()
    setStartOpen(false)
    openCatMenu({ x: e.clientX, y: e.clientY, kind })
  }

  // Advance the power cycle on a timer (booting only starts when the dark screen is clicked)
  useEffect(() => {
    const next = NEXT_POWER[power]
    if (!next) return
    const t = setTimeout(() => setPower(next[0]), next[1])
    return () => clearTimeout(t)
  }, [power])

  // Escape closes the Start menu
  useEffect(() => {
    if (!startOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') setStartOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [startOpen])

  return (
    <div
      ref={desktopRef}
      // Clicking anywhere outside the Start menu (and its button) closes it
      onPointerDown={(e) => {
        if (!startOpen) return
        if (menuRef.current?.contains(e.target) || startBtnRef.current?.contains(e.target)) return
        setStartOpen(false)
      }}
      // Right-click: on the empty desktop after the cat has left → "Call Cat Back";
      // anywhere else just swallows the browser's own menu
      onContextMenu={(e) => {
        if (isCatPopped && e.target.dataset?.desktopBg) openCtxMenu(e, 'back')
        else {
          e.preventDefault()
          e.stopPropagation()
        }
      }}
      data-desktop-bg="1"
      style={{
        width: '100%',
        height: '100%',
        backgroundImage: isCatPopped ? 'none' : 'url("/wallpaper.jpg")',
        backgroundColor: WALLPAPER_GREY,
        backgroundSize: 'cover',
        backgroundPosition: 'center',
        backgroundRepeat: 'no-repeat',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        fontFamily: '-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
        color: '#ffffff',
        overflow: 'hidden',
        cursor: 'default',
      }}
    >

      {/* Invisible right-click zone over the wallpaper cat (only while it's in the wallpaper) */}
      {!isCatPopped && (
        <div
          aria-hidden="true"
          onContextMenu={(e) => openCtxMenu(e, 'pop')}
          style={{ position: 'absolute', ...CAT_ZONE, zIndex: 1 }}
        />
      )}

      {/* Desktop Workspace / Icons Area */}
      <div data-desktop-bg="1" style={{ padding: '24px', display: 'flex', flexDirection: 'column', gap: '20px', alignItems: 'flex-start' }}>

        <DesktopIcon icon="📁" label="My Portfolio" onOpen={openWindow('portfolio')} />
        <DesktopIcon icon="📁" label="Something" onOpen={openWindow('papers')} />
        <DesktopIcon icon="🖼️" label="Photos" onOpen={openWindow('photos')} />

      </div>

      {/* My Portfolio — retro site in a Win95-style window */}
      {activeWindow === 'portfolio' && (
        <PortfolioWindow
          bounds={DESK_BOUNDS}
          desktopRef={desktopRef}
          hidden={minimized}
          onMinimize={() => setMinimized(true)}
          onClose={closeWindow}
        />
      )}

      {/* Simple Active Window Modal (Something / Photos) — "Coming soon" for now */}
      {activeWindow && activeWindow !== 'portfolio' && !minimized && (
        <div
          onClick={stop}
          style={{
            position: 'absolute', top: '40px', left: '100px', width: '320px', height: '220px',
            background: 'rgba(20, 20, 25, 0.85)', backdropFilter: 'blur(10px)',
            border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px',
            boxShadow: '0 12px 32px rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column', zIndex: 10,
            cursor: 'default'
          }}
        >
          <div style={{
            display: 'flex', justifyContent: 'space-between', alignItems: 'center',
            padding: '8px 12px', borderBottom: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)'
          }}>
            <span style={{ fontSize: '13px', fontWeight: '600' }}>{WINDOW_TITLES[activeWindow] ?? activeWindow}</span>
            <button
              onClick={(e) => {
                e.stopPropagation()
                closeWindow()
              }}
              style={{ background: 'none', border: 'none', color: '#ff4d4f', cursor: 'pointer', fontSize: '14px', fontWeight: 'bold' }}
            >
              ✕
            </button>
          </div>
          <div
            style={{
              flex: 1,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontFamily: "'Amatic SC', cursive",
              fontWeight: 700,
              fontSize: '40px',
              letterSpacing: '1px',
              color: '#f4efe4',
            }}
          >
            Coming soon
          </div>
        </div>
      )}

      {/* Bottom Taskbar */}
      <div
        onClick={stop}
        style={{
          position: 'relative',
          zIndex: 20, // above windows dragged down over it
          height: `${TASKBAR_H}px`,
          background: 'rgba(10, 10, 15, 0.75)',
          backdropFilter: 'blur(12px)',
          borderTop: '1px solid rgba(255,255,255,0.1)',
          display: 'flex',
          alignItems: 'center',
          gap: '14px',
          padding: '0 12px',
          fontSize: '12px',
          cursor: 'default'
        }}
      >
        <button
          ref={startBtnRef}
          onClick={(e) => {
            e.stopPropagation()
            setStartOpen((o) => !o)
          }}
          aria-haspopup="menu"
          aria-expanded={startOpen}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '8px',
            margin: '0 0 0 -8px', // keeps the label where it was before it became a button
            padding: '4px 8px',
            borderRadius: '4px',
            border: '1px solid',
            borderColor: startOpen ? 'rgba(255,255,255,0.15)' : 'transparent',
            background: startOpen ? 'rgba(255,255,255,0.16)' : 'transparent',
            color: '#ffffff',
            font: 'inherit',
            fontSize: '12px',
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          <span style={{ fontSize: '14px' }}>❖</span> Start
        </button>

        {/* Open window: click to minimize / restore */}
        <div style={{ flex: 1, minWidth: 0, display: 'flex' }}>
          {activeWindow && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                setMinimized((m) => !m)
              }}
              title={minimized ? 'Restore' : 'Minimize'}
              style={{
                maxWidth: '170px',
                padding: '4px 10px',
                borderRadius: '4px',
                border: '1px solid rgba(255,255,255,0.15)',
                background: minimized ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.16)',
                color: '#ffffff',
                font: 'inherit',
                fontSize: '11px',
                cursor: 'pointer',
                whiteSpace: 'nowrap',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
              }}
            >
              {activeWindow === 'photos' ? '🖼️' : '📁'} {WINDOW_TITLES[activeWindow] ?? activeWindow}
            </button>
          )}
        </div>

        <div style={{ color: '#b3b3b3', fontFamily: 'monospace' }}>
          <IstClock />
        </div>
      </div>

      {/* Start menu (just above the taskbar) */}
      {startOpen && (
        <StartMenu
          menuRef={menuRef}
          items={startItems}
          onShutDown={shutDown}
          style={{ left: '2px', bottom: `${TASKBAR_H}px` }}
        />
      )}

      {/* Shut down / dark screen / boot overlays (cover everything while not 'on') */}
      <PowerScreen phase={power} onPowerOn={() => setPower('booting')} bootMs={BOOT_MS} />

    </div>
  )
}
