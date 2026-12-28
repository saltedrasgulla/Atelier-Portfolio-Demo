// One page of a text book (Book 3 "ARTS", src/data/artsPages.js) inside SecretBookModal.
// Headings in Amatic SC Bold, everything else in Arial. Sizes are in cqw (% of the page's width,
// the page is a size container), so the layout scales with the book.

const HEAD = "'Amatic SC', cursive"
const BODY = 'Arial, Helvetica, sans-serif'
const INK = '#2f2a25'
const MUTED = '#7a7066'
const HAIR = 'rgba(47, 42, 37, 0.22)'

const smallCaps = (size) => ({
  fontFamily: BODY,
  fontSize: size,
  textTransform: 'uppercase',
  letterSpacing: '0.13em',
  color: MUTED,
  lineHeight: 1.4,
})

export default function BookPageContent({ page }) {
  const center = page.align === 'center'
  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        margin: '2.4cqw 0',
        display: 'flex',
        flexDirection: 'column',
        gap: '2.6cqw',
        textAlign: center ? 'center' : 'left',
        color: INK,
      }}
    >
      {page.blocks.map((b, i) => (
        <Block key={i} b={b} />
      ))}
    </div>
  )
}

function Block({ b }) {
  switch (b.kind) {
    case 'spacer':
      return <div style={{ flex: 1 }} />
    case 'title':
      return (
        <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: '24cqw', lineHeight: 0.9, letterSpacing: '0.06em' }}>
          {b.text}
        </div>
      )
    case 'heading':
      return (
        <div style={{ fontFamily: HEAD, fontWeight: 700, fontSize: '9.5cqw', lineHeight: 1, letterSpacing: '0.03em' }}>
          {b.text}
        </div>
      )
    case 'label':
      return <div style={{ ...smallCaps('2.5cqw'), marginTop: '-1.6cqw' }}>{b.text}</div>
    case 'text':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.8cqw' }}>
          {(Array.isArray(b.text) ? b.text : [b.text]).map((p, i) => (
            <p key={i} style={{ margin: 0, fontFamily: BODY, fontSize: '3.4cqw', lineHeight: 1.55 }}>
              {p}
            </p>
          ))}
        </div>
      )
    case 'quote':
      return (
        <div style={{ fontFamily: BODY, fontSize: '4.2cqw', lineHeight: 1.3, color: MUTED, marginTop: '4cqw' }}>
          {b.text}
        </div>
      )
    case 'note':
      return (
        <div style={{ fontFamily: BODY, fontStyle: 'italic', fontSize: '3cqw', lineHeight: 1.5, color: MUTED }}>
          {b.text}
        </div>
      )
    case 'footer':
      return <div style={smallCaps('2.4cqw')}>{b.text}</div>
    case 'strip':
      return (
        <div style={{ ...smallCaps('2.3cqw'), borderTop: `1px solid ${HAIR}`, paddingTop: '2.4cqw' }}>
          {b.items.join('  ·  ')}
        </div>
      )
    case 'caption':
      return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.6cqw' }}>
          {b.lines.map((line, i) => (
            <div
              key={i}
              style={
                i === 0
                  ? { ...smallCaps('2.8cqw'), color: INK, fontWeight: 700 }
                  : { ...smallCaps('2.4cqw') }
              }
            >
              {line}
            </div>
          ))}
        </div>
      )
    case 'photos':
      return <Photos b={b} />
    case 'feature':
      return (
        <div
          style={{
            flex: 1,
            minHeight: 0,
            width: '80%',
            alignSelf: 'center',
            display: 'flex',
            flexDirection: 'column',
            padding: '1.6cqw',
            background: '#fbf8f0',
            boxShadow: '0 6px 18px rgba(40, 30, 20, 0.28)',
            transform: 'rotate(-1.2deg)',
            boxSizing: 'border-box',
          }}
        >
          <img
            src={b.src}
            alt={b.alt ?? ''}
            style={{ flex: 1, minHeight: 0, width: '100%', objectFit: 'cover', objectPosition: b.position ?? 'center', display: 'block' }}
          />
        </div>
      )
    default:
      return null
  }
}

// Museum-print artworks: white mat + hairline, small-caps caption underneath.
// No src yet → an empty dashed frame marked "photo soon".
function Photos({ b }) {
  return (
    <div
      style={{
        flex: 1,
        minHeight: 0,
        display: 'flex',
        flexDirection: b.dir === 'column' ? 'column' : 'row',
        gap: '3cqw',
      }}
    >
      {b.items.map((item, i) => (
        <figure
          key={i}
          style={{ flex: 1, minWidth: 0, minHeight: 0, margin: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.4cqw' }}
        >
          <div style={{ flex: 1, minHeight: 0, width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            {item.src ? (
              <img
                src={item.src}
                alt={item.caption ?? ''}
                style={{
                  maxWidth: '100%',
                  maxHeight: '100%',
                  objectFit: 'contain',
                  objectPosition: item.position ?? 'center',
                  padding: '0.8cqw',
                  background: '#ffffff',
                  border: `1px solid ${HAIR}`,
                  boxShadow: '0 1px 4px rgba(0, 0, 0, 0.12)',
                  boxSizing: 'border-box',
                }}
              />
            ) : (
              <div
                style={{
                  width: '100%',
                  height: '100%',
                  border: `1px dashed ${HAIR}`,
                  background: 'rgba(47, 42, 37, 0.035)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  ...smallCaps('2.2cqw'),
                  opacity: 0.8,
                }}
              >
                photo soon
              </div>
            )}
          </div>
          {item.caption && <figcaption style={{ ...smallCaps('2.3cqw'), textAlign: 'center' }}>{item.caption}</figcaption>}
        </figure>
      ))}
    </div>
  )
}
