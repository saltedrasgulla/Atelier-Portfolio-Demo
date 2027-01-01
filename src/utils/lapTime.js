// Lap time as MM:SS:mmm
const pad = (n, w = 2) => String(n).padStart(w, '0')
export function formatLap(ms) {
  const t = Math.max(0, Math.floor(ms))
  return `${pad(Math.floor(t / 60000))}:${pad(Math.floor(t / 1000) % 60)}:${pad(t % 1000, 3)}`
}

// "6d 23h" / "5h 12m" until a timestamp
export function formatUntil(ts) {
  const min = Math.max(0, Math.floor((ts - Date.now()) / 60000))
  const d = Math.floor(min / 1440)
  const h = Math.floor(min / 60) % 24
  return d > 0 ? `${d}d ${h}h` : `${h}h ${min % 60}m`
}
