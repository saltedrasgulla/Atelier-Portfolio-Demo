# Project Atelier — Working Notes

A running handover log so any Claude session (or any machine) can pick up exactly where the last one stopped.
`CLAUDE.md` holds the rules; this file holds **what exists, why, what was rejected, and what's next**.

**Keep it current:** after finishing a feature (or reverting one), update the relevant section below and add a line to the [Session log](#session-log).

---

## How Vibhu works (read this first)

- **Rough first pass, refine later.** Get each feature working quickly; Vibhu will polish everything repeatedly later. Don't over-polish unasked — suggest polish ideas instead.
- **Small, isolated, easy-to-revert steps.** Vibhu tests in the browser and reverts freely when something doesn't feel right ("undo these changes, hate them"). Never mix unrelated changes in one step.
- **Vibhu chooses the commit messages** (short, e.g. `esc key`, `dialogue box structure`) and asks for commits explicitly. Don't commit or push unasked.
- **Aesthetic:** warm, handmade, "lived-in room" (beige walls, wood, cream paper, navy book, hand-drawn fonts, keycap ESC). Avoid generic "slick web app" glassmorphism unless asked — Vibhu called the current dialogue box "so Claude coded".
- Run `npm run build` (and `npx eslint <changed files>`) after every change.

---

## 📌 Figure out next session (start here)

**First thing — fonts & music**
- [ ] **Music source.** Currently a hidden 1×1 YouTube player playing "Daydream" (`RoomBGM.jsx`). Problems: breaks YouTube's embed policy (visible ≥200×200, no audio-only), possible invisible ads, silent on iPhones/most mobile, blocked by ad blockers. Options: visible mini player (e.g. a music app window in DesktopOS), Spotify embed (30 s preview when logged out), back to the public-domain rain loop (`BackgroundMusic.jsx` + `rain-drizzle-loop.mp3` still in the repo), or a royalty-free track. Decide, then test on desktop + phone.
- [ ] **Music vs. the sidebar's Spotify-style player** (`SpotifyModal.jsx`): it expects `public/music/daydream.mp3`, `sunroof.mp3`, `teenagedream.mp3`, `nosleep.mp3` — **none are in the repo**, and it isn't coordinated with the room music (both could play at once). Decide what that player is for.
- [ ] **PIN keypad font.** Temporarily Amatic SC (`KEYPAD_FONT` in `SecretBookModal.jsx`, 34 px keys / 32 px display). Tried: Little Pumpkin (licence risk), Gaegu Bold. Pick the final one (free/OFL).
- [ ] **Font clean-up.** `index.html` still loads **JetBrains Mono**, which nothing uses since the dialogue card switched to Amatic SC + Nunito → remove it (or use it). Decide the site's font set overall (Amatic SC for titles/keys, Nunito for body?).

- **Content source = `about-me.md`** (repo root): Vibhu jots raw notes there under fixed headings. When he says **"sync about-me"**, read it, polish the wording (keep his voice), copy it into `src/data/portfolio.js`, mark synced items ✅ in `about-me.md`, and report what changed.
- [ ] **Fill in `src/data/portfolio.js`** — intro, About/Experience/Projects text, resume file (`public/resume.pdf` + `resumeUrl`), photos for the figures. *Done: role (Engineering Student), Contact intro, email (guptavibhu18336@gmail.com — also used by the contact form's mailto), LinkedIn, GitHub (github.com/saltedrasgulla), Instagram (instagram.com/saltedrasgulla).*

- [ ] **Dialogue box covers the portfolio window's title-bar buttons** (top-right) when zoomed into the monitor, in the window's default position. Options: auto-collapse the dialogue box during monitor focus, or open the window lower/left.
**Visual / feel**
- [ ] **Task-light highlight on the window glass seems gone** (Vibhu noticed). Suspect: the resolution cap / `AdaptiveDpr` in `App.jsx` — test by temporarily removing `dpr`, `performance`, `<AdaptiveDpr />`, `regress`.
- [ ] **Dialogue box → Mr. Koal's speech bubble** in the room (long-term look). Current achievement-card style is the interim.
- [ ] **Monitor zoom polish** — Vibhu said "we have to work on this" (feel, framing, speeds: `FOCUS_FILL`, `*_SPEED` in `CameraRig.jsx`).
- [x] **Windows show wall behind the glass** — done 2026-12-10: real openings + see-through glass + daylight.
- [ ] Optional: ease resolution back up after camera movement instead of snapping (Vibhu currently likes the snap).

**Features from the plan**
- [ ] Balcony door: PIN lock (planned), something outside the doorway (balcony floor/railing), move `doorOpen` to the store if needed.
- [ ] Book: Escape to close. *(←/→ page turns done 2026-12-23.)*
- [ ] Poster on the pinboard, InfoModal copy, live Patiala time + weather, tour mode.

**Housekeeping**
- [ ] `git push`, then pull on Vibhu's own machine (this session ran on a friend's Claude).
- [ ] Vite's default `text-align: center` in `src/index.css` is inherited everywhere — decide whether to remove it globally.
- [ ] `src/components/demo.jsx` — unknown purpose, unreferenced; keep or delete?
- [ ] Pre-existing lint warning in `SpotifyModal.jsx` (missing `playlist` dependency).
- [ ] Performance levers not applied yet (Vibhu kept the look): transmission glass, sidebar blur, 5 task-light spots — revisit if panning gets slow as the room grows.

---

## Elements (current state)

### Room shell — `src/components/Room.jsx`
Floor, Window Wall (Z = 0), Desk Wall (X = 0) (grid helper removed 2026-12-10 — the garden ground replaces it); composes `WindowPanel` + `DeskWall`. Positive-quadrant origin (see `CLAUDE.md`).
- The Desk Wall plane is drawn `WALL_GAP` (2 mm) behind x = 0, because the desk/ply/light-box/cupboard backs sit exactly at x = 0 and z-fought with it (stripy pattern seen from outside the room). Render-only offset; furniture coordinates are unchanged. The Window Wall shape and the floor are extended by the same `WALL_GAP` so the corner and floor edge still meet (otherwise a 2 mm slit shows).

### Desk / storage unit — `src/components/DeskWall.jsx`
CAD-accurate desk, backing ply, pinboard, task-light box (5 spot lights when `taskLightOn`), overhead 2-partition cupboard, `Switchboard`, `Monitor`, `ShelfBook`.
- Reads the store **with selectors** (`useElectricalStore((s) => s.x)`), not a whole-store destructure — otherwise every hover-hint change re-renders the whole desk + monitor.
- Passes a `rotation` prop to `<Monitor>`, but `Monitor` **ignores it** (only uses `position`). The real monitor angle is inside `Monitor.jsx`.

### ~~Sticky note on the pinboard~~ — **parked 2026-12-23, unmounted** (Vibhu: "don't like it abhi, might bring it back later"). `src/components/StickyNote.jsx` + `public/sticky-note-ink.png` kept in the repo. To bring it back, mount in DeskWall right after the Grey Pinboard mesh: `<StickyNote position={[-(deskDepth / 2 - backPlyT - 0.012) + 0.0008, deskHeight + switchBoxPanelH + pinboardH - 0.085, -(deskWidth / 2 - 0.01) + 0.11]} rotation={[0, Math.PI / 2, 0]} />`
Vibhu's real note **"STUDY WHEN YOU DON'T WANNA"**, top right of the grey pinboard (as seen from the room), ~10.5 × 10.8 cm (a bit bigger than the real ~8 cm note, Vibhu asked, so it reads from the default view), tilted ~3°.
- **Ink = his own handwriting** lifted from his photo: the note was straightened (perspective warp), the paper shading subtracted, only the writing column kept, saved as a transparent PNG. On the note it is drawn **black and bold** (`INK_COLOR`, strokes thickened by `INK_BOLD_PX` = 3 px on a 1024 px texture) and 1.1× larger (`INK_SCALE`), anchored where it sat on the paper. Pin is scaled to `PIN_SCALE` 0.6 (Vibhu asked for it smaller).
- Paper is painted on a canvas: muted yellow `#d3c95c` (less bright than the real lime), darker adhesive strip at the top, seeded grain, soft rim. Bottom edge lifts ~4.5 mm off the board (bent plane); faint contact shadow; white plastic pushpin (flange / neck / head) upper right like the real one.
- Mounted in DeskWall's desk-local group from the existing pinboard constants; own `<Suspense>` so the ink PNG never blanks the room. Not clickable (yet).

### Leather diary on the desk — `DeskDiary.jsx` + `DiaryModal.jsx` + `src/data/diaryPages.js`
Closed A5 distressed-leather hardcover (0.15 × 0.21 × 0.024 m) lying on the right half of the desk (desk-local `[0.09, deskHeight, -0.2]`, spine to the viewer's left, turned −18°). No pen / pen loop (Vibhu's spec).
- Built in its own flat frame (X spine → fore-edge, Z top → bottom): 2.5 mm boards, 3 mm overhang, half-annulus extruded spine, recessed cream page block with page-line edge textures, dark satin ribbon draping 2.5 cm out of the bottom with an angled tip.
- Procedural canvas leather (seeded → no `Math.random` in render): mottling, pebble grain (bump + roughness map), scuffs, darker worn edges, dashed stitched border and a blind-debossed nested-diamond monogram bottom-right of the front cover.
- Hover (room view only): lifts 6 mm + slight emissive warmth; hint `HOVER_HINTS.diary`. Click → `openDiary()`; in monitor focus the click bubbles so it exits focus instead.
- **DiaryModal**: leather cover `#4a301d` with stitched trim, blank cream `#f3e9d2` pages (vignette, SVG paper grain, spine fold shadow), page numbers in the bottom outer corners, same page-turn as the book modal; ← → keys turn pages, **Esc** / ✕ / backdrop close. The letters' R key pauses while it's open.
- **Adding iPad pages:** write on the template `public/diary/blank-page.png` (1414 × 2000, A5, same cream/vignette/grain as the modal page, rendered in headless Chrome), export the full page *or* ink-only transparent PNG, drop into `public/diary/`, set `handwritingImage: '/diary/page-N.png'` in `diaryPages.js`. Images are drawn **full-bleed** (`object-fit: cover`); the spine fold shadow is an overlay on top, so the image needn't include it. Page numbers draw on top too.
- Not a physics collider — letters knocked onto the desk pass through it.

### Fairy string lights — `src/components/FairyLights.jsx`
Warm mini-bulb string draped over the overhead cupboard front (from Vibhu's cozy-bookshelf reference). **Right switchboard rocker** toggles it (`isFairyLightsOn`, default ON).
- Mounted in DeskWall's desk-local group; gets the cupboard dims as props (`frontX`, `bottomY`, `height`, `halfWidth`, `ply`), no duplicated constants.
- Path: `CatmullRomCurve3` (centripetal) starting part-way down the left side → top front edge with a gentle dip per cubby → down the right side → bottom edge sagging just below the lip → slack tail round the left side panel toward the wall. Wire 8 mm in front of the wood, `TubeGeometry` r = 2 mm, `#141414`.
- 26 bulbs at even arc length: dark sockets + capsule bulbs as two `instancedMesh`es (seeded jitter, point out/down at varied angles). Halos = one additive `points` draw with a canvas radial-gradient texture; per-bulb breathing via vertex colours.
- 3 warm `pointLight`s (left cubby, right cubby, under the bottom edge), **always mounted** (toggling the light count recompiles shaders), intensity faded ~0.15 s. Physical units: 0.45–0.7 washed the cupboard out → `LIGHT_INTENSITY = [0.09, 0.09, 0.07]`.
- Lint: per-frame changes go through refs (`bulbsRef.material`, `haloRef`), never the memoised `data` (react-hooks/immutability).

### Shelf books (numbered) — `src/components/ShelfBook.jsx` + `src/data/books.js`
**Refer to them by number.** Three identical-style hardcovers side by side in the right cupboard partition, all defined in `src/data/books.js` (colours, spine title, PIN, photos, page count, `zOffset` along the shelf):
Order on the shelf, **left → right from the room: blue, orange, red** (Vibhu's pick). Middle slot is z = −0.32 (desk-local), books 0.038 apart.
- **Book 1**: blue `#4D5E8A` "CHILDHOOD" (PIN `2580`, 8 childhood photos), **left** (+Z).
- **Book 2**: orange `#D85B0A` "BYSHAS" (white spine title), blank (8 blank pages), no PIN, **middle**.
- **Book 3**: red `#A11A23` "ARTS" (white spine title), blank, no PIN, **right** (−Z).
- Gold foil spine rules removed from all three (Vibhu, 2026-12-02); cover frames and raised bands stay. Blank books have no hover hint and no Koal dialogue. Store: `openBook(id)` sets `openBookId`; `SecretBookModal` reads it, skips the keypad when `pin` is null, uses the book's `modalCover` gradient and `photos` (missing photo = blank page).

Book 1 detail:
Realistic upright hardcover titled **"CHILDHOOD"** (childhood photos), right cupboard partition, spine facing the room (+X).
- Footprint 0.16 × 0.20 × 0.036 m; local origin = base centre, placed at `cupboardBottomY + cupboardPly` (flush on the shelf).
- Front/back 3 mm boards, 3.5 mm overhang, **nearly flat spine** (shallow arc, `SPINE_BULGE = 0.0025`, Vibhu didn't want a round spine), square-backed page block with procedural paper-line `CanvasTexture`s, navy `#1e324d` woven bookcloth (procedural bump/roughness), gold foil frame/bands, hinge grooves.
- Spine title drawn on a canvas in **Amatic SC Bold**, loaded from the self-hosted `public/fonts/AmaticSC-Bold.ttf` via the `FontFace` API (Google-CSS loading caused an Arial fallback race). Size: `TITLE_EM`.
- Hover slides it 45 mm out (`HOVER_PULL`, was 15 mm — too subtle) (`useFrame` damping on an inner group so parent re-renders don't snap it). Props: `book` (entry from books.js), `onOpen`, `onHoverChange`.
- Textures/geometries/materials disposed on unmount.

### PIN screen + photo book — `src/components/SecretBookModal.jsx`
2D overlay (outside `<Canvas>`), opened via `openBook()`.
- **PIN: `2580`** (was 2008).
- Keypad digits + display **temporarily in Amatic SC** (34px keys / 32px display) until Vibhu picks a final font. Gaegu Bold was tried before that. *Little Pumpkin was rejected — FontSpace licence is likely personal-use only; the site is a public portfolio.*
- **Physical keyboard:** 0–9 (top row + numpad) type, Backspace deletes one digit, Enter submits (only while the PIN screen shows). On-screen ✕ clears all.
- **← / → keys turn pages** in every book once its pages show (same flip as Prev/Next, ignored mid-flip / at the ends; 2026-12-23).
- Unlocked: 1.45:1 open book, `/book/pic1.jpeg`–`pic8.jpeg` (8 childhood photos), **3D CSS page-flip** animation on Prev/Next (`FLIP_MS`), clicks ignored mid-flip.
- **Open book = the original look (restored 2026-12-02 from `eee74d1`):** cream gradient pages, white `#fdfaf3` 6px photo borders, "Page N" labels. Then tweaked: cover **darker navy** `#0f1a2c → #070d18` (was `#1b2b44 → #101b2d`) with **sharp corners** (radius 0, was 10px); Prev/Next **black Amatic SC 700, 24px** (was Georgia brown 14px). Vibhu disliked the restyle and asked to revert it.
- **Rejected restyle (in `94e873e`, reverted):** Vibhu's paper images (`public/book/paper/`, files still there, unused), pure-black cover, black polaroid frames with Amatic captions ("RUDOLF READY", "THANDI THANDI HAWA"), black Amatic Prev/Next, tan stacked edges. Before that: my procedural aged paper, a scanned old book page. Don't bring these back without asking.
- Still uses a whole-store destructure (`useElectricalStore()`) — fine for now.

### Switchboard — `src/components/Switchboard.jsx`
Faceplate, 2 sockets, 2 `RockerSwitch` toggles: left = task light (`taskLightOn`), right = **fairy lights** (`isFairyLightsOn`, replaced the unused `ceilingFanOn`). Tilt `isOn ? 0.15 : -0.15`.
- Faceplate group shows the SWITCHBOARD hover hint; toggling triggers the `switchboard` banter.
- Rocker `onPointerOver` intentionally does **not** stopPropagation (so the faceplate hint shows when landing directly on a rocker).

### Balcony door / window — `src/components/WindowPanel.jsx`
**Hinged balcony door (rough):** click the black **handle** to swing the door open/closed (88° into the room, hinge on the left edge, `useFrame` damping; constants `DOOR_*` at the top of the file). Opening plays the `balcony` banter; hovering the door shows the BALCONY DOOR hint.
- The leaf is now a 40 mm box (a flat plane would be invisible edge-on/from behind).
- The old solid grey frame plane was split into stiles + head + sill so the sky backdrop shows through the doorway when open.
- Handles on **both faces**; while open, clicking anywhere on the leaf also closes it.
- Doorway is a real 3D frame in world coords (`OPEN_*`, `FRAME_*` constants): 40 mm posts + head, 100 mm deep, front face 20 mm proud of the wall; thin sill; see-through transom above (frame bars + glass). The 35 mm leaf sits inside with a 3 mm gap all round, its face recessed 10 mm behind the frame face.
- **No coplanar faces** anywhere in the doorway — an earlier version had the reveal/sill faces in the same plane as the frame/door and z-fought ("shimmer" at top and bottom).
- Sky backdrop plane removed (2026-11-30) — Vibhu will add weather/outdoors a different way (details TBD). An open door now shows the scene background.
- The Window Wall in `Room.jsx` is a **solid 80 mm `ExtrudeGeometry`** (`WINDOW_WALL_T`, room face z = 0 → outer face z = −0.08), as thick as the balcony door frame is deep (`FRAME_BACK = −0.08` in `WindowPanel.jsx`), so the frame sits flush with the outside face (Vibhu's ask). The doorway notch (`DOORWAY`) is the frame's **outer** outline (opening ± 40 mm posts, top 1.85 + 40 mm head) so the frame fills the hole exactly with no coplanar overlap. The frame's 20 mm room-side lip still stands proud inside. Keep in sync with `OPEN_* / FRAME_*` in `WindowPanel.jsx`. **Window openings (2026-12-10):** the `DOORWAY` notch now runs up to **2.45** (transom included) and the wall has a real **hole for the window unit** (`WINDOW`: x 1.147 → 2.497, y 0.85 → 2.45). The window/transom are now frame `Bar`s (60 mm window frame, 40–70 mm transom bars, full 100 mm depth like the door frame) around **plain transparent glass** (`MeshStandardMaterial`, `#d6ecf7`, opacity 0.16, no depthWrite, double-sided) at z −0.03 — the garden + sky show through and you can see into the room from outside.
- **Daylight (`WindowDaylight` in WindowPanel.jsx):** a `rectAreaLight` the size of the window (1.35 × 1.6, `#e6f2ff`, intensity 2.2, turned π to face into the room; `RectAreaLightUniformsLib.init()` at module load) for the soft window glow, plus a **sun `spotLight`** sitting just outside the glass (`[1.91, 1.83, −0.2]` → floor `[1.65, 0, 1.5]`, angle 0.44, penumbra 0.7, intensity 8, `#fff0d4`) for a warm patch on the floor. Placed close to the glass so the cone only passes through the window (from further out it lit a halo on the outer wall). No shadows (renderer shadows are off).
- No PIN lock yet (original plan in `CLAUDE.md` §5 wants one); open state is local `useState` — move to the store if the PIN / tour mode needs it.

### ~~Ghost cat easter egg~~ — removed 2026-12-10
Vibhu dropped the idea; `GhostCat.jsx`, `ghostCatArt.js`, `GhostCatHud.jsx`, `CatContextMenu.jsx`, the store's `isCatPopped` / `startleCat` / `catMenu`, the monitor's right-click cat zone (`CAT_ZONE`) and the cat dialogue lines are all gone (recoverable from git: last present in `cd5838c`). The monitor wallpaper (a cat picture) and the sidebar's `cat.jpg` icon stay.

### Bed + almirah — `Bed.jsx`, `Almirah.jsx`, `furnitureConfig.js`, `woodTexture.js` (2026-12-10, rough first pass)
- From Vibhu's notebook sketches + room photos. Placement read off the photo taken from the desk chair: the bed runs along the **wall opposite the desk (x = 2.67)** starting near the window end (z 0.495 → 2.495, x 1.765 → 2.665), and the **almirah** stands in the corner with the Entrance Wall (z 2.495 → 3.395, x 2.065 → 2.665), its side touching the bed's foot. Everything 5 mm off the walls.
- **Almirah** (90 W × 60 D × 211 H): carcass of 18 mm boards (sides, top, deck on an 80 mm plinth, 18 mm wood back board, hanging rod at 1.70 — the cream back + top shelf were removed: Vibhu didn't like the plain "wall" look inside) + **two 20 mm doors** pivoting on their front-outer corners, click each to swing 88° out (more and the left door hits the bed). Doors carry the photo's irregular vertical grooves (fractions per door in `GROOVES`), round steel pulls with a half-moon lip 1 m below the top (sketch), key lock under the right pull. Hover hint `HOVER_HINTS.almirah`.
- **Bed**: plinth 6 cm high, 3 cm in from every side (sketch) → laminate box to 0.40 → RoundedBox mattress 13 cm, dark taupe (bedsheet in the photo).
- Laminate = procedural light-oak `CanvasTexture` (`makeWoodTexture`), with a slight self-glow (emissiveMap = map) because that wall faces away from the one directional light. Pull metal has no metalness (no env map → renders black).
- Walking: furniture footprints + 25 cm are no-walk zones in `RoomLookControls` (per-axis, so you slide along them); the **default camera stands over the bed's footprint** — allowed to walk out, not back in. Physics: bed + almirah boxes added to `RoomColliders`.
- Sketch said handle "1 m" from the top; the photo looks lower — went with the sketch. Not done yet: bedsheet pattern / blanket / pillow, interior partition, tube light above the bed (photo).

### Main switch plate + tube light — `MainSwitchBox.jsx`, `TubeLight.jsx` (2026-12-10, rough first pass)
- **Switch plate** (Vibhu's photos): Desk Wall, left of the desk towards the entrance door — centre (0, 1.25, 2.40), 250 × 100 × 10 mm (photo ratio 2.5:1; height read off the pinboard in the chair photo). Left → right: C25 DP MCB (dark-grey toggle, decorative), two rockers (reuses `RockerSwitch`, now exported from `Switchboard.jsx`; **left = main light**, right = not wired yet, local state), round fan-regulator knob (decorative — ceiling fan later). Hover hint `HOVER_HINTS.mainSwitch`.
- **Tube light**: 1 m LED batten on the wall opposite the desk above the bed, 45 cm below the ceiling (y 2.45), centred z 1.30 (photo: a bit towards the window). Aluminium channel + opal half-round diffuser (meshBasic white when on), additive-ish halo plane on the wall, `rectAreaLight` 1.0 × 0.08 intensity 18 tipped 20° down, + ambient 0.15. App ambient lowered 0.5 → 0.35, so "on" = the old look and "off" is dimmer (also dims the garden a touch — ambient is global).
- Lights are **never unmounted** — intensity 0 / `visible` false when off — adding/removing a light recompiles every material's shader (hitch).
- From the default desk view the off state is only a little darker (the desk is lit mostly by the directional "studio fill"); make off darker later if wanted.

### Ceiling — `Room.jsx`
Plain plane at y = 2.90 covering the room (x 0 → 2.67, z 0 → 3.40), same `wallColor`. **Faces down only** (FrontSide) so orbiting above the room still looks in. A ceiling fan could go on it later (its old switch now drives the fairy lights).

### Entrance wall + door ("EE 305") — `src/components/EntranceDoor.jsx` (wall + door), wired in `Room.jsx`
Built from Vibhu's photos + AutoCAD (2026-12-01):
- **Solid 200 mm wall** (boxes) opposite the Window Wall; room face at z = 3.40, corridor face at 3.60. Same `wallColor` as every other wall.
- Door exactly opposite the balcony door: opening x 0.137 → 0.857, leaf 720 × 1850 × **40 mm**, pressed-steel frame 40 mm (outer 0.097 → 0.897), frame top **1918 mm**. No transom.
- **Recess:** door + frame sit **60 mm back** from the room face. The wall on the handle side and above the door stands proud; the narrow strip between the door and the Desk Wall is recessed flush with the frame (photo 3). A small Desk-Wall return plane + floor patches close the recess/doorway.
- Corridor side: stepped green architrave — total visible border from the opening to the outer edge is **9 cm** (40 mm frame + 50 mm architrave, 25 mm step) — and the black **"EE 305"** plate (canvas texture, readable from outside — it's iconic, keep it).
- Room side: thin green frame, 3 hinges (Desk-Wall side), **"No Muggles"** sign (text = `SIGN_TEXT`, auto-shrinks to fit; briefly read "saltedrasgulla" — that word now lives on the cupboard as physics letters; canvas texture, Mountains of Christmas 700 ivory `#f4efe4` lettering (was cream-yellow, clashed with the olive door) on a dark walnut-wood board with grain + 2 knots, was royal blue, slight emissive because the wall is dim) hanging from a nail on two metal `Chain`s at ~1.5 m; replaced the white 3-hook strip. Grey door-closer box removed 2026-12-02. Lever handles both faces point toward the hinge side, **7-inch backplate**, key cylinder below.
- **Rounded (bevelled) edges** via drei `RoundedBox` on the architrave (4 mm), frame (6 mm) and leaf (6 mm) — Vibhu wanted a less rectangular, more "human" look. Wall blocks stay sharp.
- Click anywhere on the leaf → swings 88° into the room (`useFrame` damp, local `useState`); hover hint ENTRANCE DOOR "Click on it". Opening shows the scene background (no corridor yet).
- Built in local coords (wall room face z = 0, room +z) and mirrored onto z = 3.40 with `scale z = -1`.
- Hardware uses **low metalness** — there's no env map, so metalness 0.8 renders near-black.
- Colour: **`#aebc60`** (Vibhu's actual door colour) for leaf, frame and architrave.

### Monitor + in-world zoom — `Monitor.jsx`, `CameraRig.jsx`, `MonitorExitHud.jsx`, `monitorConfig.js`
Henry-Heffernan-style 3D zoom into the monitor (no 2D modal).
- **State machine** in the store: `cameraMode: 'ROOM' | 'MONITOR_FOCUS'`, `isTransitioningBack`, actions `focusMonitor`, `exitMonitor`, `finishCameraTransition`. (`MONITOR_HOVER` / `hoverMonitor` were removed with the hover lean.)
- `Monitor.jsx`: named anchor `MONITOR_SCREEN_ANCHOR` at the screen centre (faces local +Z); invisible hit-plane (`colorWrite={false}`) for hover hint / click-to-zoom / **right-click the wallpaper cat** (maps the hit point to desktop px → `CAT_ZONE` in `monitorConfig.js`) **only when not focused**; `<Html>` `pointerEvents` = `'none'` until focused (no clicking tiny icons from across the room). Monitor group stops click propagation so clicks on it never count as "outside".
- **Sharpness:** DesktopOS is laid out at 880×495 but rendered at 2× (`OS_RENDER_SCALE`) using CSS `zoom`, with `HTML_SCALE` halved so world size is unchanged. (CSS `zoom` needs Firefox ≥ 126.)
- `CameraRig.jsx`: reads the anchor's world pose each frame (handles the 120° monitor yaw). **No hover lean any more** — removed 2026-12-01 (Vibhu: it shook the whole frame, and it blocked right-clicking the cat from the room view). Clicking is the only thing that moves the camera. Focus = glide so the screen fills `FOCUS_FILL` (0.8) of the limiting viewport dimension; snapshot of the previous view is restored on exit (within 5 mm), then control returns to OrbitControls. All smoothing is frame-rate independent.
- **OrbitControls are disabled during focus AND the return glide** (`App.jsx` `controlsEnabled`). Reason: `minDistance={0.5}` is larger than the ~0.37 m focus distance, so enabling early makes the camera jump.
- **Exit:** Escape, clicking the background (`Canvas onPointerMissed`) or any non-monitor room mesh (`<group onClick={exitIfFocused}>` around `<Room/>` in `App.jsx`), or the **ESC keycap** button (`MonitorExitHud.jsx`, Amatic SC, keyboard-key styling — Vibhu loves it).
- Interactive meshes that stop propagation (switches, book) still act while focused and don't exit — known/accepted.

### Desktop OS — `src/components/DesktopOS.jsx`
Wallpaper (`public/desktop wallpaper.jpeg` — fantasy landscape, two figures + red moons, since 2026-12-23; was the cat `wallpaper.jpg`), **Something** (was Papers; store key still `papers`) / Photos icons, a simple window showing **"Coming soon"** in Amatic SC (title from `WINDOW_TITLES`), taskbar with a **live IST clock** (`IstClock`: device clock → `Asia/Kolkata` via `Intl.DateTimeFormat`, 24 h `HH:MM IST`, checked every second, re-renders only when the minute changes — correct for visitors in any timezone, no network call). Open window is shared via the store (`desktopActiveWindow`). Icon/window/taskbar clicks stop DOM propagation.

### Dialogue & status box — `src/components/DialogueBox.jsx` + `src/data/dialogues.js`
Starts **minimised** (`collapsed` initial `true`, 2026-12-02); the unread dot on the tab shows when there are lines to read.
Top-right, flush against the sidebar (`right: 72px`), above modals (`zIndex 1100`).
- **Top zone:** Leo (`#7c9cff`) / Mr. Koal (`#8fd694`, the koala plushie) banter with typewriter effect; click = finish line / next line; auto-advance 3.5 s; blinking ▾ when more lines are queued; previous line shown dimmed.
- **Bottom line:** hover hint `{ tag, text }` from `HOVER_HINTS`, default "Hover over objects in the room to inspect."
- Collapse tab slides the panel under the sidebar; pulsing dot if new banter arrives while collapsed.
- Store: `hoverHint`, `setHoverHint`, `clearHoverHint(hint)` (only clears if that hint is still showing — prevents stuck/wiped hints), `dialogueQueue`, `currentDialogueIndex`, `dialogueSeq`, `triggerDialogue(key)` (won't restart the same sequence mid-play), `nextDialogue()`.
- **All lines/hints/colours are in `src/data/dialogues.js`** — edit there. Sequences: `intro` (1.2 s after START on the boot screen), `book`, `switchboard`, `monitor`, `balcony`.
- **Look (current):** game "achievement card" style from a reference Vibhu liked — solid dark card (`rgba(30,26,34,.96)`, square corners, no blur), speaker name as a big Amatic SC title in the speaker colour (Mr. Koal lime `#cdea8a`, Leo `#7c9cff`), line text in Nunito, `✓ n/N` counter on the right (✓ lights up when the exchange is done), and a 3 px **progress line on the top edge anchored right that grows leftward** as the exchange plays (full when the last line finishes typing). One line shown at a time. Text is left-aligned.
- Previous look (dark glass + JetBrains Mono) was felt to be too generic/"Claude coded".

### DesktopOS Start menu + power cycle — `DesktopOS.jsx`, `os/StartMenu.jsx`, `os/PowerScreen.jsx`
- **Start** (taskbar) toggles a Win95-style Start menu: vertical **AtelierOS** banner (Amatic SC Bold, solid `#494dba`), shortcuts (My Portfolio / Something / Photos), etched separator, **Shut down…**. Closes on click elsewhere on the desktop, on Escape (Escape also exits monitor focus), or after choosing an item. Button shows a pressed state while open.
- **Shut down…** closes windows, plays the `shutdown` banter, then: teal "AtelierOS · Shutting down…" (1.6 s) → orange-on-black "It's now safe to turn off your computer." (2.6 s) → **dark screen** with a pulsing "⏻ click to power on" (the monitor looks off from the room too) → click → **boot** screen (AtelierOS logo, segmented progress bar, 2.4 s) → desktop. State machine `power` in `DesktopOS` (`NEXT_POWER` timings); overlays cover desktop + taskbar.
- Verified in a real-app headless-Chrome test (menu open/close, every phase, boot back to desktop).

### "My Portfolio" window — `os/RetroWindow.jsx`, `os/PortfolioWindow.jsx`, `data/portfolio.js`
Folder icon **My Portfolio** on the monitor desktop opens a Windows-95-style window containing a retro personal-site layout (inspired by the *layout* of henryheffernan.com — our own name/content/fonts, not his).
- **All content lives in `src/data/portfolio.js`**: name, role, window title, resume URL, email, socials, About intro/sections/figures, Experience entries, Projects categories (Software / Music / Art) + items, Contact intro. Placeholders are in `[brackets]`; empty URLs/emails show a "coming soon" note in the window's **status bar** (3 s) instead of breaking.
- **Contact page social squares** (top-right, bevelled `.pf-square`) show Vibhu's hand-drawn icons `public/github.jpg`, `linkedn.jpg` (sic), `instagram.jpg` via `icon` + `zoom` on each `socials` entry: the image is clipped to 22 px and scaled up to hide the padding around the drawing. Falls back to the `short` text if `icon` is missing.
- Pages: **Home** (big name + ABOUT/EXPERIENCE/PROJECTS/CONTACT) → inner pages with a left sidebar (○ marks the active page; PROJECTS expands to SOFTWARE/MUSIC/ART). Only the content column scrolls.
- **Sidebar nav matches the reference** (measured, as fractions of window width): letters ≈ 0.012 (`.pf-nav.pf-side` = 10.75 px; Home's centred links keep 12 px), row pitch ≈ 0.049 (15 px gaps ≈ 30 px rows), nav starts 34 px below the name block; sub-links 9.5 px.
- **Contact form spacing matches the reference** (measured as fractions of the input width): label→box ≈ 0.01, input height ≈ 0.041, box→next label ≈ 0.030, message box ≈ 0.20 (6 rows); Send button same height as inputs; note lines tight. Done with a `field()` wrapper + explicit line-heights (`index.css`'s inherited ~26 px line-height was the cause).
- **Contact form**: required name/email/message; with `email` set it opens the visitor's mail app (`mailto:`) prefilled; without it, shows a friendly "not connected yet" message. No backend.
- **Title bar matches the reference** (measured from a henryheffernan.com screenshot with a pixel script, scaled ×0.69 to our 620 px window): 12 px tall, 7.5 px bold Tahoma, near-flat indigo `#464ab8 → #4b50bc`, 11×9 buttons with 0.5 px bevels (= 1 px in the 2× raster), min + max touching, 1.5 px gap before close. Ratios verified within ~3 % of the reference. (Status bar not yet slimmed to match.)
- **RetroWindow** (reusable): drag by title bar (converts screen px → desktop layout px using the desktop's on-screen width, because the desktop is CSS-zoomed 2× inside a 3D transform), double-click title or □ to maximize/restore, _ minimizes to the **taskbar button** (click again to restore), × closes. Status bar at the bottom.
- Fonts (style helpers at the top of `PortfolioWindow.jsx`): **`display()` = Khand Regular, CAPITALS** for the Home name (70 px), the About title "Welcome" (48 px, `<PageTitle khand>`) and the sidebar name (32 px, **Khand Bold 700**); **`subheadBold()` = Amatic SC Bold** for the Home role line, About subheads (I'm …, About Me, My Hobbies), the resume-box title and the sidebar "Portfolio '26"; `heading()` = Amatic SC Bold and `subheading()` = Amatic SC Regular for the **other pages (Projects, Experience, Contact, categories) — not converted yet**. Heading→subhead gaps tightened to ~¼ of the heading's cap height (Home 11 px, About 9.5 px, sidebar 6 px; stacked name lines 4 px) using line-height < 1 (all-caps never uses descender space). IBM Plex Serif for body text and nav links.
- Shielded from Vite's starter CSS in `index.css` (`.pf-root` resets `text-align`/h1 letter-spacing; sidebar sets its own `font-size`/`line-height` — inherited defaults made nav rows ~40 px tall).
- Opening it plays the `portfolio` banter (Mr. Koal / Leo).
- **Scrolling** is driven by `os/useScrollAssist.js` because **native scrolling does not work inside the monitor's `<Html>`** (verified in real Chrome: the wheel event reaches the scroller un-cancelled, yet nothing scrolls; arrow keys go to the document). While zoomed in with the portfolio open: two-finger/wheel anywhere on screen scrolls the element under the cursor (e.g. the textarea) or the page; ↑/↓ (48 px), PageUp/PageDown, Home/End scroll the page; keys are ignored while typing. Touchpad deltas apply instantly, mouse-wheel notches ease. Finger-to-content ratio uses `rect.height / clientHeight`. Verified with a headless-Chrome DevTools-protocol test.
- `PortfolioWindow` accepts `initialPage` (default `'home'`) — handy for previews/screenshots.
- Layout was checked with headless-Chrome screenshots of every page; drag/minimize/maximize/taskbar/form were **not** click-tested yet.

### Physics letters — `src/components/PhysicsLetters.jsx`
Bruno-Simon-style "saltedrasgulla" on top of the overhead cupboard (top y = 1.85, x 0 → 0.30, z 1.16 → 2.06). 14 Yanone Kaffeesatz Bold letters (`/fonts/YanoneKaffeesatz-Bold.ttf`, static Bold instance from Google Fonts, OFL; was Amatic SC Bold via `TTFLoader` → `Font` → `TextGeometry`, depth 0.055 (side walls visible from the main camera), small bevel; font size = the old "~65 % of the cupboard" fit size x `SIZE_SCALE` 1.3 (capped to the cupboard length); letters within a word nearly touch (`GAP_EM` 0.012 ≈ 1.5 mm — colliders must not overlap; was 0.12 then 0.05) + a real word space `BREAK_EM` 0.4 between SALTED and RASGULLA (Vibhu's drawing); kerning table `KERN` (em) for pairs whose boxes leave a hole — `LT: -0.1` tucks the T's bar over the L's foot, and both letters' colliders are trimmed on the facing sides (`colliderOffset`) so they still don't overlap; both materials translucent (`OPACITY` 0.6 — you can faintly see each letter's back face through it); word is `WORD = 'SALTEDRASGULLA'`, all caps). Font size auto-fits so the word runs from z ≈ 2.04 (left as seen from the room) to ~60 % across; row at `LETTER_X = 0.24` (front half — at 0.19 a tipped letter landed exactly on the edge and stayed). Faces black `#111111`, extruded sides + bevel ivory `#f4efe4` (two materials via TextGeometry groups 0/1), roughness 0.7. Tried: all black (hid the 3D shading), black faces + white sides, terracotta `#c86d51`/`#a35540`, book navy `#1e324d`/`#0e1828`. Cat lines removed from the How to Explore list (cat stays a secret). Renderer shadows are off project-wide, so no cast shadows on the shelf.
- Hover = `NUDGE` 0.035 N·s high on the letter (wobble); click = `PUSH` 0.24 + `LIFT` 0.04, partly toward the next letter (dominoes). Off while zoomed into the monitor.
- **R** = glide back (bodies go kinematic for 0.8 s, then snap exactly home and go dynamic again).
- `RoomColliders`: invisible fixed cuboids — floor, 4 walls, ceiling, desk top, cupboard block, light box. No monitor/door colliders yet.
- Gotchas (cost real debugging): **`mass` on `<RigidBody>` is silently ignored** by @react-three/rapier 2.x and auto colliders use density 1 → letters weighed ~0.1 g and exploded on any impulse; use an explicit `<CuboidCollider mass={…}>`. **Don't call `rb.sleep()`** after teleporting a body: sleeping bodies don't sync their mesh, so it renders frozen at the old pose.
- Cost: Rapier's WASM is inlined → main JS bundle ~1.2 MB → ~3.5 MB. Could lazy-load the physics block later if load time matters.

### Room music — `RoomBGM.jsx`, `MusicToggle.jsx`, `keycapStyles.js`
- Plays **"Daydream" by Johnny Orlando** (YouTube `w-UEn6P0B5Y`, official lyric video) through a **hidden 1×1 YouTube IFrame player** off-screen; loops via `loop: 1` + `playlist`. Volume 38/100. API script loaded once (module-level promise, StrictMode-safe).
- **Known trade-offs — Vibhu chose this knowingly after being told:** YouTube API policy requires a visible player (≥200×200) and disallows audio-only playback, so the embed may get blocked / stop working; ads can play as invisible audio; iPhones and many mobile browsers won't play a hidden iframe; ad blockers often block YouTube. All failures are console warnings only (`onError`, script `onerror`). Compliant alternative if needed: a visible mini player (e.g. a music window in DesktopOS).
- Store: `musicMuted` (**`false` on load since 2026-12-02** — music defaults ON; was `true`) + `toggleMusicMuted`. Browsers block sound before a user gesture, so `RoomBGM` arms capture-phase `pointerdown`/`keydown` listeners that call `playVideo()` on the visitor's first interaction (if not muted), removed once the player reports PLAYING. Until that first click/key the speaker shows ON but it's silent. `RoomBGM` applies changes through a **synchronous Zustand `subscribe`**, so `playVideo()` runs inside the click/keydown gesture; `onReady` applies the latest desired state (clicks before ready are effectively queued). Unmute → `unMute()` + `playVideo()`; mute → `pauseVideo()`.
- Top-left **speaker keycap** (same keycap look as ESC) toggles it; **M** key too. Pressing **M** / **Escape** plays the same press-down animation as clicking (`.keycap.is-pressed`), held while the key is held. Shared keycap CSS lives in `keycapStyles.js`.
- **Unused fallback:** `BackgroundMusic.jsx` + `public/music/rain-drizzle-loop.mp3` (NASA "Listening to Raindrops", public domain, no attribution) still exist but aren't mounted — re-add `<BackgroundMusic />` in `App.jsx` to go back to the rain loop. If re-used: its unlock listeners must stay in the capture phase, and audio should be MP3 (an OGG with a Theora stream was refused by Chrome). It still reads the old localStorage-less `musicMuted`, which now defaults to muted.
- Not coordinated with `SpotifyModal`'s player (expects `public/music/*.mp3` files that aren't in the repo) — both could play at once.

### Sidebar / other modals — `Sidebar.jsx`, `InfoModal.jsx`, `SpotifyModal.jsx`
Right-edge 72 px glass sidebar (`zIndex 100`), icon-only buttons top → bottom: cat.jpg → **Room Twin** box; wheel.jpg → **How to Explore** controls box (`ControlsList.jsx`, list lives in `CONTROLS` in `src/data/infoBoxes.js` — update it when a new interaction lands); headphones.jpg → Spotify; profile.png → **Developer's Desk** box; mail.jpg → **Contact** box (`ContactLinks.jsx`); heart.jpg → **Show Love** box (`SHOW_LOVE`, asks visitors to share the room). All box text lives in `src/data/infoBoxes.js`; `InfoModal` takes `title` / `paragraphs` / `children`. Explore/Tour toggle was removed (2026-12-02). Sidebar shows the NAVIGATION hover hint. Spotify polish still TODO. `src/components/demo.jsx` exists — purpose unknown, not referenced by us.

### Store — `src/store/useElectricalStore.jsx` (note: `.jsx`, not `.js`)
Electrical (`taskLightOn`, `isFairyLightsOn`), book (`isBookOpen`), camera state machine, dialogue/hover state, `desktopActiveWindow`.

### Fonts
- Google Fonts in `index.html`: Amatic SC 400/700, Khand 400/700 (portfolio names/titles; 700 = sidebar name), IBM Plex Serif 400/600/700 (portfolio window body), JetBrains Mono 400/600 (unused), Nunito 600/700 (dialogue card), Mansalva 400 (START-screen title).
- Self-hosted: `public/fonts/AmaticSC-Bold.ttf` / `-Regular.ttf` (used by the shelf-book spine). **Don't overwrite these** (one session accidentally did and restored from git).

### Boot sequence — `BootOverlay.jsx` + `SceneReadyProbe.jsx` + `#pre-boot` in `index.html` (2026-12-23)
Two black full-screen stages over the canvas (Vibhu asked for it explicitly this time — the earlier intro attempts are in Tried & rejected).
- **`#pre-boot`** (inline style in `index.html`, html/body/#root `#060608`): black screen + blinking cursor before JS loads; BootOverlay removes it on mount, same spot so there is no jump.
- **Screen 1 — typing loader:** JetBrains Mono lines typed one after another (`LINES` at the top of `BootOverlay.jsx`), then **ALL SYSTEMS READY.** only once the scene is ready *and* at least 2.2 s have passed; 450 ms hold, 350 ms fade. Progress bar + % written straight to the DOM from rAF (no re-renders): eases toward 92 % on its own, follows `useProgress` but holds at ≤ 97 % until ready, then 100 %.
- **Readiness** (`useWorldStore`: `isSceneReady`, `bootParts`, `markBootPart`, `setSceneReady`): `<BootMark id="roomPhysics"/>` and `id="exteriorPhysics"` inside each `<Physics>` mark Rapier as mounted; `<SceneReadyProbe/>` (in the Canvas) waits for `useProgress` idle + all `BOOT_PARTS` + 5 rendered frames. 15 s safety net forces ready. Exterior shaders still compile on first exit (that world is hidden while IN_ROOM).
- **Screen 2 — START:** eyebrow "EE 305 · SALTED RASGULLA", big **"saltedrasgulla" title in Mansalva** (Google Fonts, `clamp(30px, 7.2vw, 80px)`, warm off-white `#f4f1ea`, preloaded with `document.fonts.load` while the loader runs), Amatic SC START button (1 px rgba(255,255,255,.28) border, hover inverts), "PRESS ENTER". Click / Enter → `bootStage` `LOADING → READY → STARTED`, 800 ms fade (pointer-events off at once), then unmount. The same gesture unlocks RoomBGM (YouTube) — there is no Web Audio context.
- **Shortcuts blocked until STARTED:** a `document` capture-phase keydown/keyup listener stops propagation (all app shortcuts listen on `window`); RoomBGM’s window-capture unlock still sees the key. The intro banter in `DialogueBox` waits for `bootStage === "STARTED"`.
- **S = skip (dev only for now):** pressing **S** at any boot stage jumps straight into the room (no fade, no waiting for readiness), with a faint "S · SKIP" hint bottom-right. Gated by `SKIP_ENABLED = import.meta.env.DEV` in `BootOverlay.jsx`, so it works in `npm run dev` but not on the live site; set it to `true` to give it to everyone. Typing runs at `TYPE_SPEED = 1.75`× the original pace.
- Headless (swiftshader) took ~14 s to reach START because the slow software renderer starves the typing timers; a real GPU should be ~3 s.

---

## Performance rules (the room is ~10% built — keep it light)

Applied after Vibhu noticed sluggish panning:
- **Pixel ratio capped** at `dpr={[1, 1.5]}`; `<AdaptiveDpr />` + `OrbitControls regress` drop it to 60% while the camera moves and restore it when still (`performance={{ min: 0.6 }}` on `<Canvas>`). `powerPreference: 'high-performance'` requests the dGPU.
- Resolution snaps back to sharp instantly when the camera stops. Vibhu found it kind of cool — leave it, but an optional polish is easing the DPR back up instead of snapping.
- **Not applied (Vibhu chose to keep the look for now), but next levers if it's still slow:** ~~the 4 window/transom panes use `meshPhysicalMaterial` with `transmission`~~ — now plain transparent glass (2026-12-10, needed for the see-through windows; the extra transmission pass is gone); the sidebar's `backdrop-filter: blur(20px)` over the live canvas (re-blurred every frame while panning) and the DesktopOS taskbar/window blurs; and the task light's 5 spot lights (could be 3 with higher intensity — each light costs per lit pixel).
- **Long-term plan as the room grows:** model in Blender and **bake lighting into textures** (the standard approach for room portfolios), merge static meshes, share materials, consider `frameloop="demand"`. Measure with Chrome DevTools → Performance (or add `r3f-perf`) before/after big additions.

---

## World modes — step outside the room (MULTIVERSE_PLAN.md, Phase 1)
**Phase 2 (2026-12-10) — Thapar campus golf cart.** Theme is now the Thapar University (TIET) campus multiverse (Red Road, campus golf cart, landmarks starting with the Skywalk) — see MULTIVERSE_PLAN.md for the layout table.
- **Two Rapier worlds:** the cupboard letters keep theirs (must run inside); the exterior one (`gravity -18`, `paused={worldMode === 'IN_ROOM'}`) wraps `GardenWorld` + `GolfCart` in App, own `<Suspense>`. Colliders: ground slab (top -0.02), pod box (x -0.075 → 2.825, z -0.1 → 3.63, 3.3 m), perimeter walls 1 m inside the ground edge, Skywalk deck + ramp/rail convex hulls.
- **GolfCart.jsx:** one dynamic body, colliders = **ball r 0.45 under the middle** (bottom = body origin) + **raised box** half [0.66, 0.2, 1.28] at y 0.65 (clears a 17° slope), both **friction 0 + Min combine rule (1)** so the arcade model owns all grip. **The driving model runs in `useBeforePhysicsStep`** (fixed 60 Hz — in useFrame with a capped dt it lost to gravity at low fps and couldn't climb) and, when the ground probe (raycast from 0.6 m up, excluding the cart) finds the surface within 0.15 m, keeps the velocity **in the surface plane** + 0.5 m/s into it (no gravity drag on ramps); airborne = horizontal control + gravity. Visual `tilt` group follows the probe normal (pitch/roll, damped); `enabledRotations [false, true, false]`. Each frame: forward speed (accel 6.5, boost 10 → 14 max, max 9, brake 15, reverse 4.5 → -4, coast 2.2, handbrake 7), lateral velocity × e^(-14 dt) (2.2 drifting), yaw = steer × 2.0 × authority(speed) × sign(speed) (×1.45 drifting), set via `setLinvel` / `setAngvel`. Keys only OUTSIDE_ROOM and not with modal/book/diary/typing; arrows/space `preventDefault`. Visual: chassis roll/pitch damped, front pivots steer 0.45 rad, wheels spin fs/r, taillight emissive 0.5 → 2.6 braking/reversing, 36-instance dust pool (frustumCulled off). Lint: per-frame state lives in refs (useMemo values can't be mutated in useFrame).
- **cartTelemetry** (plain object in useWorldStore.js) carries position/velocity/speed to CameraRig — no setState per frame.
- **Camera:** OrbitControls are now `enabled={false}` always (just the target holder). CameraRig OUTSIDE = follow cam (see CLAUDE.md numbers); going out glides to the parked-cart follow pose; going in lerps from wherever you are. Wheel listener on the canvas wrapper only acts outside.
- **Pad:** sensor 1.1 × 1.2 × 1.1 in the pad's centre → `setParkedOnPad`; the border emissive 0.7 while parked. `WorldControls`: Enter only enters when parked; big ENTER ROOM fades with `isParkedOnPad`; small RETURN TO ROOM bottom-right (right 96 px, clear of the sidebar) otherwise; both blur after click (Space = handbrake mustn't re-press them). `finishWorldTransition` into the room bumps `cartResetSeq` → the cart is re-parked for the next outing (also R).
- **R key:** outside resets the cart; the letters' R reset now only works IN_ROOM.
- **Skywalk** (`landmarks/Skywalk.jsx`, 2026-12-11): Vibhu redrew the three grey blocks as a skywalk you drive over — ramp up (z 14.35 → 4.35), flat deck 3 m high (z 4.35 → -3.3, the middle block), ramp down (→ z -13.3), all x -26.7 → -17.1, light grey, 0.9 m rails on both edges (convex-hull colliders; ramps are `ConvexGeometry` wedges). Ramps run 10 m past the old block footprint (in the block length they'd have been ~42°). The first Skywalk — a glazed footbridge on piers across the Red Road at z 21.5 — was deleted ("what the hell is it"). Verified headless: W from the foot climbs to y 3.0 at ~9 m/s, crosses the deck, rolls down the far ramp, stops at the perimeter wall.
- **Build:** vendor chunks split in `vite.config.js` (rapier 2.2 MB = inlined WASM, three ~1 MB, r3f); `chunkSizeWarningLimit 2300`. SpotifyModal's playlist moved to module scope (fixed the old exhaustive-deps warning). `npm run lint` + build are fully clean.
- Verified headless: cart parked on the pad facing the road with ENTER ROOM + glowing border; W drives off (parked → false, RETURN TO ROOM shows, hint dims), D turns right, Space+A drifts with dust, cart stops at the campus blocks, R re-parks it (parked → true); Skywalk renders over the road; room interior unchanged. (Swiftshader runs at a few fps, so glides/driving looked slow-motion there — real GPUs are fine.)

**Read `MULTIVERSE_PLAN.md`** for the 4-phase roadmap (Bruno Simon–style garden + drivable car; adapt his math/feel only, never copy his code).
- `src/store/useWorldStore.js`: `worldMode` `IN_ROOM | TRANSITIONING | OUTSIDE_ROOM` (+ `transitionTo`), `openDoors { entrance, balcony }` (**both doors now read/write here** instead of local state), `activeExitDoor`, `outsideCameraTarget` (default `[1.5, 0.8, 1.5]`; Phase 2's car writes it).
- **2026-12-23 — reversed:** the room is back in the **black void with the orbit camera** while `IN_ROOM` (Vibhu: the first-person camera felt weird, shimmered while moving; "the camera movement and control was way better earlier"). The world is hidden, not unmounted, inside and appears as soon as LEAVE ROOM starts the glide. The paragraphs below describe the 2026-12-10 → 12-23 always-on setup.
- **The outside world is ALWAYS on** (Vibhu, 2026-12-10, after the first version hid it while inside → orbiting out of the room showed black void + mirrored portal text). Room and garden are one continuous place; `worldMode` only changes the camera style (room orbit vs 32° diorama) and the dollhouse cutaway.
- `DoorPortal.jsx`: **see-through** doorway (option (a) — the real garden/sky shows): an invisible one-sided hit plane fills the opening (balcony z −0.06; entrance world z 3.55, outside the mirrored door group, turned π), only `LEAVE
ROOM` floating in front (Vibhu dropped the `CLICK OR PRESS ENTER` subhead) in drei `<Text>` — **Amatic SC Bold** (self-hosted `public/fonts/AmaticSC-Bold.ttf`), white with a thin black outline for contrast, own `<Suspense>`, **FrontSide base material** so it's never seen mirrored from outside. Fades in when the door is open and IN_ROOM, hover scales 1.06. Click → `leaveRoom(door)`. (First version was a black void — replaced.)
- `WorldControls.jsx` (DOM): Enter = leave (a door open) / enter (outside, only while the cart is parked — Phase 2); Esc = close doors. Ignored in monitor focus, with any modal/book/diary open, or while typing. Black **ENTER ROOM** button bottom-centre while parked, small RETURN TO ROOM otherwise.
- `GardenWorld.jsx` (always on): since 2026-12-14 the whole campus is laid out from Vibhu's top-down map — 120 × 120 m ground, deep-green lawns, asphalt road grid (`CampusRoad.jsx`), knockable bollards, COS Market + Skywalk; every coordinate lives in `src/data/campusLayout.js` (table in MULTIVERSE_PLAN.md). Parking pad at (4.6, 6.2) beside the main N–S road, path from the EE 305 door; click the pad while outside → back in. Scene background is always sky `#c9e1e8`.
- History: the first cycle track (2026-12-10) ran along +Z on the Desk-Wall side (x -4.0 → -1.8, `#d0706a`; `#b8615d` read maroon) with 3 grey placeholder blocks that became the first drivable Skywalk (2026-12-11); both replaced by the map layout.
- `RoomExteriorShell.jsx` (always on, **always closed** since 2026-12-10): skin + plinth behind the thin Desk Wall, the 4th side's outer skin (x 2.672 → 2.79, 2 mm off the new interior 4th wall plane) + plinth, roof (lifted 1 cm off the ceiling) + parapet. (The dollhouse cutaway is gone — the camera can't leave the room any more.) Clicking the building while outside → back in.
- **In-room camera (`RoomLookControls.jsx`, Vibhu 2026-12-10: "like a person standing inside the room — 4 walls + roof, never the outside"; chose look + walk):** drag (on the canvas *wrapper* — the monitor's `<Html occlude="blending">` turns pointer events off on the `<canvas>`) turns yaw/pitch ("grab the world"; pitch locked to ±6° around the starting tilt and eye height pinned to the starting 1.62 since 2026-12-10 — "never the roof or just the floor"; was ±75°), wheel zooms FOV 30–60, WASD / arrows walk at the current eye height (1.3 m/s), position clamped to x 0.75 → 2.47, z 0.35 → 3.12 (walls + desk). A drag > 6 px swallows the following DOM `click` (capture on window) so dragging across a door / the monitor doesn't toggle / zoom it. Walking is off with modals / book / diary open, or while typing. On (re)activation it faces `controls.target` (initial look-at / wherever a glide left it) and waits until OrbitControls is registered. Keeps `controls.target` 1 m ahead of the eyes, so CameraRig's monitor-focus snapshot and LEAVE ROOM glide work unchanged. OrbitControls are **enabled only outside** (`controlsEnabled = … && outside`) and always carry the outside limits — so CameraRig's monitor-return no longer calls `controls.update()` (it flung the camera 8 m out).
- Room now has a real **4th wall** (interior plane at x = 2.67, facing −X). Default camera `[2.45, 1.62, 1.86]` fov **50** (was `[2.75, 1.68, 1.86]` fov 45, which sat inside where that wall now is); interior FOV in CameraRig = 50. (A room-centre spot `[1.335, 1.62, 1.7]` was tried the same day — too close, reverted; a wider FOV 70 there looked weird too.)
- `CameraRig.jsx` now also owns world moves: leaving saves the interior pose, glides (damp rate 5 ≈ 1.1–1.3 s, per-frame step capped at 1/30 s so a shader-compile hitch can't skip it) position + target + **FOV 45 → 32** to `outsideCameraTarget + (12.5, 13.2, 12.5)` (= [14, 14, 14] by default); arrival closes both doors and switches mode. ENTER ROOM glides back to the exact saved pose at 45°. Outside: OrbitControls enabled with `minDistance 8`, `maxDistance 32`, `maxPolarAngle π/2.35`, damping on; if `outsideCameraTarget` moves, the camera is carried along (damped). OrbitControls are disabled while TRANSITIONING (drei only calls `update()` when enabled, so the rig moves the camera freely).
- Verified headless: default view unchanged; open doorways show the garden + LEAVE ROOM; orbiting out while IN_ROOM shows the cut-away room on the grass (no void); text unmirrored from outside; Enter → outside at fov 32 @ [14,14,14] with doors shut, ENTER ROOM → back at the saved pose, fov 45.

## Tried & rejected (don't redo without asking)

| What | Outcome |
|---|---|
| Ghost cat easter egg (pop the wallpaper cat out, fly it round the room) | Built + shipped, then removed 2026-12-10 at Vibhu's request (last in `cd5838c`) |
| Opening intro (2026-12-07/10): chair-swivel video (`public/intro.mov`) → match-cut into a 3D placeholder bust → START, then a stripped version (black screen + bust + START) with a font/image/3D preloader | Vibhu disliked both — all of it reverted to `52c7c52`. `intro.mov` left in `public/` (untracked) |
| `DeskPanGlobe` — mini-globe HUD to pan the camera along the Desk Wall | Built, Vibhu hated it, fully reverted. Later prompts may still mention it — it does not exist. |
| `DesktopModal` — 2D overlay version of the OS | Replaced by the in-world 3D monitor zoom. Deleted. |
| Round half-cylinder book spine | Too curved → now a shallow arc. |
| Paper-note / torn-notebook style dialogue box | Built and reverted — Vibhu preferred the dark box. |
| Little Pumpkin font | Licence concern → Gaegu Bold, then temporarily Amatic SC. |
| Golf cart rebuilt as the 6-seater EVYO shuttle (2026-12-23): procedural model from Vibhu’s photos + Rapier `DynamicRayCastVehicleController` (suspension, free rotation, stabiliser, flip recovery), H horn, swinging grab handles, contact shadow, skid marks, boost zoom | Vibhu disliked it — fully reverted to `601cb13` (the old cart). Don’t redo without asking |

---

## Roadmap / ideas

**Dialogue box (next):** improve the dark box first, then turn it into **Mr. Koal's speech bubble** in the room (a koala plushie on the desk/shelf speaking via a 3D-anchored bubble) — this is the long-term goal.
Short-term ideas offered: left-align the text (Vite's default `text-align: center` in `src/index.css` centres it — known bug), speech-bubble tail, speaker avatars (real plushie photo / profile pic), solid instead of glassy, keycap-style corners, Amatic SC speaker names, keycap-style `[TAG]` on the hint line.

**From the original plan (`CLAUDE.md` §5):** PIN-locked hinged balcony door; live Patiala time + weather outside the window; tour mode camera waypoints; poster on the pinboard; InfoModal copy; Spotify bar; Vercel deploy.

**Small optional:** Escape to close the book (←/→ page turns done).

---

## Gotchas learned

- **drei `<Html occlude="blending">`** sets the WebGL canvas to `pointer-events: none` and renders the HTML *behind* it. DOM events from the HTML bubble up to the canvas wrapper where **R3F raycasting and OrbitControls also listen** — so a click on the screen also raycasts the 3D scene.
- **drei `OrbitControls`** only calls `controls.update()` while `enabled`. Keep the `target` prop a stable constant (`ORBIT_TARGET`) so re-renders never re-apply it.
- **ESLint `react-hooks/immutability`:** don't mutate `camera`/`controls` from `useThree()` — use the `state` argument of `useFrame(({ camera, controls }) => …)`.
- **Windows / PowerShell 5.1:** `git commit -m "…"` breaks on embedded double quotes → write the message to a file and use `git commit -F <file>`. Source files have CRLF line endings, so string replaces that assume `\n` can silently miss — prefer the editor's Edit tool.
- **Native scrolling doesn't work inside `<Html transform occlude="blending">`** (monitor OS). Use `useScrollAssist` for any scrollable OS window.
- **Real-app browser tests:** headless Chrome + DevTools protocol from a Node 24 script (global `WebSocket`) works, incl. WebGL via `--use-angle=swiftshader --enable-unsafe-swiftshader`. Drive app state with `Runtime.evaluate` + `import('/src/store/useElectricalStore.jsx')` (same module instance as the app in Vite dev). Software-rendered 3D is slow — allow ~2–3 s for animations; screenshots can take several seconds (use a long timeout). **Click elements inside the 3D monitor via DOM (.click(), dispatched `PointerEvent`s) rather than screen coordinates** — rects measured mid-glide don't match the settled camera framing. Put a timeout on every protocol call, and kill leftover Chrome/`node` by port afterwards.
- **Stopping a background `npx vite`** with the task-stop tool can leave the child `node` process running (port stays busy). Free it by port: `Get-NetTCPConnection -LocalPort <port> -State Listen` → `Stop-Process` on that PID.
- Pre-existing lint warning in `SpotifyModal.jsx` (missing `playlist` dependency) — not ours, left alone.

---

## Session log

| Date | Commit | What |
|---|---|---|
| 2026-11-28 | `5ec23ba` | "before claude code" — snapshot of Vibhu's work before this session |
| 2026-11-28 | `f13e0d4` | 3D page-flip animation in the secret book |
| 2026-11-28 | `1d9dd85` | Realistic "Semester 1" shelf book (`ShelfBook.jsx`) |
| 2026-11-28 | `c786113` | Monitor screen zoom (camera state machine, CameraRig, hit-plane, ESC HUD) |
| 2026-11-28 | `9c35b5e` | Dialogue box structure (Leo / Mr. Koal banter + hover hints) |
| 2026-11-28 | `e3d686b` | ESC keycap button |
| 2026-11-28 | `d3b13e7` | "kuch toh chal raha hai" — PIN → 2580 + Gaegu keypad font + physical keyboard input; hinged balcony door (fitted frame, doorway cut in the wall, sky moved back); achievement-card dialogue box; NOTES.md + CLAUDE.md refresh |
| 2026-11-28 | `25afc76` | "signing off Nov28,2026" — Desk Wall z-fight fix (`WALL_GAP`) + corner/floor seam fix; perf: `dpr` cap 1.5 + `AdaptiveDpr`/`regress` + `powerPreference`; keypad font temporarily Amatic SC. Glass/blur/light perf changes tried and reverted (kept the look). Open question: Vibhu noticed the task-light highlight on the window glass seemed gone — suspected cause is the new resolution cap/AdaptiveDpr; test by removing them. |
| 2026-11-28 | `465881c` | "room music, M/ESC key presses, todo list" — hidden YouTube "Daydream" room music (policy trade-offs noted above), speaker keycap + M key, press-down animation on M / Escape, "Figure out next session" checklist |
| 2026-11-29 | `43246cd` | "build a hell lot on the monitor" — Live IST taskbar clock; **My Portfolio** window (Win95 `RetroWindow` with a title bar measured from the reference; retro site from `portfolio.js`: Home / About / Experience / Projects / Contact, working links + mailto form); touchpad/wheel + arrow-key scrolling inside the 3D monitor (`useScrollAssist`); Start menu + shut down / power-on cycle; one-line desktop icon labels; Khand (sidebar name Bold) + Amatic SC type system; contact info (email, LinkedIn, GitHub; Instagram added after); contact-form and sidebar-nav spacing matched to the reference |
| 2026-11-29 | *"about me synced, photo, title"* | Site published at **saltedrasgulla.com** (Vercel, deploys from GitHub). `about-me.md` content file + sync workflow; About intro/now (Thapar, B.E. ECE, Noida, 2030); full-width About Me photo (`public/portfolio/about.png`); tighter resume box; Instagram link; grey/smaller "safe to turn off" text; page title "Vibhu Gupta" |
| 2026-11-29 | `71e005f` | "icon removed" — blank (transparent) favicon, `public/favicon.svg` deleted |
| 2026-11-29 | `27e97a2` | "worked on book pics" — Shelf book renamed **CHILDHOOD** (spine, hover tag, Koal line); book now 8 childhood photos (pic2 AC, pic3 teddy, pic4 bear, pic5 bro, pic6 all three, old pic6 → pic7, pic9 removed) |
| 2026-11-30 | *"no comment"* | Removed the white sky backdrop plane behind the Window Wall (weather to be done differently, TBD); shorter hover hints: MONITOR "Click on it", SWITCHBOARD "Click the left switch", CHILDHOOD "…Click to enter" |
| 2026-12-02 | `94e873e` "heck lot of more work done" | Book: paper5 pages (paper 10 on the first two), pure-black cover, black polaroid frames with Amatic captions, black Prev/Next. Sidebar: Room Twin / Developer's Desk / Contact (mail.jpg) info boxes from `infoBoxes.js`; Explore/Tour button replaced by ⓘ **How to Explore** controls list |
| 2026-12-02 | `94e873e` "heck lot of more work done" | Removed entrance-door closer box; room-side door sign ("No Muggles" style, now reads **saltedrasgulla**, Mountains of Christmas font, metal chains); Rapier **physics letters** "saltedrasgulla" on the cupboard (hover/click/ghost cat/R reset); controls list updated |
| 2026-12-02 | `94e873e` "heck lot of more work done" | Cupboard letters → SALTEDRASGULLA all caps, Yanone Kaffeesatz Bold, black faces / ivory sides, thicker + spaced; door sign back to "No Muggles" on dark walnut, ivory text; cat lines removed from How to Explore; sidebar icons explore.jpg (Room Twin) + bulb.jpg (How to Explore); **dialogue box starts minimised**; **music defaults ON** (starts on first click / key press) |
| 2026-12-02 | `94e873e` "heck lot of more work done" | New default camera: `[3.1, 1.25, 1.7]` → target `[0, 1.05, 1.7]` (was `[2.2, 1.15, 0.89]` → `[0, 0.95, 0.89]`, leaned toward the balcony). Desk centred, both doors equally visible |
| 2026-12-02 | `94e873e` "heck lot of more work done" | Default camera again, matched to Vibhu's screenshot: `[2.75, 1.68, 1.86]` → target `[0, 1.12, 1.73]` (closer + higher than `[3.1, 1.25, 1.7]`). Cupboard letters: translucent (opacity 0.6), 1.3x size, tighter in-word spacing |
| 2026-12-02 | `2b175e2` "book back to normal" | Book modal reverted to the `eee74d1` look (navy cover, cream pages, white photo borders) — paper/polaroid restyle rejected. No more Co-Authored-By lines in commits |
| 2026-12-02 | *(uncommitted)* | OS Contact page: GH / in / IG squares now show the hand-drawn github / linkedin / instagram icon images |
| 2026-12-02 | *(uncommitted)* | Shelf books numbered: Book 1 CHILDHOOD (navy, PIN) + new **Book 2** (orange, right) and **Book 3** (red, left): same style, blank pages, no PIN. Data in `src/data/books.js` |
| 2026-12-02 | *(uncommitted)* | Shelf order changed to blue · orange · red, left → right (Book 1 · 2 · 3) |
| 2026-12-02 | *(uncommitted)* | Book colours set by Vibhu: blue `#4D5E8A`, orange `#D85B0A`, red `#A11A23` (shelf cloth + open-book covers) |
| 2026-12-02 | *(uncommitted)* | Gold spine rules removed; Book 2 spine "BYSHAS", Book 3 "ARTS" in white Amatic SC Bold |
| 2026-12-02 | *(uncommitted)* | Book hover pull-out 15 → 45 mm. **Fairy string lights** on the cupboard front, right switch (replaces unused `ceilingFanOn`) |
| 2026-12-02 | *(uncommitted)* | Window Wall made solid 80 mm (matches balcony door frame depth; frame flush outside) |
| 2026-12-02 | *(uncommitted)* | Leather diary on the desk + DiaryModal (6 blank pages, iPad-PNG ready via `diaryPages.js`) |
| 2026-12-02 | *(uncommitted)* | Sidebar: new **Show Love** button (`/heart.jpg`) under Contact → InfoModal asking visitors to share the room (text in `infoBoxes.js` `SHOW_LOVE`) |
| 2026-12-03 | *(uncommitted)* | OS: Papers → **Something**, Something/Photos windows say "Coming soon" (Amatic SC); Start banner Amatic SC Bold on `#494dba`. **Resume linked**: `public/Vibhu Gupta Resume.pdf` → `resumeUrl`, all 3 "download it" links save it (`download` attr on `ExtLink`) |
| 2026-12-10 | *(uncommitted)* | **Multiverse Phase 1**: `MULTIVERSE_PLAN.md`, world store, LEAVE ROOM door portals, exterior shell + starter garden, camera glides in/out (45° ↔ 32°), ENTER ROOM |
| 2026-12-10 | *(uncommitted)* | World now **always on** (garden + sky + shell), dollhouse cutaway (4th wall + roof only outside), see-through LEAVE ROOM doorways, grid removed |
| 2026-12-10 | *(uncommitted)* | LEAVE ROOM label → Amatic SC Bold, subhead removed. **Real window openings**: see-through window + transom glass, window-shaped daylight glow + sun patch on the floor |
| 2026-12-10 | *(uncommitted)* | **First-person room camera** (drag look / wheel zoom / WASD walk, fenced inside), real 4th wall, building always closed, default camera 0.3 m forward + fov 50 |
| 2026-12-10 | *(uncommitted)* | **Ghost cat removed** (files, store state, monitor right-click zone, dialogue lines, door startles, walk pause) |
| 2026-12-10 | *(uncommitted)* | Tried the default camera at the room centre (+ FOV 70) — reverted to `[2.45, 1.62, 1.86]` fov 50 |
| 2026-12-10 | *(uncommitted)* | Room look **tilt-locked**: up/down ±6° around the starting tilt, eye height pinned (walking kept) |
| 2026-12-10 | *(uncommitted)* | **Bed + almirah** on the wall opposite the desk (rough first pass; almirah doors open; walk fence + physics colliders); a near-plain grain + no key lock were tried and reverted |
| 2026-12-10 | *(uncommitted)* | **Main switch plate** left of the desk (MCB, 2 rockers, regulator) + **1 m tube light** above the bed on the left rocker; ambient 0.5 → 0.35 base + 0.15 from the tube |
| 2026-12-10 | *(uncommitted)* | Almirah inside: wood back board, top shelf removed |
| 2026-12-10 | *(uncommitted)* | Tried outer walls `#c1c4bc` (shell + outer skins on Window / Entrance walls) — reverted |
| 2026-12-10 | *(uncommitted)* | **Campus road** (`CampusRoad.jsx`, from Vibhu's top-down sketch + cycle-track photos): 2.2 m brick-red track x -4.0 → -1.8 over the whole ground, white edge lines + instanced dashed centre line; 3 light-grey 3.5 m placeholder blocks x -14.1 → -7.7 (z 3.1→7.0, -2.0→3.0, -5.8→-2.1) for buildings later |
| 2026-12-10 | *(uncommitted)* | Placeholder blocks scaled 1.5× (9.6 m deep, 5.25 m tall, z -9.0 → 10.2) and moved out to 2 m from the ground's -X edge (x -26.7 → -17.1) |
| 2026-12-10 | *(uncommitted)* | **Multiverse Phase 2 — Thapar campus**: exterior Rapier world (paused inside), drivable golf cart (`GolfCart.jsx`), follow camera, pad sensor + ENTER ROOM / RETURN TO ROOM, driving hint, Thapar Skywalk blockout; MULTIVERSE_PLAN.md rewritten for the Thapar theme; vendor chunk split, lint + build fully clean |
| 2026-12-11 | *(uncommitted)* | Grey blocks → **drivable Skywalk** (ramp up / 3 m deck / ramp down, rails); glass footbridge deleted; golf cart: driving moved into the physics step, ball + raised-box colliders, surface-following on slopes + visual tilt |
| 2026-12-14 | *(uncommitted)* | **Campus re-layout from Vibhu's map** (*multiverse (tiet)* + COS photos): `campusLayout.js` (all coords, -Z = North), 120 m ground + deep-green lawns, asphalt road grid with curbs, East-arm Red Road / verge / walkway, 5 knockable bollards, **COS Market** (curved brick arcade, ribs, canopy, plaza, framed lawn), Skywalk moved NE + coral restyle (still drivable, open underneath), pad moved to (4.6, 6.2) facing the main road; pad sensor only counts the cart; ground collider at road level. Old Red Road along Z removed |
| 2026-12-15 | *(uncommitted)* | Removed the framed green COS MARKET lawn patch (mesh, seating walls, label, colliders) from `COSMarket.jsx` and `COS.lawn` from `campusLayout.js` |
| 2026-12-23 | *(uncommitted)* | Fixed the duplicated "OPEN zone" button in `WorldControls.jsx`. **Room camera back to the pre-multiverse orbit view in a black void**: OrbitControls (drag orbit, zoom 0.5–5 m) inside, default `[2.75, 1.68, 1.86]` fov 45; outside world hidden (`visible={false}`, still mounted) + black background while `IN_ROOM`, shown from the moment you leave; `RoomLookControls` unmounted (file kept); CameraRig interior fov 50 → 45, `controls.update()` after the monitor return again. Outside unchanged. **`OrbitDragGuard.jsx`**: a drag > 6 px while orbiting swallows the following click, so doors / monitor / books only react to real clicks (off during monitor focus). *(Also uncommitted from an earlier session, not logged before: COS Market kiosk pads → CONTACT / SPOTIFY / DIARY / SHOW LOVE modals via `activeCampusZone`, knockable traffic cones, `CampusFoliage.jsx` grass / trees / streetlamps.)* |
| 2026-12-23 | *(uncommitted)* | **Almirah turned 90°**: back against the Entrance Wall (z 2.795 → 3.395, x 1.765 → 2.665), doors face the bed foot. Built in a local frame in `Almirah.jsx` + one rotated group; `furnitureConfig.js` footprint updated (colliders follow), bed kept exactly where it was (`BED_FOOT_Z`). Doors now open only as far as the ~30 cm gap to the bed allows (≈ 38°, computed from the gap — moving the bed away opens them wider, max 88°) |
| 2026-12-23 | *(uncommitted)* | **Bed slid into the Window-Wall corner** (z 0.005 → 2.005, was 0.495 → 2.495) so the turned almirah doors open the full 88° (bed foot ~79 cm from the door fronts; the angle cap in `Almirah.jsx` still auto-limits if the bed ever moves closer). Verified headless: both doors open, clear of the bed |
| 2026-12-23 | *(uncommitted)* | **Books: ← / → arrow keys turn pages** (all three books, after the PIN for Book 1); How to Explore list updated. Verified headless |
| 2026-12-23 | *(uncommitted)* | EVYO 6-seater cart + raycast-vehicle physics built, then **reverted** at Vibhu’s request (see Tried & rejected) |
| 2026-12-23 | *(uncommitted)* | **Boot sequence**: black `#pre-boot` in `index.html` → typing LARP loader with progress bar (waits for assets + both Rapier worlds + 5 frames, min 2.2 s) → black START screen (click / Enter) → 800 ms fade into the room. Shortcuts blocked until START; intro banter waits for START. New `BootOverlay.jsx`, `SceneReadyProbe.jsx`, boot state in `useWorldStore`. Verified headless |
| 2026-12-23 | *(uncommitted)* | Boot: typing 1.75× faster (`TYPE_SPEED`), EE 308 → **EE 305** to match the door, **S skips the boot** straight into the room (dev builds only, `SKIP_ENABLED`). Verified headless |
| 2026-12-23 | *(uncommitted)* | **Default room view zoomed out**: same position / angle, fov 45 → **56** (`App.jsx` + CameraRig `INTERIOR_FOV`). Dollying the camera back 1.3× was tried first, but from outside the 4th wall the almirah fills the left of the frame, so the FOV was widened instead. Both doors now fully in frame |
| 2026-12-23 | *(uncommitted)* | **Monitor desktop wallpaper changed** to Vibhu's `public/desktop wallpaper.jpeg` (`DesktopOS.jsx`); old `wallpaper.jpg` left in `public/` |
| 2026-12-23 | *(uncommitted)* | **Sticky note on the pinboard** (`StickyNote.jsx`): Vibhu's real "STUDY WHEN YOU DON'T WANNA" note, his handwriting extracted from his photo into `public/sticky-note-ink.png`, muted-yellow canvas paper, pushpin, lifted bottom edge, top right of the pinboard. Verified headless |
| 2026-12-23 | *(uncommitted)* | Sticky note made bigger, ink black + bold + 1.1×, pin smaller — then **unmounted** at Vibhu's request (DeskWall back to its committed state); `StickyNote.jsx` + ink PNG kept for later |
| 2026-12-23 | *(uncommitted)* | START screen: **"saltedrasgulla" title in Mansalva** above the START button (font added to the Google Fonts link in `index.html`). Verified headless |
