# Project Atelier — Working Notes

A running handover log so any Claude session (or any machine) can pick up exactly where the last one stopped.
`CLAUDE.md` holds the rules; this file holds **what exists, why, what was rejected, and what's next**.

**Keep it current:** after finishing a feature (or reverting one), update the relevant section below and add a line to the [Session log](#session-log).

---

## How Vibhu works (read this first)

- **Rough first pass, refine later.** Get each feature working quickly; Vibhu will polish everything repeatedly later. Don't over-polish unasked — suggest polish ideas instead.
- **Small, isolated, easy-to-revert steps.** Vibhu tests in the browser and reverts freely when something doesn't feel right ("undo these changes, hate them"). Never mix unrelated changes in one step.
- **Vibhu chooses the commit messages** (short, e.g. `esc key`, `dialogue box structure`) and asks for commits explicitly. Don't commit or push unasked.
- **Aesthetic:** warm, handmade, "lived-in room" (beige walls, wood, cream paper, navy book, hand-drawn fonts, cat wallpaper, keycap ESC). Avoid generic "slick web app" glassmorphism unless asked — Vibhu called the current dialogue box "so Claude coded".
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
- [ ] **Monitor zoom polish** — Vibhu said "we have to work on this" (feel, framing, speeds: `FOCUS_FILL`, `HOVER_LEAN`, `*_SPEED` in `CameraRig.jsx`).
- [ ] **Windows show wall behind the glass** — cut window openings in the Window Wall (like the doorway) so the sky shows.
- [ ] Optional: ease resolution back up after camera movement instead of snapping (Vibhu currently likes the snap).

**Features from the plan**
- [ ] Balcony door: PIN lock (planned), something outside the doorway (balcony floor/railing), move `doorOpen` to the store if needed.
- [ ] Book: Escape to close, ←/→ to flip pages.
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
Floor, Window Wall (Z = 0), Desk Wall (X = 0), grid helper; composes `WindowPanel` + `DeskWall`. Positive-quadrant origin (see `CLAUDE.md`).
- The Desk Wall plane is drawn `WALL_GAP` (2 mm) behind x = 0, because the desk/ply/light-box/cupboard backs sit exactly at x = 0 and z-fought with it (stripy pattern seen from outside the room). Render-only offset; furniture coordinates are unchanged. The Window Wall shape and the floor are extended by the same `WALL_GAP` so the corner and floor edge still meet (otherwise a 2 mm slit shows).

### Desk / storage unit — `src/components/DeskWall.jsx`
CAD-accurate desk, backing ply, pinboard, task-light box (5 spot lights when `taskLightOn`), overhead 2-partition cupboard, `Switchboard`, `Monitor`, `ShelfBook`.
- Reads the store **with selectors** (`useElectricalStore((s) => s.x)`), not a whole-store destructure — otherwise every hover-hint change re-renders the whole desk + monitor.
- Passes a `rotation` prop to `<Monitor>`, but `Monitor` **ignores it** (only uses `position`). The real monitor angle is inside `Monitor.jsx`.

### Secret book on the shelf — `src/components/ShelfBook.jsx`
Realistic upright hardcover titled **"CHILDHOOD"** (childhood photos), right cupboard partition, spine facing the room (+X).
- Footprint 0.16 × 0.20 × 0.036 m; local origin = base centre, placed at `cupboardBottomY + cupboardPly` (flush on the shelf).
- Front/back 3 mm boards, 3.5 mm overhang, **nearly flat spine** (shallow arc, `SPINE_BULGE = 0.0025`, Vibhu didn't want a round spine), square-backed page block with procedural paper-line `CanvasTexture`s, navy `#1e324d` woven bookcloth (procedural bump/roughness), gold foil frame/bands, hinge grooves.
- Spine title drawn on a canvas in **Amatic SC Bold**, loaded from the self-hosted `public/fonts/AmaticSC-Bold.ttf` via the `FontFace` API (Google-CSS loading caused an Arial fallback race). Size: `TITLE_EM`.
- Hover slides it 15 mm out (`useFrame` damping on an inner group so parent re-renders don't snap it). Props: `onOpen`, `onHoverChange`.
- Textures/geometries/materials disposed on unmount.

### PIN screen + photo book — `src/components/SecretBookModal.jsx`
2D overlay (outside `<Canvas>`), opened via `openBook()`.
- **PIN: `2580`** (was 2008).
- Keypad digits + display **temporarily in Amatic SC** (34px keys / 32px display) until Vibhu picks a final font. Gaegu Bold was tried before that. *Little Pumpkin was rejected — FontSpace licence is likely personal-use only; the site is a public portfolio.*
- **Physical keyboard:** 0–9 (top row + numpad) type, Backspace deletes one digit, Enter submits (only while the PIN screen shows). On-screen ✕ clears all.
- Unlocked: 1.45:1 open book, `/book/pic1.jpeg`–`pic8.jpeg` (8 childhood photos), **3D CSS page-flip** animation on Prev/Next (`FLIP_MS`), clicks ignored mid-flip.
- Still uses a whole-store destructure (`useElectricalStore()`) — fine for now.

### Switchboard — `src/components/Switchboard.jsx`
Faceplate, 2 sockets, 2 `RockerSwitch` toggles (task light, ceiling fan). Tilt `isOn ? 0.15 : -0.15`.
- Faceplate group shows the SWITCHBOARD hover hint; toggling triggers the `switchboard` banter.
- Rocker `onPointerOver` intentionally does **not** stopPropagation (so the faceplate hint shows when landing directly on a rocker).

### Balcony door / window — `src/components/WindowPanel.jsx`
**Hinged balcony door (rough):** click the black **handle** to swing the door open/closed (88° into the room, hinge on the left edge, `useFrame` damping; constants `DOOR_*` at the top of the file). Opening plays the `balcony` banter; hovering the door shows the BALCONY DOOR hint.
- The leaf is now a 40 mm box (a flat plane would be invisible edge-on/from behind).
- The old solid grey frame plane was split into stiles + head + sill so the sky backdrop shows through the doorway when open.
- Handles on **both faces**; while open, clicking anywhere on the leaf also closes it.
- Doorway is a real 3D frame in world coords (`OPEN_*`, `FRAME_*` constants): 40 mm posts + head, 100 mm deep, front face 20 mm proud of the wall; thin sill; transom panel + glass above. The 35 mm leaf sits inside with a 3 mm gap all round, its face recessed 10 mm behind the frame face.
- **No coplanar faces** anywhere in the doorway — an earlier version had the reveal/sill faces in the same plane as the frame/door and z-fought ("shimmer" at top and bottom).
- Sky backdrop plane removed (2026-11-30) — Vibhu will add weather/outdoors a different way (details TBD). An open door now shows the scene background.
- The Window Wall in `Room.jsx` is a `ShapeGeometry` with a doorway notch (`DOORWAY` — keep in sync with `DOOR_*` in `WindowPanel.jsx`).
- No PIN lock yet (original plan in `CLAUDE.md` §5 wants one); open state is local `useState` — move to the store if the PIN / tour mode needs it.

### Monitor + in-world zoom — `Monitor.jsx`, `CameraRig.jsx`, `MonitorExitHud.jsx`, `monitorConfig.js`
Henry-Heffernan-style 3D zoom into the monitor (no 2D modal).
- **State machine** in the store: `cameraMode: 'ROOM' | 'MONITOR_HOVER' | 'MONITOR_FOCUS'`, `isTransitioningBack`, actions `hoverMonitor`, `focusMonitor`, `exitMonitor`, `finishCameraTransition`.
- `Monitor.jsx`: named anchor `MONITOR_SCREEN_ANCHOR` at the screen centre (faces local +Z); invisible hit-plane (`colorWrite={false}`) for hover/click **only when not focused**; `<Html>` `pointerEvents` = `'none'` until focused (no clicking tiny icons from across the room). Monitor group stops click propagation so clicks on it never count as "outside".
- **Sharpness:** DesktopOS is laid out at 880×495 but rendered at 2× (`OS_RENDER_SCALE`) using CSS `zoom`, with `HTML_SCALE` halved so world size is unchanged. (CSS `zoom` needs Firefox ≥ 126.)
- `CameraRig.jsx`: reads the anchor's world pose each frame (handles the 120° monitor yaw). Hover = additive 15% lean (`HOVER_LEAN`), cancelled when the user starts orbiting. Focus = glide so the screen fills `FOCUS_FILL` (0.8) of the limiting viewport dimension; snapshot of the previous view is restored on exit (within 5 mm), then control returns to OrbitControls. All smoothing is frame-rate independent.
- **OrbitControls are disabled during focus AND the return glide** (`App.jsx` `controlsEnabled`). Reason: `minDistance={0.5}` is larger than the ~0.37 m focus distance, so enabling early makes the camera jump.
- **Exit:** Escape, clicking the background (`Canvas onPointerMissed`) or any non-monitor room mesh (`<group onClick={exitIfFocused}>` around `<Room/>` in `App.jsx`), or the **ESC keycap** button (`MonitorExitHud.jsx`, Amatic SC, keyboard-key styling — Vibhu loves it).
- Interactive meshes that stop propagation (switches, book) still act while focused and don't exit — known/accepted.

### Desktop OS — `src/components/DesktopOS.jsx`
Wallpaper (cat), Papers/Photos icons, a simple window, taskbar with a **live IST clock** (`IstClock`: device clock → `Asia/Kolkata` via `Intl.DateTimeFormat`, 24 h `HH:MM IST`, checked every second, re-renders only when the minute changes — correct for visitors in any timezone, no network call). Open window is shared via the store (`desktopActiveWindow`). Icon/window/taskbar clicks stop DOM propagation.

### Dialogue & status box — `src/components/DialogueBox.jsx` + `src/data/dialogues.js`
Top-right, flush against the sidebar (`right: 72px`), above modals (`zIndex 1100`).
- **Top zone:** Leo (`#7c9cff`) / Mr. Koal (`#8fd694`, the koala plushie) banter with typewriter effect; click = finish line / next line; auto-advance 3.5 s; blinking ▾ when more lines are queued; previous line shown dimmed.
- **Bottom line:** hover hint `{ tag, text }` from `HOVER_HINTS`, default "Hover over objects in the room to inspect."
- Collapse tab slides the panel under the sidebar; pulsing dot if new banter arrives while collapsed.
- Store: `hoverHint`, `setHoverHint`, `clearHoverHint(hint)` (only clears if that hint is still showing — prevents stuck/wiped hints), `dialogueQueue`, `currentDialogueIndex`, `dialogueSeq`, `triggerDialogue(key)` (won't restart the same sequence mid-play), `nextDialogue()`.
- **All lines/hints/colours are in `src/data/dialogues.js`** — edit there. Sequences: `intro` (1.2 s after load), `book`, `switchboard`, `monitor`, `balcony`.
- **Look (current):** game "achievement card" style from a reference Vibhu liked — solid dark card (`rgba(30,26,34,.96)`, square corners, no blur), speaker name as a big Amatic SC title in the speaker colour (Mr. Koal lime `#cdea8a`, Leo `#7c9cff`), line text in Nunito, `✓ n/N` counter on the right (✓ lights up when the exchange is done), and a 3 px **progress line on the top edge anchored right that grows leftward** as the exchange plays (full when the last line finishes typing). One line shown at a time. Text is left-aligned.
- Previous look (dark glass + JetBrains Mono) was felt to be too generic/"Claude coded".

### DesktopOS Start menu + power cycle — `DesktopOS.jsx`, `os/StartMenu.jsx`, `os/PowerScreen.jsx`
- **Start** (taskbar) toggles a Win95-style Start menu: vertical **AtelierOS** banner, shortcuts (My Portfolio / Papers / Photos), etched separator, **Shut down…**. Closes on click elsewhere on the desktop, on Escape (Escape also exits monitor focus), or after choosing an item. Button shows a pressed state while open.
- **Shut down…** closes windows, plays the `shutdown` banter, then: teal "AtelierOS · Shutting down…" (1.6 s) → orange-on-black "It's now safe to turn off your computer." (2.6 s) → **dark screen** with a pulsing "⏻ click to power on" (the monitor looks off from the room too) → click → **boot** screen (AtelierOS logo, segmented progress bar, 2.4 s) → desktop. State machine `power` in `DesktopOS` (`NEXT_POWER` timings); overlays cover desktop + taskbar.
- Verified in a real-app headless-Chrome test (menu open/close, every phase, boot back to desktop).

### "My Portfolio" window — `os/RetroWindow.jsx`, `os/PortfolioWindow.jsx`, `data/portfolio.js`
Folder icon **My Portfolio** on the monitor desktop opens a Windows-95-style window containing a retro personal-site layout (inspired by the *layout* of henryheffernan.com — our own name/content/fonts, not his).
- **All content lives in `src/data/portfolio.js`**: name, role, window title, resume URL, email, socials, About intro/sections/figures, Experience entries, Projects categories (Software / Music / Art) + items, Contact intro. Placeholders are in `[brackets]`; empty URLs/emails show a "coming soon" note in the window's **status bar** (3 s) instead of breaking.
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

### Room music — `RoomBGM.jsx`, `MusicToggle.jsx`, `keycapStyles.js`
- Plays **"Daydream" by Johnny Orlando** (YouTube `w-UEn6P0B5Y`, official lyric video) through a **hidden 1×1 YouTube IFrame player** off-screen; loops via `loop: 1` + `playlist`. Volume 38/100. API script loaded once (module-level promise, StrictMode-safe).
- **Known trade-offs — Vibhu chose this knowingly after being told:** YouTube API policy requires a visible player (≥200×200) and disallows audio-only playback, so the embed may get blocked / stop working; ads can play as invisible audio; iPhones and many mobile browsers won't play a hidden iframe; ad blockers often block YouTube. All failures are console warnings only (`onError`, script `onerror`). Compliant alternative if needed: a visible mini player (e.g. a music window in DesktopOS).
- Store: `musicMuted` (always `true` on load — no localStorage, since YouTube can't autoplay before a click) + `toggleMusicMuted`. `RoomBGM` applies changes through a **synchronous Zustand `subscribe`**, so `playVideo()` runs inside the click/keydown gesture; `onReady` applies the latest desired state (clicks before ready are effectively queued). Unmute → `unMute()` + `playVideo()`; mute → `pauseVideo()`.
- Top-left **speaker keycap** (same keycap look as ESC) toggles it; **M** key too. Pressing **M** / **Escape** plays the same press-down animation as clicking (`.keycap.is-pressed`), held while the key is held. Shared keycap CSS lives in `keycapStyles.js`.
- **Unused fallback:** `BackgroundMusic.jsx` + `public/music/rain-drizzle-loop.mp3` (NASA "Listening to Raindrops", public domain, no attribution) still exist but aren't mounted — re-add `<BackgroundMusic />` in `App.jsx` to go back to the rain loop. If re-used: its unlock listeners must stay in the capture phase, and audio should be MP3 (an OGG with a Theora stream was refused by Chrome). It still reads the old localStorage-less `musicMuted`, which now defaults to muted.
- Not coordinated with `SpotifyModal`'s player (expects `public/music/*.mp3` files that aren't in the repo) — both could play at once.

### Sidebar / other modals — `Sidebar.jsx`, `InfoModal.jsx`, `SpotifyModal.jsx`
Right-edge 72 px glass sidebar (`zIndex 100`): profile, Explore/Tour toggle (label only), music, guide. Sidebar shows the NAVIGATION hover hint. InfoModal copy and Spotify polish are still TODO. `src/components/demo.jsx` exists — purpose unknown, not referenced by us.

### Store — `src/store/useElectricalStore.jsx` (note: `.jsx`, not `.js`)
Electrical (`taskLightOn`, `ceilingFanOn`), book (`isBookOpen`), camera state machine, dialogue/hover state, `desktopActiveWindow`.

### Fonts
- Google Fonts in `index.html`: Amatic SC 400/700, Khand 400/700 (portfolio names/titles; 700 = sidebar name), IBM Plex Serif 400/600/700 (portfolio window body), JetBrains Mono 400/600 (unused), Nunito 600/700 (dialogue card).
- Self-hosted: `public/fonts/AmaticSC-Bold.ttf` / `-Regular.ttf` (used by the shelf-book spine). **Don't overwrite these** (one session accidentally did and restored from git).

---

## Performance rules (the room is ~10% built — keep it light)

Applied after Vibhu noticed sluggish panning:
- **Pixel ratio capped** at `dpr={[1, 1.5]}`; `<AdaptiveDpr />` + `OrbitControls regress` drop it to 60% while the camera moves and restore it when still (`performance={{ min: 0.6 }}` on `<Canvas>`). `powerPreference: 'high-performance'` requests the dGPU.
- Resolution snaps back to sharp instantly when the camera stops. Vibhu found it kind of cool — leave it, but an optional polish is easing the DPR back up instead of snapping.
- **Not applied (Vibhu chose to keep the look for now), but next levers if it's still slow:** the 4 window/transom panes use `meshPhysicalMaterial` with `transmission`, which re-renders the whole scene into an extra buffer every frame (a plain transparent `meshStandardMaterial` was tried and reverted); the sidebar's `backdrop-filter: blur(20px)` over the live canvas (re-blurred every frame while panning) and the DesktopOS taskbar/window blurs; and the task light's 5 spot lights (could be 3 with higher intensity — each light costs per lit pixel).
- **Long-term plan as the room grows:** model in Blender and **bake lighting into textures** (the standard approach for room portfolios), merge static meshes, share materials, consider `frameloop="demand"`. Measure with Chrome DevTools → Performance (or add `r3f-perf`) before/after big additions.

---

## Tried & rejected (don't redo without asking)

| What | Outcome |
|---|---|
| `DeskPanGlobe` — mini-globe HUD to pan the camera along the Desk Wall | Built, Vibhu hated it, fully reverted. Later prompts may still mention it — it does not exist. |
| `DesktopModal` — 2D overlay version of the OS | Replaced by the in-world 3D monitor zoom. Deleted. |
| Round half-cylinder book spine | Too curved → now a shallow arc. |
| Paper-note / torn-notebook style dialogue box | Built and reverted — Vibhu preferred the dark box. |
| Little Pumpkin font | Licence concern → Gaegu Bold, then temporarily Amatic SC. |

---

## Roadmap / ideas

**Dialogue box (next):** improve the dark box first, then turn it into **Mr. Koal's speech bubble** in the room (a koala plushie on the desk/shelf speaking via a 3D-anchored bubble) — this is the long-term goal.
Short-term ideas offered: left-align the text (Vite's default `text-align: center` in `src/index.css` centres it — known bug), speech-bubble tail, speaker avatars (real plushie photo / profile pic), solid instead of glassy, keycap-style corners, Amatic SC speaker names, keycap-style `[TAG]` on the hint line.

**From the original plan (`CLAUDE.md` §5):** PIN-locked hinged balcony door; live Patiala time + weather outside the window; tour mode camera waypoints; poster on the pinboard; InfoModal copy; Spotify bar; Vercel deploy.

**Small optional:** Escape to close the book, ←/→ to flip pages.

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
