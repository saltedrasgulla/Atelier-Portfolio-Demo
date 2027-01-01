/* Time trial on the running track (Vibhu's brief + Bruno Simon screenshots, 2027-01-01): everything in
   the 3D world, plus the race's timeline (start lights, results card) and the ways it gets called off.
   Layout: src/data/raceLayout.js · state: src/store/useRaceStore.js · HUD: RaceHud / RaceResultsModal. */

import { useEffect } from 'react'
import { useRaceStore } from '../../store/useRaceStore'
import { useWorldStore } from '../../store/useWorldStore'
import { playStartPip, playStartGo } from '../../utils/sfx'
import StartGantry from './StartGantry'
import RaceGuardrails from './RaceGuardrails'
import RaceCheckpoints from './RaceCheckpoints'
import RaceObstacles from './RaceObstacles'
import RaceTrackside from './RaceTrackside'

const LIGHTS = { first: 700, gap: 850 } // ms: first amber light (the rails are up by then), then one each `gap`
const RESULTS_DELAY = 900 // ms of confetti before the card

function useRaceTimeline() {
  const raceState = useRaceStore((s) => s.raceState)
  const raceSeq = useRaceStore((s) => s.raceSeq)

  useEffect(() => {
    useRaceStore.getState().loadLeaderboard()
  }, [])

  // 3 amber lights, then green
  useEffect(() => {
    if (raceState !== 'COUNTDOWN') return
    const race = useRaceStore.getState()
    const timers = [1, 2, 3].map((step) =>
      setTimeout(() => {
        race.setCountdownStep(step)
        playStartPip()
      }, LIGHTS.first + (step - 1) * LIGHTS.gap)
    )
    timers.push(
      setTimeout(() => {
        race.beginRacing()
        playStartGo()
      }, LIGHTS.first + 3 * LIGHTS.gap)
    )
    return () => timers.forEach(clearTimeout)
  }, [raceState, raceSeq])

  useEffect(() => {
    if (raceState !== 'FINISHED') return
    const t = setTimeout(() => useRaceStore.getState().openResultsModal(), RESULTS_DELAY)
    return () => clearTimeout(t)
  }, [raceState])

  // Back to the room, a campus reset or a map trip calls the race off
  useEffect(
    () =>
      useWorldStore.subscribe((w, before) => {
        const left = w.worldMode !== 'OUTSIDE_ROOM' || w.cartResetSeq !== before.cartResetSeq
        const travelled = w.cartTravelSeq !== before.cartTravelSeq && !w.cartTravelTarget?.race
        if (left || travelled) useRaceStore.getState().cancelRace()
      }),
    []
  )
}

export default function RaceCircuit() {
  useRaceTimeline()
  return (
    <>
      <StartGantry />
      <RaceGuardrails />
      <RaceCheckpoints />
      <RaceObstacles />
      <RaceTrackside />
    </>
  )
}
