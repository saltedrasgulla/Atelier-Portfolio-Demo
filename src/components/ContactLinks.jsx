import { PORTFOLIO } from '../data/portfolio'
import { track } from '../utils/analytics'

// Email + social links for the Contact box (edit them in src/data/portfolio.js)
const linkStyle = {
  color: '#ffffff',
  textDecoration: 'none',
  fontSize: '15px',
  padding: '8px 14px',
  borderRadius: '8px',
  border: '1px solid rgba(255, 255, 255, 0.2)',
  background: 'rgba(255, 255, 255, 0.06)',
}

export default function ContactLinks() {
  const links = [
    { label: PORTFOLIO.email, url: `mailto:${PORTFOLIO.email}`, method: 'email' },
    ...PORTFOLIO.socials.filter((s) => s.url).map((s) => ({ label: s.label, url: s.url, method: s.label.toLowerCase() })),
  ]
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '20px' }}>
      {links.map(({ label, url, method }) => (
        <a
          key={url}
          href={url}
          target="_blank"
          rel="noreferrer"
          style={linkStyle}
          // Analytics: only which kind of link (email / github / …), never the address
          onClick={() => track('contact_click', { method, location: 'contact_box' })}
        >
          {label}
        </a>
      ))}
    </div>
  )
}
