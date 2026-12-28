import { useEffect, useRef, useState } from 'react'
import RetroWindow from './RetroWindow'
import { useScrollAssist } from './useScrollAssist'
import { PORTFOLIO as P } from '../../data/portfolio'
import { track } from '../../utils/analytics'
import { useAchievementStore } from '../../store/useAchievementStore'

/*
  "My Portfolio" — a retro personal-site layout inside a RetroWindow:
  Home (big name + links), then pages with a left sidebar:
  About · Experience · Projects (Software / Hardware / Art) · Contact.
  All text/links come from src/data/portfolio.js.
*/

const SERIF = "'IBM Plex Serif', Georgia, 'Times New Roman', serif"
const INK = '#3a3a3a'

// Type styles (all Google Fonts, loaded in index.html):
//   display()     → Khand, capitals — the name + page titles Vibhu moved to Khand (Home, About)
//   heading()     → Amatic SC Bold — other headings
//   subheading()  → Amatic SC Regular — other subheadings
//   subheadBold() → Amatic SC Bold — subheads on Home / About / sidebar
// Amatic is narrow and light, so its sizes run larger than a normal serif would.
const HEAD_FONT = "'Amatic SC', cursive"
const heading = (fontSize, extra) => ({
  fontFamily: HEAD_FONT,
  fontWeight: 700,
  fontSize,
  lineHeight: 1,
  letterSpacing: '1px',
  color: INK,
  ...extra,
})
const subheading = (fontSize, extra) => ({
  fontFamily: HEAD_FONT,
  fontWeight: 400,
  fontSize,
  lineHeight: 1.1,
  letterSpacing: '0.8px',
  color: INK,
  ...extra,
})
const subheadBold = (fontSize, extra) => subheading(fontSize, { fontWeight: 700, ...extra })

// Khand (Indian Type Foundry, OFL) — Vibhu's pick from a trial of Teko, Khand, Saira Condensed,
// Special Elite and Amatic SC. Always capitals, so the font's descender space below the letters
// is never used — line-height < 1 trims it and keeps the subhead close.
const DISPLAY_FONT = "'Khand', sans-serif"
const display = (fontSize, extra) => ({
  fontFamily: DISPLAY_FONT,
  fontWeight: 400,
  fontSize,
  lineHeight: 0.85,
  letterSpacing: '1px',
  textTransform: 'uppercase',
  color: INK,
  ...extra,
})
const TEXT = '#2b2b2b'
const NAME = `${P.firstName} ${P.lastName}`
const COPYRIGHT = `© Copyright ${new Date().getFullYear()} ${NAME}`
const CATEGORY_IDS = P.projects.categories.map((c) => c.id)

