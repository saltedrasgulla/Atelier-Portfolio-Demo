import { useEffect, useState } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'
import { SPEAKERS, DEFAULT_HINT } from '../data/dialogues'

const TYPE_MS = 22 // typewriter speed per character
const AUTO_ADVANCE_MS = 3500 // pause after a line finishes before the next one
const INTRO_DELAY_MS = 1200
const TAB_W = 30
const SIDEBAR_W = 72

const FONT = "'JetBrains Mono', 'Fira Code', 'Courier New', monospace"

const KEYFRAMES = `
@keyframes dlgLineIn { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
@keyframes dlgBlink  { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
@keyframes dlgPulse  { 0% { box-shadow: 0 0 0 0 rgba(143, 214, 148, 0.7); } 100% { box-shadow: 0 0 0 7px rgba(143, 214, 148, 0); } }
`

const stopAll = {
  onPointerDown: (e) => e.stopPropagation(),
  onPointerUp: (e) => e.stopPropagation(),
  onClick: (e) => e.stopPropagation(),
  onWheel: (e) => e.stopPropagation(),
}

function SpeakerLine({ line, text, dim }) {
  const color = SPEAKERS[line.speaker]?.color ?? '#f2f2f2'
  return (
    <div style={{ opacity: dim ? 0.42 : 1, lineHeight: 1.55 }}>
      <span style={{ color }}>{line.speaker}:</span> {text}
    </div>
  )
}

