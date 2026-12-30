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


// World size the screen should occupy: the original calibration (0.0195) × 1.1 (bigger screen, 2026-12-30)
const ORIGINAL_HTML_SCALE = 0.0195 * 1.1
const DREI_METERS_PER_PX = 10 / 400 // drei <Html transform> default distanceFactor ratio
export const HTML_SCALE = ORIGINAL_HTML_SCALE / OS_RENDER_SCALE

export const MONITOR_SCREEN_SIZE = {
  width: OS_WIDTH_PX * DREI_METERS_PER_PX * ORIGINAL_HTML_SCALE, // ≈ 0.472 m
  height: OS_HEIGHT_PX * DREI_METERS_PER_PX * ORIGINAL_HTML_SCALE, // ≈ 0.265 m
}
