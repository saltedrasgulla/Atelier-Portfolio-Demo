# Project Atelier — 3D Interactive Hostel Room Portfolio

> **Start every session by reading [`NOTES.md`](NOTES.md)** (and [`MULTIVERSE_PLAN.md`](MULTIVERSE_PLAN.md) for the Thapar campus multiverse: step outside, golf cart, Red Road, landmarks). It has the per-element details, how Vibhu likes to work, what was tried and rejected, gotchas, and the session log. Update it whenever a feature lands or is reverted.

## 1. Project Overview
- **Owner:** Vibhu Gupta
- **Concept:** A game-like, interactive 1:1 CAD digital twin of a hostel room built as a web portfolio.
- **Tech Stack:** Vite + React, Three.js, React Three Fiber (`@react-three/fiber`), `@react-three/drei`, `@react-three/rapier` (physics letters), Zustand (`useElectricalStore`), deployed on Vercel.
- **Scale:** `1 Three.js unit = 1 meter` (all AutoCAD millimeter measurements are converted to meters, e.g., `900mm = 0.90`).

---

## 2. Room Dimensions & Coordinate System (CRITICAL)
- **Origin `(0, 0, 0)`:** Positive-quadrant corner origin at floor level where the **Desk Wall** and **Window Wall** meet.
- **Ceiling Height (`Y`-axis):** `2.90m`
- **Window Wall (`X`-axis):** `2.67m` wide; solid `80mm` thick outward (room face at z = 0, outer face z = -0.08 — same depth as the balcony door frame).
- **Desk Wall (`Z`-axis):** `3.40m` long
- **Default Camera (`App.jsx`):** `position: [2.45, 1.62, 1.86]`, `fov: 50`, initial look-at `[0, 1.12, 1.73]` — desk mid-frame, EE 305 door on the left, balcony door on the right, looking slightly down onto the desk top (Vibhu's pick, moved 0.3 m forward inside the 4th wall on 2026-12-10, fov 45 → 50 to keep the framing). A room-centre spot `[1.335, 1.62, 1.7]` was tried 2026-12-10 and reverted.
- **In-room camera = a person standing in the room** (`RoomLookControls.jsx`): drag to look (left/right free, up/down locked to ±6° around the starting tilt — never the roof or just the floor), scroll to zoom (FOV 30–60), WASD / arrows to walk at the locked starting eye height (1.62), fenced inside the walls and away from the desk — the outside of the room must never be visible from inside (only through open doors / windows). The room has 4 walls + ceiling (4th wall plane at x = 2.67). OrbitControls are never user-driven (kept disabled as the shared target holder); outside, CameraRig's golf-cart follow camera drives.
- **Rule:** Never flip axes or shift the room back to a centered `(0,0,0)` floor origin—all furniture and wall meshes are calculated relative to this positive quadrant.

---

## 3. Directory & Asset Conventions
- `public/book/` — Contains `pic1.jpeg` through `pic8.jpeg` (note: `.jpeg`, not `.jpg`). `paper/` holds paper-texture images from a rejected restyle — not used.
- `public/fonts/` — Self-hosted fonts (`AmaticSC-Bold.ttf`, `AmaticSC-Regular.ttf`, used by the shelf-book spine). Web fonts (Amatic SC, JetBrains Mono, Nunito) load from Google Fonts in `index.html`.
- `public/models/` — Final web-ready `.glb` 3D assets.
- `public/` — Textures & static images (`poster.jpg`, `wallpaper.jpg`, `profile.png`, `music.jpg`, etc.).
- `src/store/useElectricalStore.jsx` (note `.jsx`) — Global Zustand store: electrical states (`taskLightOn`, `isFairyLightsOn`), book modal (`isBookOpen`, `openBookId`), diary modal (`isDiaryOpen`), monitor camera state machine (`cameraMode`: `ROOM` | `MONITOR_FOCUS`, `isTransitioningBack`), dialogue/hover-hint state, `desktopActiveWindow`.
- `src/store/useWorldStore.js` — World-level Zustand store: `worldMode` (`IN_ROOM` | `TRANSITIONING` | `OUTSIDE_ROOM`), `openDoors` (both doors' open state), `activeExitDoor`, `isParkedOnPad`, `hasDriven`, `cartResetSeq`, `outsideCameraTarget` (fallback). Also exports `PARKING_PAD`, `CART_SPAWN` and **`cartTelemetry`** (plain mutable object the golf cart writes every frame and CameraRig reads — never put per-frame data in Zustand state).
- `src/data/dialogues.js` — All Leo / Mr. Koal banter lines, speaker colours and hover hints (edit text here, not in components).

---

## 4. Existing Components & Current State
- `src/App.jsx` — Main `<Canvas>`, lighting, `<OrbitControls>` (disabled during monitor focus/return), `<CameraRig>`, `<Sidebar>`, `<DialogueBox>`, `<MonitorExitHud>`, and 2D modals (`InfoModal`, `SpotifyModal`, `SecretBookModal`).
- `src/components/Room.jsx` — Base room shell (floor, walls, lighting) composing `DeskWall`, `WindowPanel` and `EntranceDoor`.
- `src/components/EntranceDoor.jsx` — Entrance Wall (200 mm solid, room face z = 3.40) + green "EE 305" door directly opposite the balcony door (720 × 1850 × 40 mm leaf, frame top 1918, set 60 mm back from the room face); click to swing open.
- `src/components/DeskWall.jsx` — CAD-accurate desk (`0.90m` width, `0.60m` depth, `0.75m` height, `0.035m` `topThickness`), pinboard (`pinboardGrey`), overhead 2-partition hollow cupboard (`cupboardDepth: 0.30`, `cupboardH: 0.30`), under-cabinet task light, `<Switchboard />`, `<Monitor />`, and three numbered `<ShelfBook />`s in the right cupboard partition.
- `src/components/DeskDiary.jsx` + `DiaryModal.jsx` + `src/data/diaryPages.js` — Procedural distressed-leather A5 diary on the right of the desk; click → 2-page spread modal (blank cream pages; iPad transparent PNGs go in `public/diary/` and are listed in `diaryPages.js`).
- `src/components/FairyLights.jsx` — Warm fairy string lights draped over the cupboard front (black wire tube, instanced sockets/bulbs, additive halo points, 3 low warm point lights); right switch toggles `isFairyLightsOn`.
- `src/components/ShelfBook.jsx` + `src/data/books.js` — Realistic hardcovers (multi-part covers, flat-ish spine, page block, Amatic SC spine title, hover pull-out), **numbered**: left → right from the room: **Book 1** navy "CHILDHOOD" (PIN → childhood photos), **Book 2** orange (blank, no PIN), **Book 3** red (blank, no PIN). `openBook(id)` → `SecretBookModal` opens that book.
- `src/components/CameraRig.jsx` + `MonitorExitHud.jsx` + `monitorConfig.js` — In-world camera zoom into the monitor (click → focus glide, return glide; no hover lean) and the ESC keycap exit button. CameraRig also glides room ↔ outside (FOV 50 ↔ 32) and, outside, is the Bruno-style golf-cart follow camera (diagonal [13,13,13] offset, velocity look-ahead 0.35 s, speed zoom-out ×1.18, damped λ 4.5, wheel = follow distance 10–28).
- `src/components/RoomLookControls.jsx` — In-room first-person look (drag) / zoom (wheel) / walk (WASD + arrows); keeps `controls.target` 1 m ahead so CameraRig still works.
- `src/components/DoorPortal.jsx` + `WorldControls.jsx` + `RoomExteriorShell.jsx` + `GardenWorld.jsx` + `CampusRoad.jsx` — Multiverse Phase 1 (see `MULTIVERSE_PLAN.md`): see-through LEAVE ROOM portals in both open doorways (click / Enter; Esc closes doors), exterior building shell + starter garden **always rendered** (sky background, building always closed), ENTER ROOM / RETURN TO ROOM buttons. **Phase 2:** separate exterior `<Physics gravity -18 paused while IN_ROOM>` in App wrapping `GardenWorld` (ground / pod / perimeter colliders + parking-pad sensor → `isParkedOnPad`, border glow) and `GolfCart.jsx` (drivable Thapar campus golf cart: frictionless yaw-only dynamic body (ball + raised box) + arcade model in `useBeforePhysicsStep` that follows the ground surface (ramps), low-poly visuals, dust; WASD/arrows, Space drift, Shift boost, R reset — outside only); `DriveHud.jsx` (bottom-left keys hint). **Campus layout (2026-12-14, from Vibhu's map):** all coordinates in `src/data/campusLayout.js` (-Z = North); `CampusRoad.jsx` = dark asphalt road grid + curbs + East-arm Red Road / verge / cream walkway; `Bollards.jsx` (5 knockable dynamic bollards); `landmarks/COSMarket.jsx` (curved red-brick arcade, concrete ribs, canopy, tiled plaza, framed COS MARKET lawn, NW); `landmarks/Skywalk.jsx` (coral-red drivable ramp / raised span on piers / ramp, NE, drive over or under). Parking pad (4.6, 6.2) east of the room beside the main N–S road, cart faces +X.
- `src/components/Almirah.jsx` + `Bed.jsx` + `furnitureConfig.js` + `woodTexture.js` — Wall opposite the desk (x = 2.67): single bed (200 × 90 laminate box on a plinth 3 cm smaller per side + 13 cm mattress) from the window end, foot against the almirah (90 W × 60 D × 211 H) in the Entrance-Wall corner. Almirah = hollow carcass (wood back board + hanging rod, no shelf) + 2 clickable hinged doors (photo's vertical grooves, round pulls 1 m below the top, lock). Footprints in `furnitureConfig.js` also fence walking and feed `RoomColliders`.
- `src/components/MainSwitchBox.jsx` + `TubeLight.jsx` — Wall switch plate on the Desk Wall left of the desk (C25 MCB, 2 rockers, fan-regulator knob; **left rocker = main light**, `isMainLightOn`) and the 1 m LED tube batten above the bed (wall x = 2.67, 45 cm below the ceiling): glowing diffuser + wall halo + thin `rectAreaLight` + extra ambient 0.15 while on (App's base ambient 0.35 = lights-off level). Lights stay mounted, intensity 0 when off (no shader recompiles).
- `src/components/DialogueBox.jsx` — Top-right Leo / Mr. Koal banter box with typewriter text + permanent hover-hint line.
- `src/components/Switchboard.jsx` — Modular North-West style faceplate with 3-pin sockets and 2 clickable `RockerSwitch` toggles (left: task light, right: fairy lights). Tilt logic: `rotation={[isOn ? 0.15 : -0.15, 0, 0]}`.
- `src/components/WindowPanel.jsx` — CAD-accurate left balcony door (`0.80m` frame, `0.72m x 2.45m` white door leaf, `0.66m` transom glass), `0.06m` gap, and right multi-pane window unit (`1.35m x 1.60m`, sill at `0.85m`).
- `src/components/Monitor.jsx` & `DesktopOS.jsx` — 3D monitor with embedded HTML desktop (`<Html transform occlude="blending">`, rendered at 2× for sharpness); only interactive once zoomed in.
- `src/components/PhysicsLetters.jsx` — Rapier physics letters "saltedrasgulla" (Yanone Kaffeesatz Bold, TTFLoader → TextGeometry) standing on the overhead cupboard top; hover wobbles, click knocks them off, **R** glides them back. Also exports `RoomColliders` (invisible floor/walls/ceiling/desk/cupboard). Both mounted inside `<Suspense><Physics>` in `App.jsx`.
- `src/components/SecretBookModal.jsx` — 2D overlay triggered by clicking the shelf book.
  - **PIN Screen:** Translucent dark glass keypad in Amatic SC (temporary), PIN `2580`, physical keyboard input (digits, Backspace, Enter).
  - **Unlocked State:** Realistic `1.45:1` open book spread with navy cover, cream pages, white photo borders, "Page N" labels, stacked paper edges, 3D page-flip animation, Prev/Next through `/book/pic1.jpeg`–`pic8.jpeg`.

---

## 5. Future Vision & Planned Features
1. **Revolving / Hinged Balcony Door (PIN-Protected):**
   - Convert the white door leaf in `WindowPanel.jsx` into a hinged group pivoted on its outer vertical edge so it smoothly revolves/swings open in 3D (`useFrame` lerp).
   - Clicking the door triggers a PIN modal (similar to `SecretBookModal` translucent dark UI); entering the correct PIN unlocks and swings the balcony door open.
2. **Live Time & Real-World Weather Outside the Windows (`WindowPanel.jsx`):**
   - Fetch live real-world time (IST / Patiala, India) and live weather data (e.g., Open-Meteo / weather API) with periodic updates.
   - Dynamically adjust the outdoor sky backdrop, directional sunlight/moonlight color & intensity, glass tint/reflection, and procedural weather effects (e.g., `RainParticles` when raining or during rainy nights).
3. **Tour Mode & Smooth Camera Waypoints:**
   - Guided camera choreography (lerp/GSAP or `CameraControls`) gliding smoothly between key areas: Rainy Window -> Desk Lamp flicker -> Monitor Desktop focus -> Shelf/Book.
   - Support wide-angle interior FOV or back-face culling (`THREE.FrontSide`) if additional walls are enclosed.
4. **Pinboard & Desk Polish:**
   - Add the `"Slow Down You're Doing Fine"` poster (`/poster.jpg`) cleanly onto the grey pinboard without clipping.
   - ~~LittlePumpkin font on the PIN keypad~~ — replaced (licence) — keypad uses Amatic SC for now, final font TBD.
   - Populate `InfoModal` copy, polish `SpotifyModal` / persistent music bar, and finalize for Vercel production deployment.

---

## 6. Coding Rules for AI Assistants
- Always inspect existing variable names in `DeskWall.jsx` (e.g., `topThickness`, `cupboardBottomY`, `cupboardPly`) before editing—do not invent duplicate dimension constants.
- Never include unused imports (ESLint flags `React is defined but never used`).
- Keep 2D overlays/modals outside `<Canvas>` in `App.jsx` and sync 3D click triggers via Zustand (`useElectricalStore`).
- Run `npm run build` after multi-file edits to verify there are zero Vite or ESLint errors.
- Read Zustand with selectors (`useElectricalStore((s) => s.x)`) in 3D components — whole-store reads re-render the scene on every hover/dialogue change.
- Don't commit or push unless Vibhu asks; Vibhu picks the commit message, used exactly as given — **no `Co-Authored-By: Claude` or any other attribution line**.
- Keep `NOTES.md` up to date (element sections, rejected ideas, session log).