export default function DialogueBox() {
  const dialogueQueue = useElectricalStore((s) => s.dialogueQueue)
  const index = useElectricalStore((s) => s.currentDialogueIndex)
  const dialogueSeq = useElectricalStore((s) => s.dialogueSeq)
  const hoverHint = useElectricalStore((s) => s.hoverHint)
  const nextDialogue = useElectricalStore((s) => s.nextDialogue)
  const triggerDialogue = useElectricalStore((s) => s.triggerDialogue)

  const [collapsed, setCollapsed] = useState(false)

  // Unread dot: a new sequence arrived while minimised
  const [seenSeq, setSeenSeq] = useState(0)
  if (!collapsed && seenSeq !== dialogueSeq) setSeenSeq(dialogueSeq)
  const unread = collapsed && seenSeq !== dialogueSeq

  // Typewriter state, reset whenever the line changes
  const line = dialogueQueue[index]
  const prevLine = index > 0 ? dialogueQueue[index - 1] : null
  const lineId = `${dialogueSeq}-${index}`
  const [typing, setTyping] = useState({ id: null, count: 0 })
  if (line && typing.id !== lineId) setTyping({ id: lineId, count: 0 })
  const count = typing.id === lineId ? typing.count : 0
  const done = !line || count >= line.text.length
  const hasNext = index < dialogueQueue.length - 1

  // Intro banter once, shortly after load
  useEffect(() => {
    const t = setTimeout(() => triggerDialogue('intro'), INTRO_DELAY_MS)
    return () => clearTimeout(t)
  }, [triggerDialogue])

  // Type the current line
  useEffect(() => {
    if (!line || done) return
    const iv = setInterval(() => {
      setTyping((t) =>
        t.id === lineId ? { ...t, count: Math.min(line.text.length, t.count + 1) } : t
      )
    }, TYPE_MS)
    return () => clearInterval(iv)
  }, [line, lineId, done])

  // Auto-advance once the line is fully typed
  useEffect(() => {
    if (!done || !hasNext) return
    const t = setTimeout(nextDialogue, AUTO_ADVANCE_MS)
    return () => clearTimeout(t)
  }, [done, hasNext, lineId, nextDialogue])

  // Click: finish typing instantly, or advance to the next line
  const handleBanterClick = (e) => {
    e.stopPropagation()
    if (!line) return
    if (!done) setTyping({ id: lineId, count: line.text.length })
    else if (hasNext) nextDialogue()
  }

  return (
    // Clipping window flush against the sidebar: the panel slides under it
    <div
      style={{
        position: 'absolute',
        top: '20px',
        right: `${SIDEBAR_W}px`,
        zIndex: 1100,
        overflow: 'hidden',
        pointerEvents: 'none',
        maxWidth: `calc(100vw - ${SIDEBAR_W + 16}px)`,
      }}
    >
      <style>{KEYFRAMES}</style>

      <div
        {...stopAll}
        style={{
          display: 'flex',
          alignItems: 'stretch',
          pointerEvents: 'auto',
          transform: collapsed ? `translateX(calc(100% - ${TAB_W}px))` : 'translateX(0)',
          transition: 'transform 0.3s cubic-bezier(0.22, 1, 0.36, 1)',
          fontFamily: FONT,
          color: '#f2f2f2',
        }}
      >
        {/* Slide tab */}
        <button
          onClick={(e) => {
            e.stopPropagation()
            setCollapsed((c) => !c)
          }}
          aria-label={collapsed ? 'Expand dialogue' : 'Minimise dialogue'}
          aria-expanded={!collapsed}
          style={{
            position: 'relative',
            width: `${TAB_W}px`,
            flexShrink: 0,
            border: '1px solid rgba(255, 255, 255, 0.14)',
            borderRight: 'none',
            borderRadius: '8px 0 0 8px',
            background: 'rgba(8, 9, 12, 0.9)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            color: 'rgba(255, 255, 255, 0.6)',
            fontFamily: FONT,
            fontSize: '18px',
            cursor: 'pointer',
            padding: 0,
          }}
        >
          {collapsed ? '‹' : '›'}
          {unread && (
            <span
              style={{
                position: 'absolute',
                top: '8px',
                left: '50%',
                width: '7px',
                height: '7px',
                marginLeft: '-3.5px',
                borderRadius: '50%',
                background: SPEAKERS['Mr. Koal'].color,
                animation: 'dlgPulse 1.4s ease-out infinite',
              }}
            />
          )}
        </button>

        {/* Panel */}
        <div
          style={{
            width: 'min(430px, calc(100vw - 140px))',
            background: 'rgba(8, 9, 12, 0.9)',
            backdropFilter: 'blur(10px)',
            WebkitBackdropFilter: 'blur(10px)',
            border: '1px solid rgba(255, 255, 255, 0.14)',
            borderRight: 'none',
            boxShadow: '0 16px 40px rgba(0, 0, 0, 0.5)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Top zone: banter */}
          <div
            onClick={handleBanterClick}
            style={{
              position: 'relative',
              padding: '14px 18px 12px',
              minHeight: '78px',
              fontSize: '13px',
              cursor: line ? 'pointer' : 'default',
            }}
          >
            {prevLine && <SpeakerLine line={prevLine} text={prevLine.text} dim />}
            {line && (
              <div key={lineId} style={{ animation: 'dlgLineIn 0.25s ease-out', marginTop: prevLine ? '6px' : 0 }}>
                <SpeakerLine line={line} text={line.text.slice(0, count)} />
              </div>
            )}
            {done && hasNext && (
              <span
                aria-hidden
                style={{
                  position: 'absolute',
                  right: '12px',
                  bottom: '6px',
                  fontSize: '11px',
                  color: 'rgba(255, 255, 255, 0.7)',
                  animation: 'dlgBlink 1s steps(1) infinite',
                }}
              >
                ▾
              </span>
            )}
          </div>

          {/* Bottom zone: permanent hover hint */}
          <div
            style={{
              borderTop: '1px solid rgba(255, 255, 255, 0.12)',
              padding: '8px 18px 10px',
              fontSize: '11.5px',
              color: 'rgba(242, 242, 242, 0.62)',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            ▸{' '}
            {hoverHint ? (
              <>
                <span style={{ color: '#f0b86e', letterSpacing: '0.5px' }}>{hoverHint.tag}</span>{' '}
                <span style={{ color: '#f2f2f2' }}>{hoverHint.text}</span>
              </>
            ) : (
              DEFAULT_HINT
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
