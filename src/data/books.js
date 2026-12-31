// Shelf books in the right cupboard partition, referred to by number.
// Seen from the room, left → right: Book 1 (blue) · Book 2 (orange) · Book 3 (red) — all standing
// Back to blue / orange / red on 2026-12-31 (Vibhu), then softened the same day to elegant dusty pastels of the same
// hues, the red matched to the SHARAM aati NAHi poster's #C6555B (were #4D5E8A / #D85B0A / #A11A23). From 2026-12-29 to 12-31 they were pastels from
// his paperback-spine photo — mint #B0D0C0 / mustard #EACB6C / coral #EBA78E, black titles, camel #9c7650 bands.
//   Book 1 — blue "CHILDHOOD" (PIN-locked, childhood photos) — left
//   Book 2 — orange "BYSHAS", no content yet (COMING SOON) — middle
//   Book 3 — red "ARTS", 10 pages of art story (src/data/artsPages.js) — right
// `titleColor` defaults to cream; `titleFont` picks a spine font from ShelfBook's WEB_TITLE_FONTS (default Amatic SC). `bandColor` (optional) colours the raised spine bands; without it they're cloth. `pin: null` opens straight to the pages. `photos` fill the pages in order;
// pages beyond the photos are blank. `pageCount` = total pages (keep it even). `pages` = text pages
// (headings + copy + photo frames, BookPageContent.jsx) instead of photos; `paper` = page colours.
import { ARTS_PAGES } from './artsPages'

export const BOOKS = {
  1: {
    id: 1,
    spineTitle: 'CHILDHOOD',
    titleFont: 'khand', // Khand Bold on all three spines (2026-12-31; was Amatic SC)
    cloth: '#6E87B8', // 3D cover cloth: dusty pastel blue (was #4D5E8A; #7D8FB5 read grey in the warm light); cream title
    clothDark: '#3f4a63', // hinge grooves
    clothGlow: '#10141e', // emissive lift
    modalCover: 'linear-gradient(145deg, #6E87B8 0%, #526a96 100%)',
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
    titleFont: 'khand',
    titleColor: '#ffffff',
    cloth: '#E29462', // soft apricot orange (was #D85B0A)
    clothDark: '#7a4524',
    clothGlow: '#24140a',
    modalCover: 'linear-gradient(145deg, #E29462 0%, #c2744a 100%)',
    pin: null,
    photos: [],
    // No content yet: one spread with COMING SOON on the first page (2026-12-31; was 8 blank pages)
    pages: [{ align: 'center', blocks: [{ kind: 'spacer' }, { kind: 'title', text: 'COMING SOON' }, { kind: 'spacer' }] }, { blocks: [] }],
    pageCount: 2,
    zOffset: 0, // middle
  },
  3: {
    id: 3,
    spineTitle: 'ARTS',
    titleFont: 'khand',
    titleColor: '#ffffff',
    cloth: '#C6555B', // dusty rose red, the poster's background (public/posters/2.jpg; was #A11A23)
    clothDark: '#6a2a2e',
    clothGlow: '#22090b',
    modalCover: 'linear-gradient(145deg, #C6555B 0%, #9e3f45 100%)',
    pin: null,
    photos: [],
    pages: ARTS_PAGES,
    paper: ['#e4ded2', '#efebe2', '#f2eee6', '#d2cbbd'], // unlined warm off-white gallery paper
    pageCount: 10,
    zOffset: -0.038, // viewer's right (-Z), standing again since 2026-12-31 (Vibhu); 2026-12-29 → 31 it lay
    // flat in the gap left of Book 1 (zOffset 0.17 + lieFlat: true — ShelfBook still supports lieFlat)
  },
}
