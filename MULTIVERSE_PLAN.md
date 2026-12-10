# Multiverse Plan — the room becomes a hub in a low-poly garden world

**Goal:** turn the interactive 3D hostel room (`saltedrasgulla.com`) into the hub of a stylized low-poly "multiverse garden" (Bruno Simon–style): visitors step out of the room through a door and, later, drive a car around an exterior world.

## Reference rule
- Inspired by Bruno Simon's open-source portfolios — [folio-2025](https://github.com/brunosimon/folio-2025) and [folio-2019](https://github.com/brunosimon/folio-2019) (MIT).
- **Do not copy-paste** his vanilla Three.js / WebGPU / TSL code. Adapt only the *math, camera feel, physics architecture and optimisation patterns* into our stack: **React Three Fiber + @react-three/drei + Zustand + @react-three/rapier**.
- Room coordinate rules from `CLAUDE.md` still apply (positive-quadrant origin, 1 unit = 1 m). The world is built *around* the room; the room never moves.

## State architecture
`src/store/useWorldStore.js` (Zustand) owns everything world-level, separate from `useElectricalStore` (room props, monitor camera, modals):
- `worldMode`: `'IN_ROOM' | 'TRANSITIONING' | 'OUTSIDE_ROOM'`, plus `transitionTo` (destination while transitioning)
- `openDoors: { entrance, balcony }` — both doors read/write here (single source of truth)
- `activeExitDoor`: which door the visitor left through
- `outsideCameraTarget`: `[x, y, z]` the outside camera orbits/follows (Phase 2 writes the car position + look-ahead here every frame)
- Actions: `setDoorOpen`, `toggleDoor`, `closeAllDoors`, `leaveRoom`, `enterRoom`, `setWorldMode`, `setOutsideCameraTarget`, `finishWorldTransition`

## Phases

### Phase 1 — World states, doorway portals, wall visibility, camera rig ✅ (built)
- `IN_ROOM` / `TRANSITIONING` / `OUTSIDE_ROOM` modes in `useWorldStore`.
- Diegetic **LEAVE ROOM** portal (`DoorPortal.jsx`) inside both opened doorways (EE 305 entrance + balcony): the doorway is see-through (real garden behind), text floats in it. Click it or press **Enter** → leave; **Esc** closes the doors.
- **One continuous world (revised 2026-12-10):** the garden, sky and the exterior hostel-pod shell (`RoomExteriorShell.jsx`, `GardenWorld.jsx`) are **always rendered**; `worldMode` only switches the camera style. The building is always closed; inside, the first-person camera can't leave the 4 walls, so you only see out through open doors / the see-through windows. (History: v1 hid the whole outside while inside → orbiting out showed a black void; v2 used a dollhouse cutaway; v3 = first-person room camera.)
- `CameraRig.jsx` owns the camera glides; inside, `RoomLookControls.jsx` make you a person standing in the room (drag look, wheel zoom, WASD walk, fenced inside the 4 walls — the room exterior is never visible from inside); monitor focus untouched; ↔ damped ~1.1 s glide ↔ outside 32° telephoto diorama camera (angled, `minDistance 8`, `maxDistance 32`, `maxPolarAngle π/2.35`) orbiting `outsideCameraTarget`.
- Outside: **ENTER ROOM** button (and Enter key, or clicking the building / parking pad) glides back to the exact interior view.

### Phase 2 — Rapier physics & drivable car (later)
- `@react-three/rapier` is **already installed** (cupboard letters). Add static ground + building colliders for the outside world (separate from `RoomColliders`).
- Low-poly car split into `PhysicalVehicle` (chassis rigid body + per-wheel raycasts / suspension springs) and `VisualVehicle` (body mesh, spinning/steering wheels, dust + tyre tracks).
- Follow camera (Bruno's feel, our math): frame-rate-independent `THREE.MathUtils.damp`, **velocity look-ahead** (`target = carPos + carVel * 0.35`) written to `outsideCameraTarget`, and subtle **speed-based zoom-out**.

### Phase 3 — Stylized garden & multiverse landmarks (later)
- Single-draw-call `InstancedMesh` grass with a wind vertex shader, low-poly trees, paths, physics props (blocks / ramps).
- Rapier `sensor` parking pad outside the door: drive onto it to re-enter the room (replaces the Phase 1 click target).
- Landmarks for portfolio sections (projects, music, art…).

### Phase 4 — Audio, sky sync & polish (later)
- Pitch-scaled engine audio, collision sounds.
- IST day/night sync for the exterior lighting (ties into the live time/weather idea in `CLAUDE.md`).
- Mobile touch controls; performance pass (instancing, LODs, frame budget).

## Files (Phase 1)
| File | Role |
|---|---|
| `src/store/useWorldStore.js` | world mode, doors, exit door, outside camera target |
| `src/components/DoorPortal.jsx` | black LEAVE ROOM doorway portal (reused for both doors) |
| `src/components/WorldControls.jsx` | Enter / Esc keys + the ENTER ROOM button (outside `<Canvas>`) |
| `src/components/RoomExteriorShell.jsx` | outside walls + parapet roof around the room footprint |
| `src/components/GardenWorld.jsx` | starter ground, paths, parking pad, background colour |
| `src/components/CameraRig.jsx` | monitor focus + world transitions + outside camera |