const PF_CSS = `
/* Shield the site from Vite's starter styles in src/index.css
   (#root { text-align: center }, h1/h2 letter-spacing, etc.) */
.pf-root { text-align: left; }
.pf-root h1, .pf-root h2 { letter-spacing: normal; }
.pf-link {
  background: none; border: none; padding: 0; margin: 0; font: inherit;
  color: #5b3fa0; text-decoration: underline; text-underline-offset: 2px; cursor: pointer;
}
.pf-link:hover { color: #2c2ccf; }
.pf-nav { font-family: ${SERIF}; font-weight: 700; font-size: 12px; letter-spacing: 0.4px; text-transform: uppercase; }
/* Sidebar links: smaller than the Home page links (measured from the reference: letter height
   ≈ 0.012 and row pitch ≈ 0.050 of the window width) */
.pf-nav.pf-side { font-size: 10.75px; letter-spacing: 0.3px; }
.pf-p { font-size: 11px; line-height: 1.6; text-align: justify; margin: 0 0 10px; color: ${TEXT}; }
.pf-card {
  width: 100%; display: flex; align-items: center; gap: 18px; padding: 12px 22px; margin: 0 0 12px;
  background: rgba(255, 255, 255, 0.4); border: 1px solid #8a8a8a; text-align: left;
  font: inherit; color: inherit; cursor: pointer;
}
.pf-card:hover { background: rgba(255, 255, 255, 0.95); }
.pf-input {
  width: 100%; box-sizing: border-box; display: block; padding: 1px 5px; margin: 0; line-height: 1.25;
  font-family: ${SERIF}; font-size: 11px; color: ${TEXT};
  background: #ffffff; border: 1px solid; border-color: #808080 #dfdfdf #dfdfdf #808080;
}
.pf-input:focus { outline: 1px dotted #000; outline-offset: -3px; }
.pf-input::placeholder { color: #9a9a9a; }
.pf-send {
  /* same height as the input boxes, like the reference */
  padding: 0 20px 2px; line-height: 1.25; font-family: ${SERIF}; font-size: 11px; color: #222; cursor: pointer;
  background: #c0c0c0; border: 1px solid; border-color: #ffffff #404040 #404040 #ffffff;
  box-shadow: inset -1px -1px #808080;
}
.pf-send:active { border-color: #404040 #ffffff #ffffff #404040; box-shadow: inset 1px 1px #808080; }
.pf-square {
  width: 30px; height: 30px; display: inline-flex; align-items: center; justify-content: center;
  font-family: ${SERIF}; font-weight: 700; font-size: 11px; color: #2c2ccf; text-decoration: none; cursor: pointer;
  background: #ececec; border: 1px solid; border-color: #ffffff #404040 #404040 #ffffff;
  box-shadow: inset -1px -1px #808080;
}
.pf-square:active { border-color: #404040 #ffffff #ffffff #404040; box-shadow: inset 1px 1px #808080; }
`

// ---------------------------------------------------------------------------
// Small building blocks
// ---------------------------------------------------------------------------

// External link that works once a URL is added; until then it reports "coming soon"
// `download` (a filename) makes the browser save the file instead of opening it
function ExtLink({ url, children, onMissing, onClick, className = 'pf-link', style, title, download }) {
  if (url) {
    return (
      <a href={url} target="_blank" rel="noreferrer" className={className} style={style} title={title} download={download} onClick={onClick}>
        {children}
      </a>
    )
  }
  return (
    <button type="button" className={className} style={style} title={title} onClick={onMissing}>
      {children}
    </button>
  )
}

// `khand` → Khand display title (About); otherwise Amatic SC Bold (other pages, for now)
function PageTitle({ children, sub, khand = false }) {
  return (
    <div style={{ marginBottom: '12px' }}>
      <h1 style={khand ? display('48px', { margin: 0 }) : heading('54px', { margin: 0 })}>{children}</h1>
      {sub && <div style={subheading('24px', { marginTop: '2px' })}>{sub}</div>}
    </div>
  )
}

function ResumeBox({ notify }) {
  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        margin: '14px 0',
        padding: '6px 4px',
        borderTop: '1px solid #3a3a3a',
        borderBottom: '1px solid #3a3a3a',
      }}
    >
      <span style={{ fontSize: '24px', lineHeight: 1 }} aria-hidden>
        📄
      </span>
      {/* Explicit lineHeight: otherwise index.css's ~26px line height pushes the link far below */}
      <div style={{ lineHeight: 1.2 }}>
        <div style={subheadBold('23px', { lineHeight: 1 })}>Need a copy of my resume?</div>
        <ExtLink
          url={P.resumeUrl}
          download="Vibhu Gupta Resume.pdf"
          onClick={() => track('resume_download')}
          onMissing={() => notify('Resume coming soon — check back later!')}
          style={{ fontSize: '11px', display: 'inline-block', marginTop: '2px' }}
        >
          Click here to download it!
        </ExtLink>
      </div>
    </div>
  )
}

