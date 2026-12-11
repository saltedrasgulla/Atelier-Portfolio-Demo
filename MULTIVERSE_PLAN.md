# Multiverse Plan — the hostel room becomes the hub of a Thapar campus world

**Goal:** turn the interactive 3D hostel room (`saltedrasgulla.com`) into the hub of a stylized low-poly **Thapar University (TIET) campus multiverse** (Bruno Simon–style): visitors step out of the room, hop into a **Thapar campus golf cart**, drive the **Red Road** (the brick-red cycle track), and find iconic campus landmarks — starting with the **Skywalk** — each one a doorway to a portfolio section.

## Reference rule
- Inspired by Bruno Simon's open-source portfolios — [folio-2025](https://github.com/brunosimon/folio-2025) and [folio-2019](https://github.com/brunosimon/folio-2019) (MIT).
- **Do not copy-paste** his vanilla Three.js / WebGPU / TSL code. Adapt only the *math, camera feel, physics architecture and optimisation patterns* into our stack: **React Three Fiber + @react-three/drei + Zustand + @react-three/rapier**.
- Room coordinate rules from `CLAUDE.md` still apply (positive-quadrant origin, 1 unit = 1 m). The campus is built *around* the room; the room never moves.

## Campus layout (world coords, metres)
| Thing | Where |
|---|---|
| Hostel pod (the room) | x 0 → 2.67, z 0 → 3.40 (outer shell x -0.075 → 2.825, z -0.1 → 3.63) |
| Paths | from both doors along x = 0.497 (EE 305 → +Z to the pad, balcony → -Z) |
| Golf-cart parking pad | centre (0.497, 9.6), 2.6 × 2.6 — the cart spawns here facing the road (-X) |
| Red Road (cycle track) | x -4.0 → -1.8, full length of the ground along Z (`CampusRoad.jsx`) |
| Thapar Skywalk (drivable) | x -26.7 → -17.1: ramp up z 14.35 → 4.35, deck z 4.35 → -3.3 at 3 m, ramp down → z -13.3, rails both edges (`landmarks/Skywalk.jsx`) |
| Ground | 60 × 60 m centred (1.3, 1.7), top y = -0.02; invisible perimeter walls 1 m inside its edge |

## State architecture
`src/store/useWorldStore.js` (Zustand) owns everything world-level, separate from `useElectricalStore` (room props, monitor camera, modals):
- `worldMode`: `'IN_ROOM' | 'TRANSITIONING' | 'OUTSIDE_ROOM'`, plus `transitionTo`
- `openDoors: { entrance, balcony }`, `activeExitDoor`
- `isParkedOnPad` (parking-pad sensor), `hasDriven` (dims the controls hint), `cartResetSeq` (bump → cart back on the pad; also bumped every time you arrive back inside)
- `outsideCameraTarget` — fallback look-at only
- **`cartTelemetry`** — a plain mutable `{ position, velocity, speed, ready }` object exported next to the store (not Zustand state): GolfCart writes it every frame, CameraRig reads it in `useFrame` → zero React re-renders at 60 fps
- Constants: `PARKING_PAD`, `CART_SPAWN`
- Actions: `setDoorOpen`, `toggleDoor`, `closeAllDoors`, `leaveRoom`, `enterRoom`, `finishWorldTransition`, `setWorldMode`, `setOutsideCameraTarget`, `setParkedOnPad`, `markDriven`, `resetCart`

## Phases

### Phase 1 — World states, doorway portals, camera rig ✅ (built)
- `IN_ROOM` / `TRANSITIONING` / `OUTSIDE_ROOM` modes in `useWorldStore`.
- Diegetic **LEAVE ROOM** portal (`DoorPortal.jsx`) inside both opened doorways (EE 305 entrance + balcony): click it or press **Enter** → leave; **Esc** closes the doors.
- **One continuous world:** the campus, sky and the closed hostel-pod shell (`RoomExteriorShell.jsx`) are **always rendered**; `worldMode` only switches the camera style. Inside, the first-person camera (`RoomLookControls.jsx`: drag look ±6° tilt, wheel zoom, WASD walk, fenced inside the walls) never sees the outside except through open doors / the see-through windows.
- `CameraRig.jsx` glides room ↔ outside (damped ~1.1 s, FOV 50 ↔ 32).

