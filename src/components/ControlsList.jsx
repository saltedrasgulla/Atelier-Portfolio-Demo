import { useState } from 'react'
import { CONTROLS } from '../data/infoBoxes'
import ControlsFigures from './ControlsFigures'

// Two-column "what you do → what happens" list inside the Info box, split into slides
// (Prev / Next); the first slide is the Screen 5 figures (zoom, pan, click). The box unmounts when closed, so it always reopens on the first slide.
const navBtn = (disabled) => ({
  background: 'none',
  border: '1px solid rgba(255, 255, 255, 0.28)',
  borderRadius: '2px',
  color: '#ffffff',
  fontFamily: '"Amatic SC", cursive, sans-serif',
  fontWeight: 700,
  fontSize: '22px',
  letterSpacing: '2px',
  padding: '2px 16px',
  cursor: disabled ? 'default' : 'pointer',
  opacity: disabled ? 0.3 : 1,
})

export default function ControlsList() {
  const [page, setPage] = useState(0)
  const slides = CONTROLS.slides
  const slide = slides[page]
  const last = slides.length - 1

  return (
    <div>
      {slide.figures ? (
        <div style={{ maxHeight: '52vh', overflowY: 'auto' }}>
          <ControlsFigures />
        </div>
      ) : (
        <>
          <div style={{ fontSize: '12px', letterSpacing: '0.2em', textTransform: 'uppercase', color: 'rgba(255, 255, 255, 0.5)', marginBottom: '12px' }}>
            {slide.heading}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '10px 24px', fontSize: '15px', lineHeight: 1.4 }}>
            {slide.items.map(([action, effect]) => (
              <div key={action} style={{ display: 'contents' }}>
                <span style={{ fontWeight: 700, color: '#ffffff' }}>{action}</span>
                <span style={{ color: 'rgba(255, 255, 255, 0.75)' }}>{effect}</span>
              </div>
            ))}
          </div>
        </>
      )}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '20px' }}>
        <button style={navBtn(page === 0)} disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
          ← Prev
        </button>
        <span style={{ fontSize: '13px', color: 'rgba(255, 255, 255, 0.5)' }}>
          {page + 1} / {slides.length}
        </span>
        <button style={navBtn(page === last)} disabled={page === last} onClick={() => setPage((p) => p + 1)}>
          Next →
        </button>
      </div>
    </div>
  )
}
