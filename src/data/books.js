// Shelf books in the right cupboard partition, referred to by number.
// Seen from the room, left → right: Book 3 (coral, lying flat) · Book 1 (mint) · Book 2 (mustard) — standing
// Pastel cloth colours sampled from Vibhu's photo of pastel paperback spines, black titles (2026-12-29)
//   Book 1 — mint "CHILDHOOD" (PIN-locked, childhood photos) — left
//   Book 2 — mustard "BYSHAS", blank — middle
//   Book 3 — coral "ARTS", 10 pages of art story (src/data/artsPages.js) — lying flat, left of Book 1
// `titleColor` defaults to cream. `pin: null` opens straight to the pages. `photos` fill the pages in order;
// pages beyond the photos are blank. `pageCount` = total pages (keep it even). `pages` = text pages
// (headings + copy + photo frames, BookPageContent.jsx) instead of photos; `paper` = page colours.
import { ARTS_PAGES } from './artsPages'

export const BOOKS = {
  1: {
    id: 1,
    spineTitle: 'CHILDHOOD',
    titleColor: '#111111', // black on the pastels
    cloth: '#B0D0C0', // 3D cover cloth — pastel mint (was navy #4D5E8A)
    clothDark: '#5f7d70', // hinge grooves
    clothGlow: '#141c18', // emissive lift
    bandColor: '#9c7650', // raised spine bands — camel, so they stand out on the pastel (2026-12-29)
    modalCover: 'linear-gradient(145deg, #B0D0C0 0%, #8fb3a2 100%)',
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
    titleColor: '#111111',
    cloth: '#EACB6C', // pastel mustard (was orange #D85B0A)
    clothDark: '#8a7226',
    clothGlow: '#211a08',
    bandColor: '#9c7650',
    modalCover: 'linear-gradient(145deg, #EACB6C 0%, #d4b04c 100%)',
    pin: null,
    photos: [],
    pageCount: 8,
    zOffset: 0, // middle
  },
  3: {
    id: 3,
    spineTitle: 'ARTS',
    titleColor: '#111111',
    cloth: '#EBA78E', // pastel coral (was red #A11A23)
    clothDark: '#9a5a44',
    clothGlow: '#22140f',
    bandColor: '#9c7650',
    modalCover: 'linear-gradient(145deg, #EBA78E 0%, #d88b70 100%)',
    pin: null,
    photos: [],
    pages: ARTS_PAGES,
    paper: ['#e4ded2', '#efebe2', '#f2eee6', '#d2cbbd'], // unlined warm off-white gallery paper
    pageCount: 10,
    zOffset: 0.17, // lies flat in the gap between the divider and Book 1 (Vibhu, 2026-12-29; stood at -0.038, right of Book 2)
    lieFlat: true, // on its back cover, spine to the room (ShelfBook)
  },
}
