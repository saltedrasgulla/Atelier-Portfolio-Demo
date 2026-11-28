import { useEffect } from 'react'
import { useElectricalStore } from '../../store/useElectricalStore'

/*
  Wheel / touchpad and keyboard scrolling for windows on the monitor's DesktopOS.

  Why this exists: native scrolling does NOT work for elements inside the monitor's
  <Html transform occlude="blending">. Verified in Chrome: the wheel event reaches the
  scroll container and nothing cancels it, yet the browser never scrolls it (the content
  is CSS-3D-transformed, CSS-zoomed and drawn behind a pointer-events:none canvas), and
  arrow keys go to the document. Setting scrollTop from JS works, so we drive it here.

  While the camera is zoomed into the monitor (MONITOR_FOCUS) and `enabled`:
  - Wheel/two-finger scroll anywhere on screen scrolls the nearest scrollable element
    under the cursor inside `rootRef` (e.g. a long textarea), otherwise `mainRef`.
  - ArrowUp/Down, PageUp/Down, Home/End scroll `mainRef` (ignored while typing).
*/

const KEY_STEP = 48 // layout px per arrow press
const LINE_PX = 40 // for wheel events reported in lines
const EASE = 0.35 // per-frame catch-up for eased scrolling
const TOUCHPAD_MAX = 50 // |deltaY| below this is treated as touchpad → applied instantly

const anim = new WeakMap() // element → { target, raf }

function canScroll(el, dy) {
  if (!(el instanceof HTMLElement)) return false
  if (!/(auto|scroll)/.test(getComputedStyle(el).overflowY)) return false
  const max = el.scrollHeight - el.clientHeight
  if (max <= 1) return false
  return dy > 0 ? el.scrollTop < max - 1 : el.scrollTop > 1
}

// Scroll `el` by `dy` layout px; eased unless `immediate` (and nothing is animating)
function scrollByAssist(el, dy, immediate) {
  const max = Math.max(0, el.scrollHeight - el.clientHeight)
  let s = anim.get(el)
  if (!s) {
    s = { target: el.scrollTop, raf: 0 }
    anim.set(el, s)
  }
  if (!s.raf) s.target = el.scrollTop // resync (scrollbar drags, page changes…)
  s.target = Math.min(max, Math.max(0, s.target + dy))

  if (immediate && !s.raf) {
    el.scrollTop = s.target
    return
  }
  if (s.raf) return
  const step = () => {
    const diff = s.target - el.scrollTop
    if (Math.abs(diff) < 1) {
      el.scrollTop = s.target
      s.raf = 0
      return
    }
    const before = el.scrollTop
    el.scrollTop = before + diff * EASE
    if (el.scrollTop === before) {
      // can't make sub-pixel progress — finish
      el.scrollTop = s.target
      s.raf = 0
      return
    }
    s.raf = requestAnimationFrame(step)
  }
  s.raf = requestAnimationFrame(step)
}

// Screen px per layout px for this element (CSS zoom × 3D projection).
// Uses clientHeight because it shares scrollTop's units (inside the CSS-zoomed monitor,
// offsetHeight isn't guaranteed to — one test run scrolled ~2× too fast using it).
function screenScale(el) {
  const h = el.clientHeight
  return h ? el.getBoundingClientRect().height / h || 1 : 1
}

export function useScrollAssist({ enabled, rootRef, mainRef }) {
  useEffect(() => {
    if (!enabled) return
    const zoomedIn = () => useElectricalStore.getState().cameraMode === 'MONITOR_FOCUS'

    const onWheel = (e) => {
      // ctrlKey = pinch-zoom gesture on touchpads; leave it to the browser
      if (!zoomedIn() || e.ctrlKey || !e.deltaY) return
      const root = rootRef.current
      const main = mainRef.current

      // Nearest scrollable element under the cursor (inside the window), else the page
      let el = null
      if (root && e.target instanceof Node && root.contains(e.target)) {
        for (let n = e.target; n && n !== root.parentElement; n = n.parentElement) {
          if (canScroll(n, e.deltaY)) {
            el = n
            break
          }
        }
      }
      if (!el && main && canScroll(main, e.deltaY)) el = main
      if (!el) return

      e.preventDefault()
      let dy
      if (e.deltaMode === 1) dy = e.deltaY * LINE_PX
      else if (e.deltaMode === 2) dy = e.deltaY * el.clientHeight
      else dy = e.deltaY / screenScale(el) // finger moves N screen px → content moves N screen px
      scrollByAssist(el, dy, e.deltaMode === 0 && Math.abs(e.deltaY) < TOUCHPAD_MAX)
    }

    const onKeyDown = (e) => {
      if (!zoomedIn() || e.ctrlKey || e.metaKey || e.altKey) return
      const t = e.target
      const tag = t?.tagName
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || t?.isContentEditable) return
      const main = mainRef.current
      if (!main) return
      let dy
      switch (e.key) {
        case 'ArrowDown':
          dy = KEY_STEP
          break
        case 'ArrowUp':
          dy = -KEY_STEP
          break
        case 'PageDown':
          dy = main.clientHeight * 0.9
          break
        case 'PageUp':
          dy = -main.clientHeight * 0.9
          break
        case 'Home':
          dy = -main.scrollHeight
          break
        case 'End':
          dy = main.scrollHeight
          break
        default:
          return
      }
      e.preventDefault()
      scrollByAssist(main, dy, false)
    }

    // passive: false so preventDefault() is allowed on the window-level wheel listener
    window.addEventListener('wheel', onWheel, { passive: false })
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('wheel', onWheel)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [enabled, rootRef, mainRef])
}