### Phase 2 — Rapier physics, Thapar golf cart, follow camera, pad sensor, Skywalk ✅ (built 2026-12-10)
- **Exterior physics world** (`App.jsx`): its own `<Physics gravity={[0, -18, 0]} paused={worldMode === 'IN_ROOM'}>` wrapping `GardenWorld` + `GolfCart` — zero physics cost inside the room. (The cupboard letters keep their own separate Rapier world, which has to run inside.)
- **Fixed colliders:** ground slab, hostel pod box, perimeter walls (`GardenWorld.jsx`), Skywalk deck (cuboid) + ramps & rails (convex hulls) (`Skywalk.jsx`).
- **Golf cart** (`GolfCart.jsx`): physics = one dynamic body, frictionless ball collider under its middle (ground contact) + raised box (sides), `enabledRotations [false, true, false]` (can't flip); the driving model runs in `useBeforePhysicsStep` (fixed 60 Hz) and, when grounded, keeps the velocity in the surface plane (ground-probe raycast normal) so ramps don't drag it back; the visual body tilts with the slope; visuals = `<CartBody>` low-poly flat-shaded white campus cart (~2.6 × 1.35 × 1.9 m: cowl, bumpers, warm headlights, brake-glowing taillights, tilted windshield, pillars, crowned roof, back-to-back benches, dashboard + RHD steering wheel, 4 chunky wheels with hubs) — swap for a `.glb` later.
  - Arcade model every frame: throttle / brake → reverse / coast on forward speed, **lateral velocity damping** for grip (much less on Space = drift), speed-sensitive steering inverted in reverse, Shift boost, R reset. Keys only in `OUTSIDE_ROOM`, never with a modal / book / diary open or while typing.
  - Secondary motion: front-wheel steer, wheel spin from speed, damped body roll (leans out of turns) + pitch (squat on throttle / boost, dive on brake); pooled `InstancedMesh` dust puffs from the rear wheels on hard acceleration / drifting.
- **Follow camera** (`CameraRig.jsx`, OUTSIDE_ROOM): 32° telephoto, diagonal `[13, 13, 13]` offset, look-at = cart + `velocity × 0.35` look-ahead, offset × 1.0 → 1.18 with speed, camera + look-at damped (λ 4.5), mouse wheel changes the follow distance (10 → 28). OrbitControls are never user-driven any more (kept disabled as the target holder). Going back in glides from wherever the cart is.
- **Parking-pad sensor** (`GardenWorld.jsx`): cart over the pad → `isParkedOnPad` → pad border glows + the big **ENTER ROOM** prompt (click / Enter). Drive off → it fades and a small **RETURN TO ROOM** button (bottom-right) works from anywhere. Back inside, the cart is re-parked on the pad.
- **Thapar Skywalk** (`landmarks/Skywalk.jsx`, revised 2026-12-11): the three placeholder blocks became a drivable ramp up → 3 m flat deck → ramp down (~17°) with low rails, where the blocks stood. (A glass footbridge across the Red Road was tried first — Vibhu: "what the hell is it", deleted.)
- **Driving hint** (`DriveHud.jsx`): black bottom-left `WASD / ARROWS Drive · SPACE Drift · SHIFT Boost · R Reset`, dims after the first throttle.

### Phase 3 — Thapar campus landmarks & garden (next)
- Refine the Skywalk to the real campus details; add real campus buildings (red-brick blocks from the reference photos).
- Red Road dressing: trees along the track (instanced), paved footpath + brick wall, street lamps, the planter kerb.
- More iconic campus landmarks, each a portfolio section (projects, music, art…) with its own sensor / prompt.
- Single-draw-call `InstancedMesh` grass with a wind vertex shader; physics props (cones, blocks, ramps).

### Phase 4 — Audio, sky sync & polish (later)
- Pitch-scaled golf-cart motor hum, collision sounds.
- IST day/night sync for the campus lighting (ties into the live time/weather idea in `CLAUDE.md`); headlights matter at night.
- Mobile touch controls; performance pass (instancing, LODs, frame budget).

## Files
| File | Role |
|---|---|
| `src/store/useWorldStore.js` | world mode, doors, parking state, cart reset, `cartTelemetry`, pad / spawn constants |
| `src/components/DoorPortal.jsx` | LEAVE ROOM doorway portal (both doors) |
| `src/components/WorldControls.jsx` | Enter / Esc keys, ENTER ROOM (parked) + RETURN TO ROOM buttons |
| `src/components/DriveHud.jsx` | bottom-left driving-keys hint |
| `src/components/RoomExteriorShell.jsx` | outside walls + parapet roof around the room footprint |
| `src/components/GardenWorld.jsx` | ground, paths, parking pad + sensor, exterior colliders; mounts CampusRoad + Skywalk |
| `src/components/CampusRoad.jsx` | Red Road |
| `src/components/landmarks/Skywalk.jsx` | Thapar Skywalk: drivable ramp / deck / ramp with rails |
| `src/components/GolfCart.jsx` | drivable golf cart (physics + visuals + dust) |
| `src/components/CameraRig.jsx` | monitor focus + world glides + golf-cart follow camera |
