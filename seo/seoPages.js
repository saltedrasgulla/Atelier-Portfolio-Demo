/* Search + analytics for saltedrasgulla.com (Vite plugin, used by vite.config.js).

   - Home page (index.html): injects the WebSite + Person structured data (JSON-LD), built from
     src/data/portfolio.js so the links stay in step with it.
   - /about/: a plain text page (no JavaScript, no 3D) generated from src/data/portfolio.js —
     Google can't read text inside the 3D scene. Anything still in [square brackets] is left
     out. The dev server serves it at /about/ too; `vite build` writes dist/about/index.html.
   - Google Analytics 4: the Google tag goes into the BUILT pages only, and only loads when the
     page is on saltedrasgulla.com — never in dev, `vite preview` or Vercel preview links.
   Title / description / Open Graph tags for the home page live in index.html itself. */

import { PORTFOLIO } from '../src/data/portfolio.js'

export const SITE_URL = 'https://www.saltedrasgulla.com/'
export const OG_IMAGE = `${SITE_URL}og-image.jpg`
const GA_ID = 'G-13P9FY90T7'
const LIVE_HOSTS = ['www.saltedrasgulla.com', 'saltedrasgulla.com']
const ABOUT_URL = `${SITE_URL}about/`
const ABOUT_TITLE = 'About | Salted Rasgulla'
const ABOUT_DESCRIPTION =
  'About Salted Rasgulla: Vibhu Gupta, an Electronics & Computer Engineering student at Thapar, and the 3D twin of his hostel room he built.'

const PORTFOLIO_MODULE = '/src/data/portfolio.js'

// ---------------------------------------------------------------------------

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
// Lines in portfolio.js written for someone inside the 3D room, reworded for /about/ only
// (the room keeps the original). [text in portfolio.js, replacement HTML]
const ABOUT_REWRITES = [
  ["even the computer you're using right now", 'even the computer on the desk'],
  ['head over to the Contact page', 'find me through the <a href="#find-me">links below</a>'],
]
const isPlaceholder = (s) => typeof s !== 'string' || !s.trim() || s.includes('[')
const keep = (list) => (list ?? []).filter((s) => !isPlaceholder(s))
// `**…**` in portfolio.js section paragraphs → <strong> (runs after escaping; * isn't escaped)
const bold = (html) => html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')

// Standard Google tag, guarded so it only runs on the live domain
const gaTag = () => `<!-- Google tag (gtag.js): live site only -->
    <script>
      (function () {
        if (${JSON.stringify(LIVE_HOSTS)}.indexOf(location.hostname) === -1) return;
        window.dataLayer = window.dataLayer || [];
        window.gtag = function () { window.dataLayer.push(arguments); };
        window.gtag('js', new Date());
        window.gtag('config', '${GA_ID}');
        var s = document.createElement('script');
        s.async = true;
        s.src = 'https://www.googletagmanager.com/gtag/js?id=${GA_ID}';
        document.head.appendChild(s);
      })();
    </script>`

