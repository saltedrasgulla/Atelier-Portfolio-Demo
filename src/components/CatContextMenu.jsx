import { useEffect, useRef } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'

/*
  Win95-style right-click menu for the ghost cat, drawn at the cursor in normal screen
  pixels (outside the 3D scene), so it's the same size whether you're zoomed into the
  monitor or looking at it from across the room.
    kind 'pop'  → "Pop":            the wallpaper cat jumps out into the room
    kind 'back' → "Call Cat Back":  it goes back into the wallpaper
  Opened by DesktopOS (zoomed in) and Monitor.jsx (room view) via openCatMenu().
*/

const MENU_W = 130

const CSS = `
.cat-ctx-item { display: block; width: 100%; padding: 4px 20px; border: none; background: transparent;
  font: inherit; color: #000; text-align: left; cursor: default; line-height: 1.2; }
.cat-ctx-item:hover, .cat-ctx-item:focus-visible { background: #000080; color: #fff; outline: none; }
`

export default function CatContextMenu() {
  const menu = useElectricalStore((s) => s.catMenu)
  const closeCatMenu = useElectricalStore((s) => s.closeCatMenu)
  const ref = useRef(null)

  // Close on any press outside the menu, Escape, scroll/zoom or resize
  useEffect(() => {
    if (!menu) return
    const onDown = (e) => {
      if (!ref.current?.contains(e.target)) closeCatMenu()
    }
    const onKey = (e) => {
      if (e.key === 'Escape') closeCatMenu()
    }
    window.addEventListener('pointerdown', onDown, true)
    window.addEventListener('keydown', onKey)
    window.addEventListener('wheel', closeCatMenu, { passive: true })
    window.addEventListener('resize', closeCatMenu)
    return () => {
      window.removeEventListener('pointerdown', onDown, true)
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('wheel', closeCatMenu)
      window.removeEventListener('resize', closeCatMenu)
    }
  }, [menu, closeCatMenu])

  if (!menu) return null

  const run = () => {
    const st = useElectricalStore.getState()
    st.closeCatMenu()
    if (menu.kind === 'pop') {
      st.popCat() // wallpaper goes plain grey; GhostCat appears in the room
      st.triggerDialogue('catPop')
      st.exitMonitor() // if zoomed in, glide back out so you see it emerge
    } else {
      st.returnCat()
      st.triggerDialogue('catBack')
    }
  }

  // Keep the menu on screen
  const left = Math.min(menu.x, window.innerWidth - MENU_W - 4)
  const top = Math.min(menu.y, window.innerHeight - 32)

  return (
    <div
      ref={ref}
      role="menu"
      onContextMenu={(e) => e.preventDefault()}
      style={{
        position: 'fixed',
        left: `${left}px`,
        top: `${top}px`,
        zIndex: 1200,
        width: `${MENU_W}px`,
        padding: '2px',
        background: '#c0c0c0',
        border: '1px solid',
        borderColor: '#dfdfdf #000000 #000000 #dfdfdf',
        boxShadow: 'inset 1px 1px #ffffff, inset -1px -1px #808080, 2px 2px 0 rgba(0,0,0,0.25)',
        fontFamily: "Tahoma, 'Segoe UI', sans-serif",
        fontSize: '12px',
        textAlign: 'left',
        userSelect: 'none',
      }}
    >
      <style>{CSS}</style>
      <button className="cat-ctx-item" role="menuitem" onClick={run} autoFocus>
        {menu.kind === 'pop' ? 'Pop' : 'Call Cat Back'}
      </button>
    </div>
  )
}
