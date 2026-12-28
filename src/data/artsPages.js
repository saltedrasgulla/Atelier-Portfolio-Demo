// Book 3 "ARTS" — page content (2026-12-27, copy from the planning chat).
// Rendered by BookPageContent.jsx: headings in Amatic SC Bold, everything else in Arial.
// One entry per page (2 pages per spread). Blocks stack top → bottom:
//   heading · label (small caps line) · text (string or paragraphs) · quote · note (margin note)
//   photos { items: [{ src, caption, position }], dir: 'row' | 'column' } — fills the free space;
//          src: null → an empty frame marked "photo soon" (drop the picture in public/Arts/ and set src)
//   feature { src, position } — one big tilted photo in an ivory frame
//   caption (lines) · strip (milestones, hairline above) · spacer (pushes the rest down) · footer
// `align: 'center'` centres the whole page.

export const ARTS_PAGES = [
  // Spread 1 — Title & Origin
  {
    align: 'center',
    blocks: [
      { kind: 'spacer' },
      { kind: 'title', text: 'ARTS' },
      { kind: 'text', text: 'Pencil, Pastel, Clay — & Everything Before the Code' },
      { kind: 'quote', text: 'Art makes us human' },
      { kind: 'spacer' },
      { kind: 'footer', text: 'A short visual archive' },
    ],
  },
  {
    blocks: [
      { kind: 'heading', text: 'BEFORE THE SCREEN' },
      {
        kind: 'text',
        text: [
          'I’ve loved making things with my hands for as long as I can remember. It started with messy pencil sketches and moulding random bits of clay dough into whatever popped into my head.',
          'Over the years, that habit never really left — it just changed mediums.',
        ],
      },
      { kind: 'spacer' },
      { kind: 'strip', items: ['100+ competitions won', '6+ mediums', '5–6 yrs in relief sculpture'] },
    ],
  },

  // Spread 2 — Paper & Graphite
  {
    blocks: [
      { kind: 'heading', text: 'LINES FIRST' },
      {
        kind: 'text',
        text: 'Drawing and sketching came before everything else — learning to really look at proportions, edges, and shadow before worrying about color.',
      },
      { kind: 'photos', items: [{ src: null, caption: 'Graphite study' }] },
    ],
  },
  {
    blocks: [
      {
        kind: 'photos',
        dir: 'column',
        items: [
          { src: null, caption: 'Sketch' },
          { src: null, caption: 'Sketch' },
        ],
      },
      { kind: 'note', text: 'Still my favorite way to test an idea before building it.' },
    ],
  },

  // Spread 3 — Color & Character
  {
    blocks: [
      { kind: 'heading', text: 'PIGMENT & MESS' },
      {
        kind: 'text',
        text: 'Once I got comfortable with line work, I chased color and texture — heavy layering with oil pastels, softer gradients and atmosphere with soft pastels.',
      },
      {
        kind: 'photos',
        items: [
          { src: null, caption: 'Oil pastel' },
          { src: null, caption: 'Soft pastel' },
        ],
      },
    ],
  },
  {
    blocks: [
      { kind: 'heading', text: 'EXAGGERATING THE GOOD STUFF' },
      {
        kind: 'text',
        text: 'Caricatures taught me something technical rules can’t — how to push expression, strip away the boring parts, and keep a face unmistakably alive in a few strokes.',
      },
      { kind: 'photos', items: [{ src: null, caption: 'Caricature' }] },
    ],
  },

  // Spread 4 — Relief Sculptures (the centrepiece: 2D paper → 3D form)
  {
    blocks: [
      { kind: 'heading', text: 'RELIEF SCULPTURE' },
      { kind: 'label', text: 'Last 5–6 years' },
      {
        kind: 'text',
        text: 'For the past five to six years, relief sculpture has been my favorite medium. Working in raised layers forces you to think in depth, planes, and real shadow — almost halfway between painting and architecture.',
      },
      { kind: 'photos', items: [{ src: null, caption: 'Relief sculpture' }] },
    ],
  },
  {
    blocks: [
      {
        kind: 'photos',
        dir: 'column',
        items: [
          { src: null, caption: 'Relief sculpture' },
          { src: null, caption: 'Close-up · texture & depth' },
        ],
      },
    ],
  },

  // Spread 5 — The Stage Moment & Full Circle
  {
    align: 'center',
    blocks: [
      {
        kind: 'feature',
        src: '/Arts/receiving award.jpeg',
        position: 'center 20%',
        alt: 'Vibhu receiving 1st prize for relief sculpture at Kala Sangam, Apeejay',
      },
      { kind: 'caption', lines: ['1st Prize · Relief Sculpture', 'Kala Sangam, Apeejay'] },
      {
        kind: 'note',
        text: 'Out of 100+ art competitions over the years, this one still sits at the top — walking up on stage for a relief sculpture I poured hours into.',
      },
    ],
  },
  {
    blocks: [
      { kind: 'heading', text: 'CLAY TO CODE' },
      {
        kind: 'text',
        text: [
          'People sometimes ask how someone who spent years sketching, sculpting, and entering art competitions ended up building 3D websites in React and Three.js.',
          'To me, it’s the same instinct with different tools — shaping light, balancing form, and making something people actually want to linger inside.',
        ],
      },
      { kind: 'spacer' },
      { kind: 'footer', text: 'End of archive — still making things.' },
    ],
  },
]
