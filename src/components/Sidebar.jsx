import { useElectricalStore } from '../store/useElectricalStore'
import { HOVER_HINTS } from '../data/dialogues'

// 1. Premium Dark Mode Button Styles
const btnStyle = {
  background: 'transparent',
  border: 'none',
  color: '#ffffff', // Crisp white text
  padding: '16px 0',
  cursor: 'pointer',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '8px',
  fontSize: '11px',
  fontWeight: '500',
  letterSpacing: '0.5px',
  transition: 'all 0.2s ease',
  width: '100%',
  position: 'relative'
}

const NavButton = ({ icon, label, onClick, active }) => (
  <button 
    style={{
      ...btnStyle,
      // Dim inactive buttons to a 50% opacity white
      color: active ? '#ffffff' : 'rgba(255, 255, 255, 0.5)', 
    }}
    onClick={onClick}
    onPointerOver={(e) => {
      e.currentTarget.style.color = '#ffffff'
      e.currentTarget.style.background = 'rgba(255, 255, 255, 0.08)' // Subtle white highlight
    }}
    onPointerOut={(e) => {
      e.currentTarget.style.color = active ? '#ffffff' : 'rgba(255, 255, 255, 0.5)'
      e.currentTarget.style.background = 'transparent'
    }}
  >
    <span style={{ 
      fontSize: '20px', 
      filter: active ? 'drop-shadow(0 0 8px rgba(255,255,255,0.6))' : 'none'
    }}>
      {icon}
    </span>
    {label}
  </button>
)

// ... (keep btnStyle and NavButton exactly as they are)

export default function Sidebar({ onOpenInfo, onOpenDesk, onOpenContact, onOpenSpotify, onOpenControls, onOpenLove }) {
  const musicOn = false
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)

  return (
    <div
      onMouseEnter={() => setHoverHint(HOVER_HINTS.sidebar)}
      onMouseLeave={() => clearHoverHint(HOVER_HINTS.sidebar)}
      style={{
      position: 'absolute',
      top: '0',       // Anchor to top edge
      bottom: '0',    // Anchor to bottom edge
      right: '0',     // Anchor to right edge
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center', // Centers the buttons vertically
      width: '72px', 
      
      // Premium Greyish Translucent Glass
      background: 'rgba(15, 20, 30, 0.45)', 
      backdropFilter: 'blur(20px)',
      WebkitBackdropFilter: 'blur(20px)',
      
      // Only the left border is needed since it touches all other edges
      borderLeft: '1px solid rgba(255, 255, 255, 0.25)',
      
      boxShadow: '-10px 0 30px rgba(0, 0, 0, 0.4)', 
      zIndex: 100, 
      userSelect: 'none'
    }}>
      
      {/* Main Navigation Tools */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
        {/* Hooked up to open the modal */}
        <NavButton
          icon={
            // cat.jpg has lots of white around the face: clip to the circle and zoom in on
            // the face (centred slightly up-left of the image centre) so it nearly fills it
            <span style={{ display: 'block', width: '40px', height: '40px', borderRadius: '50%', overflow: 'hidden', background: '#fff' }}>
              <img
                src="/cat.jpg"
                alt="Room Twin"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transform: 'scale(1.85)', transformOrigin: '47.5% 48%' }}
              />
            </span>
          }
         
          active={false}
          onClick={onOpenInfo}
        />

        {/* Info: every control in the room */}
        <NavButton
          icon={
            <img
              src="/wheel.jpg"
              alt="How to Explore"
              style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }}
            />
          }
          active={false}
          onClick={onOpenControls}
        />
        
        
        <NavButton
          icon={
            <img 
              src="/headphones.jpg" 
              alt="Music" 
              style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }} 
            />
          }
         
          active={musicOn}
          onClick={onOpenSpotify}
        />


        <NavButton
          icon={
            <img
              src="/profile.png"
              alt="Developer's Desk"
              style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }}
            />
          }
          active={false}
          onClick={onOpenDesk}
        />

        <NavButton
          icon={
            <img
              src="/mail.jpg"
              alt="Contact"
              style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }}
            />
          }
          active={false}
          onClick={onOpenContact}
        />

        {/* Show Love: ask visitors to share the room */}
        <NavButton
          icon={
            <img
              src="/heart.jpg"
              alt="Show Love"
              style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }}
            />
          }
          active={false}
          onClick={onOpenLove}
        />
      </div>

    </div>
  )
}   