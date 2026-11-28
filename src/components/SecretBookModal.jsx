import { useState } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'

const CORRECT_PIN = '2008'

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
  '/book/pic9.jpeg',
]

export default function SecretBookModal() {
  const { isBookOpen, closeBook } = useElectricalStore()
  const [pin, setPin] = useState('')
  const [unlocked, setUnlocked] = useState(false)
  const [error, setError] = useState(false)
  const [page, setPage] = useState(0)

  if (!isBookOpen) return null

  const totalSpreads = Math.ceil(PHOTOS.length / 2)
  const leftPhoto = PHOTOS[page * 2]
  const rightPhoto = PHOTOS[page * 2 + 1]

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
                fontSize: '24px',
                letterSpacing: '10px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontFamily: 'Georgia, serif',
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
              background: 'linear-gradient(145deg, #1b2b44 0%, #101b2d 100%)',
              borderRadius: '10px',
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
                  'repeating-linear-gradient(to right, #d8c7a8 0px, #d8c7a8 1px, #efe2c8 2px, #c9b592 3px)',
                borderRadius: '4px 0 0 4px',
                boxShadow: 'inset 2px 0 4px rgba(0,0,0,0.25)',
              }}
            />

            {/* Left Cream Page */}
            <div
              style={{
                flex: 1,
                background:
                  'linear-gradient(to right, #e8d8b9 0%, #f5ebd4 12%, #f7eed9 82%, #cbb896 100%)',
                padding: '24px 26px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                color: '#4a3d2d',
                fontFamily: 'Georgia, serif',
                boxShadow: 'inset 8px 0 18px rgba(120, 95, 60, 0.14)',
                overflow: 'hidden',
              }}
            >
              <div style={{ fontSize: '13px', opacity: 0.6 }}>Page {page * 2 + 1}</div>

              <div style={photoFrameStyle}>
                {leftPhoto && (
                  <img
                    src={leftPhoto}
                    alt={`Memory ${page * 2 + 1}`}
                    style={photoImgStyle}
                  />
                )}
              </div>

              <button
                onClick={() => setPage((p) => Math.max(0, p - 1))}
                disabled={page === 0}
                style={navBtnStyle(page === 0)}
              >
                ← Prev
              </button>
            </div>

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

            {/* Right Cream Page */}
            <div
              style={{
                flex: 1,
                background:
                  'linear-gradient(to left, #e8d8b9 0%, #f5ebd4 12%, #f7eed9 82%, #cbb896 100%)',
                padding: '24px 26px',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'space-between',
                color: '#4a3d2d',
                fontFamily: 'Georgia, serif',
                boxShadow: 'inset -8px 0 18px rgba(120, 95, 60, 0.14)',
                overflow: 'hidden',
              }}
            >
              <div style={{ fontSize: '13px', opacity: 0.6, textAlign: 'right' }}>
                Page {page * 2 + 2}
              </div>

              <div style={photoFrameStyle}>
                {rightPhoto && (
                  <img
                    src={rightPhoto}
                    alt={`Memory ${page * 2 + 2}`}
                    style={photoImgStyle}
                  />
                )}
              </div>

              <button
                onClick={() => setPage((p) => Math.min(totalSpreads - 1, p + 1))}
                disabled={page >= totalSpreads - 1}
                style={{ ...navBtnStyle(page >= totalSpreads - 1), alignSelf: 'flex-end' }}
              >
                Next →
              </button>
            </div>

            {/* Right Stacked Paper Edge */}
            <div
              style={{
                width: '10px',
                height: '100%',
                background:
                  'repeating-linear-gradient(to left, #d8c7a8 0px, #d8c7a8 1px, #efe2c8 2px, #c9b592 3px)',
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

const photoFrameStyle = {
  flex: 1,
  minHeight: 0,
  margin: '14px 0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
}

const photoImgStyle = {
  maxWidth: '100%',
  maxHeight: '100%',
  objectFit: 'contain',
  borderRadius: '3px',
  padding: '6px',
  background: '#fdfaf3',
  boxShadow: '0 4px 14px rgba(60, 42, 20, 0.28)',
}

function keyStyle(bg) {
  return {
    height: '58px',
    background: bg,
    border: '1.5px solid rgba(255, 255, 255, 0.35)',
    borderRadius: '8px',
    color: '#ffffff',
    fontSize: '26px',
    fontFamily: 'Georgia, serif',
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
    color: '#5c4b37',
    fontFamily: 'Georgia, serif',
    fontSize: '14px',
    cursor: disabled ? 'default' : 'pointer',
    opacity: disabled ? 0.3 : 0.85,
    padding: '4px 0',
  }
}
