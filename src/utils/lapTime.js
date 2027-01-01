// Lap time as MM:SS:mmm
const pad = (n, w = 2) => String(n).padStart(w, '0')
export function formatLap(ms) {
  const t = Math.max(0, Math.floor(ms))
  return `${pad(Math.floor(t / 60000))}:${pad(Math.floor(t / 1000) % 60)}:${pad(t % 1000, 3)}`
}
