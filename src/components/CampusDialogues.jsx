import { useEffect } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'
import { useWorldStore, cartTelemetry } from '../store/useWorldStore'
import { useRaceStore } from '../store/useRaceStore'
import { campusZoneAt } from '../data/campusZones'
import { formatLap } from '../utils/lapTime'

/* Leo / Mr. Koal outside (renders nothing; mounted in App): a line when you step out or come back in,
   when the cart reaches an area (campusZones.js) and after a race lap. Quiet from the race's start to
   its results card closing. Crash lines: sayOnHit, where the thing is hit. All lines: dialogues.js. */

const CHECK_MS = 300
const REPEAT_MS = 120000 // an area keeps quiet this long after its lines
const TYPE_MS = 22 // as DialogueBox: an area waits for the lines already playing
const LINE_PAUSE_MS = 3500

const playTime = (queue) => queue.reduce((t, l) => t + l.text.length * TYPE_MS + LINE_PAUSE_MS, 0)
const say = (key, vars) => useElectricalStore.getState().triggerDialogue(key, vars)
const isOutside = () => useWorldStore.getState().worldMode === 'OUTSIDE_ROOM'
const record = () => {
  const best = useRaceStore.getState().leaderboard[0]
  return { holder: best.initials, record: formatLap(best.timeMs) }
}

export default function CampusDialogues() {
  useEffect(() => {
    const lastSaid = {}
    let zone = null
    let handled = true // this visit to the zone had its lines (or is on its cooldown)
    let busyUntil = 0
    const markSaid = (id) => {
      lastSaid[id] = performance.now()
      if (zone === id) handled = true
    }

    const stops = [
      useElectricalStore.subscribe((s, p) => {
        if (s.dialogueSeq !== p.dialogueSeq) busyUntil = performance.now() + playTime(s.dialogueQueue)
      }),
      useWorldStore.subscribe((s, p) => {
        // The first time out, the driving controls card comes first: the line waits until it's closed
        const out = (w) => w.worldMode === 'OUTSIDE_ROOM' && w.hasSeenCampusControls
        if (out(s) && !out(p)) say('outside')
        else if (s.worldMode !== p.worldMode && s.worldMode === 'IN_ROOM') say('backInside')
        // Fast travel from the map: the new place speaks straight away
        if (s.cartTravelSeq !== p.cartTravelSeq && !s.cartTravelTarget?.race) busyUntil = 0
      }),
      useRaceStore.subscribe((s, p) => {
        if (s.raceState === p.raceState) return
        markSaid('track') // whoever races doesn't need the invitation
        if (p.raceState === 'FINISHED' && s.raceState === 'IDLE' && isOutside()) {
          say(s.podiumRank ? 'racePodium' : 'raceDone', { lap: formatLap(s.lastLapTimeMs) })
        }
      }),
    ]

    const check = () => {
      const world = useWorldStore.getState()
      if (!isOutside() || !world.hasSeenCampusControls || world.isMapOpen || useRaceStore.getState().raceState !== 'IDLE') return
      const now = performance.now()
      const at = campusZoneAt(cartTelemetry.position.x, cartTelemetry.position.z)
      if (at !== zone) {
        zone = at
        handled = !at || now - (lastSaid[at] ?? -Infinity) < REPEAT_MS
      }
      if (handled || now < busyUntil) return
      markSaid(zone)
      say(zone, zone === 'track' ? record() : undefined)
    }
    const id = setInterval(check, CHECK_MS)
    return () => {
      clearInterval(id)
      stops.forEach((stop) => stop())
    }
  }, [])
  return null
}
