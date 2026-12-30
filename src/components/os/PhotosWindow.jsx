import { useEffect, useRef, useState } from 'react'
import { useElectricalStore } from '../../store/useElectricalStore'

// The "sem1pics" desktop folder: thumbnails → click one to view it big, ← / ✕ to go back.
// In the photo view: ‹ › buttons, ← → arrow keys (while zoomed into the monitor, like the
// book) or a swipe move to the previous / next photo. Like the book it stops at the ends:
// no going back from the first photo or on from the last (that arrow is dimmed).
// Files live in public/sem1 pics/ (folder name has a space → %20 in the URL). Add more here.
const PHOTOS = [
  { name: '1.jpeg', src: '/sem1%20pics/1.jpeg' },
  { name: '2.png', src: '/sem1%20pics/2.png' },
  { name: '3.jpeg', src: '/sem1%20pics/3.jpeg' },
  { name: '4.jpeg', src: '/sem1%20pics/4.jpeg' },
  { name: '5.jpeg', src: '/sem1%20pics/5.jpeg' },
]

const stop = (e) => e.stopPropagation()
const SWIPE_PX = 40
const THUMB_BOX = 76 // px: a folder thumbnail's longer side (was 64)

// New photo slides in from the side you're moving towards
const SLIDE_CSS = `
@keyframes pw-in-next { from { opacity: 0; transform: translateX(28px); } to { opacity: 1; transform: none; } }
@keyframes pw-in-prev { from { opacity: 0; transform: translateX(-28px); } to { opacity: 1; transform: none; } }
.pw-arrow { opacity: 0.7; transition: opacity 0.15s ease, background 0.15s ease; }
.pw-arrow:disabled { opacity: 0.2; cursor: default; }
.pw-arrow:not(:disabled):hover, .pw-arrow:not(:disabled):focus-visible { opacity: 1; background: rgba(255,255,255,0.08); outline: none; }
`

