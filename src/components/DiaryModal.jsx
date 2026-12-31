import { useEffect, useState } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'
import { DIARY_PAGES } from '../data/diaryPages'

/* Open black hardcover notebook (matches the desk diary): 2-page spread with a page-turn, modelled on SecretBookModal.
   Pages come from src/data/diaryPages.js (transparent iPad PNGs over cream paper). */

const FLIP_MS = 850
const LEATHER = '#1d1d1f' // matte black (was brown #4a301d)
const PAPER = '#f3e9d2'

export default function DiaryModal() {
  const isOpen = useElectricalStore((s) => s.isDiaryOpen)
  const closeDiary = useElectricalStore((s) => s.closeDiary)
  const [page, setPage] = useState(0) // spread index
  const [flip, setFlip] = useState(null) // { dir, frontIndex, backIndex }

  const totalSpreads = Math.ceil(DIARY_PAGES.length / 2)
  const canPrev = !flip && page > 0
  const canNext = !flip && page < totalSpreads - 1

  const close = () => {
    setPage(0)
    setFlip(null)
    closeDiary()
  }

  const startFlip = (dir) => {
    if (flip) return
    if (dir === 'next' && page < totalSpreads - 1) {
      setFlip({ dir, frontIndex: page * 2 + 1, backIndex: (page + 1) * 2 })
    } else if (dir === 'prev' && page > 0) {
      setFlip({ dir, frontIndex: page * 2, backIndex: page * 2 - 1 })
    }
  }

  // Escape closes, arrow keys turn pages
  useEffect(() => {
    if (!isOpen) return
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        setPage(0)
        setFlip(null)
        closeDiary()
      } else if (e.key === 'ArrowRight') startFlip('next')
      else if (e.key === 'ArrowLeft') startFlip('prev')
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  if (!isOpen) return null

  const isNext = flip?.dir === 'next'
  let leftIndex = page * 2
  let rightIndex = page * 2 + 1
  if (flip?.dir === 'next') rightIndex = (page + 1) * 2 + 1
  if (flip?.dir === 'prev') leftIndex = (page - 1) * 2

  return (
    <div
      onClick={close}
      style={{
        position: 'fixed',
        inset: 0,
        backgroundColor: 'rgba(0, 0, 0, 0.55)',
        backdropFilter: 'blur(5px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 1000,
      }}
    >
      <style>{FLIP_KEYFRAMES}</style>
      <div onClick={(e) => e.stopPropagation()} style={{ position: 'relative' }}>
        <button onClick={close} style={closeBtnStyle} aria-label="Close diary">
          ×
        </button>

        {/* Black hardcover */}
        <div
          style={{
            width: 'min(72vw, 840px)',
            aspectRatio: '1.42 / 1',
            maxHeight: '78vh',
            background: `radial-gradient(ellipse at 30% 25%, #2a2a2d 0%, ${LEATHER} 45%, #0f0f11 100%)`,
            borderRadius: '6px',
            padding: '16px 18px',
            boxSizing: 'border-box',
            display: 'flex',
            position: 'relative',
            boxShadow: '0 30px 70px rgba(0, 0, 0, 0.75), inset 0 0 18px rgba(0,0,0,0.7)',
          }}
        >
          <PaperEdge side="left" />

          {/* Spread + 3D stage for the page turn */}
          <div style={{ flex: 1, display: 'flex', position: 'relative', perspective: '2200px' }}>
            <Page index={leftIndex} side="left" style={{ flex: 1 }} nav={<NavButton label="← Prev" onClick={() => startFlip('prev')} disabled={!canPrev} />} />

            {/* Centre spine fold */}
            <div
              style={{
                width: '3px',
                background: 'linear-gradient(to right, #b9a47e, #2a2a2d, #b9a47e)',
                boxShadow: '0 0 16px rgba(0, 0, 0, 0.45)',
                zIndex: 5,
              }}
            />

            <Page index={rightIndex} side="right" style={{ flex: 1 }} nav={<NavButton label="Next →" onClick={() => startFlip('next')} disabled={!canNext} alignEnd />} />

            {flip && (
              <div
                onAnimationEnd={(e) => {
                  if (e.animationName === 'diaryFlipNext' || e.animationName === 'diaryFlipPrev') {
                    setPage((p) => (isNext ? p + 1 : p - 1))
                    setFlip(null)
                  }
                }}
                style={{
                  position: 'absolute',
                  top: 0,
                  bottom: 0,
                  ...(isNext
                    ? { left: 'calc(50% + 1.5px)', right: 0, transformOrigin: '-1.5px 50%' }
                    : { left: 0, right: 'calc(50% + 1.5px)', transformOrigin: 'calc(100% + 1.5px) 50%' }),
                  transformStyle: 'preserve-3d',
                  animation: `${isNext ? 'diaryFlipNext' : 'diaryFlipPrev'} ${FLIP_MS}ms cubic-bezier(0.645, 0.045, 0.355, 1) forwards`,
                  zIndex: 10,
                }}
              >
                <Page index={flip.frontIndex} side={isNext ? 'right' : 'left'} style={faceStyle} shade={isNext ? 'to right' : 'to left'} nav={<NavButton label="·" hidden />} />
                <Page
                  index={flip.backIndex}
                  side={isNext ? 'left' : 'right'}
                  style={{ ...faceStyle, transform: 'rotateY(180deg)' }}
                  shade={isNext ? 'to left' : 'to right'}
                  nav={<NavButton label="·" hidden />}
                />
              </div>
            )}
          </div>

          <PaperEdge side="right" />
        </div>
      </div>
    </div>
  )
}

function PaperEdge({ side }) {
  const left = side === 'left'
  return (
    <div
      style={{
        width: '8px',
        background: `repeating-linear-gradient(${left ? 'to right' : 'to left'}, #dccdaa 0px, #dccdaa 1px, #f1e6cc 2px, #cdbd96 3px)`,
        borderRadius: left ? '3px 0 0 3px' : '0 3px 3px 0',
        boxShadow: `inset ${left ? 2 : -2}px 0 4px rgba(0,0,0,0.25)`,
      }}
    />
  )
}

function Page({ index, side, style, nav, shade }) {
  const isLeft = side === 'left'
  const entry = DIARY_PAGES[index]
  return (
    <div
      style={{
        position: 'relative',
        minWidth: 0,
        overflow: 'hidden',
        boxSizing: 'border-box',
        padding: '18px 22px 14px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'flex-end',
        // Warm cream paper: soft vignette + fold shadow toward the spine
        background: [
          'radial-gradient(ellipse at 50% 45%, rgba(255, 250, 238, 0.6) 0%, rgba(255, 250, 238, 0) 60%)',
          `radial-gradient(ellipse at 50% 50%, ${PAPER} 55%, #e4d6b6 100%)`,
        ].join(', '),
        ...style,
      }}
    >
      {/* Paper grain */}
      <div style={grainStyle} />

      {entry?.handwritingImage && (
        <img
          src={entry.handwritingImage}
          alt={entry.alt}
          draggable={false}
          // Full-bleed: a full page exported from the blank-page.png template lines up exactly;
          // a transparent ink-only PNG of the same size works too
          style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover', pointerEvents: 'none' }}
        />
      )}

      {/* Spine fold shadow, drawn over the paper AND any pasted page image */}
      <div
        style={{
          position: 'absolute',
          inset: 0,
          pointerEvents: 'none',
          background: `linear-gradient(${isLeft ? 'to left' : 'to right'}, rgba(120, 90, 50, 0.22) 0%, rgba(120, 90, 50, 0) 9%)`,
        }}
      />

      {/* Prev / Next in the outer bottom corners, page number centred */}
      <div style={{ position: 'relative', display: 'flex', alignItems: 'flex-end', justifyContent: isLeft ? 'flex-start' : 'flex-end' }}>
        {nav}
        {entry && (
          <span
            style={{
              position: 'absolute',
              left: '50%',
              bottom: '6px',
              transform: 'translateX(-50%)',
              fontFamily: 'Georgia, serif',
              fontSize: '11px',
              color: '#8a7656',
              opacity: 0.8,
            }}
          >
            {entry.pageNumber}
          </span>
        )}
      </div>

      {shade && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `linear-gradient(${shade}, rgba(30,20,10,0.35), rgba(30,20,10,0.05))`,
            opacity: 0,
            animation: `diaryShade ${FLIP_MS}ms ease-in-out`,
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  )
}

function NavButton({ label, onClick, disabled, hidden }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || hidden}
      tabIndex={hidden ? -1 : undefined}
      style={{
        background: 'transparent',
        border: 'none',
        color: '#000000',
        fontFamily: "'Amatic SC', cursive",
        fontWeight: 700,
        fontSize: '24px',
        lineHeight: 1,
        cursor: disabled ? 'default' : 'pointer',
        opacity: disabled ? 0.3 : 1,
        padding: '4px 0',
        visibility: hidden ? 'hidden' : 'visible',
      }}
    >
      {label}
    </button>
  )
}