const jsonLd = (data) =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`

function structuredData(P) {
  const name = `${P.firstName} ${P.lastName}`
  return [
    jsonLd({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: 'Salted Rasgulla',
      alternateName: ['saltedrasgulla', 'saltedrasgulla.com'],
      url: SITE_URL,
    }),
    jsonLd({
      '@context': 'https://schema.org',
      '@type': 'Person',
      name,
      url: SITE_URL,
      jobTitle: P.role,
      sameAs: P.socials.map((s) => s.url).filter(Boolean),
    }),
  ].join('\n    ')
}

// ---------------------------------------------------------------------------
// /about/ page
// ---------------------------------------------------------------------------

const ABOUT_CSS = `
  :root { color-scheme: dark; }
  * { box-sizing: border-box; }
  body { margin: 0; background: #060608; color: #e9e6df; font: 17px/1.65 system-ui, -apple-system, "Segoe UI", Roboto, sans-serif; }
  main { max-width: 720px; margin: 0 auto; padding: 48px 22px 64px; }
  h1 { font-size: 40px; line-height: 1.1; margin: 0 0 6px; letter-spacing: 0.01em; color: #f4f1ea; }
  h2 { font-size: 22px; margin: 40px 0 10px; color: #f4f1ea; }
  h3 { font-size: 18px; margin: 22px 0 2px; color: #f4f1ea; }
  p, li { color: #cfcbc2; }
  ul { padding-left: 22px; }
  a { color: #f4f1ea; }
  .lead { font-size: 19px; color: #e9e6df; margin-top: 0; }
  .meta { font-size: 14px; color: #8f8b83; margin: 0 0 6px; }
  .enter { display: inline-block; margin: 18px 0 6px; padding: 10px 20px; border: 1px solid rgba(255,255,255,0.3); border-radius: 2px; text-decoration: none; font-weight: 600; letter-spacing: 0.04em; }
  .enter:hover, .enter:focus-visible { background: #f4f1ea; color: #060608; }
  footer { margin-top: 48px; font-size: 14px; color: #8f8b83; }
`

function renderAbout(P, { analytics, warn }) {
  const name = `${P.firstName} ${P.lastName}`
  const a = P.about
  const out = []
  const used = new Set()
  // Escaped text with the /about/-only rewrites applied
  const text = (t) =>
    ABOUT_REWRITES.reduce((html, [from, to]) => {
      if (!html.includes(esc(from))) return html
      used.add(from)
      return html.replace(esc(from), to)
    }, esc(t))

  out.push(`<h1>Salted Rasgulla</h1>`)
  out.push(`<p class="meta">${esc(name)}${isPlaceholder(P.role) ? '' : ` · ${esc(P.role)}`}</p>`)
  keep(a.intro).forEach((t, i) => out.push(`<p${i === 0 ? ' class="lead"' : ''}>${text(t)}</p>`))
  out.push(`<a class="enter" href="/">Enter the 3D room →</a>`)

  for (const s of a.sections ?? []) {
    const paras = keep(s.paragraphs)
    if (isPlaceholder(s.heading) || !paras.length) continue
    out.push(`<h2>${esc(s.heading)}</h2>`)
    paras.forEach((t) => out.push(`<p>${bold(text(t))}</p>`))
  }

  const jobs = (P.experience ?? []).filter((x) => !isPlaceholder(x.title))
  if (jobs.length) {
    out.push(`<h2>Experience</h2>`)
    for (const x of jobs) {
      const role = keep([x.role, x.dates]).join(' · ')
      out.push(`<h3>${esc(x.title)}</h3>`)
      if (role) out.push(`<p class="meta">${esc(role)}</p>`)
      if (!isPlaceholder(x.summary)) out.push(`<p>${text(x.summary)}</p>`)
      const bullets = keep(x.bullets)
      if (bullets.length) out.push(`<ul>${bullets.map((b) => `<li>${text(b)}</li>`).join('')}</ul>`)
      if (x.url && !isPlaceholder(x.urlLabel)) out.push(`<p><a href="${esc(x.url)}" rel="noopener">${esc(x.urlLabel)}</a></p>`)
    }
  }

  const projects = (P.projects?.categories ?? []).flatMap((c) =>
    (c.items ?? []).filter((it) => !isPlaceholder(it.title)).map((it) => ({ ...it, category: c.title }))
  )
  if (projects.length) {
    out.push(`<h2>Projects</h2>`)
    for (const it of projects) {
      out.push(`<h3>${esc(it.title)}</h3>`)
      const meta = keep([it.category, it.meta]).join(' · ')
      if (meta) out.push(`<p class="meta">${esc(meta)}</p>`)
      if (!isPlaceholder(it.description)) out.push(`<p>${text(it.description)}</p>`)
      if (it.url) out.push(`<p><a href="${esc(it.url)}" rel="noopener">View it</a></p>`)
    }
  }

  const socials = (P.socials ?? []).filter((s) => s.url)
  if (socials.length) {
    out.push(`<h2 id="find-me">Find me</h2>`)
    out.push(`<p>${socials.map((s) => `<a href="${esc(s.url)}" rel="me noopener">${esc(s.label)}</a>`).join(' · ')}</p>`)
  }
  if (!isPlaceholder(a.outro)) out.push(`<p>${text(a.outro)}</p>`)
  out.push(`<a class="enter" href="/">Enter the 3D room →</a>`)

  // A rewrite that no longer matches means portfolio.js changed: check /about/ still reads well
  for (const [from] of ABOUT_REWRITES) if (!used.has(from)) warn?.(`[seo-pages] /about/ rewrite not applied: "${from}"`)

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>${esc(ABOUT_TITLE)}</title>
    <meta name="description" content="${esc(ABOUT_DESCRIPTION)}" />
    <link rel="canonical" href="${ABOUT_URL}" />
    <link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg'/%3E" />
    <meta property="og:type" content="profile" />
    <meta property="og:site_name" content="Salted Rasgulla" />
    <meta property="og:title" content="${esc(ABOUT_TITLE)}" />
    <meta property="og:description" content="${esc(ABOUT_DESCRIPTION)}" />
    <meta property="og:url" content="${ABOUT_URL}" />
    <meta property="og:image" content="${OG_IMAGE}" />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content="${esc(ABOUT_TITLE)}" />
    <meta name="twitter:description" content="${esc(ABOUT_DESCRIPTION)}" />
    <meta name="twitter:image" content="${OG_IMAGE}" />
    <style>${ABOUT_CSS}</style>
    ${analytics ? gaTag() : ''}
  </head>
  <body>
    <main>
      ${out.join('\n      ')}
      <footer>saltedrasgulla.com · ${esc(name)}</footer>
    </main>
  </body>
</html>
`
}

// ---------------------------------------------------------------------------
// Plugin
// ---------------------------------------------------------------------------

export default function seoPages() {
  let isBuild = false
  let devServer = null
  // Dev: load portfolio.js through Vite on every request, so edits show up on refresh;
  // build: the copy imported (and bundled with the config) above.
  const loadPortfolio = async () => (devServer ? (await devServer.ssrLoadModule(PORTFOLIO_MODULE)).PORTFOLIO : PORTFOLIO)

  return {
    name: 'seo-pages',
    configResolved(config) {
      isBuild = config.command === 'build'
    },
    configureServer(server) {
      devServer = server
      server.middlewares.use(async (req, res, next) => {
        const path = (req.url ?? '').split('?')[0]
        if (path !== '/about' && path !== '/about/') return next()
        try {
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.end(renderAbout(await loadPortfolio(), { analytics: false, warn: (m) => server.config.logger.warn(m) }))
        } catch (err) {
          next(err)
        }
      })
    },
    async transformIndexHtml(html) {
      const P = await loadPortfolio()
      const head = [structuredData(P)]
      if (isBuild) head.push(gaTag())
      return html.replace('</head>', `    ${head.join('\n    ')}\n  </head>`)
    },
    async generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'about/index.html',
        source: renderAbout(await loadPortfolio(), { analytics: true, warn: (m) => this.warn(m) }),
      })
    },
  }
}
