import { useEffect, useState } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'

const CORRECT_PIN = '2580'

// Update extensions (.jpg / .png / .webp) if needed
const PHOTOS = [
  '/book/pic1.jpeg',
  '/book/pic2.jpeg',
  '/book/pic3.jpeg',
  '/book/pic4.jpeg',
  '/book/pic5.jpeg',
  '/book/pic6.jpeg',
  '/book/pic7.jpeg',
  '/book/pic8.jpeg',
]

// Page paper: paper5 everywhere, except the first two pages use paper 10
const PAPERS = ['/book/paper/paper5.jpg', '/book/paper/paper 10.jpg']
const paperFor = (index) => (index < 2 ? PAPERS[1] : PAPERS[0])
const PAPER_FALLBACK = '#cfa465' // shown until a texture loads
const INK = '#3a2210' // sepia ink for the page labels
const INK_HALO = '0 0 6px rgba(240, 214, 160, 0.75)' // keeps ink readable on the burnt corners

export default function SecretBookModal() {
  const { isBookOpen, closeBook } = useElectricalStore()
  const [pin, setPin] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const [error, setError] = useState(false)
  const [page, setPage] = useState(0)
  const [flip, setFlip] = useState(null) // { dir: 'next' | 'prev', frontIndex, backIndex }

  // Physical keyboard → PIN keypad: digits (top row + numpad), Backspace, Enter
  useEffect(() => {
    if (!isBookOpen || unlocked) return
    const onKey = (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (/^[0-9]$/.test(e.key)) {
        e.preventDefault()
        setError(false)
        setPin((prev) => (prev.length >= 4 ? prev : prev + e.key))
      } else if (e.key === 'Backspace') {
        e.preventDefault()
        setError(false)
        setPin((prev) => prev.slice(0, -1))
      } else if (e.key === 'Enter') {
        // preventDefault also stops Enter from "clicking" a focused keypad button
        e.preventDefault()
        if (pin === CORRECT_PIN) {
          setUnlocked(true)
          setError(false)
        } else {
          setError(true)
          setPin('')
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [isBookOpen, unlocked, pin])

  // Warm the paper textures while the PIN screen is up, so pages never flash in
  useEffect(() => {
    if (!isBookOpen) return
    for (const src of PAPERS) new Image().src = encodeURI(src)
  }, [isBookOpen])

  if (!isBookOpen) return null

  const totalSpreads = Math.ceil(PHOTOS.length / 2)
  const isNext = flip?.dir === 'next'
  const canPrev = !flip && page > 0
  const canNext = !flip && page < totalSpreads - 1

  // What the static pages show. During a flip, the side being turned
  // already shows what will be revealed underneath the moving leaf.
  let leftIndex = page * 2
  let rightIndex = page * 2 + 1
  if (flip?.dir === 'next') rightIndex = (page + 1) * 2 + 1
  if (flip?.dir === 'prev') leftIndex = (page - 1) * 2

  const startFlip = (dir) => {
    if (flip) return
    if (dir === 'next' && page < totalSpreads - 1) {
      setFlip({ dir, frontIndex: page * 2 + 1, backIndex: (page + 1) * 2 })
    } else if (dir === 'prev' && page > 0) {
      setFlip({ dir, frontIndex: page * 2, backIndex: page * 2 - 1 })
    }
  }

  const finishFlip = () => {
    setPage((p) => (flip?.dir === 'next' ? p + 1 : p - 1))
    setFlip(null)
  }

  const handleDigit = (digit) => {
    if (pin.length >= 4) return
    setError(false)
    setPin((prev) => prev + digit)
  }

  const handleClear = () => {
    setPin('')
    setError(false)
  }

  const handleSubmit = () => {
    if (pin === CORRECT_PIN) {
      setUnlocked(true)
      setError(false)
    } else {
      setError(true)
      setPin('')
    }
  }

  const handleClose = () => {
    setPin('')
    setUnlocked(false)
    setError(false)
    setPage(0)
    setFlip(null)
    closeBook()
  }

  return (
    <div
      onClick={handleClose}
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
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        {/* Close Button */}
        <button
          onClick={handleClose}
          style={{
            position: 'absolute',
            top: '-14px',
            right: '-14px',
            width: '32px',
            height: '32px',
            borderRadius: '50%',
            border: '1px solid rgba(255,255,255,0.25)',
            background: 'rgba(20, 20, 24, 0.9)',
            color: '#fff',
            fontSize: '15px',
            cursor: 'pointer',
            zIndex: 20,
          }}
        >
          ✕
        </button>

        {!unlocked ? (
          /* ================= TRANSLUCENT DARK PIN KEYPAD ================= */
          <div
            style={{
              width: '360px',
              padding: '28px 24px 24px',
              background: 'rgba(20, 20, 22, 0.72)',
              backdropFilter: 'blur(14px)',
              WebkitBackdropFilter: 'blur(14px)',
              border: '1px solid rgba(255, 255, 255, 0.16)',
              borderRadius: '14px',
              boxShadow: '0 24px 60px rgba(0, 0, 0, 0.65)',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              gap: '20px',
              boxSizing: 'border-box',
            }}
          >
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(3, 64px)',
                gap: '10px',
              }}
            >
              {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((num) => (
                <button
                  key={num}
                  onClick={() => handleDigit(num)}
                  style={keyStyle('rgba(68, 68, 72, 0.78)')}
                >
                  {num}
                </button>
              ))}
              <button
                onClick={handleClear}
                style={keyStyle('rgba(16, 16, 18, 0.88)')}
              >
                ✕
              </button>
              <button
                onClick={() => handleDigit('0')}
                style={keyStyle('rgba(68, 68, 72, 0.78)')}
              >
                0
              </button>
              <button
                onClick={handleSubmit}
                style={keyStyle('rgba(16, 16, 18, 0.88)')}
              >
                ✓
              </button>
            </div>

            <div
              style={{
                width: '100%',
                height: '58px',
                background: 'rgba(42, 42, 46, 0.72)',
                border: `1.5px solid ${error ? 'rgba(255, 90, 90, 0.8)' : 'rgba(255, 255, 255, 0.32)'}`,
                borderRadius: '8px',
                color: error ? '#ff9999' : '#f5f5f5',
                fontSize: '32px',
                letterSpacing: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: KEYPAD_FONT,
                fontWeight: 700,
              }}
            >
              {error ? 'WRONG PIN' : pin}
            </div>
          </div>
        ) : (
          /* ================= REALISTIC OPEN BOOK ================= */
          <div
            style={{
              width: 'min(72vw, 840px)',
              aspectRatio: '1.45 / 1',
              maxHeight: '78vh',
              background: '#000000', // pure black cover (was navy, then dark brown)
              borderRadius: '4px', // crisp hardcover corners
              padding: '14px 16px',
              boxSizing: 'border-box',
              display: 'flex',
              position: 'relative',
              boxShadow: '0 30px 70px rgba(0, 0, 0, 0.75), inset 0 0 12px rgba(0,0,0,0.6)',
            }}
          >
            {/* Left Stacked Paper Edge */}
            <div
              style={{
                width: '10px',
                height: '100%',
                background:
                  'repeating-linear-gradient(to right, #a87a44 0px, #a87a44 1px, #d4ae74 2px, #94663a 3px)',
                borderRadius: '4px 0 0 4px',
                boxShadow: 'inset 2px 0 4px rgba(0,0,0,0.25)',
              }}
            />

            {/* Spread: left page + spine + right page (3D stage for the flip) */}
            <div
              style={{
                flex: 1,
                display: 'flex',
                position: 'relative',
                perspective: '2200px',
              }}
            >
              {/* Left page (static) */}
              <Page
                side="left"
                index={leftIndex}
                style={{ flex: 1 }}
                nav={
                  <NavButton
                    label="← Prev"
                    onClick={() => startFlip('prev')}
                    disabled={!canPrev}
                  />
                }
              />

              {/* Center Spine Crease */}
              <div
                style={{
                  width: '4px',
                  height: '100%',
                  background: 'linear-gradient(to right, #8a7558, #2b2118, #8a7558)',
                  boxShadow: '0 0 14px rgba(0, 0, 0, 0.45)',
                  zIndex: 5,
                }}
              />

              {/* Right page (static) */}
              <Page
                side="right"
                index={rightIndex}
                style={{ flex: 1 }}
                nav={
                  <NavButton
                    label="Next →"
                    onClick={() => startFlip('next')}
                    disabled={!canNext}
                    alignEnd
                  />
                }
              />

              {flip && (
                <>
                  {/* Soft shadow cast onto the page being revealed */}
                  <div
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      ...(isNext
                        ? { left: 'calc(50% + 2px)', right: 0 }
                        : { left: 0, right: 'calc(50% + 2px)' }),
                      background: `linear-gradient(${isNext ? 'to right' : 'to left'}, rgba(40,28,14,0.45), rgba(40,28,14,0) 70%)`,
                      opacity: 0,
                      animation: `bookShade ${FLIP_MS}ms ease-in-out`,
                      pointerEvents: 'none',
                      zIndex: 6,
                    }}
                  />

                  {/* The turning leaf */}
                  <div
                    onAnimationEnd={(e) => {
                      if (e.animationName === 'bookFlipNext' || e.animationName === 'bookFlipPrev') {
                        finishFlip()
                      }
                    }}
                    style={{
                      position: 'absolute',
                      top: 0,
                      bottom: 0,
                      ...(isNext
                        ? { left: 'calc(50% + 2px)', right: 0, transformOrigin: '-2px 50%' }
                        : { left: 0, right: 'calc(50% + 2px)', transformOrigin: 'calc(100% + 2px) 50%' }),
                      transformStyle: 'preserve-3d',
                      animation: `${isNext ? 'bookFlipNext' : 'bookFlipPrev'} ${FLIP_MS}ms cubic-bezier(0.645, 0.045, 0.355, 1) forwards`,
                      zIndex: 10,
                    }}
                  >
                    {/* Front face: the page currently being lifted */}
                    <Page
                      side={isNext ? 'right' : 'left'}
                      index={flip.frontIndex}
                      style={faceStyle}
                      shade={isNext ? 'to right' : 'to left'}
                      nav={<NavButton label={isNext ? 'Next →' : '← Prev'} hidden alignEnd={isNext} />}
                    />
                    {/* Back face: the page that lands on the other side */}
                    <Page
                      side={isNext ? 'left' : 'right'}
                      index={flip.backIndex}
                      style={{ ...faceStyle, transform: 'rotateY(180deg)' }}
                      shade={isNext ? 'to left' : 'to right'}
                      nav={<NavButton label={isNext ? '← Prev' : 'Next →'} hidden alignEnd={!isNext} />}
                    />
                  </div>
                </>
              )}
            </div>

            {/* Right Stacked Paper Edge */}
            <div
              style={{
                width: '10px',
                height: '100%',
                background:
                  'repeating-linear-gradient(to left, #a87a44 0px, #a87a44 1px, #d4ae74 2px, #94663a 3px)',
                borderRadius: '0 4px 4px 0',
                boxShadow: 'inset -2px 0 4px rgba(0,0,0,0.25)',
              }}
            />
          </div>
        )}
      </div>
    </div>
  )
}

