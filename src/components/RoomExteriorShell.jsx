import { useWorldStore } from '../store/useWorldStore'

/* Stylized hostel-pod facade around the room's footprint — always rendered, always closed
   (inside, RoomLookControls keep the camera within the walls, so no cutaway is needed).
   The Window Wall (80 mm, outer face z = -0.08) and the Entrance Wall (200 mm, corridor face
   z = 3.60) are already solid with real doors, so the shell adds what's missing: an outer skin
   behind the thin Desk Wall, the 4th side's outer skin (the room's own 4th wall plane is at
   x = 2.67, the shell starts 2 mm outside it), and a parapet roof (lifted 1 cm off the ceiling).
   Boxes = outward-facing FrontSide faces. Clicking the building while outside goes back in.
   Every box casts a shadow from the campus sun (CampusShadows): the building's own shadow, which
   also hides the shadows the room's furniture would otherwise throw through the walls. */

const FACADE = '#ece6da'
const PLINTH = '#b9b1a3'
const ROOF = '#d9d2c4'
const PARAPET = '#f4efe6'

// Room footprint incl. existing walls (see Room.jsx / EntranceDoor.jsx)
const X0 = -0.002 // Desk Wall plane (drawn WALL_GAP behind x = 0)
const X1 = 2.67
const Z0 = -0.08 // Window Wall outer face
const Z1 = 3.6 // Entrance Wall corridor face
const H = 2.9

const SKIN = 0.04 // desk-side outer skin
const SIDE_T = 0.12 // the 4th (open) side
const ROOF_T = 0.12
const ROOF_LIFT = 0.01 // keeps the roof's underside off the interior ceiling plane (no z-fighting)
const PARAPET_W = 0.08
const PARAPET_H = 0.22
const PLINTH_H = 0.28
const PLINTH_OUT = 0.03

function Box({ x0, x1, y0, y1, z0, z1, color, ...rest }) {
  return (
    <mesh position={[(x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2]} castShadow {...rest}>
      <boxGeometry args={[x1 - x0, y1 - y0, z1 - z0]} />
      <meshStandardMaterial color={color} roughness={0.85} flatShading />
    </mesh>
  )
}

export default function RoomExteriorShell() {
  const enterRoom = useWorldStore((s) => s.enterRoom)

  const ox0 = X0 - SKIN
  const ox1 = X1 + SIDE_T

  return (
    <group
      onClick={(e) => {
        if (useWorldStore.getState().worldMode !== 'OUTSIDE_ROOM') return
        e.stopPropagation()
        enterRoom()
      }}
      onPointerOver={() => {
        if (useWorldStore.getState().worldMode === 'OUTSIDE_ROOM') document.body.style.cursor = 'pointer'
      }}
      onPointerOut={() => (document.body.style.cursor = 'auto')}
    >
      {/* Outer skin behind the Desk Wall */}
      <Box x0={ox0} x1={X0} y0={0} y1={H} z0={Z0} z1={Z1} color={FACADE} />

      {/* Plinth band (desk side) */}
      <Box x0={ox0 - PLINTH_OUT} x1={ox0} y0={0} y1={PLINTH_H} z0={Z0} z1={Z1} color={PLINTH} />

      {/* 4th side + its plinth, and the roof */}
      <group>
        <Box x0={X1 + 0.002} x1={ox1} y0={0} y1={H} z0={Z0} z1={Z1} color={FACADE} />
        <Box x0={ox1} x1={ox1 + PLINTH_OUT} y0={0} y1={PLINTH_H} z0={Z0} z1={Z1} color={PLINTH} />
        {/* Flat roof slab + parapet */}
        <Box x0={ox0} x1={ox1} y0={H + ROOF_LIFT} y1={H + ROOF_T} z0={Z0} z1={Z1} color={ROOF} />
        <Box x0={ox0} x1={ox1} y0={H + ROOF_T} y1={H + ROOF_T + PARAPET_H} z0={Z0} z1={Z0 + PARAPET_W} color={PARAPET} />
        <Box x0={ox0} x1={ox1} y0={H + ROOF_T} y1={H + ROOF_T + PARAPET_H} z0={Z1 - PARAPET_W} z1={Z1} color={PARAPET} />
        <Box x0={ox0} x1={ox0 + PARAPET_W} y0={H + ROOF_T} y1={H + ROOF_T + PARAPET_H} z0={Z0 + PARAPET_W} z1={Z1 - PARAPET_W} color={PARAPET} />
        <Box x0={ox1 - PARAPET_W} x1={ox1} y0={H + ROOF_T} y1={H + ROOF_T + PARAPET_H} z0={Z0 + PARAPET_W} z1={Z1 - PARAPET_W} color={PARAPET} />
      </group>
    </group>
  )
}
