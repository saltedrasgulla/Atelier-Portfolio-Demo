/*
  All banter + hover hints live here — edit freely, no React changes needed.

  DIALOGUES: each key is a sequence of lines played in order.
    speaker must be a key of SPEAKERS. {words} in braces are filled in when the line is triggered.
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

  // ---- Outside (CampusDialogues.jsx: where the cart is; zones in campusZones.js) ----
  outside: [
    { speaker: 'Mr. Koal', text: 'He left the room! Somebody write down the date.' },
    { speaker: 'Leo', text: 'Take the golf cart. WASD to drive, Shift to boost, M for the map.' },
  ],
  backInside: [
    { speaker: 'Mr. Koal', text: 'Back already? The bed missed you.' },
    { speaker: 'Leo', text: 'I went outside. That counts as exercise.' },
  ],
  // {record} = best time on the leaderboard, {holder} = who set it
  track: [
    { speaker: 'Mr. Koal', text: 'A race track! {holder} did a lap in {record}. You look slower.' },
    { speaker: 'Leo', text: 'Prove him wrong. Stop in the white box by the gantry and press Enter.' },
  ],
  // {lap} = the lap just driven; racePodium = it made the top three
  raceDone: [
    { speaker: 'Mr. Koal', text: "{lap}? I've seen koalas move faster. And I am one." },
    { speaker: 'Leo', text: 'Ignore him. Press R on the track for another go.' },
  ],
  racePodium: [
    { speaker: 'Mr. Koal', text: "{lap} and a podium. Fine. I'm impressed. A little." },
    { speaker: 'Leo', text: 'Now defend it. Press R for another lap.' },
  ],
  nirvana: [
    { speaker: 'Mr. Koal', text: 'Nirvana Park. People come here to find peace. You brought a golf cart.' },
    { speaker: 'Leo', text: "The lake is shallow. Drive straight in, I won't tell anyone." },
  ],
  redRoad: [
    { speaker: 'Mr. Koal', text: "The Red Road. People walk here. You're in a golf cart." },
    { speaker: 'Leo', text: 'It goes all the way east. Hold Shift if nobody is looking.' },
  ],
  cos: [
    { speaker: 'Mr. Koal', text: 'COS Market. This is where his pocket money goes to die.' },
    { speaker: 'Leo', text: 'Park on one of the squares out front and press Enter.' },
  ],
  theatre: [
    { speaker: 'Mr. Koal', text: 'The Open Air Theatre. Front row seats, and nobody performing.' },
    { speaker: 'Leo', text: 'The stage is all yours. Or drive right up the seats, nobody is sitting there.' },
  ],
  skywalk: [
    { speaker: 'Mr. Koal', text: "The Skywalk. Please don't drive off it." },
    { speaker: 'Leo', text: 'There is a ramp at each end. Take the cart up, the view is worth it.' },
  ],
  library: [
    { speaker: 'Mr. Koal', text: 'The library. He only comes here for the AC.' },
    { speaker: 'Leo', text: 'I come here to study. The AC is a bonus.' },
  ],
  basketball: [
    { speaker: 'Mr. Koal', text: 'Basketball court. Ask him how tall he is.' },
    { speaker: 'Leo', text: '6 ft - 3 inches.' },
  ],
  badminton: [
    { speaker: 'Mr. Koal', text: 'Badminton hall. He loses to first years here.' },
    { speaker: 'Leo', text: 'The door is wide open. You can drive right in.' },
  ],

  // Cart hits something (sayOnHit): the three pole versions take turns
  poles1: [
    { speaker: 'Mr. Koal', text: 'Who the hell gave you your driving license?' },
    { speaker: 'Leo', text: 'Those poles were fine for years. Press R to put them back.' },
  ],
  poles2: [
    { speaker: 'Mr. Koal', text: 'Again?! Did you get that license in a cereal box?' },
    { speaker: 'Leo', text: 'The poles are there to STOP vehicles. That means you.' },
  ],
  poles3: [
    { speaker: 'Mr. Koal', text: "That's it. I'm walking home." },
    { speaker: 'Leo', text: "Press R to fix the poles. Your driving, I can't fix." },
  ],
  letters: [
    { speaker: 'Mr. Koal', text: "You just ran over his name. I've never been prouder." },
    { speaker: 'Leo', text: 'Press R and they stand back up. Unlike my ego.' },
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
