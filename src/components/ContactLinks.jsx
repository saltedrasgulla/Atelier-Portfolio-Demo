import { PORTFOLIO } from '../data/portfolio'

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
    { label: PORTFOLIO.email, url: `mailto:${PORTFOLIO.email}` },
    ...PORTFOLIO.socials.filter((s) => s.url).map((s) => ({ label: s.label, url: s.url })),
  ]
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', marginTop: '20px' }}>
      {links.map(({ label, url }) => (
        <a key={url} href={url} target="_blank" rel="noreferrer" style={linkStyle}>
          {label}
        </a>
      ))}
    </div>
  )
}
