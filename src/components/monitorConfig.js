// Shared by Monitor.jsx (renders the screen) and CameraRig.jsx (frames it).

// Name of the Object3D placed at the screen centre, facing local +Z
export const MONITOR_SCREEN_ANCHOR = 'monitor-screen-anchor'

// DesktopOS is laid out at this CSS size...
export const OS_WIDTH_PX = 880
export const OS_HEIGHT_PX = 495
// ...but rasterised at this multiple, so it stays crisp when the camera is close
export const OS_RENDER_SCALE = 2

// DesktopOS taskbar height (layout px); the desktop area is everything above it
export const DESKTOP_TASKBAR_H = 36

// Ghost cat easter egg: where the cat sits in the wallpaper, in desktop layout px.
// The wallpaper (736x414) is the same 16:9 as the desktop, so it maps straight on
// (x 1.196): wallpaper cat ≈ x 488–684, y 122–412. Used by DesktopOS (zoomed in) and
// Monitor (right-click from the room view).
export const CAT_ZONE = { left: 583, top: 146, width: 235, height: OS_HEIGHT_PX - DESKTOP_TASKBAR_H - 146 }

// World size the screen should occupy (unchanged from the original calibration)
const ORIGINAL_HTML_SCALE = 0.0195
const DREI_METERS_PER_PX = 10 / 400 // drei <Html transform> default distanceFactor ratio
export const HTML_SCALE = ORIGINAL_HTML_SCALE / OS_RENDER_SCALE

export const MONITOR_SCREEN_SIZE = {
  width: OS_WIDTH_PX * DREI_METERS_PER_PX * ORIGINAL_HTML_SCALE, // ≈ 0.429 m
  height: OS_HEIGHT_PX * DREI_METERS_PER_PX * ORIGINAL_HTML_SCALE, // ≈ 0.241 m
}