const FLIP_KEYFRAMES = `
@keyframes diaryFlipNext { from { transform: rotateY(0deg); } to { transform: rotateY(-180deg); } }
@keyframes diaryFlipPrev { from { transform: rotateY(0deg); } to { transform: rotateY(180deg); } }
@keyframes diaryShade { 0% { opacity: 0; } 50% { opacity: 1; } 100% { opacity: 0; } }
`

const faceStyle = {
  position: 'absolute',
  inset: 0,
  backfaceVisibility: 'hidden',
  WebkitBackfaceVisibility: 'hidden',
}

// Very fine paper fibre noise (SVG turbulence, tiled)
const grainStyle = {
  position: 'absolute',
  inset: 0,
  pointerEvents: 'none',
  opacity: 0.18,
  mixBlendMode: 'multiply',
  backgroundImage:
    "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='160' height='160'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 0.45  0 0 0 0 0.36  0 0 0 0 0.22  0 0 0 0.55 0'/></filter><rect width='100%' height='100%' filter='url(%23n)'/></svg>\")",
}

// Plain × like the achievements panel, just off the book's top-right corner (2026-12-31, Vibhu;
// was a dark round button with ✕)
const closeBtnStyle = {
  position: 'absolute',
  top: '-34px',
  right: '-8px',
  width: '32px',
  height: '32px',
  background: 'transparent',
  border: 'none',
  color: 'rgba(242, 238, 232, 0.8)',
  fontSize: '28px',
  lineHeight: 1,
  cursor: 'pointer',
  zIndex: 20,
}
