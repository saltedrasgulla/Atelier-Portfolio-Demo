/*
  Content for the "My Portfolio" window on the monitor's desktop (DesktopOS).
  Edit freely — the layout reads everything from here.

  Placeholders are in [square brackets] — replace them with your own words.
  Empty strings ('') mean "not added yet": those links/buttons show a
  "coming soon" note in the window's status bar instead of breaking.
*/

export const PORTFOLIO = {
  firstName: 'Vibhu',
  lastName: 'Gupta',
  role: 'Engineering Student',
  edition: "Portfolio '26", // small line under the name in the sidebar
  windowTitle: 'Vibhu Gupta - Portfolio 2026',

  // ---- Links & documents (add later) ----
  resumeUrl: '/Vibhu%20Gupta%20Resume.pdf', // public/Vibhu Gupta Resume.pdf (%20 = the spaces) — every "download my resume" link uses this
  email: 'guptavibhu18336@gmail.com', // also where the contact form sends (opens the visitor's mail app)
  socials: [
    { label: 'GitHub', short: 'GH', icon: '/github.jpg', zoom: 1.05, url: 'https://github.com/saltedrasgulla' },
    { label: 'LinkedIn', short: 'in', icon: '/linkedn.jpg', zoom: 1.75, url: 'https://www.linkedin.com/in/vibhu-gupta-846654342' },
    { label: 'Instagram', short: 'IG', icon: '/instagram.jpg', zoom: 1.85, url: 'https://www.instagram.com/saltedrasgulla' },
  ],

  // ---- About ----
  about: {
    intro: [
      "Welcome to my little corner of the internet — a 1:1 digital twin of my hostel room in Patiala, built in 3D. I'm a first-year B.E. Electronics & Computer Engineering student at Thapar Institute of Engineering & Technology, originally from Noida. I'm into ...",
      "Thanks for taking the time to poke around the room. [Add a line inviting people to say hi — and point them to the Contact page.]",
    ],
    sections: [
      {
        heading: 'About Me',
        paragraphs: [
          '[My story — how I got into building things, what got me curious.]',
          "Right now I'm in my first year at Thapar, graduating in 2030. [What you're learning or building these days.]",
        ],
        // wide: full-width photo under the text (like the reference)
        figure: { image: '/portfolio/about.png', caption: '[Add a caption]', wide: true },
      },
      {
        heading: 'My Hobbies',
        paragraphs: ['[The things I love doing outside of work and study.]'],
        figure: { image: '', caption: '[Add a photo]' },
      },
    ],
    outro: "Thanks for reading about me! I hope you enjoy exploring the rest of the room. [Hint at an easter egg?]",
  },

  // ---- Experience (add as many as you like) ----
  experience: [
    {
      title: '[Company / Club]',
      role: '[Your role]',
      dates: '[Start – End]',
      url: '',
      urlLabel: '[website.com]',
      summary: '[One or two lines about the organisation and what it does.]',
      bullets: [
        '[Something you built or achieved — add a number if you can.]',
        '[Another highlight.]',
        '[A skill or tool you used.]',
      ],
    },
    {
      title: '[Another place]',
      role: '[Your role]',
      dates: '[Start – End]',
      url: '',
      urlLabel: '[website.com]',
      summary: '[One or two lines about it.]',
      bullets: ['[Highlight.]', '[Highlight.]'],
    },
  ],

  // ---- Projects ----
  projects: {
    intro: "Pick an area below to check out some of the things I've made. More coming soon!",
    categories: [
      {
        id: 'software',
        title: 'Software',
        subtitle: 'Projects',
        icon: '💻',
        items: [
          {
            title: 'Atelier',
            meta: 'React · Three.js · React Three Fiber',
            description:
              "This website! A 1:1 CAD-accurate 3D twin of my hostel room — with a working desk lamp, a PIN-locked book, a balcony door, and the very computer you're using right now.",
            url: '',
          },
          {
            title: '[Project name]',
            meta: '[Tech used]',
            description: '[What it does and why you built it.]',
            url: '',
          },
        ],
      },
      {
        id: 'music',
        title: 'Music',
        subtitle: 'Playlists & more',
        icon: '🎵',
        items: [
          {
            title: '[Playlist / track]',
            meta: '[Spotify · SoundCloud]',
            description: '[What it is.]',
            url: '',
          },
        ],
      },
      {
        id: 'art',
        title: 'Art',
        subtitle: 'Sketches & designs',
        icon: '🎨',
        items: [
          {
            title: '[Artwork]',
            meta: '[Medium]',
            description: '[What it is.]',
            url: '',
          },
        ],
      },
    ],
  },

  // ---- Contact ----
  contact: {
    intro:
      "I'm currently unemployed. So if you have any opportunities, feel free to reach out - I would love to chat! You can reach me by email, or fill out the form below!",
  },
}
