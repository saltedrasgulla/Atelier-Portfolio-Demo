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
      text: "Welcome to Leo's hostel room. Don't look too closely at the desk, he barely cleaned it for you.",
    },
    { speaker: 'Leo', text: "Hey! It's 1:1 CAD-accurate, not messy. Just look around." },
  ],
  book: [
    {
      speaker: 'Mr. Koal',
      text: 'Oh, the secret book. He put a PIN on it so nobody sees his childhood pics.',
    },
    { speaker: 'Leo', text: "It's called privacy, Mr. Koal. Not everyone needs to see those." },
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
  balcony: [
    {
      speaker: 'Mr. Koal',
      text: "Great, you opened it. Now all of Patiala's weather is coming in.",
    },
    { speaker: 'Leo', text: "It's called fresh air, Mr. Koal. Look it up." },
  ],
}

export const DEFAULT_HINT = 'Hover over objects in the room to inspect.'

export const HOVER_HINTS = {
  monitor: { tag: 'STUDY MONITOR', text: 'Click to zoom into the desktop and explore projects.' },
  switchboard: { tag: 'SWITCHBOARD', text: 'Click the rocker switches to toggle the desk light and fan.' },
  book: { tag: 'CHILDHOOD', text: 'A locked book of childhood pics. Click to enter the PIN.' },
  balcony: { tag: 'BALCONY DOOR', text: 'Click the handle to open or close it.' },
  sidebar: { tag: 'NAVIGATION', text: 'Explore profile info, music player, and room controls.' },
  music: { tag: 'MUSIC', text: 'Toggle room music — Daydream (Johnny Orlando). Press M.' },
}
