import { useElectricalStore } from '../store/useElectricalStore'

/* Leo / Mr. Koal comment when the cart hits something: the given dialogue keys take turns, at most one
   every `cooldown` ms (a single crash fires many collisions). */
const state = {}
export function sayOnHit(keys, cooldown) {
  const s = (state[keys[0]] ??= { last: -Infinity, turn: 0 })
  const now = performance.now()
  if (now - s.last < cooldown) return
  s.last = now
  useElectricalStore.getState().triggerDialogue(keys[s.turn++ % keys.length])
}
