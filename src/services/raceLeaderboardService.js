/* Race leaderboard: the one file to change when it moves to a real backend (e.g. a Vercel function +
   Supabase / Upstash). Both functions are async and return the sorted Top 10.
   Until then: this browser's localStorage, over 10 made-up campus times, emptied every Monday. */

const KEY = 'saltedrasgulla_race_leaderboard_v1'
export const TOP = 10

const SEEDS = [
  ['ZEN', 'NO', 25312],
  ['VIB', 'IN', 26874],
  ['LEO', 'FR', 28155],
  ['EVY', 'JP', 29430],
  ['SIA', 'IN', 30968],
  ['COS', 'DE', 32241],
  ['ARG', 'IT', 34087],
  ['OAT', 'IN', 36519],
  ['DAV', 'US', 39346],
  ['TIE', 'IN', 43702],
].map(([initials, country, timeMs]) => ({ id: `seed-${initials}`, initials, country, timeMs }))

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
