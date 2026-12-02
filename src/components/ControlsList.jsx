import { CONTROLS } from '../data/infoBoxes'

// Two-column "what you do → what happens" list inside the Info box
export default function ControlsList() {
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'max-content 1fr', gap: '10px 24px', fontSize: '15px', lineHeight: 1.4 }}>
      {CONTROLS.items.map(([action, effect]) => (
        <div key={action} style={{ display: 'contents' }}>
          <span style={{ fontWeight: 700, color: '#ffffff' }}>{action}</span>
          <span style={{ color: 'rgba(255, 255, 255, 0.75)' }}>{effect}</span>
        </div>
      ))}
    </div>
  )
}
