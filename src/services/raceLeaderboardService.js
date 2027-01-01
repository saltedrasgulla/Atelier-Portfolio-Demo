/* Race leaderboard: the one file to change when it moves to a real backend (e.g. a Vercel function +
   Supabase / Upstash). Both functions are async and return the sorted Top 10.
   Until then: this browser's localStorage, over three made-up times (ZEN, LEO, TIA), emptied back to those every Monday. */

const KEY = 'saltedrasgulla_race_leaderboard_v2' // v2: laps saved before the board was cleared are left out
export const TOP = 10

// Always on the board, so it's never empty (Vibhu); fastest first
export const SEEDS = [
  { id: 'seed-ZEN', initials: 'ZEN', country: 'NO', timeMs: 19230 },
  { id: 'seed-LEO', initials: 'LEO', country: 'IN', timeMs: 25140 },
  { id: 'seed-TIA', initials: 'TIA', country: 'FR', timeMs: 90420 },
]

// Next Monday 00:00, local time
function nextReset() {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() + (((8 - d.getDay()) % 7) || 7))
  return d.getTime()
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY))
    if (saved && saved.resetAt > Date.now() && Array.isArray(saved.entries)) return saved
  } catch {
    // storage blocked or damaged: start over
  }
  return { resetAt: nextReset(), entries: [] }
}

const ranked = (entries) => [...SEEDS, ...entries].sort((a, b) => a.timeMs - b.timeMs).slice(0, TOP)

export async function getLeaderboard() {
  const { entries, resetAt } = load()
  return { entries: ranked(entries), resetAt }
}

// entry = { initials, country, timeMs } → { entries, resetAt, id of the new row }
export async function submitLapTime(entry) {
  const data = load()
  const id = `lap-${Date.now()}`
  data.entries = [...data.entries, { id, ...entry }].sort((a, b) => a.timeMs - b.timeMs).slice(0, TOP)
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
  } catch {
    // storage blocked: the row still shows for this visit
  }
  return { entries: ranked(data.entries), resetAt: data.resetAt, id }
}
