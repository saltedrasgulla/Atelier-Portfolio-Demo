/* Campus wind: one wind for everything that moves in it (Step 2 of the Campus Atmosphere Upgrade, 2027-01-02).
   components/CampusWind.jsx keeps it blowing and draws the breeze lines and the leaves.

   Adapted from brunosimon/folio-2025 — MIT License, Copyright (c) 2025 Bruno Simon
   (sources/Game/Wind.js, World/WindLines.js, World/Leaves.js). Full notice: CREDITS.md. */

// Kill-switch: false = no wind, no breeze lines, no leaves
export const ENABLE_CAMPUS_WIND = true

export const WIND = {
  angle: Math.PI * 0.6, // where it blows to: 0 = south (+Z), 90° = east (+X). This crosses the screen left → right
  swing: 0.35, // ± rad it wanders off that
  min: 0.25, // strength in a lull …
  max: 1, // … and in a gust
  change: 0.11, // how fast it changes its mind (1 = every second)
}

export const BREEZE_LINES = {
  count: 4,
  every: [0.5, 2.4], // s between two lines
  lasts: [6.5, 2.6], // s, in a lull → in a gust
  length: 10, // m
  wave: 1, // m, height of its waves
  loop: 0.75, // m, radius of the curl in the last one
  thickness: 0.085,
  drift: 1.4, // m it moves along while it's there
  height: [1.5, 3.4], // m above the ground
  opacity: 0.9,
}

export const LEAVES = {
  count: 900, // in the square round the view
  area: 64, // m, its side: leaves that fall out of it on one side come back in on the other
  colors: ['#95513a', '#f56a3a', '#e3a13c', '#b9b04a'], // dry brown, orange, gold, still a little green
  size: [0.17, 0.34], // m
  weight: [0.1, 0.2], // the heavier, the more speed it takes to lift off (Bruno: 0.1 – 0.2)
  windPush: 17, // patches lift off as a gust rolls over; from ~20 on every leaf goes up at once
  damping: 1.5, // per second
  waterDamping: 0.75, // they glide on the lake
  lift: 1.5,
  ceiling: 5, // m above the ground
  cartReach: 2.4, // m round the cart
  cartPush: 0.6, // part of the cart's speed they take on …
  cartAside: 0.55, // … and how hard it parts them to the sides
}

/* Live wind, written every frame by CampusWind, read inside useFrame (plain mutable object, never state) */
export const campusWind = { x: Math.sin(WIND.angle), z: Math.cos(WIND.angle), angle: WIND.angle, strength: 0.5, time: 0 }
