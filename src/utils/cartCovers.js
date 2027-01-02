import { cartTelemetry } from '../store/useWorldStore'

// The cart's collision group, so something can choose to ignore it (the court's flying nets)
export const CART_GROUP = 2

const HALF = { w: 0.7, l: 1.45 } // the cart's footprint, bumpers included

/* Is the cart standing on this spot? `r` = the radius of what should go there. R leaves the cart where it
   is, so a pole / letter whose place is under it waits for it to drive off (inside it, physics would
   fling it away). */
export function cartCovers(x, z, r) {
  const { position: p, yaw } = cartTelemetry
  const dx = x - p.x
  const dz = z - p.z
  const along = dx * Math.sin(yaw) + dz * Math.cos(yaw)
  const across = dx * Math.cos(yaw) - dz * Math.sin(yaw)
  return Math.abs(along) < HALF.l + r && Math.abs(across) < HALF.w + r
}
