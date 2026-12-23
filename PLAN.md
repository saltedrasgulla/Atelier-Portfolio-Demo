# Plan from the planning chat

Vibhu plans in a separate Claude chat and builds here with Claude Code. That chat keeps this file up to date.

- This file holds what was decided and what comes next. `NOTES.md` stays the log of what was built, and `MULTIVERSE_PLAN.md` the campus plan.
- Claude Code: please log progress in `NOTES.md`, not here, so the two don't overwrite each other.
- "Proposed" means Vibhu hasn't confirmed it. Ask before relying on it. What Vibhu tells you directly wins over this file.

_Last updated: 2026-12-23_

## The site (summary of CLAUDE.md and NOTES.md)

A 3D portfolio: a 1:1 digital twin of a hostel room, with a Thapar campus outside to drive around in a golf cart. Built with Vite, React, React Three Fiber, Rapier and Zustand.

## Decided

- 2026-12-23: Decisions from the planning chat go in this file.
- 2026-12-23: Build a to-scale map of the outside world, opened from a Map button at the very bottom of the taskbar (`Sidebar.jsx`).
- 2026-12-23: The face on the start screen is parked until Vibhu brings it up again.

## Next: campus map

In progress, inferred from `src/components/MapCapture.jsx` being in the folder.

Decided 2026-12-23:

- The map image is a top-down capture of the real campus scene, not a drawing.
- Review the captured image, with marker positions drawn on it, before building the map screen.
- Outside, M opens and closes the map. In the room, M keeps muting the music.
- Clicking a marker moves the cart to that place.
- The Map button shows only outside.
- The icon is a simple placeholder SVG for now, with no tooltip, like the other buttons.

## Parked: face on the start screen

A 3D head of Vibhu, in the sculpted style of about.senbuzy.com, with eyes that follow the cursor. No 3D model exists yet, so there is nothing to build.

## Open questions

None right now.
