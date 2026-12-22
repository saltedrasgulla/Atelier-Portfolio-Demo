import { useEffect } from 'react'
import { useThree } from '@react-three/fiber'
import { useWorldStore } from '../store/useWorldStore'
import { useElectricalStore } from '../store/useElectricalStore'

/* Orbiting the room (drag) must not "click" whatever the pointer lets go on — the monitor, a
   door, a book… Only a real click (pointer moved ≤ DRAG_PX) reaches them. Armed only while the
   room orbit camera is in charge, so dragging windows inside the zoomed-in monitor still works. */

const DRAG_PX = 6

export default function OrbitDragGuard() {
  const { gl } = useThree()

  useEffect(() => {
    // The canvas' wrapper is where R3F listens (the monitor's <Html occlude="blending"> turns
    // pointer events off on the <canvas> itself)
    const el = gl.domElement.parentElement ?? gl.domElement
    const st = { down: false, x: 0, y: 0, swallow: false }

    const orbiting = () => {
      const r = useElectricalStore.getState()
      return useWorldStore.getState().worldMode === 'IN_ROOM' && r.cameraMode === 'ROOM' && !r.isTransitioningBack
    }
    const down = (e) => {
      st.swallow = false
      if (e.button !== 0 || !orbiting()) return
      st.down = true
      st.x = e.clientX
      st.y = e.clientY
    }
    const up = (e) => {
      if (st.down && Math.hypot(e.clientX - st.x, e.clientY - st.y) > DRAG_PX) st.swallow = true
      st.down = false
    }
    // Capture phase on window: runs before R3F's listener on the wrapper sees the click
    const click = (e) => {
      if (!st.swallow) return
      st.swallow = false
      e.stopPropagation()
      e.preventDefault()
    }

    el.addEventListener('pointerdown', down)
    window.addEventListener('pointerup', up)
    window.addEventListener('click', click, true)
    return () => {
      el.removeEventListener('pointerdown', down)
      window.removeEventListener('pointerup', up)
      window.removeEventListener('click', click, true)
    }
  }, [gl])

  return null
}
