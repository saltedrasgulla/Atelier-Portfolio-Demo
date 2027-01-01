# Multiverse Plan — the hostel room becomes the hub of a Thapar campus world

**Goal:** turn the interactive 3D hostel room (`saltedrasgulla.com`) into the hub of a stylized low-poly **Thapar University (TIET) campus multiverse** (Bruno Simon–style): visitors step out of the room, hop into a **Thapar campus golf cart**, drive the **Red Road** (the brick-red cycle track), and find iconic campus landmarks — starting with the **Skywalk** — each one a doorway to a portfolio section.

## Reference rule
- Inspired by Bruno Simon's open-source portfolios — [folio-2025](https://github.com/brunosimon/folio-2025) and [folio-2019](https://github.com/brunosimon/folio-2019) (MIT).
- **Do not copy-paste** his vanilla Three.js / WebGPU / TSL code. Adapt only the *math, camera feel, physics architecture and optimisation patterns* into our stack: **React Three Fiber + @react-three/drei + Zustand + @react-three/rapier**.
- Room coordinate rules from `CLAUDE.md` still apply (positive-quadrant origin, 1 unit = 1 m). The campus is built *around* the room; the room never moves.

## Campus layout (world coords, metres — single source: `src/data/campusLayout.js`)
From Vibhu's top-down map *multiverse (tiet)* (2026-12-14): **-Z = North** (top of the map), +Z = South, -X = West, +X = East. The room never moved.

