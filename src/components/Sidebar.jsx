import { useElectricalStore } from '../store/useElectricalStore'
import { useWorldStore } from '../store/useWorldStore'
import { HOVER_HINTS } from '../data/dialogues'
import { useAchievementStore } from '../store/useAchievementStore'
import { TASKS } from '../data/achievements'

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

const NavButton = ({ icon, label, onClick, active, ariaLabel }) => (
  <button 
    aria-label={ariaLabel}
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

// Campus-map icon: a folded map with a pin, in a white circle like the other icons. To swap in an
// illustrated one later, drop public/map.jpg in and set MAP_ICON_SRC = '/map.jpg'.
const MAP_ICON_SRC = null
function MapIcon() {
  if (MAP_ICON_SRC) {
    return <img src={MAP_ICON_SRC} alt="" style={{ width: '40px', height: '40px', borderRadius: '50%', objectFit: 'cover' }} />
  }
  return (
    <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden style={{ display: 'block' }}>
      <circle cx="20" cy="20" r="20" fill="#ffffff" />
      {/* three folded panels */}
      <path d="M9 13.5 L16 11 L16 28.5 L9 31 Z" fill="#a8e06c" stroke="#2b2f36" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M16 11 L24 13.5 L24 31 L16 28.5 Z" fill="#7fc95a" stroke="#2b2f36" strokeWidth="1.3" strokeLinejoin="round" />
      <path d="M24 13.5 L31 11 L31 28.5 L24 31 Z" fill="#a8e06c" stroke="#2b2f36" strokeWidth="1.3" strokeLinejoin="round" />
      {/* a road across it */}
      <path d="M10 25 C14 23, 18 24, 22 21 S28 17, 30 17.5" fill="none" stroke="#d65a62" strokeWidth="1.6" strokeLinecap="round" />
      {/* pin */}
      <path d="M22.5 6.5 a4.6 4.6 0 0 1 4.6 4.6 c0 3.4 -4.6 8.4 -4.6 8.4 s-4.6 -5 -4.6 -8.4 a4.6 4.6 0 0 1 4.6 -4.6 Z" fill="#e0453a" stroke="#2b2f36" strokeWidth="1.2" />
      <circle cx="22.5" cy="11.1" r="1.7" fill="#ffffff" />
    </svg>
  )
}

// Achievements: a gold trophy in a white circle + a "{n}/10" badge (pink, lime once the gate is open)
function TrophyIcon({ count, unlocked }) {
  return (
    <span style={{ position: 'relative', display: 'block', width: '40px', height: '40px' }}>
      <svg width="40" height="40" viewBox="0 0 40 40" aria-hidden style={{ display: 'block' }}>
        <circle cx="20" cy="20" r="20" fill="#ffffff" />
        <path d="M13 10h14v6.5a7 7 0 0 1-14 0z" fill="#f2c14e" stroke="#2b2f36" strokeWidth="1.3" strokeLinejoin="round" />
        <path d="M13 12H9.5a3.5 3.5 0 0 0 4 5M27 12h3.5a3.5 3.5 0 0 1-4 5" fill="none" stroke="#2b2f36" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M18 23.2h4l.8 4.3h-5.6z" fill="#e0a93a" stroke="#2b2f36" strokeWidth="1.2" strokeLinejoin="round" />
        <rect x="14.5" y="27.5" width="11" height="3.2" rx="0.8" fill="#8a5a2b" stroke="#2b2f36" strokeWidth="1.2" />
        <path d="M16.5 12.5v3.5" stroke="#fff6d8" strokeWidth="1.4" strokeLinecap="round" />
      </svg>
      <span
        style={{
          position: 'absolute',
          right: '-12px',
          bottom: '-4px',
          padding: '1px 5px',
          borderRadius: '999px',
          background: unlocked ? '#c4f59a' : '#f2b8b5',
          color: '#141218',
          fontFamily: "'Nunito', system-ui, sans-serif",
          fontSize: '10px',
          fontWeight: 800,
          lineHeight: '14px',
          border: '1.5px solid #141218',
          whiteSpace: 'nowrap',
        }}
      >
        {count}/{TASKS.length}
      </span>
    </span>
  )
}

export default function Sidebar({ onOpenInfo, onOpenDesk, onOpenContact, onOpenSpotify, onOpenControls, onOpenLove }) {
  const musicOn = false
  const setHoverHint = useElectricalStore((s) => s.setHoverHint)
  const clearHoverHint = useElectricalStore((s) => s.clearHoverHint)
  const outside = useWorldStore((s) => s.worldMode === 'OUTSIDE_ROOM')
  const openMap = useWorldStore((s) => s.openMap)
  const achievementCount = useAchievementStore((s) => s.completedCount)
  const gateUnlocked = useAchievementStore((s) => s.isGateUnlocked)
  const toggleAchievements = useAchievementStore((s) => s.toggleAchievements)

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

        {/* Room achievements (7 of 10 unlock the doors to campus) */}
        <NavButton
          icon={<TrophyIcon count={achievementCount} unlocked={gateUnlocked} />}
          ariaLabel={`Achievements, ${achievementCount} of ${TASKS.length}`}
          active={false}
          onClick={(e) => {
            e.currentTarget.blur()
            toggleAchievements()
          }}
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

        {/* Campus map — outside only, always the last button (M also opens it) */}
        {outside && (
          <NavButton
            icon={<MapIcon />}
            ariaLabel="Open campus map (M)"
            active={false}
            onClick={(e) => {
              e.currentTarget.blur() // Space (drift) / Enter must never re-press it
              openMap()
            }}
          />
        )}
      </div>

    </div>
  )
}   