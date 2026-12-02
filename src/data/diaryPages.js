// Pages of the leather diary on the desk (DeskDiary.jsx → DiaryModal.jsx).
//
// HOW TO ADD HANDWRITTEN PAGES (iPad):
//   0. Template: public/diary/blank-page.png (1414 × 2000, A5 ratio, the diary's cream paper).
//      Import it into your iPad app as the page background and write on it.
//   1. Export each page as a PNG at the same size — either the whole page (cream included)
//      or ink only with a TRANSPARENT background; both line up (shown full-bleed).
//   2. Drop the files into  public/diary/  e.g. public/diary/page-1.png
//   3. Set that page's `handwritingImage` to the public path, e.g. '/diary/page-1.png'
//   4. Need more pages? Add more entries (keep the count even — the diary shows 2 per spread).
//
// `handwritingImage: null` shows a blank cream page.
export const DIARY_PAGES = [
  { pageNumber: 1, handwritingImage: null, alt: 'Diary entry page 1' },
  { pageNumber: 2, handwritingImage: '/diary/page%202.jpeg', alt: 'Dear Diary — Thursday, 6:32 pm IST: building my room twin' },
  { pageNumber: 3, handwritingImage: null, alt: 'Diary entry page 3' },
  { pageNumber: 4, handwritingImage: null, alt: 'Diary entry page 4' },
  { pageNumber: 5, handwritingImage: null, alt: 'Diary entry page 5' },
  { pageNumber: 6, handwritingImage: null, alt: 'Diary entry page 6' },
]
