// Shelf books in the right cupboard partition, referred to by number.
// Seen from the room, left → right: Book 1 (blue) · Book 2 (orange) · Book 3 (red)
//   Book 1 — "CHILDHOOD" (navy, PIN-locked, childhood photos) — left
//   Book 2 — orange "BYSHAS", blank — middle
//   Book 3 — red "ARTS", 10 pages of art story (src/data/artsPages.js) — right
// `titleColor` defaults to cream. `pin: null` opens straight to the pages. `photos` fill the pages in order;
// pages beyond the photos are blank. `pageCount` = total pages (keep it even). `pages` = text pages
// (headings + copy + photo frames, BookPageContent.jsx) instead of photos; `paper` = page colours.
import { ARTS_PAGES } from './artsPages'

export const BOOKS = {
  1: {
    id: 1,
    spineTitle: 'CHILDHOOD',
    cloth: '#4D5E8A', // 3D cover cloth
    clothDark: '#262f45', // hinge grooves
    clothGlow: '#0e1220', // emissive lift
    modalCover: 'linear-gradient(145deg, #4D5E8A 0%, #34405f 100%)',
    pin: '2026', // the year on the desk diary's cover
    pinHint: 'look closely at the desk', // shown in the empty PIN box
    photos: [
      '/book/pic1.jpeg',
      '/book/pic2.jpeg',
      '/book/pic3.jpeg',
      '/book/pic4.jpeg',
      '/book/pic5.jpeg',
      '/book/pic6.jpeg',
      '/book/pic7.jpeg',
      '/book/pic8.jpeg',
    ],
    pageCount: 8,
    zOffset: 0.038, // along the shelf from the middle slot (z = -0.32); +Z = viewer's left
  },
  2: {
    id: 2,
    spineTitle: 'BYSHAS',
    titleColor: '#ffffff',
    cloth: '#D85B0A',
    clothDark: '#6c2e05',
    clothGlow: '#2a1004',
    modalCover: 'linear-gradient(145deg, #D85B0A 0%, #9a4107 100%)',
    pin: null,
    photos: [],
    pageCount: 8,
    zOffset: 0, // middle
  },
  3: {
    id: 3,
    spineTitle: 'ARTS',
    titleColor: '#ffffff',
    cloth: '#A11A23',
    clothDark: '#500d11',
    clothGlow: '#240406',
    modalCover: 'linear-gradient(145deg, #A11A23 0%, #6e1218 100%)',
    pin: null,
    photos: [],
    pages: ARTS_PAGES,
    paper: ['#e4ded2', '#efebe2', '#f2eee6', '#d2cbbd'], // unlined warm off-white gallery paper
    pageCount: 10,
    zOffset: -0.038, // viewer's right (-Z)
  },
}
