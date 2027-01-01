import { create } from 'zustand'
import { useWorldStore, cartTelemetry } from './useWorldStore'
import { useAchievementStore } from './useAchievementStore'
import { GRID, FINISH_INDEX, podiumSpot } from '../data/raceLayout'
import { getLeaderboard, submitLapTime, SEEDS, TOP } from '../services/raceLeaderboardService'

/* Time trial on the running track (src/data/raceLayout.js, src/components/race/).
   IDLE → COUNTDOWN (cart locked in the grid box, guardrails up) → RACING → FINISHED → IDLE.
   Only discrete events live here. The running clock and what the race does to the cart are plain
   objects below, written / read every frame without re-rendering React. */

export const raceTimingRef = { startTimePerf: 0, elapsedMs: 0 }
// Read by GolfCart's physics step. bounce = { x, z, speed }: rebound along that horizontal normal
export const raceCart = { locked: false, bounce: null }
export const bounceCart = (x, z, speed) => void (raceCart.bounce = { x, z, speed })

const BEST_KEY = 'saltedrasgulla_race_best_v1'
const MEDAL_KEY = 'saltedrasgulla_race_medal_v1'
const DROP = 1.3 // m the cart falls onto the stage
const SNAP_BEYOND = 14 // m: nearer than this the camera glides to the grid, further it jumps

const readNumber = (key) => {
  try {
    return Number(localStorage.getItem(key)) || null
  } catch {
    return null
  }
}
const write = (key, value) => {
  try {
    localStorage.setItem(key, String(value))
  } catch {
    // storage blocked: lasts for this visit only
  }
}

let medalShown = readNumber(MEDAL_KEY) === 1

export const useRaceStore = create((set, get) => {
  // Cart into the box facing north, controls locked, fresh countdown
  const toGrid = () => {
    raceCart.locked = true
    raceCart.bounce = null
    raceTimingRef.startTimePerf = 0
    raceTimingRef.elapsedMs = 0
    const p = cartTelemetry.position
    useWorldStore.getState().travelTo({
      x: GRID.x,
      z: GRID.z,
      yaw: GRID.yaw,
      snap: Math.hypot(p.x - GRID.x, p.z - GRID.z) > SNAP_BEYOND,
      race: true,
    })
    set((s) => ({ raceState: 'COUNTDOWN', countdownStep: 0, nextCheckpointIndex: 0, isResultsModalOpen: false, isBoardShow: false, podiumRank: null, raceSeq: s.raceSeq + 1 }))
  }
  const toIdle = () => {
    raceCart.locked = false
    raceCart.bounce = null
    set({ raceState: 'IDLE', countdownStep: 0, nextCheckpointIndex: 0, isResultsModalOpen: false, isBoardShow: false })
  }

  return {
    raceState: 'IDLE', // 'IDLE' | 'COUNTDOWN' | 'RACING' | 'FINISHED'
    countdownStep: 0, // 0 off · 1–3 amber lights · 4 green
    nextCheckpointIndex: 0, // 0–2 = CP 1–3, 3 = the finish line
    raceSeq: 0, // bumped by every start / restart: barrels back in place, countdown from the top
    isInStartBox: false,
    setInStartBox: (v) => {
      if (get().isInStartBox !== v) set({ isInStartBox: v })
    },

    lastLapTimeMs: null,
    bestLapTimeMs: readNumber(BEST_KEY),
    isResultsModalOpen: false,
    madeTop10: false,
    podiumRank: null, // 1–3 = the stage is up (top-three lap), until the cart leaves it or races again

    leaderboard: SEEDS,
    resetTimestamp: 0,
    submittedId: null, // the row just added (highlighted on the board)
    // After the initials: the card steps aside, the camera looks at the board and the new row climbs
    // from the bottom to its place (RaceTrackside plays it and ends it, CameraRig aims)
    isBoardShow: false,
    endBoardShow: () => set({ isBoardShow: false }),
    loadLeaderboard: async () => {
      const { entries, resetAt } = await getLeaderboard()
      set({ leaderboard: entries, resetTimestamp: resetAt })
    },

    startRaceSequence: () => {
      if (get().raceState !== 'IDLE' || useWorldStore.getState().worldMode !== 'OUTSIDE_ROOM') return
      toGrid()
    },
    // From any state (R on the track also starts a lap in free roam)
    restartRace: () => {
      if (useWorldStore.getState().worldMode === 'OUTSIDE_ROOM') toGrid()
    },
    setCountdownStep: (countdownStep) => set({ countdownStep }),
    beginRacing: () => {
      if (get().raceState !== 'COUNTDOWN') return
      raceCart.locked = false
      raceTimingRef.startTimePerf = performance.now()
      set({ raceState: 'RACING', countdownStep: 4 })
    },
    // Gates only count in order; true = this one did
    passCheckpoint: (idx) => {
      const s = get()
      if (s.raceState !== 'RACING' || idx !== s.nextCheckpointIndex) return false
      if (idx === FINISH_INDEX) s.finishLap(performance.now() - raceTimingRef.startTimePerf)
      else set({ nextCheckpointIndex: idx + 1 })
      return true
    },
    finishLap: (timeMs) => {
      const ms = Math.round(timeMs)
      const { leaderboard, bestLapTimeMs } = get()
      raceTimingRef.elapsedMs = ms
      const best = bestLapTimeMs ? Math.min(bestLapTimeMs, ms) : ms
      if (best !== bestLapTimeMs) write(BEST_KEY, best)
      const rank = leaderboard.filter((e) => e.timeMs < ms).length + 1
      set({
        raceState: 'FINISHED',
        nextCheckpointIndex: FINISH_INDEX + 1,
        lastLapTimeMs: ms,
        bestLapTimeMs: best,
        submittedId: null,
        madeTop10: leaderboard.length < TOP || ms < leaderboard[TOP - 1].timeMs,
        podiumRank: rank <= 3 ? rank : null,
      })
      if (!medalShown) {
        medalShown = true
        write(MEDAL_KEY, 1)
        // Bonus toast only: not one of the 10 room tasks, so the door counter doesn't move
        useAchievementStore.getState().pushToast({ variant: 'medal', title: 'Participation medal', subtitle: 'Finish a race.', countText: '✓ 1/1' })
      }
    },
    // Drop the cart on its step; it stays put until the results card is closed
    landOnPodium: () => {
      const { raceState, podiumRank } = get()
      if (raceState !== 'FINISHED' || podiumRank === null) return
      raceCart.locked = true
      const spot = podiumSpot(podiumRank)
      useWorldStore.getState().travelTo({ ...spot, y: spot.y + DROP, snap: false, race: true })
    },
    clearPodium: () => set({ podiumRank: null }),
    openResultsModal: () => {
      if (get().raceState === 'FINISHED') set({ isResultsModalOpen: true })
    },
    closeResultsModal: toIdle,
    cancelRace: () => {
      if (get().raceState !== 'IDLE') toIdle()
    },
    submitScore: async ({ initials, country }) => {
      const { lastLapTimeMs } = get()
      if (!lastLapTimeMs || get().submittedId) return
      const { entries, resetAt, id } = await submitLapTime({ initials, country, timeMs: lastLapTimeMs })
      // (the card may have been closed meanwhile)
      set({ leaderboard: entries, resetTimestamp: resetAt, submittedId: id, isBoardShow: get().isResultsModalOpen && entries.some((e) => e.id === id) })
    },
  }
})