// `wide` figures span the column under the text (About Me photo); others float right
function Figure({ figure, index }) {
  return (
    <figure
      style={
        figure.wide
          ? { width: '100%', margin: '4px 0 12px' }
          : { float: 'right', width: '150px', margin: '2px 0 8px 14px' }
      }
    >
      {figure.image ? (
        <img
          src={figure.image}
          alt={figure.caption}
          style={{ width: '100%', display: 'block', border: figure.wide ? '1px solid #b5b5b5' : 'none' }}
        />
      ) : (
        <div
          style={{
            height: '112px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            border: '1px dashed #8a8a8a',
            background: 'rgba(255,255,255,0.5)',
            fontFamily: SERIF,
            fontSize: '10px',
            color: '#777',
          }}
        >
          Photo coming soon
        </div>
      )}
      <figcaption style={{ fontFamily: SERIF, fontSize: '9.5px', textAlign: 'center', marginTop: '4px', color: TEXT }}>
        <b>Figure {index}:</b> {figure.caption}
      </figcaption>
    </figure>
  )
}

// ---------------------------------------------------------------------------
// Pages
// ---------------------------------------------------------------------------

function HomePage({ go }) {
  return (
    <div
      style={{
        flex: 1,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        textAlign: 'center',
        padding: '0 20px 30px',
      }}
    >
      {/* lineHeight 0.8: gap to the role line measured 26px → ~11px */}
      <h1 style={display('70px', { margin: 0, lineHeight: 0.8 })}>{NAME}</h1>
      <div style={subheadBold('28px', { marginTop: '-2px' })}>{P.role}</div>
      <nav style={{ display: 'flex', gap: '22px', marginTop: '46px' }}>
        {['about', 'experience', 'projects', 'contact'].map((id) => (
          <button key={id} className="pf-link pf-nav" onClick={() => go(id)}>
            {id}
          </button>
        ))}
      </nav>
    </div>
  )
}

function AboutPage({ notify }) {
  const a = P.about
  // Figures are numbered 1, 2, … over the sections that have one
  const figNo = a.sections.map((s, i) => a.sections.slice(0, i + 1).filter((t) => t.figure).length)
  return (
    <>
      <PageTitle khand>Welcome</PageTitle>
      {/* Pulled up under the Khand title (gap measured 18.5px → ~9px, matching Home) */}
      <div style={subheadBold('26px', { margin: '-13px 0 10px' })}>I&apos;m {NAME}</div>
      {a.intro.map((t, i) => (
        <p key={i} className="pf-p">
          {t}
        </p>
      ))}
      <ResumeBox notify={notify} />
      {a.sections.map((s, i) => (
        <section key={s.heading} style={{ overflow: 'hidden', marginBottom: '6px' }}>
          <h2 style={subheadBold('26px', { margin: '6px 0 8px' })}>{s.heading}</h2>
          {s.figure && !s.figure.wide && <Figure figure={s.figure} index={figNo[i]} />}
          {s.paragraphs.map((t, j) => (
            <p key={j} className="pf-p">
              {t}
            </p>
          ))}
          {s.figure?.wide && <Figure figure={s.figure} index={figNo[i]} />}
        </section>
      ))}
      <p className="pf-p" style={{ marginTop: '8px' }}>
        {a.outro}
      </p>
    </>
  )
}

