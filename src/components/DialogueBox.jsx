import { useEffect, useState } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'
import { useWorldStore } from '../store/useWorldStore'
import { SPEAKERS, DEFAULT_HINT } from '../data/dialogues'

const TYPE_MS = 22 // typewriter speed per character
const AUTO_ADVANCE_MS = 3500 // pause after a line finishes before the next one
const INTRO_DELAY_MS = 1200
const TAB_W = 26
const SIDEBAR_W = 72

// Achievement-card look (solid dark card, hand-lettered title, progress line)
const CARD_BG = 'rgba(30, 26, 34, 0.96)'
const TITLE_FONT = "'Amatic SC', cursive"
const BODY_FONT = "'Nunito', 'Segoe UI', system-ui, sans-serif"
const MUTED = 'rgba(255, 255, 255, 0.5)'

const KEYFRAMES = `
@keyframes dlgLineIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
@keyframes dlgBlink  { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
@keyframes dlgPulse  { 0% { box-shadow: 0 0 0 0 rgba(205, 234, 138, 0.7); } 100% { box-shadow: 0 0 0 7px rgba(205, 234, 138, 0); } }
`

const stopAll = {
  onPointerDown: (e) => e.stopPropagation(),
  onPointerUp: (e) => e.stopPropagation(),
  onClick: (e) => e.stopPropagation(),
  onWheel: (e) => e.stopPropagation(),
}

export default function DialogueBox() {
  const dialogueQueue = useElectricalStore((s) => s.dialogueQueue)
  const index = useElectricalStore((s) => s.currentDialogueIndex)
  const dialogueSeq = useElectricalStore((s) => s.dialogueSeq)
  const hoverHint = useElectricalStore((s) => s.hoverHint)
  const nextDialogue = useElectricalStore((s) => s.nextDialogue)
  const triggerDialogue = useElectricalStore((s) => s.triggerDialogue)

  const [collapsed, setCollapsed] = useState(true) // starts minimised; unread dot shows new lines

  // Unread dot: a new sequence arrived while minimised
  const [seenSeq, setSeenSeq] = useState(0)
  if (!collapsed && seenSeq !== dialogueSeq) setSeenSeq(dialogueSeq)
  const unread = collapsed && seenSeq !== dialogueSeq

  // Typewriter state, reset whenever the line changes
  const line = dialogueQueue[index]
  const lineId = `${dialogueSeq}-${index}`
  const [typing, setTyping] = useState({ id: null, count: 0 })
  if (line && typing.id !== lineId) setTyping({ id: lineId, count: 0 })
  const count = typing.id === lineId ? typing.count : 0
  const done = !line || count >= line.text.length
  const hasNext = index < dialogueQueue.length - 1
  const total = dialogueQueue.length
  const completed = !!line && done && !hasNext

  // Progress through the whole exchange: grows right → left, full when the last line is typed
  const lineFraction = line ? count / line.text.length : 0
  const progress = total ? (index + lineFraction) / total : 0

  const accent = line ? (SPEAKERS[line.speaker]?.color ?? '#ffffff') : MUTED

  // Intro banter once, shortly after the visitor presses START on the boot screen
  const started = useWorldStore((s) => s.bootStage === 'STARTED')
  useEffect(() => {
    if (!started) return
    const t = setTimeout(() => triggerDialogue('intro'), INTRO_DELAY_MS)
    return () => clearTimeout(t)
  }, [started, triggerDialogue])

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
    // Clipping window flush against the sidebar: the card slides under it
    <div
      style={{
        position: 'absolute',
        top: '20px',
        right: `${SIDEBAR_W}px`,
        zIndex: 1100,
        overflow: 'hidden',
        pointerEvents: 'none',
        maxWidth: `calc(100vw - ${SIDEBAR_W + 16}px)`,
        textAlign: 'left',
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
          color: '#ffffff',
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
            border: 'none',
            borderRight: '1px solid rgba(255, 255, 255, 0.06)',
            borderRadius: 0,
            background: CARD_BG,
            color: MUTED,
            fontFamily: TITLE_FONT,
            fontWeight: 700,
            fontSize: '26px',
            lineHeight: 1,
            cursor: 'pointer',
            padding: 0,
          }}
        >
          {collapsed ? '‹' : '›'}
          {unread && (
            <span
              style={{
                position: 'absolute',
                top: '10px',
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

        {/* Card */}
        <div
          style={{
            position: 'relative',
            width: 'min(420px, calc(100vw - 140px))',
            background: CARD_BG,
            boxShadow: '0 14px 34px rgba(0, 0, 0, 0.45)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Progress line along the top edge, anchored right, growing leftward */}
          <div
            aria-hidden
            style={{
              position: 'absolute',
              top: 0,
              right: 0,
              height: '3px',
              width: `${progress * 100}%`,
              background: accent,
              transition: 'width 0.18s linear, background-color 0.3s ease',
            }}
          />

          {/* Banter */}
          <div
            onClick={handleBanterClick}
            style={{
              padding: '16px 22px 14px',
              minHeight: '92px',
              boxSizing: 'border-box',
              cursor: line ? 'pointer' : 'default',
            }}
          >
            {line && (
              <div key={lineId} style={{ animation: 'dlgLineIn 0.25s ease-out' }}>
                {/* Title row: speaker + counter */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div
                    style={{
                      flex: 1,
                      fontFamily: TITLE_FONT,
                      fontWeight: 700,
                      fontSize: '32px',
                      lineHeight: 1.05,
                      letterSpacing: '0.5px',
                      color: accent,
                    }}
                  >
                    {line.speaker}
                  </div>
                  <div
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      gap: '8px',
                      fontFamily: BODY_FONT,
                      fontWeight: 700,
                      fontSize: '15px',
                      color: completed ? accent : MUTED,
                      transition: 'color 0.3s ease',
                    }}
                  >
                    <span style={{ fontSize: '18px', opacity: completed ? 1 : 0.35 }}>✓</span>
                    {index + 1}/{total}
                  </div>
                </div>

                {/* Line text */}
                <div
                  style={{
                    marginTop: '6px',
                    fontFamily: BODY_FONT,
                    fontWeight: 600,
                    fontSize: '15px',
                    lineHeight: 1.45,
                    color: '#ffffff',
                  }}
                >
                  {line.text.slice(0, count)}
                  {done && hasNext && (
                    <span
                      aria-hidden
                      style={{
                        marginLeft: '6px',
                        color: accent,
                        animation: 'dlgBlink 1s steps(1) infinite',
                      }}
                    >
                      ▾
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Hover hint */}
          <div
            style={{
              borderTop: '1px solid rgba(255, 255, 255, 0.08)',
              padding: '8px 22px 10px',
              fontFamily: BODY_FONT,
              fontWeight: 600,
              fontSize: '12.5px',
              color: MUTED,
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}
          >
            {hoverHint ? (
              <>
                <span
                  style={{
                    fontFamily: TITLE_FONT,
                    fontWeight: 700,
                    fontSize: '18px',
                    letterSpacing: '0.6px',
                    color: '#f0b86e',
                  }}
                >
                  {hoverHint.tag}
                </span>{' '}
                <span style={{ color: 'rgba(255, 255, 255, 0.85)' }}>{hoverHint.text}</span>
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