function Chevron({ dir }) {
  return (
    <svg width="10" height="22" viewBox="0 0 14 30" aria-hidden>
      <polyline
        points={dir === 'prev' ? '12,2 2,15 12,28' : '2,2 12,15 2,28'}
        fill="none"
        stroke="#ffffff"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

const btn = {
  background: 'none',
  border: 'none',
  color: '#ffffff',
  cursor: 'pointer',
  font: 'inherit',
  fontSize: '13px',
  padding: '0 4px',
}

export default function PhotosWindow({ title, onClose }) {
  const [viewing, setViewing] = useState(null) // index into PHOTOS, or null = folder view
  const [slide, setSlide] = useState(null) // 'next' | 'prev' — direction of the last move
  const swipeX = useRef(null)
  const photo = viewing === null ? null : PHOTOS[viewing]
  const many = PHOTOS.length > 1

  // Move one photo; does nothing past the first / last (like the book)
  const go = (step) => {
    const next = viewing + step
    if (next < 0 || next >= PHOTOS.length) return
    setSlide(step > 0 ? 'next' : 'prev')
    setViewing(next)
  }
  const canPrev = viewing !== null && viewing > 0
  const canNext = viewing !== null && viewing < PHOTOS.length - 1
  const open = (i) => {
    setSlide(null)
    setViewing(i)
  }

  // ← → keys, like the book — only while viewing a photo and zoomed into the monitor
  const isViewing = viewing !== null
  useEffect(() => {
    if (!isViewing || !many) return
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return
      if (useElectricalStore.getState().cameraMode !== 'MONITOR_FOCUS') return
      e.preventDefault()
      const step = e.key === 'ArrowRight' ? 1 : -1
      const next = viewing + step
      if (next < 0 || next >= PHOTOS.length) return
      setSlide(step > 0 ? 'next' : 'prev')
      setViewing(next)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isViewing, many, viewing])

  const arrow = (dir) => ({
    position: 'absolute',
    top: '50%',
    [dir === 'prev' ? 'left' : 'right']: '6px',
    transform: 'translateY(-50%)',
    padding: '10px 8px',
    background: 'none',
    border: 'none',
    borderRadius: '4px',
    cursor: 'pointer',
    lineHeight: 0,
  })

  return (
    <div
      onClick={stop}
      style={{
        position: 'absolute', top: '30px', left: '110px', width: '520px', height: '340px',
        background: 'rgba(20, 20, 25, 0.88)', backdropFilter: 'blur(10px)',
        border: '1px solid rgba(255,255,255,0.15)', borderRadius: '6px', // was 8 (Vibhu: a little less round)
        boxShadow: '0 12px 32px rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column', zIndex: 10,
        cursor: 'default', overflow: 'hidden',
      }}
    >
      {/* Title bar (slim — Vibhu: more room for the photos) */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '6px',
        padding: '3px 10px', borderBottom: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)',
      }}>
        {photo && (
          <button onClick={() => setViewing(null)} title="Back to folder" style={btn}>←</button>
        )}
        <span style={{ flex: 1, fontSize: '10.8px', fontWeight: 400, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {photo ? `${title} › ${photo.name}` : title}
        </span>
        <button
          onClick={(e) => {
            e.stopPropagation()
            onClose()
          }}
          style={{ ...btn, color: '#ff4d4f', fontSize: '14px', fontWeight: 'bold' }}
        >
          ✕
        </button>
      </div>

      {photo ? (
        // Single photo, fitted inside the window; ‹ › at the sides, swipe to move
        <div
          onPointerDown={(e) => (swipeX.current = e.clientX)}
          onPointerUp={(e) => {
            if (swipeX.current === null || !many) return
            const dx = e.clientX - swipeX.current
            swipeX.current = null
            if (Math.abs(dx) > SWIPE_PX) go(dx < 0 ? 1 : -1)
          }}
          style={{
            position: 'relative', flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center',
            padding: many ? '10px 36px' : '10px', background: 'rgba(0,0,0,0.35)', touchAction: 'pan-y',
          }}
        >
          <style>{SLIDE_CSS}</style>
          <img
            key={photo.src}
            src={photo.src}
            alt={photo.name}
            draggable={false}
            style={{
              maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', boxShadow: '0 4px 16px rgba(0,0,0,0.5)',
              animation: slide ? `pw-in-${slide} 0.22s ease-out` : 'none',
            }}
          />
          {many && (
            <>
              <button className="pw-arrow" style={arrow('prev')} onClick={() => go(-1)} disabled={!canPrev} aria-label="Previous photo" title="Previous (←)">
                <Chevron dir="prev" />
              </button>
              <button className="pw-arrow" style={arrow('next')} onClick={() => go(1)} disabled={!canNext} aria-label="Next photo" title="Next (→)">
                <Chevron dir="next" />
              </button>
            </>
          )}
        </div>
      ) : (
        // Folder view, like Explorer's icons (Vibhu's reference): small thumbnails in their own shape
        // (portrait / landscape), fitted into the same box and standing on its bottom edge, names under
        // them — a teaser, so you open a photo to really see it
        <div style={{ flex: 1, minHeight: 0, overflow: 'auto', padding: '14px 16px', display: 'grid', gridTemplateColumns: `repeat(auto-fill, ${THUMB_BOX + 12}px)`, alignContent: 'start', gap: '4px' }}>
          {PHOTOS.map((p, i) => (
            <div
              key={p.src}
              onClick={() => open(i)}
              onMouseOver={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.1)')}
              onMouseOut={(e) => (e.currentTarget.style.background = 'transparent')}
              style={{ padding: '6px 4px', cursor: 'pointer', textAlign: 'center', fontSize: '10.5px', lineHeight: 1.2 }}
            >
              <div style={{ height: `${THUMB_BOX}px`, display: 'flex', alignItems: 'flex-end', justifyContent: 'center', marginBottom: '3px' }}>
                <img
                  src={p.src}
                  alt={p.name}
                  draggable={false}
                  style={{ maxWidth: `${THUMB_BOX}px`, maxHeight: `${THUMB_BOX}px`, display: 'block', boxShadow: '0 1px 3px rgba(0,0,0,0.55)' }}
                />
              </div>
              {/* a block with the item's own small line height: an inline span sat on the window font's taller line */}
              <div>{p.name}</div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
