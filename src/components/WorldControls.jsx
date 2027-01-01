import { useEffect } from 'react'
import { useWorldStore } from '../store/useWorldStore'
import { useElectricalStore } from '../store/useElectricalStore'

/* DOM side of the world modes (outside <Canvas>):
   - Keys. IN_ROOM with a door open: Enter → leave the room, Escape → close the doors.
     OUTSIDE_ROOM with the golf cart parked on the pad: Enter → go back in. Ignored while
     zoomed into the monitor or the mirror, while any modal / menu is open, or while typing in a field.
   - Outside: the big black ENTER ROOM prompt (bottom-centre) fades in while the cart is parked
     on the pad; once you drive off, a small RETURN TO ROOM button (bottom-right corner) lets
     you jump back in from anywhere. */

const isTyping = () => {
  const el = document.activeElement
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
}

export default function WorldControls({ anyModalOpen, onOpenCampusZone }) {
  const worldMode = useWorldStore((s) => s.worldMode)
  const enterRoom = useWorldStore((s) => s.enterRoom)
  const parked = useWorldStore((s) => s.isParkedOnPad)
  const activeZone = useWorldStore((s) => s.activeCampusZone)
  const isDiaryOpen = useElectricalStore((s) => s.isDiaryOpen)
  const isBookOpen = useElectricalStore((s) => s.isBookOpen)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Enter' && e.key !== 'Escape') return
      if (e.repeat) return // a held Enter (e.g. the one that closed the driving controls card) never walks you in
      if (e.defaultPrevented) return // already handled (e.g. Esc stepping back from the mirror)
      if (anyModalOpen || isTyping()) return
      const room = useElectricalStore.getState()
      if (room.cameraMode !== 'ROOM' || room.isBookOpen || room.isDiaryOpen) return // monitor / mirror focus

      const world = useWorldStore.getState()
      if (world.worldMode === 'IN_ROOM') {
        const anyOpen = world.openDoors.entrance || world.openDoors.balcony
        if (!anyOpen) return
        e.preventDefault()
        if (e.key === 'Enter') world.leaveRoom()
        else world.closeAllDoors()
      } else if (world.worldMode === 'OUTSIDE_ROOM' && e.key === 'Enter') {
        if (world.isParkedOnPad) {
          e.preventDefault()
          world.enterRoom()
        } else if (world.activeCampusZone) {
          e.preventDefault()
          onOpenCampusZone?.(world.activeCampusZone)
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [anyModalOpen, onOpenCampusZone])

  if (worldMode !== 'OUTSIDE_ROOM') return null

  // Blur after clicking: Space (handbrake) must never re-"press" a focused button
  const go = (e) => {
    e.currentTarget.blur()
    enterRoom()
  }
  const openZone = (e) => {
    e.currentTarget.blur()
    if (activeZone) onOpenCampusZone?.(activeZone)
  }
  const showZone = !parked && Boolean(activeZone) && !anyModalOpen && !isDiaryOpen && !isBookOpen

  return (
    <>
    <button
      onClick={openZone}
      tabIndex={showZone ? 0 : -1}
      style={{
        position: 'fixed',
        left: '50%',
        bottom: '28px',
        transform: `translateX(-50%) translateY(${showZone ? 0 : 10}px)`,
        opacity: showZone ? 1 : 0,
        pointerEvents: showZone ? 'auto' : 'none',
        transition: 'opacity 0.25s ease, transform 0.25s ease',
        zIndex: 150,
        padding: '8px 26px',
        background: '#000000',
        color: '#ffffff',
        border: '1px solid rgba(255, 255, 255, 0.25)',
        borderRadius: '2px',
        fontFamily: "'Amatic SC', cursive",
        fontWeight: 700,
        fontSize: '24px',
        letterSpacing: '3px',
        cursor: 'pointer',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
        whiteSpace: 'nowrap',
      }}
    >
      {`OPEN ${activeZone ?? ''} · ENTER ↵`}
    </button>
    <button
      onClick={go}
      tabIndex={parked ? 0 : -1}
      style={{
        position: 'fixed',
        left: '50%',
        bottom: '28px',
        transform: `translateX(-50%) translateY(${parked ? 0 : 10}px)`,
        opacity: parked ? 1 : 0,
        pointerEvents: parked ? 'auto' : 'none',
        transition: 'opacity 0.35s ease, transform 0.35s ease',
        zIndex: 150,
        padding: '8px 30px',
        background: '#000000',
        color: '#ffffff',
        border: '1px solid rgba(255, 255, 255, 0.25)',
        borderRadius: '2px',
        fontFamily: "'Amatic SC', cursive",
        fontWeight: 700,
        fontSize: '26px',
        letterSpacing: '4px',
        cursor: 'pointer',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.35)',
      }}
    >
      ENTER ROOM
    </button>
    <button
      onClick={go}
      tabIndex={parked ? -1 : 0}
      style={{
        position: 'fixed',
        right: '96px', // clear of the sidebar
        bottom: '24px',
        zIndex: 150,
        padding: '4px 14px',
        background: '#000000',
        color: '#ffffff',
        border: '1px solid rgba(255, 255, 255, 0.25)',
        borderRadius: '2px',
        fontFamily: "'Amatic SC', cursive",
        fontWeight: 700,
        fontSize: '18px',
        letterSpacing: '2px',
        cursor: 'pointer',
        opacity: parked ? 0 : 0.85,
        pointerEvents: parked ? 'none' : 'auto',
        transition: 'opacity 0.35s ease',
      }}
    >
      RETURN TO ROOM
    </button>
    </>
  )
}
