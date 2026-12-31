import { useWorldStore } from '../store/useWorldStore'

/* Outside, the hostel building is drawn 1.3× bigger (Vibhu, 2026-12-31: "scale my room 1.3X") so it
   holds its own next to the golf cart and the roads. Inside, the room stays the exact 1:1 CAD twin:
   the scale is 1 whenever you're in the room, grows to 1.3 while the camera glides out, and shrinks
   back (twice as fast) while it glides in, so it's 1 again before the camera is back inside.
   The building is the room's own walls + RoomExteriorShell, so both sit in a BuildingScaleGroup.
   Outside-only things placed against the building (its collider, the paths to the two doors, the
   shadow catcher's hole) are positioned for the scaled size with `scaleAboutPivot` (GardenWorld). */
export const BUILDING_SCALE = 1.3
// Scale about the footprint's centre (GardenWorld's pod box), so the building grows evenly
export const BUILDING_PIVOT = { x: 1.375, z: 1.765 }
const GROW_RATE = 5 // same damp rate as CameraRig's room ↔ outside glide
const SHRINK_RATE = 10

export const scaleAboutPivot = (v, axis) => BUILDING_PIVOT[axis] + (v - BUILDING_PIVOT[axis]) * BUILDING_SCALE

// One value per frame, shared by every BuildingScaleGroup (stepped by whichever runs first)
const live = { value: 1, frameKey: -1 }
export function stepBuildingScale(frameKey, delta) {
  if (frameKey === live.frameKey) return live.value
  live.frameKey = frameKey
  const { worldMode, transitionTo } = useWorldStore.getState()
  if (worldMode === 'IN_ROOM') {
    live.value = 1
    return 1
  }
  const goingIn = worldMode === 'TRANSITIONING' && transitionTo === 'IN_ROOM'
  const target = goingIn ? 1 : BUILDING_SCALE
  const rate = goingIn ? SHRINK_RATE : GROW_RATE
  const dt = Math.min(delta, 1 / 30)
  live.value += (target - live.value) * (1 - Math.exp(-rate * dt))
  return live.value
}
