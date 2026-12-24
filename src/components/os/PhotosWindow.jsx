import { useState } from 'react'

// The "sem1pics" desktop folder: thumbnails → click one to view it big, ← / ✕ to go back.
// Files live in public/sem1 pics/ (folder name has a space → %20 in the URL). Add more here.
const PHOTOS = [
  { name: '1.jpeg', src: '/sem1%20pics/1.jpeg' },
  { name: '2.jpeg', src: '/sem1%20pics/2.jpeg' },
]

const stop = (e) => e.stopPropagation()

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
  const photo = viewing === null ? null : PHOTOS[viewing]

  return (
    <div
      onClick={stop}
      style={{
        position: 'absolute', top: '30px', left: '110px', width: '520px', height: '340px',
        background: 'rgba(20, 20, 25, 0.88)', backdropFilter: 'blur(10px)',
        border: '1px solid rgba(255,255,255,0.15)', borderRadius: '8px',
        boxShadow: '0 12px 32px rgba(0,0,0,0.5)', display: 'flex', flexDirection: 'column', zIndex: 10,
        cursor: 'default', overflow: 'hidden',
      }}
    >
      {/* Title bar */}
      <div style={{
        display: 'flex', alignItems: 'center', gap: '6px',
        padding: '8px 12px', borderBottom: '1px solid rgba(255,255,255,0.1)', background: 'rgba(255,255,255,0.05)',
      }}>
        {photo && (
          <button onClick={() => setViewing(null)} title="Back to folder" style={btn}>←</button>
        )}
        <span style={{ flex: 1, fontSize: '13px', fontWeight: 600, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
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
        // Single photo, fitted inside the window
        <div style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '10px', background: 'rgba(0,0,0,0.35)' }}>
          <img
            src={photo.src}
            alt={photo.name}
            draggable={false}
            style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain', borderRadius: '3px', boxShadow: '0 4px 16px rgba(0,0,0,0.5)' }}
          />
        </div>
      ) : (
        // Folder view: thumbnails with file names
        <div style={{ flex: 1, minHeight: 0, overflow: 'auto', padding: '16px', display: 'flex', flexWrap: 'wrap', alignContent: 'flex-start', gap: '14px' }}>
          {PHOTOS.map((p, i) => (
            <div
              key={p.src}
              onClick={() => setViewing(i)}
              onMouseOver={(e) => (e.currentTarget.style.background = 'rgba(255,255,255,0.1)')}
              onMouseOut={(e) => (e.currentTarget.style.background = 'transparent')}
              style={{ width: '110px', padding: '6px', borderRadius: '6px', cursor: 'pointer', textAlign: 'center' }}
            >
              <img
                src={p.src}
                alt={p.name}
                draggable={false}
                style={{ width: '98px', height: '98px', objectFit: 'cover', borderRadius: '4px', display: 'block', margin: '0 auto 5px' }}
              />
              <span style={{ fontSize: '10.5px', lineHeight: 1.25 }}>{p.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
