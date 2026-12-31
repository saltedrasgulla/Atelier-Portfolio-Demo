/*
  All banter + hover hints live here — edit freely, no React changes needed.

  DIALOGUES: each key is a sequence of lines played in order.
    speaker must be a key of SPEAKERS.
  HOVER_HINTS: shown on the bottom line of the dialogue box while hovering.
*/

export const SPEAKERS = {
  Leo: { color: '#7c9cff' }, // me — explains the room, gets defensive
  'Mr. Koal': { color: '#cdea8a' }, // the koala plushie — cheeky, brutally honest
}

export const DIALOGUES = {
  intro: [
    {
      speaker: 'Mr. Koal',
      text: "Welcome to Leo's hostel room",
    },
    { speaker: 'Leo', text: "Hey! It's 1:1 CAD-accurate, btw. Just look around." },
  ],
  book: [
    {
      speaker: 'Mr. Koal',
      text: 'Oh, the secret book. He put a PIN on it so nobody sees small leo.',
    },
    { speaker: 'Leo', text: "It's called privacy, Mr. Koal." },
  ],
  switchboard: [
    {
      speaker: 'Mr. Koal',
      text: 'Go ahead, keep flipping it. He spent way too long coding that tilt angle.',
    },
    { speaker: 'Leo', text: "It's authentic hostel engineering, leave me alone." },
  ],
  monitor: [
    {
      speaker: 'Mr. Koal',
      text: 'Careful, his actual portfolio is in there. Try not to break his fake OS.',
    },
    { speaker: 'Leo', text: "It's a real React OS! Click around, it works." },
  ],
  portfolio: [
    {
      speaker: 'Mr. Koal',
      text: "Ah, the portfolio. This is where he pretends he's organised.",
    },
    { speaker: 'Leo', text: 'I AM organised. Click around — every button works.' },
  ],
  shutdown: [
    { speaker: 'Mr. Koal', text: 'Finally. Even his computer needed a nap.' },
    { speaker: 'Leo', text: 'It boots right back up — just click the screen.' },
  ],
  // Achievements panel opened (AchievementsModal): gate still locked / already open (2026-12-31)
  achievements: [
    { speaker: 'Mr. Koal', text: "Ah, his little to-do list. Nobody leaves this room until it's done." },
    { speaker: 'Leo', text: 'Any 7 tasks and the outside world unlocks. The campus is worth it, promise.' },
  ],
  achievementsDone: [
    { speaker: 'Mr. Koal', text: 'Gate is open. Go on, before he finds you more chores.' },
    { speaker: 'Leo', text: "Open either door and step outside. The golf cart's waiting." },
  ],
  balcony: [
    {
      speaker: 'Mr. Koal',
      text: "Great, you opened it. Now all of Patiala's weather is coming in.",
    },
    { speaker: 'Leo', text: "It's called fresh air, Mr. Koal. Look it up." },
  ],
  skeleton: [
    { speaker: 'Mr. Koal', text: "Told you. Every hostel room has one. This one's still waiting for placements." },
    { speaker: 'Leo', text: "Leave him alone, he's been in there for the past 6 months." },
  ],
}

export const DEFAULT_HINT = 'Hover over objects in the room to inspect.'

export const HOVER_HINTS = {
  monitor: { tag: 'MONITOR', text: 'Click on it' },
  switchboard: { tag: 'SWITCHBOARD', text: 'Left: desk light · Right: fairy lights' },
  book: { tag: 'CHILDHOOD', text: 'A locked book of childhood pics. Click to enter' },
  diary: { tag: 'DIARY', text: 'A worn leather diary. Click to read' },
  entrance: { tag: 'ENTRANCE DOOR', text: 'Click on it' },
  almirah: { tag: 'ALMIRAH', text: 'Click a door to open or close it' },
  drawer: { tag: 'DRAWER', text: 'Click to slide it open or shut' },
  skeleton: { tag: 'SKELETON', text: 'He noticed you. Click to say hi' },
  mirror: { tag: 'MIRROR', text: 'Click to look in the mirror' },
  mainSwitch: { tag: 'SWITCHBOARD', text: 'Left switch: main tube light' },
  balcony: { tag: 'BALCONY DOOR', text: 'Click the handle to open or close it.' },
  sidebar: { tag: 'NAVIGATION', text: 'Explore profile info, music player, and room controls.' },
  music: { tag: 'MUSIC', text: 'Toggle room music — Daydream (Johnny Orlando). Press M in the room.' },
}
