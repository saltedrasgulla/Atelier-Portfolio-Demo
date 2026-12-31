// Shared dark info box (Room Twin, Developer's Desk): pass a title and paragraphs
export default function InfoModal({ isOpen, onClose, title, paragraphs = [], children }) {
  if (!isOpen) return null

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      left: 0,
      width: '100vw',
      height: '100vh',
      background: 'rgba(0, 0, 0, 0.6)', // Dim background
      backdropFilter: 'blur(5px)',
      display: 'flex',
      justifyContent: 'center',
      alignItems: 'center',
      zIndex: 1000
    }}
    onClick={onClose} // Clicking outside closes the modal
    >
      <div style={{
        position: 'relative',
        width: '650px',         // Enlarged to match your yellow target frame
        maxWidth: '85vw',
        minHeight: '320px',     // Spanned out vertically
        background: 'rgba(20, 20, 25, 0.85)', // Translucent dark box
        border: '1px solid rgba(255, 255, 255, 0.2)', // Thin white border
        borderRadius: '16px',
        padding: '48px 40px',
        color: '#ffffff', // White text
        boxShadow: '0 20px 40px rgba(0,0,0,0.5)',
        fontFamily: 'sans-serif',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center'
      }}
      onClick={(e) => e.stopPropagation()} // Prevent inner clicks from closing
      >
        {/* Plain × like the achievements panel (2026-12-31, Vibhu; was a red circle with ✕) */}
        <button 
          onClick={onClose}
          aria-label="Close"
          style={{
            position: 'absolute',
            top: '16px',
            right: '18px',
            width: '32px',
            height: '32px',
            background: 'transparent',
            border: 'none',
            color: 'rgba(242, 238, 232, 0.7)',
            fontSize: '24px',
            lineHeight: 1,
            cursor: 'pointer',
          }}
        >
          ×
        </button>

        {/* Heading styled with AMATIC SC font */}
        <h2 style={{ 
          marginTop: 0, 
          marginBottom: '16px',
          fontSize: '48px',        // Scaled up for Amatic SC visual balance
          fontWeight: '700', 
          fontFamily: '"Amatic SC", cursive, sans-serif',
          letterSpacing: '1px',
          color: '#ffffff', // explicit: never follow the visitor's light / dark system theme
        }}>
          {title}
        </h2>

        {/* Body text size kept clean and readable */}
        {paragraphs.map((text, i) => (
          <p
            key={i}
            style={{
              lineHeight: '1.6',
              color: 'rgba(255, 255, 255, 0.85)',
              fontSize: '15px',
              margin: 0,
            }}
          >
            {text}
          </p>
        ))}
        {children}
      </div>
    </div>
  )
}