| Thing | Where |
|---|---|
| Ground | 200 × 143 m light grass `#a8e06c`, x -55 → 145 (east edge 65 → 90 on 2026-12-28 for the Skywalk's east ramp, → 145 on 2026-12-29 for its north-east arm + east ramp), z -98 → 45 (north edge -75 → -98 on 2026-12-29 for the courts), top y = -0.02; invisible perimeter walls 1 m inside the edge. Ground **collider** top = road level (y 0.004) |
| Height layers (`Y`) | ground -0.02 · lawn -0.014 · paving -0.008 · curb -0.002 · road 0.004 · line 0.01 (6 mm apart → no z-fighting) |
| Hostel pod (the room) | x 0 → 2.67, z 0 → 3.40 (outer shell x -0.075 → 2.825, z -0.1 → 3.63), in the plot south of the main E–W road, between the secondary and main N–S roads |
| Paths | EE 305 entrance (+Z) south along x 0.497 to z 6.2, then east to the pad; balcony (-Z) north to z -6.1 |
| Golf-cart parking pad | centre (4.6, 6.2), 2.6 × 2.6, asphalt apron east to the main road — the cart spawns here facing away from the road (−X, yaw −π/2, since 2027-01-01), straight at the title letters |
| Main N–S road | x 6.5 → 13.5, full length (7 m) |
| Main E–W road | z -15.25 → -8.75 (6.5 m), x -55 → 17.0 (east stub ends at the bollards) |
| Secondary N–S road | x -12.5 → -7.5, from the E–W road south |
| COS plaza spur | x -8.0 → -3.5, z -15.25 → -21.6 (dead end into the plaza) |
| ~~Upper East road~~ | removed 2027-01-01 (Vibhu's edited map). **The Skywalk, library, light plaza, walkway, soil bed and Red Road all moved 13 m north the same day** (`EAST_SHIFT` in `campusLayout.js`): their z values below are from before that |
| Curbs | 3D concrete curbs 20 cm wide × 8 cm high along every major road edge, block joint every 1.2 m, faint gutter shadow beside them; visual only (no colliders). Open at junction mouths (square corners), the pad driveway, the COS plaza end and the bollard / Red Road end (2026-12-28) |
| Markings | off-white shoulder lines 0.28 m in from each curb (0.11 m); dashed centre lines (2.2 m dash / 2.6 m gap, stop 1 m before junctions); no stop lines (removed 2026-12-28) |
| Bollards (5, knockable) | x 17.6, z -15.25 → -8.75, r 0.13, h 0.85 (`Bollards.jsx`) — stand back up on every cart reset |
| East arm strip (from x 18.2) | Red Road z -11.1 → -7.65 to the east edge (moved 1.1 m south 2026-12-28 to widen the bed): terracotta (on screen ≈ `#a8514c`), expansion joints every 3.75 m, 14 cm off-white border strips, dashed centre; soil planter bed z -12.8 → -11.1, 1.7 m (concrete edging, crowned earth, clods; no plants yet, 2026-12-28) and stone-paver walkway z -17.7 → -12.8 (4.9 m; doubled 2026-12-28 into the grass below the Skywalk; square pavers framed by grey brick soldier courses, was flat cream `#efe0b0`), all three to the east edge (bed + walkway were x 41 until 2026-12-28) |
| Deep-green lawns `#1ca84d` | bottom-left x -55 → -14.5, z -6.75 → 45; bottom-right x 15.5 → 65, z -6.75 → 45; top-right x 15.5 → 65, z -75 → -41 |
| **COS Market** (NW) | ring centre (-16, -58), shop fronts at r 32, angles 58° (east end ≈ (1, -31)) → 125° (west end ≈ (-34, -32)); 8 bays; building r 26 → 32, canopy to r 35.5 (4.25 m up); tiled plaza r 28.8 → 38.5 (`landmarks/COSMarket.jsx`) |
| **Basketball court** (N end of the main road) | fence x 15.5 → 30.5, z -92.3 → -66.9; court 12 × 22 m (~0.8 scale), long axis N–S; gate on the west side at z -79.6 (4 m) + apron to the road (`BASKETBALL`, `landmarks/BasketballCourt.jsx`, 2026-12-29) |
| **Badminton hall** (beside it) | x 32.5 → 50.5, z -79 → -69; walls 6 m, ridge 8.5 m; door x 37.6 (3.4 m) facing south, path x 36.35 → 38.85 down to the Upper East Road (z -39); real-size court inside (`BADMINTON`, `landmarks/BadmintonHall.jsx`, 2026-12-29) |
| **Open Air Theatre** (behind COS) | same centre (-16, -58), fan 40° → 140°; floor r 8.6, 16 rows r 8.6 → 20.1 (0.24 m risers), landing to 21.7 (y 3.84), 3 broad rows to r 26 at y 4.5 = COS deck top; side walls x -25.5 / -6.5 with entrance gaps z -57 → -53; stage back z -64.5, curved front to z -57.5; backdrop + backstage to z -73.9; path from the main road at z -57 → -53 (`OAT`, `landmarks/OpenAirTheatre.jsx`, 2026-12-29, rebuilt from Vibhu's screenshots) |
| **Thapar Skywalk + plaza** (NE) | rebuilt 2026-12-29 from Vibhu's drawing on the map + photos of the CSED / Nava Nalanda plaza (`SKYWALK` in `campusLayout.js`, `landmarks/Skywalk.jsx`): pale landing x 15.5 → 18, west ramp x 18 → 32 (3 m, ~12°), flat west arm to x 47 (south edge z -18.95; north edge tapers from -28.7 at the ramp foot to -31.45 at the plaza), raised plaza x 47 → 88 × z -54 → -18.95, north-east arm x 88 → 119 (south edge z -43.2; the plaza's north edge bends at x 79 and slants to -51.2 at the ramp top), east ramp down x 119 → 133 (north edge -50.2 at the foot) + landing to 135.5. Solid clad walls with 1 m parapets all round, two triangular skylights. Was (2026-12-28): one straight ramp-plateau-ramp x 22 → 74 at z -25.2; before that a coral bridge with a drive-under span |
| **Nava Nalanda Library** (in the plaza) | rough massing 2026-12-29, real details when Vibhu sends photos (`LIBRARY` in `campusLayout.js`, `landmarks/NavaNalandaLibrary.jsx`): pentagon (62, -18.95) → (62, -24.7) → (82, -31.2) → (88, -28.7) → (88, -18.95), south / east walls flush with the plaza's outer faces, roof y 12; fades see-through while it hides the cart |

## State architecture
`src/store/useWorldStore.js` (Zustand) owns everything world-level, separate from `useElectricalStore` (room props, monitor camera, modals):
- `worldMode`: `'IN_ROOM' | 'TRANSITIONING' | 'OUTSIDE_ROOM'`, plus `transitionTo`
- `openDoors: { entrance, balcony }`, `activeExitDoor`
- `isParkedOnPad` (parking-pad sensor), `hasDriven` (dims the controls hint), `cartResetSeq` (bump → cart back on the pad; also bumped every time you arrive back inside)
- `outsideCameraTarget` — fallback look-at only
- `activeCampusZone` (COS kiosk pad under the cart), boot state (`bootStage`, `isSceneReady`, …)
- Campus map: `isMapOpen`, `cartTravelSeq` + `cartTravelTarget` (fast travel)
- **`cartTelemetry`** — a plain mutable `{ position, velocity, speed, yaw, ready, snapCamera }` object exported next to the store (not Zustand state): GolfCart writes it every frame, CameraRig reads it in `useFrame` → zero React re-renders at 60 fps
- Constants: `PARKING_PAD`, `CART_SPAWN`
- Actions: `setDoorOpen`, `toggleDoor`, `closeAllDoors`, `leaveRoom`, `enterRoom`, `finishWorldTransition`, `setWorldMode`, `setOutsideCameraTarget`, `setParkedOnPad`, `setActiveCampusZone`, `markDriven`, `resetCart`, `openMap`, `closeMap`, `travelTo`

## Phases

### Phase 1 — World states, doorway portals, camera rig ✅ (built)
- `IN_ROOM` / `TRANSITIONING` / `OUTSIDE_ROOM` modes in `useWorldStore`.
- Diegetic **LEAVE ROOM** portal (`DoorPortal.jsx`) inside both opened doorways (EE 305 entrance + balcony): click it or press **Enter** → leave; **Esc** closes the doors.
- ~~One continuous world, first-person room camera (`RoomLookControls.jsx`)~~ — **superseded 2026-12-23**: inside, the room sits in a black void with the original orbit camera; the whole outside (shell + exterior physics group, `exteriorWorld`) stays mounted but `visible={false}` while `IN_ROOM`, shown from the moment you leave. `RoomLookControls.jsx` is unmounted (kept in the repo).
- `CameraRig.jsx` glides room ↔ outside (damped ~1.1 s, FOV 50 ↔ 32).

### Phase 2 — Rapier physics, Thapar golf cart, follow camera, pad sensor, Skywalk ✅ (built 2026-12-10)
- **Exterior physics world** (`App.jsx`): its own `<Physics gravity={[0, -18, 0]} paused={worldMode === 'IN_ROOM'}>` wrapping `GardenWorld` + `GolfCart` — zero physics cost inside the room. It's the only Rapier world since 2026-12-29: the SALTED RASGULLA letters moved off the cupboard onto the campus (`CampusTitleLetters.jsx`, one line west of the hostel, cart-smashable, with shadows from `CampusShadows.jsx`'s shadow-only sun).
- **Fixed colliders:** ground slab, hostel pod box, perimeter walls (`GardenWorld.jsx`), Skywalk deck (cuboid) + ramps & rails (convex hulls) (`Skywalk.jsx`).
- **Golf cart** (`GolfCart.jsx`): physics = one dynamic body, frictionless ball collider under its middle (ground contact) + raised box (sides), `enabledRotations [false, true, false]` (can't flip); the driving model runs in `useBeforePhysicsStep` (fixed 60 Hz) and, when grounded, keeps the velocity in the surface plane (ground-probe raycast normal) so ramps don't drag it back; the visual body tilts with the slope; visuals = `<CartBody>` low-poly flat-shaded white campus cart (~2.6 × 1.35 × 1.9 m: cowl, bumpers, warm headlights, brake-glowing taillights, tilted windshield, pillars, crowned roof, back-to-back benches, dashboard + RHD steering wheel, 4 chunky wheels with hubs) — swap for a `.glb` later.
  - Arcade model every frame: throttle / brake → reverse / coast on forward speed, **lateral velocity damping** for grip (much less on Space = drift), speed-sensitive steering inverted in reverse, Shift boost, R reset. Keys only in `OUTSIDE_ROOM`, never with a modal / book / diary open or while typing.
  - Secondary motion: front-wheel steer, wheel spin from speed, damped body roll (leans out of turns) + pitch (squat on throttle / boost, dive on brake); pooled `InstancedMesh` dust puffs from the rear wheels on hard acceleration / drifting.
- **Follow camera** (`CameraRig.jsx`, OUTSIDE_ROOM): 32° telephoto, diagonal `[13, 13, 13]` offset, look-at = cart + `velocity × 0.35` look-ahead, offset × 1.0 → 1.18 with speed, camera + look-at damped (λ 4.5), mouse wheel changes the follow distance (10 → 28). OrbitControls are never user-driven any more (kept disabled as the target holder). Going back in glides from wherever the cart is.
- **Parking-pad sensor** (`GardenWorld.jsx`): cart over the pad → `isParkedOnPad` → pad border glows + the big **ENTER ROOM** prompt (click / Enter). Drive off → it fades and a small **RETURN TO ROOM** button (bottom-right) works from anywhere. Back inside, the cart is re-parked on the pad.
- **Thapar Skywalk** (`landmarks/Skywalk.jsx`, revised 2026-12-11): the three placeholder blocks became a drivable ramp up → 3 m flat deck → ramp down (~17°) with low rails, where the blocks stood. (A glass footbridge across the Red Road was tried first — Vibhu: "what the hell is it", deleted.)

### Phase 2.5 — Campus re-layout from Vibhu's map ✅ (built 2026-12-14)
- Whole exterior redrawn from the top-down map *multiverse (tiet)* + COS Market photos, around the fixed room; all coordinates in `src/data/campusLayout.js` (table above).
- `CampusRoad.jsx` = tarmac road grid (procedural textures + merged geometry from `campusRoadKit.js`) + 3D curbs + markings + the pad's driveway apron; `RedRoadStrip.jsx` = the East-arm Red Road / soil planter bed / walkway; `Bollards.jsx` = 5 dynamic knockable bollards; `GardenWorld.jsx` = 120 m ground, lawns, hostel paths, pad + apron + sensor (only the cart counts), colliders.
- `landmarks/COSMarket.jsx`: curved red-brick arcade (8 recessed glowing shop bays, brick piers, 3 round signboards; the 4 benches in front of the shops were removed 2026-12-29), extruded curved concrete ribs holding the canopy, terracotta roof deck + grey canopy with skylight holes, tiled plaza; fixed colliders on shop fronts / piers. (Framed green COS MARKET lawn removed 2026-12-15.)
- `landmarks/OpenAirTheatre.jsx` (2026-12-29; rebuilt the same day from Vibhu's screenshots of the real one): seat fan behind COS on its centre — 16 thin salmon rows, 2 grey aisles, cross landing + black railing, 3 broad rows up to COS's roof, 2 flat-roofed pavilions on columns over the aisle tops; pale concrete end walls; white side walls (entrance gaps) round the floor, curved stage, stepped white wings, beige backdrop with the OPEN AIR THEATRE board, backstage block; path from the main road; convex-hull colliders (the cart drives in through the gaps, not up the seats).
- `landmarks/Skywalk.jsx` moved NE and restyled coral red: tapered ramp wings, raised span on 4 piers with an arched side beam (drive over **or under** it), dark joint trim, SKYWALK on the south rail. Kept drivable (Vibhu's 2026-12-11 ramp ask) rather than a non-drivable pavilion.
- Verified headless: pad → road, through the bollards (knocked), up / across / down the Skywalk (y 2.84 at 7.6 m/s), under the span, up the spur into the COS plaza (stops at the shop fronts), R back to the pad; the room view unchanged.
- **Driving hint** (`DriveHud.jsx`): black bottom-left `WASD / ARROWS Drive · SPACE Drift · SHIFT Boost · R Reset`, dims after the first throttle.

### Phase 2.6 — Campus map + fast travel ✅ (built 2026-12-23)
- Full-screen to-scale map (`CampusMap.jsx`) from a real top-down capture (`MapCapture.jsx`, dev only → `public/map/`), Map button / M, diamond markers for the built places (`src/data/mapPlaces.js`), live cart arrow, click → fast travel (Rapier body move + camera snap). How it works + how to re-capture: NOTES.md → Campus map. **Re-capture whenever a landmark is added.**

### Phase 3 — Thapar campus landmarks & garden (next)
- Refine the Skywalk to the real campus details; add real campus buildings (red-brick blocks from the reference photos).
- Red Road dressing: trees along the track (instanced), paved footpath + brick wall, street lamps, plants in the soil planter bed (bed + kerb done 2026-12-28).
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
| `src/data/campusLayout.js` | every exterior coordinate (roads, lawns, pad, bollards, COS, Skywalk, height layers) |
| `src/components/GardenWorld.jsx` | ground, lawns, paths, parking pad + apron + sensor, exterior colliders; mounts the rest |
| `src/components/CampusRoad.jsx` + `campusRoadKit.js` | tarmac road grid, 3D curbs, markings, driveway apron |
| `src/components/RedRoadStrip.jsx` | East arm: Red Road, soil planter bed, walkway |
| `src/components/Bollards.jsx` | 5 knockable dynamic bollards (reset with the cart) |
| `src/components/landmarks/COSMarket.jsx` | COS Market arcade and plaza |
| `src/components/landmarks/OpenAirTheatre.jsx` | Open Air Theatre behind COS |
| `src/components/landmarks/BasketballCourt.jsx` | Outdoor basketball court |
| `src/components/landmarks/BadmintonHall.jsx` | Badminton hall (fades see-through over the cart) |
| `src/components/landmarks/Skywalk.jsx` | Thapar Skywalk + raised plaza: west ramp, plaza, north-east arm, east ramp, skylights |
| `src/components/landmarks/NavaNalandaLibrary.jsx` | Nava Nalanda library (rough massing) in the plaza's south-east corner |
| `src/components/GolfCart.jsx` | drivable golf cart (physics + visuals + dust) |
| `src/components/CameraRig.jsx` | monitor focus + world glides + golf-cart follow camera (snaps after a fast travel) |
| `src/components/CampusMap.jsx` | full-screen campus map, markers, cart arrow, fast travel |
| `src/components/MapCapture.jsx` | dev-only top-down capture → `public/map/campus-map.webp` + `.json` |
| `src/data/mapPlaces.js` / `src/utils/mapCoords.js` | map places (from campusLayout) / the one world → map helper |
