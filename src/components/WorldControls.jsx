import { useEffect } from 'react'
import { useWorldStore } from '../store/useWorldStore'
import { useElectricalStore } from '../store/useElectricalStore'

/* DOM side of the world modes (outside <Canvas>):
   - Keys. IN_ROOM with a door open: Enter → leave the room, Escape → close the doors.
     OUTSIDE_ROOM: Enter → go back in. Ignored while zoomed into the monitor, while any
     modal / menu is open, or while typing in a field.
   - The minimal black ENTER ROOM button, bottom-centre, only while outside. */

const isTyping = () => {
  const el = document.activeElement
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
}

export default function WorldControls({ anyModalOpen }) {
  const worldMode = useWorldStore((s) => s.worldMode)
  const enterRoom = useWorldStore((s) => s.enterRoom)

  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== 'Enter' && e.key !== 'Escape') return
      if (anyModalOpen || isTyping()) return
      const room = useElectricalStore.getState()
      if (room.cameraMode === 'MONITOR_FOCUS' || room.isBookOpen || room.isDiaryOpen || room.catMenu) return

      const world = useWorldStore.getState()
      if (world.worldMode === 'IN_ROOM') {
        const anyOpen = world.openDoors.entrance || world.openDoors.balcony
        if (!anyOpen) return
        e.preventDefault()
        if (e.key === 'Enter') world.leaveRoom()
        else world.closeAllDoors()
      } else if (world.worldMode === 'OUTSIDE_ROOM' && e.key === 'Enter') {
        e.preventDefault()
        world.enterRoom()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [anyModalOpen])

  if (worldMode !== 'OUTSIDE_ROOM') return null

  return (
    <button
      onClick={enterRoom}
      style={{
        position: 'fixed',
        left: '50%',
        bottom: '28px',
        transform: 'translateX(-50%)',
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
  )
}