const FLIP_MS = 850

// PIN keypad digits + display — Gaegu Bold (Google Fonts, OFL; loaded in index.html)
// Temporary: Amatic SC (same as the ESC keycap / book spine) until a final keypad font is chosen
const KEYPAD_FONT = "'Amatic SC', Georgia, serif"

const FLIP_KEYFRAMES = `
@keyframes bookFlipNext {
  from { transform: rotateY(0deg); }
  to   { transform: rotateY(-180deg); }
}
@keyframes bookFlipPrev {
  from { transform: rotateY(0deg); }
  to   { transform: rotateY(180deg); }
}
@keyframes bookShade {
  0%   { opacity: 0; }
  50%  { opacity: 1; }
  100% { opacity: 0; }
}
`

const faceStyle = {
  position: 'absolute',
  inset: 0,
  backfaceVisibility: 'hidden',
  WebkitBackfaceVisibility: 'hidden',
}

function Page({ side, index, style, nav, shade }) {
  const isLeft = side === 'left'
  const photo = PHOTOS[index]
  return (
    <div
      style={{
        // Aged paper + a soft gutter shadow toward the spine
        background: `linear-gradient(${isLeft ? 'to right' : 'to left'}, rgba(48, 26, 10, 0) 82%, rgba(48, 26, 10, 0.36) 100%), url("${encodeURI(paperFor(index))}") center / 100% 100% no-repeat, ${PAPER_FALLBACK}`,
        padding: '24px 26px',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'space-between',
        color: INK,
        fontFamily: 'Georgia, serif',
        overflow: 'hidden',
        boxSizing: 'border-box',
        minWidth: 0,
        ...style,
      }}
    >
      <div style={{ fontSize: '13px', opacity: 0.8, textShadow: INK_HALO, textAlign: isLeft ? 'left' : 'right' }}>
        Page {index + 1}
      </div>

      <div style={photoFrameStyle}>
        {photo && (
          // Polaroid glued in at a slight tilt; the thick bottom strip takes a caption
          <div style={{ ...polaroidStyle, transform: `rotate(${isLeft ? -1.2 : 1}deg)` }}>
            <img src={photo} alt={`Memory ${index + 1}`} style={photoImgStyle} />
            {CAPTIONS[index] && <div style={captionStyle}>{CAPTIONS[index]}</div>}
          </div>
        )}
      </div>

      {nav}

      {/* Darkening while the leaf is mid-turn */}
      {shade && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            background: `linear-gradient(${shade}, rgba(30,20,10,0.35), rgba(30,20,10,0.05))`,
            opacity: 0,
            animation: `bookShade ${FLIP_MS}ms ease-in-out`,
            pointerEvents: 'none',
          }}
        />
      )}
    </div>
  )
}

