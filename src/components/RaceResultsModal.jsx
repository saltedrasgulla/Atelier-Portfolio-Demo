import { useEffect, useRef, useState } from 'react'
import { useRaceStore } from '../store/useRaceStore'
import { formatLap } from '../utils/lapTime'
import { COUNTRIES, drawFlag } from './race/raceCanvas'

/* Results card after a finished lap (Bruno Simon's, from Vibhu's screenshot): your time, then either
   initials + country for the Top 10 or a plain Restart. Closing it ends the race (guardrails go down). */

// Same fonts + colours as the dialogue box and the achievements panel
const TITLE = "'Amatic SC', cursive"
const BODY = "'Dosis', system-ui, sans-serif"
const DIGITS = { fontFamily: "'Khand', sans-serif", fontWeight: 400 } // the times: like the 2026 on the desk diary
const GREEN = '#CCE6B3' // pastel

function FlagIcon({ code }) {
  const ref = useRef()
  useEffect(() => {
    const c = ref.current
    drawFlag(c.getContext('2d'), code, 0, 0, c.width, c.height)
  }, [code])
  return <canvas ref={ref} width={72} height={48} style={{ width: '30px', height: '20px', display: 'block', borderRadius: '2px' }} />
}

const BUTTON = {
  padding: '6px 26px 7px',
  background: 'transparent',
  color: '#ffffff',
  border: '1px solid rgba(255, 255, 255, 0.45)',
  borderRadius: '4px',
  fontFamily: TITLE,
  fontWeight: 700,
  fontSize: '26px',
  letterSpacing: '2px',
  lineHeight: 1.1,
  cursor: 'pointer',
}

function ScoreForm() {
  const [initials, setInitials] = useState('')
  const [country, setCountry] = useState('IN')
  const [sending, setSending] = useState(false)
  const input = useRef()
  useEffect(() => input.current.focus(), [])
  const ready = initials.length === 3 && !sending

  const submit = async (e) => {
    e.preventDefault()
    if (!ready) return
    setSending(true)
    input.current.blur()
    await useRaceStore.getState().submitScore({ initials, country })
  }

  return (
    <form onSubmit={submit} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '16px' }}>
      <input
        ref={input}
        value={initials}
        onChange={(e) => setInitials(e.target.value.replace(/[^a-z]/gi, '').toUpperCase().slice(0, 3))}
        placeholder="AAA"
        aria-label="Your three initials"
        autoComplete="off"
        spellCheck={false}
        style={{
          width: '150px',
          padding: '6px 0 6px 0.3em',
          background: 'rgba(255, 255, 255, 0.06)',
          border: '1px solid rgba(255, 255, 255, 0.3)',
          borderRadius: '4px',
          color: '#ffffff',
          fontFamily: TITLE,
          fontWeight: 700,
          fontSize: '42px',
          lineHeight: '43px',
          letterSpacing: '0.3em',
          textAlign: 'center',
          outline: 'none',
          boxSizing: 'border-box',
        }}
      />
      <div role="radiogroup" aria-label="Country" style={{ display: 'grid', gridTemplateColumns: 'repeat(6, auto)', gap: '8px' }}>
        {COUNTRIES.map((code) => (
          <button
            key={code}
            type="button"
            role="radio"
            aria-checked={country === code}
            aria-label={code}
            title={code}
            onClick={() => setCountry(code)}
            style={{
              padding: '4px',
              background: 'transparent',
              border: `2px solid ${country === code ? GREEN : 'transparent'}`,
              borderRadius: '4px',
              opacity: country === code ? 1 : 0.6,
              cursor: 'pointer',
            }}
          >
            <FlagIcon code={code} />
          </button>
        ))}
      </div>
      <button type="submit" disabled={!ready} style={{ ...BUTTON, background: ready ? '#ffffff' : 'transparent', color: ready ? '#16171c' : 'rgba(255, 255, 255, 0.4)', cursor: ready ? 'pointer' : 'default' }}>
        Submit
      </button>
    </form>
  )
}

export default function RaceResultsModal() {
  const isOpen = useRaceStore((s) => s.isResultsModalOpen)
  const time = useRaceStore((s) => s.lastLapTimeMs)
  const best = useRaceStore((s) => s.bestLapTimeMs)
  const madeTop10 = useRaceStore((s) => s.madeTop10)
  const submitted = useRaceStore((s) => s.submittedId !== null)
  const aside = useRaceStore((s) => s.isBoardShow) // the new row is climbing the board: out of the way
  const close = useRaceStore((s) => s.closeResultsModal)
  const restart = useRaceStore((s) => s.restartRace)

  const form = madeTop10 && !submitted

  useEffect(() => {
    if (!isOpen) return
    const onKey = (e) => {
      e.stopPropagation() // the game's shortcuts stay quiet behind the card
      // R = the Restart button (not while the initials form is up: R may be a letter)
      if (e.code === 'KeyR' && !form && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey) restart()
      if (e.key !== 'Escape') return
      e.preventDefault()
      close()
    }
    document.addEventListener('keydown', onKey, true)
    return () => document.removeEventListener('keydown', onKey, true)
  }, [isOpen, close, restart, form])

  if (!isOpen || aside) return null

  return (
    <div style={{ position: 'fixed', inset: 0, zIndex: 1100, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(8, 9, 12, 0.25)' }}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Race result"
        style={{
          position: 'relative',
          width: 'min(420px, calc(100vw - 32px))',
          boxSizing: 'border-box',
          padding: '34px 30px 30px',
          background: 'rgba(20, 18, 24, 0.94)',
          borderRadius: '6px',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          boxShadow: '0 24px 60px rgba(0, 0, 0, 0.5)',
          color: '#ffffff',
          fontFamily: BODY,
          fontWeight: 500,
          textAlign: 'center',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '18px',
        }}
      >
        <button
          onClick={close}
          aria-label="Close"
          style={{ position: 'absolute', top: '12px', right: '14px', width: '32px', height: '32px', background: 'transparent', border: 'none', color: 'rgba(242, 238, 232, 0.7)', fontSize: '24px', lineHeight: 1, cursor: 'pointer' }}
        >
          ×
        </button>
        <div>
          <div style={{ fontFamily: TITLE, fontWeight: 700, fontSize: '36px', letterSpacing: '2px', lineHeight: 1 }}>Your time</div>
          <div style={{ ...DIGITS, fontSize: '52px', letterSpacing: '1px', lineHeight: 1.1 }}>{formatLap(time)}</div>
          {best !== null && <div style={{ fontSize: '16px', color: 'rgba(255, 255, 255, 0.6)' }}>Your best: <span style={{ ...DIGITS, fontSize: '19px', letterSpacing: '0.5px' }}>{formatLap(best)}</span></div>}
        </div>
        <div style={{ fontSize: '19px', color: madeTop10 ? GREEN : '#ffffff' }}>
          {submitted ? 'You are on the board!' : madeTop10 ? 'You made the top 10!' : "Sorry, you didn't make it to the top 10."}
        </div>
        {form ? (
          <ScoreForm />
        ) : (
          <button autoFocus onClick={restart} style={BUTTON}>
            ↻ Restart
          </button>
        )}
      </div>
    </div>
  )
}
