import { useWorldStore } from '../store/useWorldStore'

/* Fetches every web font in src/fonts.css and then marks the 'fonts' boot part, so the boot
   loader doesn't hand over to the START screen with fallback fonts on a slow network. Gives up
   after MAX_WAIT_MS: the loader goes on anyway and the fonts swap in whenever they land
   (font-display: swap). Called once, from BootOverlay. */

const MAX_WAIT_MS = 8000

// One entry per file (the variable Nunito / JetBrains Mono files cover both of their weights)
const FACES = [
  "400 1em 'Amatic SC'",
  "700 1em 'Amatic SC'",
  "500 1em 'Dosis'",
  "700 1em 'Dosis'",
  "400 1em 'IBM Plex Serif'",
  "600 1em 'IBM Plex Serif'",
  "700 1em 'IBM Plex Serif'",
  "400 1em 'JetBrains Mono'",
  "400 1em 'Khand'",
  "700 1em 'Khand'",
  "700 1em 'Mountains of Christmas'",
  "600 1em 'Nunito'",
]

let started = false

export function loadWebFonts() {
  if (started) return
  started = true
  const done = () => useWorldStore.getState().markBootPart('fonts')
  if (!document.fonts?.load) {
    done()
    return
  }
  const all = Promise.allSettled(FACES.map((f) => document.fonts.load(f)))
  const cap = new Promise((resolve) => setTimeout(resolve, MAX_WAIT_MS))
  Promise.race([all, cap]).then(done)
}
