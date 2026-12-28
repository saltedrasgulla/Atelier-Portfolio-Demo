# Project Atelier — 3D Interactive Hostel Room Portfolio

> **Read [`NOTES.md`](NOTES.md) only when the task needs it, and only the relevant section** (search its headings first; don't read the whole file). Don't read it before small visual or text changes, but still log them there. Same for [`MULTIVERSE_PLAN.md`](MULTIVERSE_PLAN.md) (Thapar campus multiverse: step outside, golf cart, Red Road, landmarks): only for campus work. `NOTES.md` has the per-element details, how Vibhu likes to work, what was tried and rejected, gotchas, and the session log. Update it whenever a feature lands or is reverted.

@PLAN.md

## Quick edits
For small visual or text changes, edit directly. Don't plan, build, run or take screenshots unless I ask. Only test changes to logic, or before publishing.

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
- **Default Camera (`App.jsx`):** `position: [2.75, 1.68, 1.86]`, `fov: 56` (was 45; widened 2026-12-23 to zoom the start view out without moving the camera — dollying back puts the almirah in the foreground), orbit target `[0, 1.12, 1.73]` — desk mid-frame, EE 305 door on the left, balcony door on the right, looking slightly down onto the desk top (Vibhu's pick, 2026-12-02; restored 2026-12-23).
- **In-room camera = the original orbit camera, room in a black void** (restored 2026-12-23 — Vibhu found the first-person walk camera weird / shimmery): `OrbitControls` (drag orbit, scroll zoom 0.5–5 m, `maxPolarAngle π/2 − 0.05`), disabled during monitor focus / return glide and whenever not `IN_ROOM`. Render quality (`RenderQuality.jsx`): 100 % (≤ 1.5×) whenever the camera is still; 70 % only while it moves and only on PCs under ~45 fps (see NOTES → Performance rules); no AdaptiveDpr / PerformanceMonitor. While `IN_ROOM` the background is black `#0a0a0c` and the whole outside world (shell + exterior physics group) is `visible={false}` (still mounted). The 4th wall (x = 2.67) and ceiling face into the room only, so they're see-through from outside (dollhouse). Outside, CameraRig's golf-cart follow camera drives. `RoomLookControls.jsx` (first-person look/walk) is unmounted but kept in the repo.
- **Rule:** Never flip axes or shift the room back to a centered `(0,0,0)` floor origin—all furniture and wall meshes are calculated relative to this positive quadrant.

---

## 3. Directory & Asset Conventions
- `public/book/` — Contains `pic1.jpeg` through `pic8.jpeg` (note: `.jpeg`, not `.jpg`). `paper/` holds paper-texture images from a rejected restyle — not used.
- `public/fonts/` — Self-hosted fonts (`AmaticSC-Bold.ttf`, `AmaticSC-Regular.ttf`, used by the shelf-book spine). Web fonts (Amatic SC, JetBrains Mono, Nunito) load from Google Fonts in `index.html`.
- `public/models/` — Final web-ready `.glb` 3D assets.
- `public/map/` — `campus-map.webp` + `campus-map.json` (bounds): the campus map image, a real top-down render made with the dev-only capture tool (re-capture steps in NOTES.md → Campus map). Don't hand-edit.
- `public/` — Textures & static images (`poster.jpg`, `wallpaper.jpg`, `profile.png`, `music.jpg`, etc.).
- `seo/seoPages.js` — Vite plugin: `/about/` text page generated from `src/data/portfolio.js`, WebSite + Person JSON-LD, and the GA4 tag (built pages only, live domain only). `public/robots.txt`, `public/sitemap.xml`, `public/og-image.jpg` (link-preview screenshot). Events go through `src/utils/analytics.js` `track()` — never with personal details. Details: NOTES.md → Search + analytics.
- `src/store/useElectricalStore.jsx` (note `.jsx`) — Global Zustand store: electrical states (`taskLightOn`, `isFairyLightsOn`), book modal (`isBookOpen`, `openBookId`), diary modal (`isDiaryOpen`), camera focus state machine (`cameraMode`: `ROOM` | `MONITOR_FOCUS` | `MIRROR_FOCUS`, `isTransitioningBack`), wall-mirror selfie (`mirrorPhase`, `mirrorRetakeSeq`, `mirrorSaveSeq`), dialogue/hover-hint state, `desktopActiveWindow`.
- `src/store/useWorldStore.js` — World-level Zustand store: `worldMode` (`IN_ROOM` | `TRANSITIONING` | `OUTSIDE_ROOM`), `openDoors` (both doors' open state), `activeExitDoor`, `isParkedOnPad`, `hasDriven`, `cartResetSeq`, `outsideCameraTarget` (fallback), campus map (`isMapOpen`, `openMap`, `closeMap`, fast travel `travelTo({ x, z, yaw })` → `cartTravelTarget` + `cartTravelSeq`), boot state (`bootStage` `LOADING` | `READY` | `STARTED`, `isSceneReady`, `bootParts` / `markBootPart`, `setSceneReady`, `setBootStage`). Also exports `PARKING_PAD`, `CART_SPAWN` and **`cartTelemetry`** (plain mutable object the golf cart writes every frame — position, velocity, speed, `yaw` — and CameraRig / the map read; `snapCamera` = jump the follow camera after a fast travel — never put per-frame data in Zustand state).
- `src/store/useAchievementStore.js` + `src/data/achievements.js` — Room achievements (10 tasks, `GATE_UNLOCK_THRESHOLD` 7, gate code `EE305`), persisted to localStorage `saltedrasgulla_achievements_v1`; `isGateUnlocked` gates `useWorldStore.leaveRoom`. Details: NOTES.md → Room achievements.
- `src/data/dialogues.js` — All Leo / Mr. Koal banter lines, speaker colours and hover hints (edit text here, not in components).

---

## 4. Existing Components & Current State
- `src/App.jsx` — Main `<Canvas>`, lighting, `<OrbitControls>` (disabled during monitor focus/return), `<CameraRig>`, `<Sidebar>`, `<DialogueBox>`, `<MonitorExitHud>`, and 2D modals (`InfoModal`, `SpotifyModal`, `SecretBookModal`).
- `src/components/Room.jsx` — Base room shell (floor, walls, lighting) composing `DeskWall`, `WindowPanel` and `EntranceDoor`.
- `src/components/EntranceDoor.jsx` — Entrance Wall (200 mm solid, room face z = 3.40) + green "EE 305" door directly opposite the balcony door (720 × 1850 × 40 mm leaf, frame top 1918, set 60 mm back from the room face); click to swing open.
- `src/components/DeskWall.jsx` — CAD-accurate desk (`0.90m` width, `0.60m` depth, `0.75m` height, `0.035m` `topThickness`), pinboard (`pinboardGrey`), overhead 2-partition hollow cupboard (`cupboardDepth: 0.30`, `cupboardH: 0.30`), under-cabinet task light, `<Switchboard />`, `<Monitor />`, and three numbered `<ShelfBook />`s in the right cupboard partition.
- `src/components/DeskDiary.jsx` + `DiaryModal.jsx` + `src/data/diaryPages.js` — Procedural A5 black hardcover notebook on the right of the desk (matte black, elastic band, grey ribbon — was brown leather until 2026-12-27); click → 2-page spread modal (blank cream pages; iPad transparent PNGs go in `public/diary/` and are listed in `diaryPages.js`).
- `src/components/WallPoster.jsx` — Reusable frameless taped paper poster (`src position rotation width rotationZ`, height from the image's aspect, faint shadow, corner tape). One mounted in `DeskWall.jsx`: "SHARAM aati NAHi" (`public/posters/2.jpg`) on the Desk Wall right of the desk unit.
- `src/components/FairyLights.jsx` — Warm fairy string lights draped over the cupboard front (black wire tube, instanced sockets/bulbs, additive halo points, 3 low warm point lights); right switch toggles `isFairyLightsOn`.
- `src/components/ShelfBook.jsx` + `src/data/books.js` — Realistic hardcovers (multi-part covers, flat-ish spine, page block, Amatic SC spine title, hover pull-out), **numbered**: left → right from the room: **Book 1** navy "CHILDHOOD" (PIN → childhood photos), **Book 2** orange (blank, no PIN), **Book 3** red "ARTS" (no PIN): 10 text pages — the art story (pencil, pastels, caricatures, relief sculpture, Kala Sangam award), content in `src/data/artsPages.js`, rendered by `BookPageContent.jsx` (headings Amatic SC Bold, text Arial, gallery paper, photo frames marked "photo soon" until pictures land in `public/Arts/`). `openBook(id)` → `SecretBookModal` opens that book.
- `src/components/CameraRig.jsx` + `MonitorExitHud.jsx` + `monitorConfig.js` — In-world camera zoom into the monitor (click → focus glide, return glide; no hover lean) and the ESC keycap exit button. CameraRig also glides room ↔ outside (FOV 56 ↔ 32) and, outside, is the Bruno-style golf-cart follow camera (diagonal [13,13,13] offset, velocity look-ahead 0.35 s, speed zoom-out ×1.18, damped λ 4.5, wheel = follow distance 10–28).
- `src/components/WallMirror.jsx` + `MirrorHud.jsx` + `mirrorConfig.js` — Wall mirror on the Entrance Wall between the door and the almirah (x ≈ 1.33, mostly hidden by the almirah from the start view): live `Reflector` reflection (only while `IN_ROOM`), click → `MIRROR_FOCUS` glide + one surprise webcam selfie (flash, shutter, caption; tracks stopped right after the frame), RETAKE / SAVE (local Polaroid PNG) / STEP BACK · Esc, camera-shy fallback. Details: NOTES.md → Wall mirror.
- `src/components/StickyNote.jsx` — **Unmounted (parked 2026-12-23)**, kept for later: Vibhu's real "STUDY WHEN YOU DON'T WANNA" note (his handwriting from a photo, `public/sticky-note-ink.png`) for the top right of the pinboard; mount line in NOTES.md.
- `src/components/RoomLookControls.jsx` — **Unmounted since 2026-12-23** (orbit camera restored). First-person look (drag) / zoom (wheel) / walk (WASD + arrows); keeps `controls.target` 1 m ahead so CameraRig still works.
- `src/components/CampusMap.jsx` + `src/data/mapPlaces.js` + `src/utils/mapCoords.js` + `MapCapture.jsx` (dev only) — Full-screen campus map, outside only: Map button (last in `Sidebar.jsx`) or **M** (M mutes music only in the room); diamond markers placed with the one `worldToMap` helper, live cart arrow (ref + rAF), click / Enter = fast travel (GolfCart moves the Rapier body, CameraRig snaps), touch = name + GO, crowded COS places fold into one marker on small screens; swallows every game shortcut while open. Places come from `campusLayout.js` (`COS_KIOSKS` lives there now). Details + how to re-capture the image: NOTES.md → Campus map.
- `src/components/DoorPortal.jsx` + `WorldControls.jsx` + `RoomExteriorShell.jsx` + `GardenWorld.jsx` + `CampusRoad.jsx` — Multiverse Phase 1 (see `MULTIVERSE_PLAN.md`): see-through LEAVE ROOM portals in both open doorways (click / Enter; Esc closes doors), exterior building shell + starter garden **always rendered** (sky background, building always closed), ENTER ROOM / RETURN TO ROOM buttons. **Phase 2:** separate exterior `<Physics gravity -18 paused while IN_ROOM>` in App wrapping `GardenWorld` (ground / pod / perimeter colliders + parking-pad sensor → `isParkedOnPad`, border glow) and `GolfCart.jsx` (drivable Thapar campus golf cart: frictionless yaw-only dynamic body (ball + raised box) + arcade model in `useBeforePhysicsStep` that follows the ground surface (ramps), low-poly visuals, dust; WASD/arrows, Space drift, Shift boost, R reset — outside only); `DriveHud.jsx` (bottom-left keys hint). **Campus layout (2026-12-14, from Vibhu's map):** all coordinates in `src/data/campusLayout.js` (-Z = North); `CampusRoad.jsx` = dark asphalt road grid + curbs + markings; `RedRoadStrip.jsx` (rendered by CampusRoad) = East-arm terracotta Red Road / soil planter bed (no plants yet) / stone-paver walkway with grey brick borders; `Bollards.jsx` (5 knockable dynamic bollards); `landmarks/COSMarket.jsx` (curved red-brick arcade, concrete ribs, canopy, tiled plaza, NW); `landmarks/Skywalk.jsx` (NE, rebuilt 2026-12-28 from Vibhu's photo: one wide red-sandstone ramp up to a 3 m plateau, x 22 → 60 × 12.5 m, then the same ramp back down to x 74 + landing (east ramp added 2026-12-28 with the ground's east edge moved from x 65 to 90), plank paving, solid parapet walls with coping, railed stair opening, bench, planters; drivable end to end). Parking pad (4.6, 6.2) east of the room beside the main N–S road, cart faces +X.
- `src/components/Almirah.jsx` + `Bed.jsx` + `furnitureConfig.js` + `woodTexture.js` — Wall opposite the desk (x = 2.67): single bed (200 × 90 laminate box on a plinth 3 cm smaller per side + 13 cm mattress in a fitted slate-teal cotton sheet from the photo `public/textures/bedsheet.png`, `BedSheet.jsx`) pushed into the Window-Wall corner (z 0.005 → 2.005), almirah (90 W × 60 D × 211 H) in the Entrance-Wall corner with its **back against the Entrance Wall** and doors facing the bed foot (turned 2026-12-23; doors open the full 88°, bed foot ~79 cm away). Almirah = hollow carcass (wood back board + hanging rod, no shelf) + 2 clickable hinged doors (photo's vertical grooves, round pulls 1 m below the top, lock). Footprints in `furnitureConfig.js` also fence walking and feed `RoomColliders`.
- `src/components/MainSwitchBox.jsx` + `TubeLight.jsx` — Wall switch plate on the Desk Wall left of the desk (C25 MCB, 2 rockers, fan-regulator knob; **left rocker = main light**, `isMainLightOn`) and the 1 m LED tube batten above the bed (wall x = 2.67, 45 cm below the ceiling): glowing diffuser + wall halo + thin `rectAreaLight` + extra ambient 0.15 while on (App's base ambient 0.35 = lights-off level). Lights stay mounted, intensity 0 when off (no shader recompiles).
- `AchievementsModal.jsx` + `AchievementToast.jsx` + `LockedGateBanner.jsx` + `GateCodeModal.jsx` + `AchievementTracker.jsx` + `useDoorRattle.js` + `src/utils/sfx.js` — Bruno-style achievements: trophy button with a `{n}/10` badge in the Sidebar → panel; the exit doors stay latched (rattle + click + black bottom banner with VIEW TASKS / ENTER CODE) until 7 of 10 tasks or the code. Triggers: AchievementTracker (store changes) + SecretBookModal, PhysicsLetters, Almirah, PortfolioWindow, App buttons.
- `src/components/DialogueBox.jsx` — Top-right Leo / Mr. Koal banter box with typewriter text + permanent hover-hint line (intro banter waits for START).
- `src/components/BootOverlay.jsx` + `SceneReadyProbe.jsx` (`BootMark`) — Black boot sequence over the canvas: typing loader + progress bar until the scene is really ready (assets + both Rapier worlds + 5 frames), then a START screen (click / Enter); app shortcuts are blocked until STARTED. `#pre-boot` in `index.html` covers the page before JS loads.
- `src/components/Switchboard.jsx` — Modular North-West style faceplate with 3-pin sockets and 2 clickable `RockerSwitch` toggles (left: task light, right: fairy lights). Tilt logic: `rotation={[isOn ? 0.15 : -0.15, 0, 0]}`.
- `src/components/WindowPanel.jsx` — CAD-accurate left balcony door (`0.80m` frame, `0.72m x 2.45m` white door leaf, `0.66m` transom glass), `0.06m` gap, and right multi-pane window unit (`1.35m x 1.60m`, sill at `0.85m`).
- `src/components/Monitor.jsx` & `DesktopOS.jsx` — 3D monitor with embedded HTML desktop (`<Html transform occlude="blending">`, rendered at 2× for sharpness); only interactive once zoomed in.
- `src/components/PhysicsLetters.jsx` — Rapier physics letters "saltedrasgulla" (Yanone Kaffeesatz Bold, TTFLoader → TextGeometry) standing on the overhead cupboard top; hover wobbles, click knocks them off, **R** glides them back. Also exports `RoomColliders` (invisible floor/walls/ceiling/desk/cupboard). Both mounted inside `<Suspense><Physics>` in `App.jsx`.
- `src/components/SecretBookModal.jsx` — 2D overlay triggered by clicking the shelf book.
  - **PIN Screen:** Translucent dark glass keypad in Amatic SC (temporary), PIN `2026` (the year on the desk diary; the empty PIN box shows the hint "look closely at the desk", `pinHint` in `books.js`), physical keyboard input (digits, Backspace, Enter).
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
- Run `npm run build` (and `npx eslint <changed files>`) after logic changes and before publishing, to verify there are zero Vite or ESLint errors. Not for small visual or text changes, even across several files.
- Read Zustand with selectors (`useElectricalStore((s) => s.x)`) in 3D components — whole-store reads re-render the scene on every hover/dialogue change.
- Don't commit or push unless Vibhu asks; Vibhu picks the commit message, used exactly as given — **no `Co-Authored-By: Claude` or any other attribution line**.
- Keep `NOTES.md` up to date (element sections, rejected ideas, session log).