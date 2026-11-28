// Shared keyboard-key look for HUD buttons (ESC, speaker, …):
// slight rounding, thicker bottom "wall", presses down on click.
// Usage: <style>{KEYCAP_CSS}</style> once, then className="keycap" + your own position.

export const KEYCAP_SIZE = 52 // px, height (and width of square keys)
export const HUD_EDGE = 20 // px from the screen edge
export const HUD_GAP = 12 // px between keys

export const KEYCAP_CSS = `
.keycap {
  position: absolute;
  z-index: 200;
  height: ${KEYCAP_SIZE}px;
  min-width: ${KEYCAP_SIZE}px;
  padding: 0 14px 4px;
  box-sizing: border-box;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 6px;
  border: 1px solid rgba(255, 255, 255, 0.16);
  border-bottom-width: 5px;
  border-bottom-color: rgba(0, 0, 0, 0.55);
  background: linear-gradient(180deg, rgba(48, 49, 54, 0.92) 0%, rgba(22, 23, 26, 0.92) 100%);
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.14),
    0 8px 20px rgba(0, 0, 0, 0.45);
  color: rgba(245, 245, 245, 0.92);
  font-family: 'Amatic SC', cursive;
  font-weight: 700;
  font-size: 28px;
  line-height: 1;
  letter-spacing: 1px;
  cursor: pointer;
  transition: opacity 0.35s ease, transform 0.08s ease, border-bottom-width 0.08s ease;
}
.keycap:hover { background: linear-gradient(180deg, rgba(58, 59, 64, 0.94) 0%, rgba(28, 29, 33, 0.94) 100%); }
/* .is-pressed = same press animation, triggered from the keyboard (e.g. M for music) */
.keycap:active,
.keycap.is-pressed {
  transform: translateY(3px);
  border-bottom-width: 2px;
}
`
