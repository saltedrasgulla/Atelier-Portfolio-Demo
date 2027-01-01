/* The three controls (zoom, pan, click) as white-outline figures with a title and a line of text.
   Shown on the Screen 5 card after the swivel (Screen5Controls) and as the first page of the gear
   button's How to Explore box (ControlsList). */

const LINE = '#F2F2F0'

const CSS = `
.s5-grid { text-align: center; font-family: 'Dosis', system-ui, sans-serif; font-weight: 500; display: grid; grid-template-columns: repeat(3, 1fr); gap: 20px; margin: 24px 0 26px; }
.s5-col { position: relative; display: flex; flex-direction: column; align-items: center; }
.s5-col + .s5-col::before { content: ''; position: absolute; left: -10px; top: 0; bottom: 0; border-left: 1px solid rgba(255, 255, 255, 0.09); }
.s5-title { margin: 12px 0 6px; font-family: 'Amatic SC', cursive; font-weight: 700; font-size: 24px; line-height: 1.1;
  letter-spacing: 0.08em; text-indent: 0.08em; color: #F5F4F0; }
.s5-sub { margin: 0; max-width: 170px; font-size: 12px; line-height: 1.5; text-wrap: balance; color: rgba(224, 228, 236, 0.72); }
.s5-tip-a { animation: s5PinchA 2.4s ease-in-out infinite; }
.s5-tip-b { animation: s5PinchB 2.4s ease-in-out infinite; }
.s5-drag { animation: s5Drag 2.4s infinite; }
.s5-spark { transform-origin: 29px 24px; animation: s5Spark 2s ease-out infinite; }


@keyframes s5PinchA { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(4px, -2.6px); } }
@keyframes s5PinchB { 0%, 100% { transform: translate(0, 0); } 50% { transform: translate(-4px, 2.6px); } }
/* Along the curved track: fastest through the middle, resting at the ends */
@keyframes s5Drag {
  0%, 100% { transform: translate(-8px, 0.6px); animation-timing-function: ease-in; }
  25%, 75% { transform: translate(0, 0); animation-timing-function: ease-out; }
  50% { transform: translate(8px, 0.6px); animation-timing-function: ease-in; }
}
@keyframes s5Spark {
  0% { opacity: 0.2; transform: scale(0.75); }
  25% { opacity: 1; transform: scale(1); }
  70%, 100% { opacity: 0.2; transform: scale(1.1); }
}

@media (max-width: 600px) {
  .s5-grid { grid-template-columns: 1fr; gap: 28px; margin: 18px 0 22px; }
  .s5-col + .s5-col::before { left: 15%; right: 15%; top: -14px; bottom: auto; border-left: 0; border-top: 1px solid rgba(255, 255, 255, 0.09); }
  .s5-title { margin: 6px 0 2px; }
  .s5-sub { max-width: 240px; }
}
@media (prefers-reduced-motion: reduce) {
  .s5-tip-a, .s5-tip-b, .s5-drag, .s5-spark { animation: none; }
}
`

function Figure({ children }) {
  return (
    <svg width="68" height="68" viewBox="0 0 64 64" fill="none" stroke={LINE} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

function Touchpad() {
  return (
    <>
      <rect x="8" y="14" width="48" height="36" rx="6" />
      <path d="M8 43.5H56" opacity="0.35" />
    </>
  )
}

const ZoomFigure = () => (
  <Figure>
    <Touchpad />
    <path d="M43 18.5H47V22.5M21 38.5H17V34.5" />
    <circle className="s5-tip-a" cx="35.5" cy="26.3" r="3" />
    <circle className="s5-tip-b" cx="28.5" cy="30.7" r="3" />
  </Figure>
)

const PanFigure = () => (
  <Figure>
    <Touchpad />
    {/* orbit arc over the pad */}
    <path d="M22 9.5Q32 4.5 42 9.5M40.8 6.7L42 9.5L39.1 10.2M23.2 6.7L22 9.5L24.9 10.2" opacity="0.55" />
    {/* drag track */}
    <path d="M18 31Q32 27.5 46 31M44.1 28.4L46 31L43.1 32.4M19.9 28.4L18 31L20.9 32.4" />
    <circle className="s5-drag" cx="32" cy="29.25" r="2.8" fill={LINE} />
  </Figure>
)

const ClickFigure = () => (
  <Figure>
    <path d="M29 24V48L34.6 42.8L38.4 51L42.4 49.2L38.7 41.2L46.3 40.8Z" />
    <path className="s5-spark" d="M29 17.5V12.5M24.4 19.4L20.9 15.9M22.5 24H17.5" />
  </Figure>
)

const COMMANDS = [
  { Icon: ZoomFigure, title: 'ZOOM', text: 'Pinch touchpad or scroll to zoom out the room' },
  { Icon: PanFigure, title: 'PAN', text: 'Click & drag or slide using touchpad' },
  { Icon: ClickFigure, title: 'CLICK OBJECTS', text: 'Everything works — click around to explore' },
]

export default function ControlsFigures() {
  return (
    <div className="s5-grid">
      <style>{CSS}</style>
      {COMMANDS.map(({ Icon, title, text }) => (
        <div key={title} className="s5-col">
          <Icon />
          <h2 className="s5-title">{title}</h2>
          <p className="s5-sub">{text}</p>
        </div>
      ))}
    </div>
  )
}
