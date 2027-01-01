/*
  Text for the sidebar info boxes (InfoModal). Edit freely — one string per paragraph.
*/

// Top sidebar button
export const ROOM_TWIN = {
  title: 'Room Twin',
  paragraphs: [
    'An interactive 3D studio portfolio bridging spatial design with modern web engineering. Every corner, beam, and desk dimension is modeled to exact real-world CAD specs of my room. Explore the workspace to learn about my projects, skills, and process.',
    'Do fidget with the table light! Swivle around the room :)',
  ],
}

// Bottom sidebar button
export const DEVELOPERS_DESK = {
  title: "Developer's Desk",
  paragraphs: [
    'I simply love building things. Love art and always appreciate it.',
    'Started with an idea on a journey to build a not-ordinary portfolio.',
    'Guess we ended up building an entire room :))',
    'Do let me know how cool this is !',
  ],
}

// Sidebar button under Developer's Desk (links come from portfolio.js: email + socials)
export const CONTACT = {
  title: 'Contact',
  paragraphs: ["Say hi! I'd love to hear from you."],
}

// Sidebar button under Contact (heart.jpg)
export const SHOW_LOVE = {
  title: 'Show Love',
  paragraphs: [
    'Folks, engage! If you liked wandering around this room, share it with as many of your friends as you can.',
    '💗',
  ],
}

// Info (ⓘ) sidebar button: every control, split into slides (Next / Prev in ControlsList).
// First the Screen 5 figures (ControlsFigures: zoom, pan, click), then the lists:
// [what you do, what happens]
export const CONTROLS = {
  title: 'How to Explore',
  slides: [
    { figures: true },
    {
      heading: 'In the room',
      items: [
        ['Drag / scroll', 'Orbit around the room / zoom in or out'],
        ['Click the monitor', 'Zoom into the desktop and use it'],
        ['Esc', 'Leave the monitor and go back to the room'],
        ['Click the switchboard rockers', 'Left: desk light · Right: fairy lights on the shelf'],
        ['Click a book in the cupboard', 'Open it (CHILDHOOD needs a PIN) · ← → turn pages'],
        ['Click the diary on the desk', 'Read it (← → turn pages, Esc closes)'],
        ['Click the mirror', 'Take a look (surprise selfie) · Esc steps back'],
      ],
    },
    {
      heading: 'Doors & outside',
      items: [
        ['Click the balcony door handle', 'Swing the balcony door open / shut'],
        ['Click the EE 305 door', 'Swing the entrance door open / shut'],
        ['Open a door → click the doorway (or Enter)', 'Step outside the room; Esc closes the doors'],
        ['Outside: W A S D / arrows', 'Drive the campus golf cart (Space drift · Shift boost · R back to the pad)'],
        ['Outside: drive into (or click) the giant letters', 'Knock SALTED RASGULLA flying · R stands them back up'],
        ['Outside: scroll', 'Zoom the follow camera in / out'],
        ['Outside: park on the pad → ENTER ROOM (or Enter)', 'Glide back into the room (RETURN TO ROOM works from anywhere)'],
        ['M', 'In the room: music on / off · Outside: campus map'],
      ],
    },
  ],
}