function NavButton({ label, onClick, disabled, hidden, alignEnd }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled || hidden}
      tabIndex={hidden ? -1 : undefined}
      style={{
        ...navBtnStyle(disabled),
        ...(alignEnd ? { alignSelf: 'flex-end' } : { alignSelf: 'flex-start' }),
        ...(hidden ? { visibility: 'hidden' } : {}),
      }}
    >
      {label}
    </button>
  )
}

const photoFrameStyle = {
  flex: 1,
  minHeight: 0,
  margin: '14px 0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  containerType: 'size', // lets the photo size itself to this box (cqw / cqh)
}

// Polaroid / scrapbook print: thin 6px sides + top, thick 34px bottom for a caption
const POLAROID_BOTTOM = 34

// Short handwritten captions under each photo (by page index); '' = none
const CAPTIONS = ['RUDOLF READY', 'THANDI THANDI HAWA', '', '', '', '', '', '']

const polaroidStyle = {
  position: 'relative',
  lineHeight: 0,
}

const photoImgStyle = {
  display: 'block',
  boxSizing: 'border-box',
  maxWidth: '96cqw', // a little room so the tilted corners never clip
  maxHeight: '96cqh',
  objectFit: 'contain',
  borderRadius: 0, // sharp corners, like real printed photos
  padding: `6px 6px ${POLAROID_BOTTOM}px`,
  background: '#111111', // black polaroid frame
  boxShadow: '0 6px 14px rgba(0, 0, 0, 0.35)',
}

const captionStyle = {
  position: 'absolute',
  left: '8px',
  right: '8px',
  bottom: 0,
  height: `${POLAROID_BOTTOM}px`,
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontFamily: "'Amatic SC', cursive",
  fontWeight: 700,
  fontSize: '20px',
  lineHeight: 1,
  color: '#ffffff',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
}


function keyStyle(bg) {
  return {
    height: '58px',
    background: bg,
    border: '1.5px solid rgba(255, 255, 255, 0.35)',
    borderRadius: '8px',
    color: '#ffffff',
    fontSize: '34px',
    fontFamily: KEYPAD_FONT,
    fontWeight: 700,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  }
}

function navBtnStyle(disabled) {
  return {
    background: 'transparent',
    border: 'none',
    // Black Amatic SC caps; a soft light halo keeps it readable on darker paper
    color: '#000000',
    textShadow: '0 0 6px rgba(240, 214, 160, 0.7)',
    fontFamily: "'Amatic SC', cursive",
    fontWeight: 700,
    textTransform: 'uppercase',
    letterSpacing: '1px',
    fontSize: '22px',
    lineHeight: 1,
    cursor: disabled ? 'default' : 'pointer',
    opacity: disabled ? 0.4 : 1,
    padding: '4px 0',
  }
}