function ExperiencePage({ notify }) {
  return (
    <>
      <ResumeBox notify={notify} />
      {P.experience.map((x, i) => (
        <section key={i} style={{ marginBottom: '22px' }}>
          <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', gap: '12px' }}>
            <div>
              <h1 style={heading('48px', { margin: 0 })}>{x.title}</h1>
              <div style={subheading('23px', { marginTop: '2px' })}>{x.role}</div>
            </div>
            <div style={{ textAlign: 'right', fontFamily: SERIF, fontSize: '11px', fontWeight: 700, color: INK }}>
              {x.url ? (
                <ExtLink url={x.url} onMissing={() => notify('Link coming soon!')}>
                  {x.urlLabel}
                </ExtLink>
              ) : (
                x.urlLabel
              )}
              <div style={{ fontWeight: 600, marginTop: '4px' }}>{x.dates}</div>
            </div>
          </div>
          <p className="pf-p" style={{ marginTop: '10px' }}>
            {x.summary}
          </p>
          <ul style={{ margin: '0 0 0 4px', paddingLeft: '18px' }}>
            {x.bullets.map((b, j) => (
              <li key={j} className="pf-p" style={{ marginBottom: '6px' }}>
                {b}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}

function ProjectsPage({ go }) {
  return (
    <>
      <PageTitle sub="& Hobbies">Projects</PageTitle>
      <p className="pf-p">{P.projects.intro}</p>
      <div style={{ marginTop: '12px' }}>
        {P.projects.categories.map((c) => (
          <button key={c.id} className="pf-card" onClick={() => go(c.id)}>
            <span style={{ fontSize: '30px' }} aria-hidden>
              {c.icon}
            </span>
            <span>
              <span style={heading('44px', { display: 'block' })}>{c.title}</span>
              <span style={subheading('22px', { display: 'block', marginTop: '2px' })}>{c.subtitle}</span>
            </span>
          </button>
        ))}
      </div>
    </>
  )
}

function CategoryPage({ category, notify, go }) {
  return (
    <>
      <PageTitle sub={category.subtitle}>{category.title}</PageTitle>
      <button className="pf-link" style={{ fontFamily: SERIF, fontSize: '11px', marginBottom: '10px' }} onClick={() => go('projects')}>
        ← Back to all projects
      </button>
      {category.items.map((it, i) => (
        <section key={i} style={{ padding: '10px 0', borderTop: '1px solid #b5b5b5' }}>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: '10px' }}>
            <h2 style={subheading('26px', { margin: 0 })}>{it.title}</h2>
            <span style={{ fontFamily: SERIF, fontSize: '10px', color: '#666' }}>{it.meta}</span>
          </div>
          <p className="pf-p" style={{ margin: '6px 0' }}>
            {it.description}
          </p>
          <ExtLink url={it.url} onMissing={() => notify('Link coming soon!')} style={{ fontFamily: SERIF, fontSize: '11px' }}>
            View it →
          </ExtLink>
        </section>
      ))}
    </>
  )
}

function ContactPage({ notify }) {
  const [form, setForm] = useState({ name: '', email: '', company: '', message: '' })
  const [result, setResult] = useState(null) // { ok: boolean, text: string }
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = (e) => {
    e.preventDefault()
    if (!form.name.trim() || !form.email.trim() || !form.message.trim()) {
      setResult({ ok: false, text: 'Please fill in the required fields (*).' })
      return
    }
    if (P.email) {
      // No backend yet: hand the message to the visitor's own mail app
      track('contact_click', { method: 'form', location: 'portfolio' }) // nothing typed is sent
      const subject = `Portfolio message from ${form.name}`
      const body = `${form.message}\n\n— ${form.name} (${form.email})${form.company ? `, ${form.company}` : ''}`
      window.location.href = `mailto:${P.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`
      setResult({ ok: true, text: 'Opening your email app — thanks for reaching out!' })
    } else {
      setResult({ ok: true, text: `Thanks, ${form.name}! Message sending isn't connected yet — check back soon.` })
    }
  }

  // Label sits just above its box, with a clear gap before the next field — rhythm measured
  // from the reference form (label→box ≈ 0.011, box ≈ 0.042, box→next ≈ 0.031 of box width).
  // Explicit lineHeight: labels otherwise inherit index.css's ~26px line height.
  const field = (text, required, control) => (
    <div style={{ marginBottom: '10px' }}>
      <div style={{ fontFamily: SERIF, fontWeight: 700, fontSize: '11px', lineHeight: 1.2, marginBottom: '2px', color: INK }}>
        {required && <span style={{ color: '#d02020' }}>* </span>}
        {text}
      </div>
      {control}
    </div>
  )

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between' }}>
        <PageTitle>Contact</PageTitle>
        <div style={{ display: 'flex', gap: '6px', marginTop: '4px' }}>
          {P.socials.map((s) => (
            <ExtLink
              key={s.label}
              url={s.url}
              className="pf-square"
              title={s.label}
              onClick={() => track('contact_click', { method: s.label.toLowerCase(), location: 'portfolio' })}
              onMissing={() => notify(`${s.label} link coming soon!`)}
            >
              {s.icon ? (
                // Icon art has padding around it: clip to the square and zoom in on the drawing
                <span style={{ width: '22px', height: '22px', overflow: 'hidden', display: 'block' }}>
                  <img
                    src={s.icon}
                    alt={s.label}
                    draggable={false}
                    style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', transform: `scale(${s.zoom || 1})` }}
                  />
                </span>
              ) : (
                s.short
              )}
            </ExtLink>
          ))}
        </div>
      </div>

      <p className="pf-p">{P.contact.intro}</p>
      <p className="pf-p" style={{ fontWeight: 700 }}>
        Email:{' '}
        {P.email ? (
          <a
            className="pf-link"
            style={{ fontWeight: 400 }}
            href={`mailto:${P.email}`}
            onClick={() => track('contact_click', { method: 'email', location: 'portfolio' })}
          >
            {P.email}
          </a>
        ) : (
          <span style={{ fontWeight: 400, color: '#777' }}>[add your email]</span>
        )}
      </p>

      <form onSubmit={submit} noValidate>
        {field('Your name:', true, <input className="pf-input" placeholder="Name" value={form.name} onChange={set('name')} />)}
        {field(
          'Email:',
          true,
          <input className="pf-input" type="email" placeholder="Email" value={form.email} onChange={set('email')} />
        )}
        {field(
          'Company (optional):',
          false,
          <input className="pf-input" placeholder="Company" value={form.company} onChange={set('company')} />
        )}
        {field(
          'Message:',
          true,
          <textarea
            className="pf-input"
            rows={6}
            placeholder="Message"
            value={form.message}
            onChange={set('message')}
            style={{ resize: 'none' }}
          />
        )}
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '10px', marginTop: '4px' }}>
          <button type="submit" className="pf-send">
            Send Message
          </button>
          <div style={{ textAlign: 'right', fontFamily: SERIF, fontSize: '10px', lineHeight: 1.3, color: INK }}>
            <div style={{ fontWeight: 700 }}>Messages go straight to my inbox</div>
            <div style={{ marginTop: '3px' }}>
              <span style={{ color: '#d02020' }}>*</span> = required
            </div>
          </div>
        </div>
        {result && (
          <p className="pf-p" style={{ marginTop: '8px', fontWeight: 700, color: result.ok ? '#2f6b2f' : '#b02020' }}>
            {result.text}
          </p>
        )}
      </form>

      <ResumeBox notify={notify} />
    </>
  )
}

// ---------------------------------------------------------------------------
// Sidebar + site shell
// ---------------------------------------------------------------------------

function Sidebar({ page, go }) {
  const inProjects = page === 'projects' || CATEGORY_IDS.includes(page)
  const item = (id, label) => {
    const active = page === id || (id === 'projects' && inProjects)
    return (
      // 15px gap + ~15.6px line ≈ 31px row pitch (reference ≈ 0.050 × 620px window)
      <div key={id} style={{ margin: '0 0 15px' }}>
        {/* Marker is anchored to the label line (not the whole group with sub-items) */}
        <span style={{ position: 'relative', display: 'inline-block' }}>
          {active && (
            <span
              aria-hidden
              style={{ position: 'absolute', left: '-12px', top: '50%', marginTop: '-4px', width: '5px', height: '5px', border: '1.5px solid #5b3fa0', borderRadius: '50%' }}
            />
          )}
          <button className="pf-link pf-nav pf-side" aria-current={page === id ? 'page' : undefined} onClick={() => go(id)}>
            {label}
          </button>
        </span>
        {id === 'projects' && inProjects && (
          <div style={{ marginTop: '7px', paddingLeft: '16px' }}>
            {P.projects.categories.map((c) => (
              <div key={c.id} style={{ margin: '0 0 4px' }}>
                <button
                  className="pf-link pf-nav"
                  style={{ fontSize: '9.5px', color: page === c.id ? '#2c2ccf' : undefined }}
                  onClick={() => go(c.id)}
                >
                  {c.title}
                </button>
              </div>
            ))}
          </div>
        )}
      </div>
    )
  }

  return (
    <aside
      className="rw-scroll"
      // fontSize/lineHeight set the line-box "strut": the inherited page defaults (index.css)
      // made every nav row ~40px tall
      style={{
        width: '150px',
        flexShrink: 0,
        padding: '20px 10px 12px 26px',
        boxSizing: 'border-box',
        overflowY: 'auto',
        fontSize: '12px',
        lineHeight: 1.3,
      }}
    >
      {/* Tight stacked name + subhead (same heading/subhead rhythm as Home) */}
      <div style={display('32px', { lineHeight: 0.8, fontWeight: 700 })}>
        {P.firstName}
        <br />
        {P.lastName}
      </div>
      <div style={subheadBold('22px', { marginTop: '-2px' })}>{P.edition}</div>
      {/* Clear gap under the name block, like the reference (≈0.068 of the window width) */}
      <nav style={{ marginTop: '34px' }}>
        {item('home', 'Home')}
        {item('about', 'About')}
        {item('experience', 'Experience')}
        {item('projects', 'Projects')}
        {item('contact', 'Contact')}
      </nav>
    </aside>
  )
}

function PortfolioSite({ notify, initialPage = 'home', active = true }) {
  const [page, setPage] = useState(initialPage)
  const scrollRef = useRef(null)
  const rootRef = useRef(null)

  // Achievements: "Who lives here?" (also the Developer's Desk button, App.jsx)
  useEffect(() => {
    if (page === 'about') useAchievementStore.getState().recordProgress('about_info')
  }, [page])

  // Touchpad/wheel + arrow-key scrolling (native scrolling doesn't work inside the 3D monitor)
  useScrollAssist({ enabled: active, rootRef, mainRef: scrollRef })

  const go = (id) => {
    setPage(id)
    if (scrollRef.current) scrollRef.current.scrollTop = 0
  }

  const category = P.projects.categories.find((c) => c.id === page)

  let content
  if (page === 'about') content = <AboutPage notify={notify} />
  else if (page === 'experience') content = <ExperiencePage notify={notify} />
  else if (page === 'projects') content = <ProjectsPage go={go} />
  else if (category) content = <CategoryPage category={category} notify={notify} go={go} />
  else if (page === 'contact') content = <ContactPage notify={notify} />

  return (
    <div
      ref={rootRef}
      className="pf-root"
      style={{
        flex: 1,
        display: 'flex',
        minWidth: 0,
        background: 'radial-gradient(ellipse at 30% 20%, #ffffff 0%, #f4f4ef 55%, #ebece6 100%)',
        fontFamily: SERIF,
        color: TEXT,
        userSelect: 'text',
      }}
    >
      <style>{PF_CSS}</style>
      {page === 'home' ? (
        <HomePage go={go} />
      ) : (
        <>
          <Sidebar page={page} go={go} />
          <div ref={scrollRef} className="rw-scroll" style={{ flex: 1, minWidth: 0, overflowY: 'auto', padding: '18px 22px 24px 8px' }}>
            {content}
          </div>
        </>
      )}
    </div>
  )
}

// ---------------------------------------------------------------------------
// Window wrapper (status-bar messages live here)
// ---------------------------------------------------------------------------

export default function PortfolioWindow({ bounds, desktopRef, hidden, onMinimize, onClose, initialPage }) {
  const [status, setStatus] = useState(COPYRIGHT)
  const timer = useRef(null)

  // Temporary status-bar message (e.g. "Resume coming soon"), then back to the copyright
  const notify = (msg) => {
    setStatus(msg)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setStatus(COPYRIGHT), 3000)
  }
  useEffect(() => () => clearTimeout(timer.current), [])

  return (
    <RetroWindow
      title={P.windowTitle}
      icon="📁"
      status={status}
      hidden={hidden}
      bounds={bounds}
      desktopRef={desktopRef}
      onMinimize={onMinimize}
      onClose={onClose}
    >
      <PortfolioSite notify={notify} initialPage={initialPage} active={!hidden} />
    </RetroWindow>
  )
}
