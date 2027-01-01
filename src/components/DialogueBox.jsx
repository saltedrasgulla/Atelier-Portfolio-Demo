import { useEffect, useRef, useState } from 'react'
import { useElectricalStore } from '../store/useElectricalStore'
import { useWorldStore } from '../store/useWorldStore'
import { SPEAKERS } from '../data/dialogues'
import { useSwivelStore } from './swivelConfig'

const TYPE_MS = 22 // typewriter speed per character
const AUTO_ADVANCE_MS = 3500 // pause after a line finishes before the next one
const INTRO_DELAY_MS = 1200
const SIDEBAR_W = 72

// Achievement-card look (solid dark card, hand-lettered title). The progress line along the top
// and the ✓ n/total counter were removed 2026-12-31 (Vibhu: achievements have their own tasks + toasts)
const CARD_BG = 'rgba(0, 0, 0, 0.8)' // pure black, 80 % opaque (was dark plum 30, 26, 34 at 0.96)
const TITLE_FONT = "'Amatic SC', cursive"
// Line text: Dosis 500 (Vibhu's pick from a live 5-font preview, 2026-12-31; was Nunito 600 15 px)
const BODY_FONT = "'Dosis', 'Segoe UI', system-ui, sans-serif"
const MUTED = 'rgba(255, 255, 255, 0.5)'

const KEYFRAMES = `
@keyframes dlgLineIn { from { opacity: 0; transform: translateY(5px); } to { opacity: 1; transform: translateY(0); } }
@keyframes dlgBlink  { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
`

const stopAll = {
  onPointerDown: (e) => e.stopPropagation(),
  onPointerUp: (e) => e.stopPropagation(),
  onClick: (e) => e.stopPropagation(),
  onWheel: (e) => e.stopPropagation(),
}

// children: a strip shown right under the card, as wide as it (the race keys)
export default function DialogueBox({ children }) {
  const dialogueQueue = useElectricalStore((s) => s.dialogueQueue)
  const index = useElectricalStore((s) => s.currentDialogueIndex)
  const dialogueSeq = useElectricalStore((s) => s.dialogueSeq)
  const nextDialogue = useElectricalStore((s) => s.nextDialogue)
  const triggerDialogue = useElectricalStore((s) => s.triggerDialogue)

  // Always open: the ‹ › slide tab that tucked the card under the sidebar (it started tucked, with
  // an unread dot for new lines) was removed 2026-12-31 (Vibhu)

  // Typewriter state, reset whenever the line changes
  const line = dialogueQueue[index]
  const lineId = `${dialogueSeq}-${index}`
  const [typing, setTyping] = useState({ id: null, count: 0 })
  if (line && typing.id !== lineId) setTyping({ id: lineId, count: 0 })
  const count = typing.id === lineId ? typing.count : 0
  const done = !line || count >= line.text.length
  const hasNext = index < dialogueQueue.length - 1

  const accent = line ? (SPEAKERS[line.speaker]?.color ?? '#ffffff') : MUTED

  // Intro banter once, shortly after the visitor presses START on the boot screen — after the
  // Screen 4 camera swivel has finished (this box is hidden while it plays) and the Screen 5 controls
  // card is closed
  const started = useWorldStore((s) => s.bootStage === 'STARTED')
  const swivelPlaying = useSwivelStore((s) => s.playing)
  const screen5Open = useWorldStore((s) => s.isScreen5Open)
  const introFired = useRef(false)
  useEffect(() => {
    if (!started || swivelPlaying || screen5Open || introFired.current) return
    const t = setTimeout(() => {
      introFired.current = true
      triggerDialogue('intro')
    }, INTRO_DELAY_MS)
    return () => clearTimeout(t)
  }, [started, swivelPlaying, screen5Open, triggerDialogue])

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
    // Flush against the sidebar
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
          color: '#ffffff',
        }}
      >
        {/* Card */}
        <div
          style={{
            position: 'relative',
            // Narrower + taller (Vibhu's box drawn on a screenshot, 2026-12-31): ~300 × 195 px, was 420 × ~160
            width: 'min(300px, calc(100vw - 140px))',
            background: CARD_BG,
            borderRadius: '6px', // slightly rounded (Vibhu, 2026-12-31; was square)
            boxShadow: '0 14px 34px rgba(0, 0, 0, 0.45)',
            display: 'flex',
            flexDirection: 'column',
          }}
        >
          {/* Banter */}
          <div
            onClick={handleBanterClick}
            style={{
              padding: '16px 22px 14px',
              minHeight: '140px',
              boxSizing: 'border-box',
              cursor: line ? 'pointer' : 'default',
            }}
          >
            {line && (
              <div key={lineId} style={{ animation: 'dlgLineIn 0.25s ease-out' }}>
                {/* Speaker */}
                <div
                  style={{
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

                {/* Line text */}
                <div
                  style={{
                    marginTop: '6px',
                    fontFamily: BODY_FONT,
                    fontWeight: 500,
                    fontSize: '15.5px',
                    lineHeight: 1.45,
                    letterSpacing: '0.02em',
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

          {/* (The hover-hint row under the banter, e.g. "MONITOR Click on it", was removed 2026-12-31:
              Vibhu wants one box, with what to do worked into Leo's lines instead. The store still
              tracks hoverHint / HOVER_HINTS, nothing shows it now.) */}
        </div>
      </div>
      {children}
    </div>
  )
}
