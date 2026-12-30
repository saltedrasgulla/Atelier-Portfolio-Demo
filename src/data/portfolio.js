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
      "Welcome to my little corner of the internet — a 1:1 digital twin of my hostel room in Patiala, built in 3D. I'm a first-year BTech Electronics & Computer Engineering student at Thapar Institute of Engineering & Technology, originally from Noida. I'm into creative technology, interactive web development and software engineering — anything where engineering meets design.",
      "Thanks for taking the time to poke around the room. If you'd like to say hi, or have an opportunity in mind, head over to the Contact page — I'd love to hear from you!",
    ],
    sections: [
      {
        heading: 'About Me',
        paragraphs: [
          "A creative technologist living where code meets art. I spend my days around coding, creativity, playful interaction & design, and CG work. I love studying and combining skills across different fields — to create, and to explore more possibilities.",
          "I like building things people can actually interact with. This room is my biggest one so far: I took the real AutoCAD measurements of my hostel room (3.40 m × 2.67 m × 2.90 m) and rebuilt it piece by piece in React Three Fiber — the desk, the shelf, the switchboard, even the computer you're using right now.",
          "Right now I'm in my first year at Thapar, graduating in 2030. I mostly code in JavaScript and Python, and I'm strengthening my foundations in Data Structures and Algorithms. Next, I want to explore game development and more work at the intersection of engineering and creative design.",
        ],
        // wide: full-width photo under the text (like the reference)
        figure: { image: '/portfolio/about.png', caption: 'Little me', wide: true },
      },
      {
        heading: 'Education',
        paragraphs: [
          'Thapar Institute of Engineering & Technology, Patiala — BTech, Electronics & Computer Engineering (2026 – 2030).',
          'Delhi Public School, R.K. Puram — CBSE Class 12 (Physics, Chemistry, Maths, Computer Science): 93.8%.',
          'Delhi Public School, Sector-30, Noida — CBSE Class 10 (Mathematics, French): 95.6%.',
        ],
      },
      {
        heading: 'Skills',
        paragraphs: [
          'Languages & databases: Python, JavaScript, SQL.',
          'Web & 3D: HTML5, CSS3, React, Three.js, React Three Fiber, Vite, Zustand, Rapier physics.',
          'Tools: Blender, AutoCAD, Git, GitHub, Vercel.',
          'I also love leading teams, solving problems and pitching ideas — in English, Hindi or French.',
        ],
      },
      {
        heading: 'Achievements',
        paragraphs: [
          'Merit Scholarship recipient, Thapar Institute of Engineering & Technology (Summer Semester 2026–27).',
          'Gold Medalist (Academic Scholar) at Delhi Public School, for academic excellence seven years in a row (Grades 5–12).',
        ],
      },
      {
        heading: 'My Hobbies',
        paragraphs: [
          "Outside of code and study, I'm usually either on a court or building something from scratch (and sleeping ofc). I love playing badminton and shooting hoops to stay active, and off the court I unwind by sculpting relief pieces and tinkering with emerging tech, 3D tools, and whatever new idea pulls me down a rabbit hole next.",
        ],
        figure: { image: '/Arts/receiving award.jpeg', caption: '1st prize for relief sculpture, Kala Sangam, Apeejay' },
      },
    ],
    outro: "Thanks for reading about me! I hope you enjoy exploring the rest of the room — and stepping outside, too. Not everything in here is just for show.",
  },

  // ---- Experience (newest first; add as many as you like) ----
  // url: '' → urlLabel shows as plain text (no link)
  experience: [
    {
      title: 'Girl Up',
      role: 'Member',
      dates: 'Sept 2026 – Present',
      url: 'https://girlup.org',
      urlLabel: 'girlup.org',
      summary: 'A UN initiative for gender equality.',
      bullets: [
        'Part of a pan-India regional team working to empower, train and connect young women as leaders and advocates for gender equality.',
      ],
    },
    {
      title: 'The Catalyst',
      role: 'President',
      dates: 'Aug 2024 – Mar 2026',
      url: '',
      urlLabel: 'DPS R.K. Puram',
      summary: "The chemistry society of Delhi Public School, R.K. Puram.",
      bullets: [
        "Led the school's chemistry society, overseeing club direction, student coordination and academic initiatives.",
        'Managed club operations and worked with faculty advisors and members to plan and run society events and competitions.',
      ],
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
            title: 'Room Twin',
            meta: 'React · Three.js · React Three Fiber · Rapier · AutoCAD',
            description:
              "This website! A 1:1 digital twin of my hostel room, built from exact AutoCAD measurements. Flick the switches, crack the PIN-locked book, use the very computer you're on right now — then step outside, drive a golf cart around campus and plow through the giant physics letters.",
            url: '',
          },
        ],
      },
      {
        id: 'hardware',
        title: 'Hardware',
        subtitle: 'Things I built',
        icon: '🛠️',
        items: [
          {
            title: '[Project name]',
            meta: '[Parts / tools used]',
            description: '[What it does and how you built it.]',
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
