# Project Atelier — 3D Interactive Hostel Room Portfolio

## 1. Project Overview
- **Owner:** Vibhu Gupta
- **Concept:** A game-like, interactive 1:1 CAD digital twin of a hostel room built as a web portfolio.
- **Tech Stack:** Vite + React, Three.js, React Three Fiber (`@react-three/fiber`), `@react-three/drei`, Zustand (`useElectricalStore`), deployed on Vercel.
- **Scale:** `1 Three.js unit = 1 meter` (all AutoCAD millimeter measurements are converted to meters, e.g., `900mm = 0.90`).

---

## 2. Room Dimensions & Coordinate System (CRITICAL)
- **Origin `(0, 0, 0)`:** Positive-quadrant corner origin at floor level where the **Desk Wall** and **Window Wall** meet.
- **Ceiling Height (`Y`-axis):** `2.90m`
- **Window Wall (`X`-axis):** `2.67m` wide
- **Desk Wall (`Z`-axis):** `3.40m` long
- **Default Camera (`App.jsx`):** `position: [2.2, 1.15, 0.89]`, `fov: 45`, `OrbitControls target: [0, 0.95, 0.89]`.
- **Rule:** Never flip axes or shift the room back to a centered `(0,0,0)` floor origin—all furniture and wall meshes are calculated relative to this positive quadrant.

---

## 3. Directory & Asset Conventions
- `public/book/` — Contains `pic1.jpeg` through `pic9.jpeg` (note: `.jpeg`, not `.jpg`).
- `public/fonts/` — Custom fonts (e.g., `LittlePumpkin.ttf` / `.otf`).
- `public/models/` — Final web-ready `.glb` 3D assets.
- `public/` — Textures & static images (`poster.jpg`, `wallpaper.jpg`, `profile.png`, `music.jpg`, etc.).
- `src/store/useElectricalStore.js` — Global Zustand store for electrical states (`taskLightOn`, `ceilingFanOn`, toggles) and interactive modal states (`isBookOpen`, `openBook`, `closeBook`, etc.).

---

## 4. Existing Components & Current State
- `src/App.jsx` — Main `<Canvas>`, lighting, `<OrbitControls>`, `<Sidebar>`, and 2D modals (`InfoModal`, `SpotifyModal`, `SecretBookModal`).
- `src/components/Room.jsx` — Base room shell (floor, walls, lighting) composing `DeskWall` and `WindowPanel`.
- `src/components/DeskWall.jsx` — CAD-accurate desk (`0.90m` width, `0.60m` depth, `0.75m` height, `0.035m` `topThickness`), pinboard (`pinboardGrey`), overhead 2-partition hollow cupboard (`cupboardDepth: 0.30`, `cupboardH: 0.30`), under-cabinet task light, `<Switchboard />`, `<Monitor />`, and the clickable **Secret Dark-Blue Book** in the right cupboard partition.
- `src/components/Switchboard.jsx` — Modular North-West style faceplate with 3-pin sockets and 2 clickable `RockerSwitch` toggles (task light & ceiling fan). Tilt logic: `rotation={[isOn ? 0.15 : -0.15, 0, 0]}`.
- `src/components/WindowPanel.jsx` — CAD-accurate left balcony door (`0.80m` frame, `0.72m x 2.45m` white door leaf, `0.66m` transom glass), `0.06m` gap, and right multi-pane window unit (`1.35m x 1.60m`, sill at `0.85m`).
- `src/components/Monitor.jsx` & `DesktopOS.jsx` — Interactive 3D monitor with embedded HTML desktop interface.
- `src/components/SecretBookModal.jsx` — 2D overlay triggered by clicking the dark-blue book on the shelf.
  - **PIN Screen:** Translucent dark glass keypad, PIN `2008`.
  - **Unlocked State:** Realistic `1.45:1` open book spread with dark navy cover, cream pages, stacked paper edges, and Prev/Next navigation displaying `/book/pic1.jpeg`–`pic9.jpeg`.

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
   - Finish integrating the `LittlePumpkin` custom font into the PIN keypad UI.
   - Populate `InfoModal` copy, polish `SpotifyModal` / persistent music bar, and finalize for Vercel production deployment.

---

## 6. Coding Rules for AI Assistants
- Always inspect existing variable names in `DeskWall.jsx` (e.g., `topThickness`, `cupboardBottomY`, `cupboardPly`) before editing—do not invent duplicate dimension constants.
- Never include unused imports (ESLint flags `React is defined but never used`).
- Keep 2D overlays/modals outside `<Canvas>` in `App.jsx` and sync 3D click triggers via Zustand (`useElectricalStore`).
- Run `npm run build` after multi-file edits to verify there are zero Vite or ESLint errors.